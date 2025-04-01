import express from "express";
import {
  createAd,
  getAds,
  getAd,
  updateAd,
  deleteAd,
} from "../controllers/ad.controller.js";
const adRouter = express.Router();

adRouter.post("/", createAd);
adRouter.get("/", getAds);
adRouter.get("/:id", getAd);
adRouter.patch("/:id", updateAd);
adRouter.delete("/:id", deleteAd);

export default adRouter;
