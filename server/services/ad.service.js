import { BadRequestError, NotFoundError } from "../core/errors.js";
import { toAdDto, toPublicAdDto } from "../mappers/advertising.mapper.js";
import Ad from "../models/ad.model.js";
import AdPlacement from "../models/adPlacement.model.js";
import AdTracking from "../models/adTracking.model.js";
import Advertiser from "../models/advertiser.model.js";
import { buildPagination, buildSort, escapeRegex } from "../utils/query.js";
import { emitAdEvent } from "../utils/socketioFunctions.js";
import { deleteImageKitFileSafe } from "./media.service.js";

const ALLOWED_SORT_FIELDS = [
  "createdAt",
  "updatedAt",
  "title",
  "startDate",
  "endDate",
  "budget",
  "clicks",
  "impressions",
];

// Fixed typo: "webiste" -> "website"
const ADVERTISER_ADMIN_FIELDS = "name company email phone website";
const ADVERTISER_PUBLIC_FIELDS = "name company website";
const PLACEMENT_FIELDS = "name location type dimensions";

const isAdActiveNow = (ad) => {
  const now = new Date();
  return ad.status === "active" && ad.startDate <= now && ad.endDate >= now;
};

export const createAdRecord = async (payload) => {
  const [advertiserExists, placementExists] = await Promise.all([
    Advertiser.exists({ _id: payload.advertiserId }),
    AdPlacement.exists({ _id: payload.adPlacementId }),
  ]);

  if (!advertiserExists) {
    throw new NotFoundError("Advertiser not found.", "ADVERTISER_NOT_FOUND");
  }
  if (!placementExists) {
    throw new NotFoundError("Ad placement not found.", "AD_PLACEMENT_NOT_FOUND");
  }

  const created = await Ad.create(payload);

  const populated = await Ad.findById(created._id)
    .populate("advertiserId", ADVERTISER_ADMIN_FIELDS)
    .populate("adPlacementId", PLACEMENT_FIELDS)
    .lean();

  const adminDto = toAdDto(populated);
  const publicDto = isAdActiveNow(populated) ? toPublicAdDto(populated) : null;
  emitAdEvent("adCreated", adminDto, publicDto);
  return adminDto;
};

export const listAds = async (queryParams, { canViewAdminFields = false } = {}) => {
  const {
    page,
    limit,
    sort,
    order,
    search,
    advertiserId,
    adPlacementId,
    type,
    placement,
    status,
    activeNow,
    startDate,
    endDate,
  } = queryParams;

  const pagination = buildPagination({ page, limit });
  const sortObj = buildSort({ sort, order, allowedFields: ALLOWED_SORT_FIELDS });
  const filter = {};

  if (advertiserId) filter.advertiserId = advertiserId;
  if (adPlacementId) filter.adPlacementId = adPlacementId;
  if (type) filter.type = type;
  if (placement) filter.placement = placement;

  // Fixed CastError crash: NEVER apply $regex on Number `budget`!
  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ title: safeRegex }, { description: safeRegex }];
  }

  const enforceActiveWindow = !canViewAdminFields || activeNow === "true";

  if (!enforceActiveWindow) {
    if (status) filter.status = status;
    if (startDate) filter.startDate = { $gte: startDate };
    if (endDate) filter.endDate = { $lte: endDate };
  } else {
    const now = new Date();
    filter.status = "active";
    filter.startDate = { $lte: now };
    filter.endDate = { $gte: now };
  }

  const advertiserFields = canViewAdminFields ? ADVERTISER_ADMIN_FIELDS : ADVERTISER_PUBLIC_FIELDS;

  const [ads, total] = await Promise.all([
    Ad.find(filter)
      .populate("advertiserId", advertiserFields)
      .populate("adPlacementId", PLACEMENT_FIELDS)
      .sort(sortObj)
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    Ad.countDocuments(filter),
  ]);

  const mapper = canViewAdminFields ? toAdDto : toPublicAdDto;

  return {
    total,
    page: pagination.page,
    limit: pagination.limit,
    data: ads.map(mapper),
  };
};

export const getAdById = async (id, { canViewAdminFields = false } = {}) => {
  const advertiserFields = canViewAdminFields ? ADVERTISER_ADMIN_FIELDS : ADVERTISER_PUBLIC_FIELDS;
  const query = { _id: id };

  if (!canViewAdminFields) {
    const now = new Date();
    query.status = "active";
    query.startDate = { $lte: now };
    query.endDate = { $gte: now };
  }

  const ad = await Ad.findOne(query)
    .populate("advertiserId", advertiserFields)
    .populate("adPlacementId", PLACEMENT_FIELDS)
    .lean();

  if (!ad) {
    throw new NotFoundError("Ad not found.", "AD_NOT_FOUND");
  }

  return canViewAdminFields ? toAdDto(ad) : toPublicAdDto(ad);
};

export const updateAdById = async (id, payload) => {
  const ad = await Ad.findById(id);
  if (!ad) {
    throw new NotFoundError("Ad not found.", "AD_NOT_FOUND");
  }

  if (payload.advertiserId !== undefined) {
    const advertiserExists = await Advertiser.exists({ _id: payload.advertiserId });
    if (!advertiserExists) {
      throw new NotFoundError("Advertiser not found.", "ADVERTISER_NOT_FOUND");
    }
    ad.advertiserId = payload.advertiserId;
  }

  if (payload.adPlacementId !== undefined) {
    const placementExists = await AdPlacement.exists({ _id: payload.adPlacementId });
    if (!placementExists) {
      throw new NotFoundError("Ad placement not found.", "AD_PLACEMENT_NOT_FOUND");
    }
    ad.adPlacementId = payload.adPlacementId;
  }

  const nextStart = payload.startDate !== undefined ? payload.startDate : ad.startDate;
  const nextEnd = payload.endDate !== undefined ? payload.endDate : ad.endDate;
  if (nextEnd <= nextStart) {
    throw new BadRequestError("endDate must be later than startDate.", "INVALID_DATE_RANGE");
  }

  const previousImage = ad.image;
  const previousImageFileId = ad.imageFileId || null;

  const scalarFields = [
    "title",
    "description",
    "image",
    "imageFileId",
    "targetUrl",
    "type",
    "placement",
    "startDate",
    "endDate",
    "budget",
    "status",
  ];
  for (const field of scalarFields) {
    if (payload[field] !== undefined) {
      ad[field] = payload[field];
    }
  }
  if (
    payload.image !== undefined &&
    payload.image !== previousImage &&
    payload.imageFileId === undefined
  ) {
    ad.imageFileId = null;
  }

  await ad.save();

  if (previousImageFileId && previousImageFileId !== (ad.imageFileId || null)) {
    await deleteImageKitFileSafe(previousImageFileId);
  }

  const populated = await Ad.findById(ad._id)
    .populate("advertiserId", ADVERTISER_ADMIN_FIELDS)
    .populate("adPlacementId", PLACEMENT_FIELDS)
    .lean();

  const adminDto = toAdDto(populated);
  const publicDto = isAdActiveNow(populated) ? toPublicAdDto(populated) : null;
  emitAdEvent("adUpdated", adminDto, publicDto);
  return adminDto;
};

export const deleteAdById = async (id) => {
  const deleted = await Ad.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw new NotFoundError("Ad not found.", "AD_NOT_FOUND");
  }

  await AdTracking.deleteMany({ adId: id });
  if (deleted.imageFileId) {
    await deleteImageKitFileSafe(deleted.imageFileId);
  }
  emitAdEvent("adDeleted", id, id);
};
