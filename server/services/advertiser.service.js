import { ConflictError, NotFoundError } from "../core/errors.js";
import { toAdvertiserDto } from "../mappers/advertising.mapper.js";
import Ad from "../models/ad.model.js";
import Advertiser from "../models/advertiser.model.js";
import { buildPagination, buildSort, escapeRegex } from "../utils/query.js";
import { emitAdvertiserEvent } from "../utils/socketioFunctions.js";

const ALLOWED_SORT_FIELDS = ["createdAt", "updatedAt", "name", "company", "email"];

export const createAdvertiserRecord = async ({ name, email, company, website, phone }) => {
  const existingEmail = await Advertiser.exists({ email });
  if (existingEmail) {
    throw new ConflictError("Email already exists.", "ADVERTISER_EMAIL_EXISTS");
  }

  const advertiser = await Advertiser.create({ name, email, company, website, phone });
  const dto = toAdvertiserDto(advertiser);
  emitAdvertiserEvent("advertiserCreated", dto);
  return dto;
};

export const listAdvertisers = async ({ page, limit, sort, order, search }) => {
  const pagination = buildPagination({ page, limit });
  const sortObj = buildSort({ sort, order, allowedFields: ALLOWED_SORT_FIELDS });
  const filter = {};

  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), "i");
    filter.$or = [
      { name: safeRegex },
      { company: safeRegex },
      { email: safeRegex },
      { website: safeRegex },
      { phone: safeRegex },
    ];
  }

  const [advertisers, total] = await Promise.all([
    Advertiser.find(filter).sort(sortObj).skip(pagination.skip).limit(pagination.limit).lean(),
    Advertiser.countDocuments(filter),
  ]);

  return {
    total,
    page: pagination.page,
    limit: pagination.limit,
    data: advertisers.map(toAdvertiserDto),
  };
};

export const getAdvertiserById = async (id) => {
  const advertiser = await Advertiser.findById(id).lean();
  if (!advertiser) {
    throw new NotFoundError("Advertiser not found.", "ADVERTISER_NOT_FOUND");
  }
  return toAdvertiserDto(advertiser);
};

export const updateAdvertiserById = async (id, { name, email, company, website, phone }) => {
  const advertiser = await Advertiser.findById(id);
  if (!advertiser) {
    throw new NotFoundError("Advertiser not found.", "ADVERTISER_NOT_FOUND");
  }

  if (email !== undefined && email !== advertiser.email) {
    const existingEmail = await Advertiser.exists({ email, _id: { $ne: id } });
    if (existingEmail) {
      throw new ConflictError("Email already exists.", "ADVERTISER_EMAIL_EXISTS");
    }
    advertiser.email = email;
  }

  if (name !== undefined) advertiser.name = name;
  if (company !== undefined) advertiser.company = company;
  if (website !== undefined) advertiser.website = website;
  if (phone !== undefined) advertiser.phone = phone;

  await advertiser.save();
  const dto = toAdvertiserDto(advertiser);
  emitAdvertiserEvent("advertiserUpdated", dto);
  return dto;
};

export const deleteAdvertiserById = async (id) => {
  const advertiser = await Advertiser.findById(id).lean();
  if (!advertiser) {
    throw new NotFoundError("Advertiser not found.", "ADVERTISER_NOT_FOUND");
  }

  const hasAds = await Ad.exists({ advertiserId: id });
  if (hasAds) {
    throw new ConflictError(
      "Cannot delete advertiser while ads still reference them.",
      "ADVERTISER_IN_USE"
    );
  }

  await Advertiser.findByIdAndDelete(id);
  emitAdvertiserEvent("advertiserDeleted", id);
};
