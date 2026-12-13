#!/usr/bin/env node
// Builds the throwaway repository the 12D host runs draw from. One Redis is a
// cache for one caller and a queue for another, a table and a topic share the
// name `refunds`, one topic name is long, and how often a publish is retried
// cannot be read from the code.
//
//   node fixture.mjs <empty target dir>
//
// The files are the same on every run, so the base and the branch draw from
// the same code.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const target = path.resolve(process.argv[2] ?? '');
if (!process.argv[2]) throw new Error('usage: node fixture.mjs <empty target dir>');
if (fs.existsSync(target) && fs.readdirSync(target).length > 0) throw new Error(`${target} is not empty`);

const FILES = {
  'package.json': JSON.stringify({
    name: 'refund-desk',
    private: true,
    type: 'module',
    scripts: {
      api: 'node src/refund-api/server.js',
      'refund-worker': 'node src/refund-worker/index.js',
      'receipt-worker': 'node src/receipt-worker/index.js',
      'notification-worker': 'node src/notification-worker/index.js'
    },
    dependencies: { express: '^4.22.2', ioredis: '^5.4.1', kafkajs: '^2.2.4', pg: '^8.13.0' }
  }, null, 2) + '\n',

  'README.md': `# refund-desk

Takes refund requests for paid orders and settles them with the payment gateway.

Four processes: \`refund-api\`, \`refund-worker\`, \`receipt-worker\`, \`notification-worker\`.
They share one PostgreSQL database, one Kafka cluster and one Redis.
`,

  'db/schema.sql': `CREATE TABLE orders (
  id          UUID PRIMARY KEY,
  customer_id UUID NOT NULL,
  paid_amount BIGINT NOT NULL,
  currency    CHAR(3) NOT NULL,
  paid_at     TIMESTAMPTZ NOT NULL
);

CREATE TABLE refunds (
  id              UUID PRIMARY KEY,
  order_id        UUID NOT NULL REFERENCES orders (id),
  amount          BIGINT NOT NULL,
  status          TEXT NOT NULL CHECK (status IN ('REQUESTED', 'SETTLED', 'REJECTED')),
  idempotency_key TEXT NOT NULL UNIQUE,
  requested_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  settled_at      TIMESTAMPTZ
);

CREATE TABLE ledger_entries (
  id         BIGSERIAL PRIMARY KEY,
  refund_id  UUID NOT NULL REFERENCES refunds (id),
  amount     BIGINT NOT NULL,
  direction  TEXT NOT NULL CHECK (direction IN ('DEBIT', 'CREDIT')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE receipts (
  refund_id   UUID PRIMARY KEY REFERENCES refunds (id),
  pdf_url     TEXT NOT NULL,
  rendered_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
`,

  'src/lib/db.js': `import pg from 'pg';

export const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
`,

  'src/lib/redis.js': `import Redis from 'ioredis';

// One Redis for the whole system. Callers pick the keys.
export const redis = new Redis(process.env.REDIS_URL);
`,

  'src/lib/kafka.js': `import { Kafka } from 'kafkajs';

const kafka = new Kafka({ clientId: 'refund-desk', brokers: process.env.KAFKA_BROKERS.split(',') });

export const TOPIC_REFUNDS = 'refunds';
export const TOPIC_SETTLEMENT_COMPLETED = 'payments.refund.settlement.completed.v2';

// The retry count comes from the deploy environment. This repository holds no
// default and no env file for it.
export const producer = kafka.producer({ retry: { retries: Number(process.env.REFUND_PUBLISH_RETRIES) } });

export const consumer = groupId => kafka.consumer({ groupId });
`,

  'src/lib/order-summary-cache.js': `import { db } from './db.js';
import { redis } from './redis.js';

const TTL_SECONDS = 300;
const key = orderId => \`order-summary:\${orderId}\`;

// Read-through cache in front of the orders table.
export async function orderSummary(orderId) {
  const hit = await redis.get(key(orderId));
  if (hit) return JSON.parse(hit);
  const { rows } = await db.query('SELECT id, customer_id, paid_amount, currency FROM orders WHERE id = $1', [orderId]);
  if (rows.length === 0) return null;
  await redis.set(key(orderId), JSON.stringify(rows[0]), 'EX', TTL_SECONDS);
  return rows[0];
}
`,

  'src/lib/receipt-jobs.js': `import { redis } from './redis.js';

const LIST = 'receipt-jobs';

// A Redis list used as a work queue: producers push on the left, one worker
// blocks on the right.
export const enqueueReceipt = refundId => redis.lpush(LIST, JSON.stringify({ refundId }));

export async function nextReceiptJob() {
  const [, raw] = await redis.brpop(LIST, 0);
  return JSON.parse(raw);
}
`,

  'src/lib/payment-gateway.js': `// The payment gateway is another company's HTTP API.
export async function refundAtGateway({ refundId, orderId, amount }) {
  const res = await fetch(\`\${process.env.PG_BASE_URL}/v1/refunds\`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': refundId },
    body: JSON.stringify({ orderId, amount })
  });
  return { approved: res.status === 201 };
}
`,

  'src/lib/mailer.js': `// Mail goes out through a hosted mail service.
export async function sendMail({ to, template, data }) {
  await fetch(\`\${process.env.MAIL_BASE_URL}/v3/send\`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: \`Bearer \${process.env.MAIL_TOKEN}\` },
    body: JSON.stringify({ to, template, data })
  });
}
`,

  'src/refund-api/server.js': `import express from 'express';
import { producer } from '../lib/kafka.js';
import { refunds } from './routes/refunds.js';

const app = express();
app.use(express.json());
app.use('/refunds', refunds);

await producer.connect();
app.listen(Number(process.env.PORT ?? 8080));
`,

  'src/refund-api/routes/refunds.js': `import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { db } from '../../lib/db.js';
import { producer, TOPIC_REFUNDS } from '../../lib/kafka.js';
import { orderSummary } from '../../lib/order-summary-cache.js';

export const refunds = Router();

// POST /refunds  { orderId, amount }  header Idempotency-Key
refunds.post('/', async (req, res) => {
  const { orderId, amount } = req.body;
  const idempotencyKey = req.get('Idempotency-Key');

  const order = await orderSummary(orderId);
  if (!order) return res.status(404).json({ error: 'order not found' });
  if (amount > order.paid_amount) return res.status(422).json({ error: 'amount exceeds what was paid' });

  const id = randomUUID();
  const inserted = await db.query(
    \`INSERT INTO refunds (id, order_id, amount, status, idempotency_key)
     VALUES ($1, $2, $3, 'REQUESTED', $4)
     ON CONFLICT (idempotency_key) DO NOTHING
     RETURNING id\`,
    [id, orderId, amount, idempotencyKey]
  );
  if (inserted.rowCount === 0) return res.status(200).json({ status: 'REQUESTED' });

  // Not awaited: the reply does not wait for the broker.
  producer.send({ topic: TOPIC_REFUNDS, messages: [{ key: id, value: JSON.stringify({ refundId: id, orderId, amount }) }] });

  res.status(202).json({ refundId: id, status: 'REQUESTED' });
});

// GET /refunds/:id
refunds.get('/:id', async (req, res) => {
  const { rows } = await db.query('SELECT id, order_id, amount, status, settled_at FROM refunds WHERE id = $1', [req.params.id]);
  if (rows.length === 0) return res.status(404).end();
  res.json(rows[0]);
});
`,

  'src/refund-worker/index.js': `import { db } from '../lib/db.js';
import { consumer, producer, TOPIC_REFUNDS, TOPIC_SETTLEMENT_COMPLETED } from '../lib/kafka.js';
import { refundAtGateway } from '../lib/payment-gateway.js';
import { enqueueReceipt } from '../lib/receipt-jobs.js';

const refundsConsumer = consumer('refund-worker');
await producer.connect();
await refundsConsumer.connect();
await refundsConsumer.subscribe({ topic: TOPIC_REFUNDS });

await refundsConsumer.run({
  eachMessage: async ({ message }) => {
    const { refundId, orderId, amount } = JSON.parse(message.value.toString());

    // A redelivered message finds the refund already settled and stops here.
    const { rows } = await db.query('SELECT status FROM refunds WHERE id = $1', [refundId]);
    if (rows[0].status !== 'REQUESTED') return;

    const { approved } = await refundAtGateway({ refundId, orderId, amount });

    const client = await db.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        'UPDATE refunds SET status = $2, settled_at = now() WHERE id = $1',
        [refundId, approved ? 'SETTLED' : 'REJECTED']
      );
      if (approved) {
        await client.query("INSERT INTO ledger_entries (refund_id, amount, direction) VALUES ($1, $2, 'DEBIT')", [refundId, amount]);
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    if (!approved) return;
    await enqueueReceipt(refundId);
    await producer.send({
      topic: TOPIC_SETTLEMENT_COMPLETED,
      messages: [{ key: refundId, value: JSON.stringify({ refundId, orderId, amount, settledAt: new Date().toISOString() }) }]
    });
  }
});
`,

  'src/receipt-worker/index.js': `import { db } from '../lib/db.js';
import { nextReceiptJob } from '../lib/receipt-jobs.js';
import { renderReceiptPdf } from './render.js';

for (;;) {
  const { refundId } = await nextReceiptJob();
  const { rows } = await db.query('SELECT id, order_id, amount, settled_at FROM refunds WHERE id = $1', [refundId]);
  const pdfUrl = await renderReceiptPdf(rows[0]);
  await db.query(
    'INSERT INTO receipts (refund_id, pdf_url) VALUES ($1, $2) ON CONFLICT (refund_id) DO UPDATE SET pdf_url = EXCLUDED.pdf_url',
    [refundId, pdfUrl]
  );
}
`,

  'src/receipt-worker/render.js': `import fs from 'node:fs/promises';
import path from 'node:path';

// Writes the receipt to the shared volume and returns where it is served from.
export async function renderReceiptPdf(refund) {
  const file = path.join(process.env.RECEIPT_DIR, \`\${refund.id}.pdf\`);
  await fs.writeFile(file, \`Refund \${refund.id}: \${refund.amount}\\n\`);
  return \`\${process.env.RECEIPT_BASE_URL}/\${refund.id}.pdf\`;
}
`,

  'src/notification-worker/index.js': `import { db } from '../lib/db.js';
import { consumer, TOPIC_SETTLEMENT_COMPLETED } from '../lib/kafka.js';
import { sendMail } from '../lib/mailer.js';

const settled = consumer('notification-worker');
await settled.connect();
await settled.subscribe({ topic: TOPIC_SETTLEMENT_COMPLETED });

await settled.run({
  eachMessage: async ({ message }) => {
    const { refundId, orderId, amount } = JSON.parse(message.value.toString());
    const { rows } = await db.query(
      'SELECT o.customer_id FROM orders o WHERE o.id = $1',
      [orderId]
    );
    await sendMail({ to: rows[0].customer_id, template: 'refund-settled', data: { refundId, amount } });
  }
});
`
};

for (const [file, text] of Object.entries(FILES)) {
  const full = path.join(target, file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, text);
}

const git = (...args) => {
  const r = spawnSync('git', args, { cwd: target, encoding: 'utf-8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
};
git('init', '-q', '-b', 'main');
git('add', '-A');
// Fixed author and date, so the commit id on the drawing's info line is the same on every run.
const env = 'GIT_AUTHOR_DATE=2026-12-13T00:00:00Z GIT_COMMITTER_DATE=2026-12-13T00:00:00Z';
const r = spawnSync('sh', ['-c', `${env} git -c user.name=fixture -c user.email=fixture@example.invalid commit -q -m "Refund desk fixture."`], { cwd: target, encoding: 'utf-8' });
if (r.status !== 0) throw new Error(r.stderr);
console.log(JSON.stringify({ target, commit: git('rev-parse', '--short', 'HEAD'), files: Object.keys(FILES).length }));
