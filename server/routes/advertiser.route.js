import express from "express";
import {
  createAdvertiser,
  deleteAdvertiser,
  getAdvertiser,
  getAdvertisers,
  updateAdvertiser,
} from "../controllers/advertiser.controller.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import {
  advertiserIdParamSchema,
  createAdvertiserSchema,
  getAdvertisersSchema,
  updateAdvertiserSchema,
} from "../schemas/advertising.schema.js";
import { authorizeRoleAction } from "../utils/verify.js";

const advertiserRouter = express.Router();

advertiserRouter.post(
  "/",
  ...authorizeRoleAction("advertisers", "create"),
  validateRequest(createAdvertiserSchema),
  createAdvertiser
);
advertiserRouter.get(
  "/",
  ...authorizeRoleAction("advertisers", "read"),
  validateRequest(getAdvertisersSchema),
  getAdvertisers
);
advertiserRouter.get(
  "/:id",
  ...authorizeRoleAction("advertisers", "read"),
  validateRequest(advertiserIdParamSchema),
  getAdvertiser
);
advertiserRouter.patch(
  "/:id",
  ...authorizeRoleAction("advertisers", "update"),
  validateRequest(updateAdvertiserSchema),
  updateAdvertiser
);
advertiserRouter.delete(
  "/:id",
  ...authorizeRoleAction("advertisers", "delete"),
  validateRequest(advertiserIdParamSchema),
  deleteAdvertiser
);

export default advertiserRouter;
