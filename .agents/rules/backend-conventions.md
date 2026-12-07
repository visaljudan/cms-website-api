# Backend Conventions & Code Style

Follow these strict conventions across all modules in `src/`:

## Naming & File Layout

- Use `kebab-case` for folders and file prefixes (`system-setting`, `activity-log`, `refresh-token.model.ts`).
- Use `PascalCase` for classes, Mongoose models, interfaces (`IProduct`), and DTO types (`ProductResponseDto`).
- Use `camelCase` for variables, methods, JSON response keys, and singleton exports (`productService`, `productController`).
- Keep route paths RESTful and plural (`kebab-case`), e.g. `/admin/system-settings` or `/admin/products`.

## Models & Indexing

- Spread `...auditSchema` (`src/core/base.model.ts`) into standard schemas to enable `isDeleted`, `deletedAt`, `createdBy`, `updatedBy`, `deletedBy`.
- Define explicit indexes directly on the schema (`Schema.index(...)`) for:
  - Foreign keys (`userId`, `roleId`, `uploaderId`).
  - Frequently filtered fields (`status`, `isDeleted`, `isPublic`, `createdAt: -1`).
  - Searchable text fields (`{ name: "text", ... }`).
- Append-only/immutable logs (like `ActivityLog`) must override `update`, `delete`, and `bulkDelete` to throw `ForbiddenError`.

## Services & Caching

- Always extend `BaseService<T>` and pass `searchableFields`:
  ```ts
  super(MyModel, "myCachePrefix", ["name", "slug"]);
  ```
- When reading or writing Redis directly, always use `redisClient` and `isRedisReady(redisClient)` from `src/utils/redis.util.ts` with `ioredis` syntax:
  - Set with TTL: `await redisClient.set(key, JSON.stringify(val), "EX", ttlSeconds)`
  - Delete multiple keys: `await redisClient.del(...keys)`
- Whenever mutating roles or permissions, call `rbacCacheService.invalidateRole(id)` or `rbacCacheService.invalidateAllRoles()`.

## DTOs & Mappers

- Never return raw Mongoose documents directly in API responses.
- Always map documents through a dedicated `to<Domain>Response(doc)` function converting `_id` → `id: doc._id.toString()` and stripping internal/sensitive fields (`password`, `__v`, `storageKey`, `isDeleted`).
- Every route must specify `responseSchema` (Zod) in `RouteConfig` so Swagger OpenAPI specs and SDK types stay accurate.

## Controllers & Routes

- Keep controllers thin: extract actor ID via `req.user?.id || req.user?._id`, delegate business logic to the service, map via DTO mapper, and return `sendSuccess(...)`.
- Forward all errors to `next(error)` so `globalErrorHandler` formats and logs them consistently with `traceId`.
- Define all routes via `buildRoutes(routes, basePath)` (`src/core/route.builder.ts`) with complete `swagger` metadata (`tags`, `summary`, `description`, `statusCodes`, `isAuth`).
