---
name: create-module
description: >-
  Scaffolds a complete, production-ready REST API domain module in base-restful-api
  (model, indexes, Zod schemas, DTO mapper, BaseService with searchableFields, controller,
  buildRoutes with RBAC/Swagger, router mounting, SDK methods, and Jest tests).
  Use this skill whenever the user asks to create, add, or scaffold a new API module,
  resource, or CRUD domain in this codebase.
---

# Create a New Domain Module

Follow these exact steps to create a new module (referred to below as `<domain>`, e.g., `product`, `order`, `invoice`) matching `base-restful-api` architecture.

## Reference Modules

Before writing code, inspect one of these existing modules as a template:

- Standard admin CRUD: `src/modules/role/`
- Custom keyed resource with Redis caching & public/admin split: `src/modules/system-setting/`
- File/upload handling: `src/modules/asset/`

## Step-by-Step Procedure

### 1. Create the Mongoose Model (`src/modules/<domain>/<domain>.model.ts`)

- Extend `Document, IBaseAudit` and spread `...auditSchema` from `../../core/base.model`.
- Add explicit indexes for foreign keys, filters (`isDeleted`, `status`, `createdAt: -1`), and searchable fields (`text` index).

### 2. Create Zod Schemas & DTO Types (`src/modules/<domain>/<domain>.schema.ts`)

- Define input schemas (`validateCreate<Domain>`, `validateUpdate<Domain>`, optional param/query schemas).
- Define response schema (`validate<Domain>Response`) and export inferred DTO types (`Create<Domain>Dto`, `<Domain>ResponseDto`).

### 3. Create the DTO Mapper (`src/modules/<domain>/<domain>.mapper.ts`)

- Export `to<Domain>Response(doc: I<Domain>): <Domain>ResponseDto`.
- Convert `_id` to `id: doc._id.toString()` and explicitly pick only safe public fields.

### 4. Create the Service (`src/modules/<domain>/<domain>.service.ts`)

- Extend `BaseService<I<Domain>>`.
- Pass `cachePrefix` and explicit `searchableFields` to `super(Model, "<domain>", ["field1", "field2"])`.
- If adding custom Redis cache methods, guard all calls with `isRedisReady(redisClient)` from `../../utils/redis.util` and invalidate cache on writes.
- Export singleton `export const <domain>Service = new <Domain>Service();`.

### 5. Create the Controller (`src/modules/<domain>/<domain>.controller.ts`)

- For standard CRUD, extend `BaseController<I<Domain>, <Domain>ResponseDto>` passing `(<domain>Service, "<Domain>", to<Domain>Response)`.
- For custom endpoints, use arrow-function handlers (`async (req, res, next)`) that extract `actorId = req.user?.id || req.user?._id`, call the service, and respond via `sendSuccess(...)`, forwarding errors to `next(error)`.

### 6. Define Routes & Swagger Specs (`src/modules/<domain>/<domain>.route.ts`)

- Build `RouteConfig[]` using `buildRoutes(routes, "/admin/<domains>")` (for admin routes) or `buildRoutes(routes, "/<domains>")` (for user/public routes).
- Attach `schema`, `paramsSchema`, `querySchema`, `responseSchema`, `permissions` (e.g., `["manage_<domains>"]` or `["<domains>.read"]`), and `swagger` metadata (`tags`, `summary`, `description`, `example`, `isAuth`, `statusCodes`).
- Remember: `buildRoutes` auto-registers every string in `permissions` into `permissionRegistry`, which `syncPermissions()` seeds into MongoDB and grants to the Admin role automatically.

### 7. Wire Router, Swagger Tag & TypeScript SDK

1. Mount the router in `src/routes/index.ts` (under `adminRouter` for `/admin/<domains>` or `router` for `/<domains>`).
2. Add the matching Swagger tag entry to `swaggerDocument.tags` in `src/utils/swagger.util.ts`.
3. Add typed client methods in `src/utils/sdk-generator.util.ts` (and expose under `this.admin` if it is an administrative resource).

### 8. Write Integration & Unit Tests (`tests/<domain>.test.ts`)

- Test unauthenticated (`401`) and unauthorized (`403`) access.
- Test invalid input validation (`400`).
- Test full CRUD lifecycle (create, paginated list + search, get by ID, update, delete) and assert DB state.

### 9. Regenerate Artifacts & Verify Everything

Run all commands and confirm zero errors:

```bash
npm run build:swagger
npm run export:all
npm run format
npm run format:check
npm run lint
npm run build
npm test
```
