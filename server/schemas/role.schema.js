import { z } from "zod";
import { objectIdSchema, paginationQuerySchema } from "../utils/query.js";

const permissionItemSchema = z.object({
  resource: z.string().trim().min(1, "Permission resource is required."),
  actions: z.array(z.string().trim().min(1)).default([]),
});

export const createRoleSchema = {
  body: z.object({
    name: z.string({ required_error: "Name is required to create a role." }).trim().min(1).max(100),
    description: z.string().trim().max(500).optional().default(""),
    permissions: z.array(permissionItemSchema, {
      required_error: "Permissions array is required to create a role.",
    }),
    status: z.enum(["active", "inactive"]).optional().default("active"),
  }),
};

export const getRolesSchema = {
  query: paginationQuerySchema.extend({
    status: z.enum(["active", "inactive"]).optional(),
  }),
};

export const roleIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const updateRoleSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    name: z.string().trim().min(1).max(100).optional(),
    description: z.string().trim().max(500).optional(),
    permissions: z.array(permissionItemSchema).optional(),
    status: z.enum(["active", "inactive"]).optional(),
  }),
};
