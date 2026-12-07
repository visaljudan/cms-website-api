import {
  createContactRecord,
  deleteContactById,
  getContactRecordById,
  listContacts,
  updateContactStatusById,
} from "../services/contact.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/response.js";

export const createContact = asyncHandler(async (req, res) => {
  const contact = await createContactRecord(req.body);
  return sendSuccess(res, 201, "Contact request submitted successfully.", contact);
});

export const getContacts = asyncHandler(async (req, res) => {
  const result = await listContacts(req.query);
  return sendSuccess(res, 200, "Contacts fetched successfully", result);
});

export const getContactById = asyncHandler(async (req, res) => {
  const contact = await getContactRecordById(req.params.id);
  return sendSuccess(res, 200, "Contact fetched successfully.", contact);
});

export const updateContactStatus = asyncHandler(async (req, res) => {
  const contact = await updateContactStatusById(req.params.id, req.body);
  return sendSuccess(res, 200, "Contact status updated successfully.", contact);
});

export const deleteContact = asyncHandler(async (req, res) => {
  await deleteContactById(req.params.id);
  return sendSuccess(res, 200, "Contact request deleted successfully.");
});
