import express from "express";
import {
  trackAdEvent,
  getAdStats,
} from "../controllers/adTracking.controller.js";

const adTrackingRouter = express.Router();

adTrackingRouter.post("/track-ad", trackAdEvent);
adTrackingRouter.get("/ads/:id/stats", getAdStats);

export default adTrackingRouter;
