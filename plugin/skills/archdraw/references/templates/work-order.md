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

- An arrow means the earlier job must finish first. No labels, dates or
  durations.
- A job is a box whose second line says where it changes code
  (`order-service · OrderService`). A job with nothing before it goes in the
  leftmost column, every other one column right of the rightmost job it waits
  for, so jobs in one column can run in parallel.
- The jobs and their order are the plan's, not yours. A job the plan does not
  order is not confirmed.
- When the jobs form one chain, do not draw; answer with a numbered list.
- Mark only what changed since the plan the user last saw. How each job is
  checked stays in the plan's text.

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
