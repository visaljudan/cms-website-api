import express from "express";
import {
  createRole,
  getRoles,
  getRole,
  updateRole,
  deleteRole,
} from "../controllers/role.controller.js";
import { authorizeRoleAction } from "../utils/verify.js";

const roleRouter = express.Router();

roleRouter.post("/", authorizeRoleAction("roles", "create"), createRole);
roleRouter.get("/", authorizeRoleAction("roles", "read"), getRoles);
roleRouter.get("/:id", authorizeRoleAction("roles", "read"), getRole);
roleRouter.patch("/:id", authorizeRoleAction("roles", "update"), updateRole);
roleRouter.delete("/:id", authorizeRoleAction("roles", "delete"), deleteRole);

export default roleRouter;
//Done
