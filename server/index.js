import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import path from "path";
import { fileURLToPath } from "url";
import { createServer } from "http";
import { Server } from "socket.io";
import { sendError, sendSuccess } from "./utils/response.js";

import swaggerRouter from "./utils/swagger.js";
import roleRouter from "./routes/role.route.js";
import authRouter from "./routes/auth.route.js";
import userRouter from "./routes/user.route.js";
import categoryRouter from "./routes/category.route.js";
import articleRouter from "./routes/article.route.js";
import commentRouter from "./routes/comment.route.js";
import advertiserRouter from "./routes/advertiser.route.js";
import adRouter from "./routes/ad.route.js";
import adTrackingRouter from "./routes/adTracking.route.js";
import articleTrackingRouter from "./routes/articleTracking.route.js";
import saveRouter from "./routes/save.route.js";
import adPlacementRouter from "./routes/adPlacement.route.js";
import likeCommentRouter from "./routes/likeComment.route.js";
import contactRouter from "./routes/contact.route.js";

dotenv.config();
const app = express();
const port = process.env.PORT || 5000;
const mongo = process.env.MONGO;

const httpServer = createServer(app);
// const origin = "https://cms-website-2025.vercel.app";
const origin = "http://localhost:5173";
export const io = new Server(httpServer, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true,
  },
});

// Middleware
app.use(morgan("dev"));
app.use(cookieParser());
app.use(cors());
app.use(express.json());

mongoose
  .connect(mongo)
  .then(() => {
    console.log("Connected to Mongo DB!");
  })
  .catch((err) => {
    console.log(err);
  });

// Route for rendering the index view
const __dirname = path.dirname(fileURLToPath(import.meta.url));
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.get("/", (req, res) => {
  res.render("homepage", { message: "Welcome to VD Menu Managements API" });
});

// Use Swagger documentation router
app.use("/", swaggerRouter);

// Route Middleware
app.use("/api/v1/roles", roleRouter);
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/users", userRouter);
app.use("/api/v1/categories", categoryRouter);
app.use("/api/v1/articles", articleRouter);
app.use("/api/v1/comments", commentRouter);
app.use("/api/v1/advertisers", advertiserRouter);
app.use("/api/v1/ads", adRouter);
app.use("/api/v1/ads", adTrackingRouter);
app.use("/api/v1/articles", articleTrackingRouter);
app.use("/api/v1/saves", saveRouter);
app.use("/api/v1/ad-placements", adPlacementRouter);
app.use("/api/v1/like-comments", likeCommentRouter);
app.use("/api/v1/contacts", contactRouter);

app.get("/socket-io", (req, res) => {
  sendSuccess(res, 200, "Socket.IO Server is running");
});

io.on("connection", (socket) => {
  console.log("socket connected");
  socket.on("disconnect", () => {
    console.log("socket disconnected");
  });

  socket.on("message", (msg) => {
    console.log("message: " + msg);
    io.emit("message", msg);
  });
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  sendError(res, 500, "An unexpected error occurred", err);
});

httpServer.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
