import express from "express";
import {
  createRole,
  deleteRole,
  getRole,
  getRoles,
  updateRole,
} from "../controllers/role.controller.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import {
  createRoleSchema,
  getRolesSchema,
  roleIdParamSchema,
  updateRoleSchema,
} from "../schemas/role.schema.js";
import { authorizeRoleAction } from "../utils/verify.js";

const roleRouter = express.Router();

roleRouter.post(
  "/",
  ...authorizeRoleAction("roles", "create"),
  validateRequest(createRoleSchema),
  createRole
);
roleRouter.get(
  "/",
  ...authorizeRoleAction("roles", "read"),
  validateRequest(getRolesSchema),
  getRoles
);
roleRouter.get(
  "/:id",
  ...authorizeRoleAction("roles", "read"),
  validateRequest(roleIdParamSchema),
  getRole
);
roleRouter.patch(
  "/:id",
  ...authorizeRoleAction("roles", "update"),
  validateRequest(updateRoleSchema),
  updateRole
);
roleRouter.delete(
  "/:id",
  ...authorizeRoleAction("roles", "delete"),
  validateRequest(roleIdParamSchema),
  deleteRole
);

export default roleRouter;
