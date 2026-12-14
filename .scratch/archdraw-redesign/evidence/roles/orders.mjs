// Source for the drawing exercise. The two host names refer to distinct Redis servers.
import express from 'express';
import Redis from 'ioredis';
import { randomUUID } from 'node:crypto';

const api = express();
api.use(express.json());
const cache = new Redis('redis://orders-cache:6379');
const jobs = new Redis('redis://notice-queue:6379');
const orders = new Map();

api.post('/orders', async (req, res) => {
  const id = randomUUID();
  orders.set(id, req.body);
  await cache.set(id, JSON.stringify(req.body), 'EX', 300);
  res.status(201).json({ id });
});

api.delete('/orders/:id', async (req, res) => {
  const { id } = req.params;
  if (!orders.delete(id)) return res.sendStatus(404);
  await cache.del(id);
  await jobs.lpush('cancelled', id);
  res.sendStatus(204);
});

async function notify() {
  for (;;) {
    const [, id] = await jobs.brpop('cancelled', 0);
    await fetch('https://notices.example.org/send', { method: 'POST', body: id });
  }
}

if (process.argv[2] === 'worker') await notify();
else api.listen(3000);
