# Work order

## Question it answers

What comes first, and which jobs are risky?

## Must draw

- Every job in the plan.
- For every job, where it changes the code.
- Every "must finish first" relationship between jobs.
- The jobs that can run at the same time.
- The riskiest job and every job that cannot be undone, with the risk badge.

## Notation only this kind uses

- Draw it as the **Work order** entry under "Notation per diagram kind" in
  `guide://canvas` says: what a job's second line holds, which column a job
  goes in, and what the change marks mean here.
- Draw from the plan's own text: the jobs and their order are the plan's,
  not yours. A job the plan does not order is not confirmed.
- When the jobs form one chain, do not draw; answer with a numbered list.
- How each job is checked stays in the plan's text, not on the drawing.

## Limits

About nine jobs. Past that, split by stage of the plan into drawings side by
side.

## Example drawing

```
In what order do we add coupons to orders?
(each box: the job / where it changes the code)

[add coupon table / db migration] (risk badge) ──▶ [coupon API / coupon-service] ──▶ [apply at checkout / order-service]
                                                                                        ▲
[add coupon_id to orders / order-service] ──────────────────────────────────────────────┘
```
