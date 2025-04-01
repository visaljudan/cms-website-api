import express from "express";
import {
  deleteUser,
  getUser,
  getUsers,
  updateUser,
} from "../controllers/user.controller.js";
import { authorizeRoleAction, authorizeUpdateUser } from "../utils/verify.js";

const userRouter = express.Router();

userRouter.get("/", getUsers);
userRouter.get("/:id", getUser);
userRouter.patch("/:id", authorizeUpdateUser, updateUser);
userRouter.delete("/:id", authorizeRoleAction("users", "delete"), deleteUser);

export default userRouter;
