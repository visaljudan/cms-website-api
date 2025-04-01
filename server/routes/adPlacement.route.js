import express from "express";
import {
  createAdPlacement,
  deleteAdPlacement,
  getAdPlacement,
  getAdPlacements,
  updateAdPlacement,
} from "../controllers/adPlacement.controller.js";

const adPlacementRouter = express.Router();

adPlacementRouter.post("/", createAdPlacement);
adPlacementRouter.get("/", getAdPlacements);
adPlacementRouter.get("/:id", getAdPlacement);
adPlacementRouter.patch("/:id", updateAdPlacement);
adPlacementRouter.delete("/:id", deleteAdPlacement);

export default adPlacementRouter;
