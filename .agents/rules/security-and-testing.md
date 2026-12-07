# Security & Testing Standards

## Security Rules (Mandatory)

1. **Auth-First Pipeline**: Never bypass `buildRoutes()` for protected endpoints. `requireAuth` and `requirePermissions` run before custom middlewares (e.g., `multer`) and Zod validation.
2. **Production Fail-Closed**:
   - Never relax `config.validator.ts` checks: `NODE_ENV=production` forbids `CORS_ORIGIN="*"` and default/weak `JWT_SECRET`.
   - Swagger (`/api-docs`) and Bull Board (`/admin/queues`) must remain fail-closed in production when `SWAGGER_USER`/`SWAGGER_PASS` are defaults.
   - Diagnostic routes (`/test`) must never be mounted in production.
3. **Authentication & Tokens**:
   - Store one-time tokens, OTPs, and refresh tokens as SHA-256 hashes in MongoDB — never plaintext.
   - Keep OWASP refresh token rotation theft detection intact: mark rotated refresh tokens as `isRevoked: true` with bounded retention expiry rather than deleting immediately.
4. **File Uploads & External Inputs**:
   - Use `multer.memoryStorage()` with explicit MIME whitelists and size limits (`UPLOAD_MAX_SIZE_MB`) before writing via `IStorageDriver`.
   - Generate UUID filenames and verify resolved paths stay inside `UPLOAD_DIR` to prevent path traversal.
   - Escape regex metacharacters with `escapeRegex()` (`src/utils/string.helper.ts`) for all search inputs.
5. **Process & Shutdown Hygiene**:
   - Never monkey-patch `console.error` or swallow `uncaughtException`/`unhandledRejection`. Log via Winston and trigger graceful shutdown.
   - Any new stateful resource (Redis client, queue, worker, socket) must be closed cleanly in `gracefulShutdown()` (`src/index.ts`) and `shutdown()` (`src/worker.ts`).

## Testing Standards

- Write integration and unit tests in `tests/<domain>.test.ts` using Jest + Supertest + `mongodb-memory-server`.
- Always verify:
  - Authentication (`401`) and authorization / RBAC (`403`) rejection paths.
  - Validation errors (`400`) on invalid payloads or disallowed file types.
  - Happy-path CRUD / business logic + database state assertions.
- Remember: `tests/setup.ts` injects the in-memory `MONGO_URI` and manages connection lifecycle; keep tests isolated with `seedDatabase(true)` where needed and clean up any created temporary files in `afterAll`.
- Update `swagger-output.json`, `postman-collection.json`, and `sdk/index.ts` whenever routes or schemas change.
