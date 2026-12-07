import { NotFoundError } from "../core/errors.js";
import { toContactDto } from "../mappers/advertising.mapper.js";
import Contact from "../models/contact.model.js";
import { buildPagination, buildSort, escapeRegex } from "../utils/query.js";
import { emitContactEvent } from "../utils/socketioFunctions.js";

const ALLOWED_SORT_FIELDS = ["createdAt", "updatedAt", "status", "name", "email"];

export const createContactRecord = async ({ name, email, subject, message }) => {
  const contact = await Contact.create({ name, email, subject, message });
  const dto = toContactDto(contact);
  emitContactEvent("contactCreated", dto);
  return dto;
};

export const listContacts = async ({ page, limit, sort, order, search, status }) => {
  const pagination = buildPagination({ page, limit });
  const sortObj = buildSort({ sort, order, allowedFields: ALLOWED_SORT_FIELDS });
  const filter = {};

  if (status) filter.status = status;

  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), "i");
    filter.$or = [
      { name: safeRegex },
      { email: safeRegex },
      { subject: safeRegex },
      { message: safeRegex },
    ];
  }

  const [contacts, total] = await Promise.all([
    Contact.find(filter).sort(sortObj).skip(pagination.skip).limit(pagination.limit).lean(),
    Contact.countDocuments(filter),
  ]);

  return {
    total,
    page: pagination.page,
    limit: pagination.limit,
    data: contacts.map(toContactDto),
  };
};

export const getContactRecordById = async (id) => {
  const contact = await Contact.findById(id).lean();
  if (!contact) {
    throw new NotFoundError("Contact not found.", "CONTACT_NOT_FOUND");
  }
  return toContactDto(contact);
};

export const updateContactStatusById = async (id, { status }) => {
  const contact = await Contact.findById(id);
  if (!contact) {
    throw new NotFoundError("Contact not found.", "CONTACT_NOT_FOUND");
  }

  contact.status = status;
  await contact.save();

  const dto = toContactDto(contact);
  emitContactEvent("contactUpdated", dto);
  return dto;
};

export const deleteContactById = async (id) => {
  const deleted = await Contact.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw new NotFoundError("Contact request not found.", "CONTACT_NOT_FOUND");
  }

  emitContactEvent("contactDeleted", id);
};
