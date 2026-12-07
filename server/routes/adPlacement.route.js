import express from "express";
import {
  createAdPlacement,
  deleteAdPlacement,
  getAdPlacement,
  getAdPlacements,
  updateAdPlacement,
} from "../controllers/adPlacement.controller.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import {
  adPlacementIdParamSchema,
  createAdPlacementSchema,
  getAdPlacementsSchema,
  updateAdPlacementSchema,
} from "../schemas/advertising.schema.js";
import { authorizeRoleAction } from "../utils/verify.js";

const adPlacementRouter = express.Router();

adPlacementRouter.post(
  "/",
  ...authorizeRoleAction("adPlacements", "create"),
  validateRequest(createAdPlacementSchema),
  createAdPlacement
);
adPlacementRouter.get("/", validateRequest(getAdPlacementsSchema), getAdPlacements);
adPlacementRouter.get("/:id", validateRequest(adPlacementIdParamSchema), getAdPlacement);
adPlacementRouter.patch(
  "/:id",
  ...authorizeRoleAction("adPlacements", "update"),
  validateRequest(updateAdPlacementSchema),
  updateAdPlacement
);
adPlacementRouter.delete(
  "/:id",
  ...authorizeRoleAction("adPlacements", "delete"),
  validateRequest(adPlacementIdParamSchema),
  deleteAdPlacement
);

export default adPlacementRouter;
