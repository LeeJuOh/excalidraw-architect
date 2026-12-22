# Deployment structure

## Question it answers

Where does each part run, how many copies, and by what path is it reached?

## Must draw

- The zones: account, region, network, cluster — whatever this system really
  has.
- Every path that crosses a zone, with its protocol and port.
- How many copies of each part run.
- Where traffic comes in from outside.
- The managed services it relies on.

## Notation only this kind uses

- An arrow is a network path; its second line is `protocol:port`.
- A zone is a group named `kind · name` (`subnet · private`). A box's second
  line is `kind ×replicas · technology` (`pod ×3 · EKS`).
- One drawing per environment, named in the title.
- A single point of failure gets the risk badge.
- Read the counts from the deployment files; a count you cannot find is not
  confirmed.

## Limits

About three zones and eight boxes. Past that, draw one drawing per zone,
side by side.

## Example drawing

```
How does the shop run in production?

[Users]─HTTPS:443─▶┌ region · eu-west ───────────────────────────────┐
                   │ [load balancer] ─HTTP:8080─▶ ┌ subnet · private ─┐│
                   │                              │ order-api ×3      ││
                   │                              │   │ TCP:5432      ││
                   │                              │ (orders DB ×1)    ││
                   │                              └───────────────────┘│
                   └──────────────────────────────────────────────────┘
```
