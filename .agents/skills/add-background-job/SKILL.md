---
name: add-background-job
description: >-
  Adds a new horizontally scalable BullMQ background queue and worker in base-restful-api,
  wiring graceful shutdown, standalone worker entrypoint (src/worker.ts), embedded dev mode
  (src/index.ts), Bull Board dashboard monitoring, and Redis-offline fallback.
  Use this skill whenever the user asks to add async jobs, cron tasks, queues, or background
  workers to this codebase.
---

# Add a Horizontally Scalable Background Job (BullMQ)

Follow this procedure whenever adding a new asynchronous queue or recurring scheduled job.

## Reference Implementations

- Event/task queue with offline fallback: `src/queues/email.queue.ts`
- Recurring cron maintenance job: `src/queues/maintenance.queue.ts`
- Shared BullMQ connection & lifecycle tracking: `src/utils/bull.util.ts`

## Step-by-Step Procedure

### 1. Create the Queue & Processor (`src/queues/<job-name>.queue.ts`)

- Create the queue via `createQueue("<queue-name>")` from `../utils/bull.util` (automatically tracked for graceful shutdown).
- Write a typed async processor function logging via `Logger` (`../utils/logger.util`).
- Export `start<JobName>Worker()` guarded by `if (process.env.NODE_ENV !== "test")`, calling `createWorker("<queue-name>", processor, concurrency)`.
- Export a producer helper `dispatch<JobName>(payload)` that calls `queue.add(...)` with retry/backoff options (`attempts`, `backoff`, `removeOnComplete`, `removeOnFail`). If appropriate for local dev without Redis, catch offline errors and log a warning or execute a safe fallback.
- If the job is recurring, export `schedule<JobName>()` using BullMQ repeatable jobs (`repeat: { pattern: cronPattern }`) and document the cron env var in `src/core/config.validator.ts` and `.env.example`.

### 2. Register the Worker in Both Entrypoints

1. **Standalone Worker (`src/worker.ts`)**: Import and start `start<JobName>Worker()` (and `await schedule<JobName>()` if recurring) inside `bootstrapWorker()`.
2. **Embedded Dev Mode (`src/index.ts`)**: Start it inside the `if (runEmbeddedWorkers)` block so single-node dev runs it automatically while multi-pod production (`RUN_EMBEDDED_WORKERS=false`) keeps API pods stateless.

### 3. Register on Bull Board (`src/core/queue-dashboard.ts`)

- Import the new queue and add `new BullMQAdapter(<jobName>Queue)` to the `queues` array in `createBullBoard(...)`.

### 4. Verify Graceful Shutdown & Tests

- Because `createQueue` and `createWorker` register instances inside `src/utils/bull.util.ts`, `closeAllBullResources()` automatically drains and closes your new worker and queue on `SIGINT`/`SIGTERM`.
- Add unit tests verifying processor logic independently of Redis (`tests/<job-name>.test.ts`).
- Run verification:

```bash
npm run format:check
npm run lint
npm run build
npm test
```
