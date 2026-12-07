import express from "express";
import {
  createContact,
  deleteContact,
  getContactById,
  getContacts,
  updateContactStatus,
} from "../controllers/contact.controller.js";
import { contactLimiter } from "../middlewares/rateLimit.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import {
  contactIdParamSchema,
  createContactSchema,
  getContactsSchema,
  updateContactStatusSchema,
} from "../schemas/advertising.schema.js";
import { authorizeRoleAction } from "../utils/verify.js";

const contactRouter = express.Router();

contactRouter.post("/", contactLimiter, validateRequest(createContactSchema), createContact);
contactRouter.get(
  "/",
  ...authorizeRoleAction("contacts", "read"),
  validateRequest(getContactsSchema),
  getContacts
);
contactRouter.get(
  "/:id",
  ...authorizeRoleAction("contacts", "read"),
  validateRequest(contactIdParamSchema),
  getContactById
);
contactRouter.patch(
  "/:id",
  ...authorizeRoleAction("contacts", "update"),
  validateRequest(updateContactStatusSchema),
  updateContactStatus
);
contactRouter.delete(
  "/:id",
  ...authorizeRoleAction("contacts", "delete"),
  validateRequest(contactIdParamSchema),
  deleteContact
);

export default contactRouter;
