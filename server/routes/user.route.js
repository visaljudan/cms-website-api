import express from "express";
import {
  deleteUser,
  getUser,
  getUsers,
  updateUser,
} from "../controllers/user.controller.js";
import { auth } from "../utils/verify.js";

const userRouter = express.Router();

userRouter.get("/", getUsers);
userRouter.get("/:id", getUser);
userRouter.patch("/:id", auth, updateUser);
userRouter.delete("/:id", auth, deleteUser);

export default userRouter;
