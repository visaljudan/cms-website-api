import express from "express";
import { authorizeRoleAction } from "../utils/verify.js";
import {
  createContact,
  deleteContact,
  getContactById,
  getContacts,
  updateContactStatus,
} from "../controllers/contact.controller.js";

const contactRouter = express.Router();

contactRouter.post("/", createContact);
contactRouter.get("/", getContacts);
contactRouter.get("/:id", getContactById);
contactRouter.patch("/:id", updateContactStatus);
contactRouter.delete("/:id", deleteContact);

export default contactRouter;
