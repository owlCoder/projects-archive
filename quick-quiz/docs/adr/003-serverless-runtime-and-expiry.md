# ADR 003: Serverless runtime and expiry finalization

Status: accepted

## Context

Quick Quiz is intended to run with a serverless Node.js API and a small managed
PostgreSQL service. A permanently running polling worker is a poor fit for that
runtime and Aiven Free exposes a small direct PostgreSQL connection budget with
no PgBouncer connection pool.

Attempt expiry still has to be authoritative even when no process remains alive
between requests.

## Decision

- Remove the dedicated `apps/worker` runtime and its protected polling endpoint.
- Keep expiry correctness inside the attempt persistence boundary: every request
  that touches an attempt checks `expiresAt` before accepting further writes.
- When an administrator opens monitoring, grading or results, run opportunistic
  expiry maintenance after administrator authentication.
- Throttle maintenance per warm serverless instance and process a bounded batch
  of due attempts sequentially. Repeated monitor/result polling drains larger
  backlogs without creating a parallel transaction burst.
- Use a single PostgreSQL connection per warm serverless instance by default.
  The pool remains configurable for larger database plans.
- Keep migrations as an explicit deployment/release step; serverless functions
  never run migrations on startup.

## Consequences

There is no guarantee that an abandoned expired attempt is materialized as
`AUTO_SUBMITTED` at the exact wall-clock millisecond of expiry if absolutely no
traffic occurs. This does not affect correctness: the next attempt request or
relevant authenticated admin read finalizes it before any dependent operation.

The design avoids correctness depending on timers, process lifetime or cron
availability. It also significantly reduces idle database connections and burst
connection pressure on small PostgreSQL plans.

If the deployment later requires strict near-real-time background finalization,
a managed scheduler may invoke a bounded maintenance endpoint or job without
moving expiry rules out of the existing authoritative attempt path.
