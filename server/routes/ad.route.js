import express from "express";
import { createAd, deleteAd, getAd, getAds, updateAd } from "../controllers/ad.controller.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import {
  adIdParamSchema,
  createAdSchema,
  getAdsSchema,
  updateAdSchema,
} from "../schemas/advertising.schema.js";
import { authorizeRoleAction, softAuth } from "../utils/verify.js";

const adRouter = express.Router();

adRouter.post(
  "/",
  ...authorizeRoleAction("ads", "create"),
  validateRequest(createAdSchema),
  createAd
);
adRouter.get("/", softAuth, validateRequest(getAdsSchema), getAds);
adRouter.get("/:id", softAuth, validateRequest(adIdParamSchema), getAd);
adRouter.patch(
  "/:id",
  ...authorizeRoleAction("ads", "update"),
  validateRequest(updateAdSchema),
  updateAd
);
adRouter.delete(
  "/:id",
  ...authorizeRoleAction("ads", "delete"),
  validateRequest(adIdParamSchema),
  deleteAd
);

export default adRouter;
