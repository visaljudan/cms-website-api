import express from "express";
import {
  createAdvertiser,
  getAdvertisers,
  getAdvertiser,
  updateAdvertiser,
  deleteAdvertiser,
} from "../controllers/advertiser.controller.js";

const advertiserRouter = express.Router();

// 🏆 Advertiser Routes
advertiserRouter.post("/", createAdvertiser);
advertiserRouter.get("/", getAdvertisers);
advertiserRouter.get("/:id", getAdvertiser);
advertiserRouter.patch("/:id", updateAdvertiser);
advertiserRouter.delete("/:id", deleteAdvertiser);

export default advertiserRouter;
