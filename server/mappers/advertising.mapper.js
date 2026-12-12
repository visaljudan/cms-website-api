export const toAdvertiserDto = (advertiserDoc) => {
  if (!advertiserDoc) return null;
  const doc = advertiserDoc._doc ? advertiserDoc._doc : advertiserDoc;
  return {
    _id: doc._id,
    name: doc.name,
    email: doc.email,
    company: doc.company || "",
    website: doc.website || "",
    phone: doc.phone || "",
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
};

export const toAdPlacementDto = (placementDoc) => {
  if (!placementDoc) return null;
  const doc = placementDoc._doc ? placementDoc._doc : placementDoc;
  return {
    _id: doc._id,
    name: doc.name,
    location: doc.location,
    dimensions: doc.dimensions,
    type: doc.type,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
};

export const toAdDto = (adDoc) => {
  if (!adDoc) return null;
  const doc = adDoc._doc ? adDoc._doc : adDoc;
  return {
    _id: doc._id,
    advertiserId: doc.advertiserId,
    adPlacementId: doc.adPlacementId,
    title: doc.title,
    description: doc.description || "",
    image: doc.image,
    imageFileId: doc.imageFileId || null,
    targetUrl: doc.targetUrl,
    type: doc.type,
    placement: doc.placement,
    status: doc.status,
    startDate: doc.startDate,
    endDate: doc.endDate,
    budget: doc.budget,
    clicks: doc.clicks ?? 0,
    impressions: doc.impressions ?? 0,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
};

export const toPublicAdDto = (adDoc) => {
  if (!adDoc) return null;
  const doc = adDoc._doc ? adDoc._doc : adDoc;
  const advertiserSummary =
    doc.advertiserId && typeof doc.advertiserId === "object"
      ? {
          _id: doc.advertiserId._id,
          name: doc.advertiserId.name,
          company: doc.advertiserId.company || "",
          website: doc.advertiserId.website || "",
        }
      : doc.advertiserId;

  return {
    _id: doc._id,
    advertiserId: advertiserSummary,
    adPlacementId: doc.adPlacementId,
    title: doc.title,
    description: doc.description || "",
    image: doc.image,
    targetUrl: doc.targetUrl,
    type: doc.type,
    placement: doc.placement,
    status: doc.status,
    startDate: doc.startDate,
    endDate: doc.endDate,
  };
};

export const toContactDto = (contactDoc) => {
  if (!contactDoc) return null;
  const doc = contactDoc._doc ? contactDoc._doc : contactDoc;
  return {
    _id: doc._id,
    name: doc.name,
    email: doc.email,
    subject: doc.subject,
    message: doc.message,
    status: doc.status,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
};
