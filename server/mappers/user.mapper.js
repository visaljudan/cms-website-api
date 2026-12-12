export const toUserDto = (userDoc) => {
  if (!userDoc) return null;
  const doc = userDoc._doc ? userDoc._doc : userDoc;
  return {
    _id: doc._id,
    name: doc.name,
    username: doc.username,
    email: doc.email,
    avatar: doc.avatar,
    avatarFileId: doc.avatarFileId || null,
    cover: doc.cover || "",
    bio: doc.bio || "",
    totalArticle: doc.totalArticle ?? 0,
    roleId: doc.roleId,
    status: doc.status,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
};

export const toPublicUserDto = (userDoc) => {
  if (!userDoc) return null;
  const doc = userDoc._doc ? userDoc._doc : userDoc;
  const roleSummary =
    doc.roleId && typeof doc.roleId === "object"
      ? { _id: doc.roleId._id, name: doc.roleId.name, slug: doc.roleId.slug }
      : undefined;

  return {
    _id: doc._id,
    name: doc.name,
    username: doc.username,
    avatar: doc.avatar,
    cover: doc.cover || "",
    bio: doc.bio || "",
    totalArticle: doc.totalArticle ?? 0,
    ...(roleSummary ? { roleId: roleSummary } : {}),
    createdAt: doc.createdAt,
  };
};

export const toRoleDto = (roleDoc) => {
  if (!roleDoc) return null;
  const doc = roleDoc._doc ? roleDoc._doc : roleDoc;
  return {
    _id: doc._id,
    name: doc.name,
    slug: doc.slug,
    description: doc.description || "",
    permissions: doc.permissions || [],
    isSystem: Boolean(doc.isSystem),
    status: doc.status,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
};
