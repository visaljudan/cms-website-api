import express from "express";
import {
  createUser,
  deleteUser,
  getUser,
  getUsers,
  updateUser,
} from "../controllers/user.controller.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import {
  createUserSchema,
  getUsersSchema,
  updateUserSchema,
  userIdParamSchema,
} from "../schemas/user.schema.js";
import { authorizeRoleAction, authorizeUpdateUser, softAuth } from "../utils/verify.js";

const userRouter = express.Router();

userRouter.post(
  "/",
  ...authorizeRoleAction("users", "create"),
  validateRequest(createUserSchema),
  createUser
);
userRouter.get("/", softAuth, validateRequest(getUsersSchema), getUsers);
userRouter.get("/:id", softAuth, validateRequest(userIdParamSchema), getUser);
userRouter.patch("/:id", ...authorizeUpdateUser, validateRequest(updateUserSchema), updateUser);
userRouter.delete(
  "/:id",
  ...authorizeRoleAction("users", "delete"),
  validateRequest(userIdParamSchema),
  deleteUser
);

export default userRouter;
