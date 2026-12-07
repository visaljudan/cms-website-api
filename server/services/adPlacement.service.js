import { ConflictError, NotFoundError } from "../core/errors.js";
import { toAdPlacementDto } from "../mappers/advertising.mapper.js";
import Ad from "../models/ad.model.js";
import AdPlacement from "../models/adPlacement.model.js";
import { buildPagination, buildSort, escapeRegex } from "../utils/query.js";
import { emitAdPlacementEvent } from "../utils/socketioFunctions.js";

const ALLOWED_SORT_FIELDS = ["createdAt", "updatedAt", "name", "location", "type"];

export const createAdPlacementRecord = async ({ name, location, dimensions, type }) => {
  const placement = await AdPlacement.create({ name, location, dimensions, type });
  const dto = toAdPlacementDto(placement);
  emitAdPlacementEvent("adPlacementCreated", dto);
  return dto;
};

export const listAdPlacements = async ({ page, limit, sort, order, search, type }) => {
  const pagination = buildPagination({ page, limit });
  const sortObj = buildSort({ sort, order, allowedFields: ALLOWED_SORT_FIELDS });
  const filter = {};

  if (type) filter.type = type;

  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ name: safeRegex }, { location: safeRegex }, { dimensions: safeRegex }];
  }

  const [placements, total] = await Promise.all([
    AdPlacement.find(filter).sort(sortObj).skip(pagination.skip).limit(pagination.limit).lean(),
    AdPlacement.countDocuments(filter),
  ]);

  return {
    total,
    page: pagination.page,
    limit: pagination.limit,
    data: placements.map(toAdPlacementDto),
  };
};

export const getAdPlacementById = async (id) => {
  const placement = await AdPlacement.findById(id).lean();
  if (!placement) {
    throw new NotFoundError("Ad placement not found.", "AD_PLACEMENT_NOT_FOUND");
  }
  return toAdPlacementDto(placement);
};

export const updateAdPlacementById = async (id, { name, location, dimensions, type }) => {
  const placement = await AdPlacement.findById(id);
  if (!placement) {
    throw new NotFoundError("Ad placement not found.", "AD_PLACEMENT_NOT_FOUND");
  }

  if (name !== undefined) placement.name = name;
  if (location !== undefined) placement.location = location;
  if (dimensions !== undefined) placement.dimensions = dimensions;
  if (type !== undefined) placement.type = type;

  await placement.save();
  const dto = toAdPlacementDto(placement);
  emitAdPlacementEvent("adPlacementUpdated", dto);
  return dto;
};

export const deleteAdPlacementById = async (id) => {
  const placement = await AdPlacement.findById(id).lean();
  if (!placement) {
    throw new NotFoundError("Ad placement not found.", "AD_PLACEMENT_NOT_FOUND");
  }

  const hasAds = await Ad.exists({ adPlacementId: id });
  if (hasAds) {
    throw new ConflictError(
      "Cannot delete ad placement while ads still reference it.",
      "AD_PLACEMENT_IN_USE"
    );
  }

  await AdPlacement.findByIdAndDelete(id);
  emitAdPlacementEvent("adPlacementDeleted", id);
};
