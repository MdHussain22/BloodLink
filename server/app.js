import "dotenv/config";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { pool } from "./config/db.js";
import authRoutes from "./routes/auth.js";
import donorRoutes from "./routes/donors.js";
import requestRoutes from "./routes/requests.js";
import notificationRoutes from "./routes/notifications.js";

const app = express();

app.set("trust proxy", 1); // Render reverse proxy
app.disable("x-powered-by");
app.use(helmet());
if ((process.env.JWT_SECRET || "").length < 32)
  throw Error("Set JWT_SECRET (32+ characters)");
app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT id FROM users LIMIT 0");
    res.json({ status: "ok", app: "BloodLink" });
  } catch {
    res.status(503).json({ status: "unavailable" });
  }
});
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.use(express.json({ limit: "32kb" }));
const limit = (count) =>
  rateLimit({
    windowMs: 900000,
    limit: count,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many attempts. Try again in 15 minutes." },
  });
app.use("/api", limit(300));
app.use(["/api/auth/register", "/api/auth/login"], limit(20));
app.use("/api/auth", authRoutes);
app.use("/api/donors", donorRoutes);
app.use("/api/requests", requestRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api", (req, res) =>
  res.status(404).json({ message: "Unknown endpoint" }),
);
app.use(express.static("dist"));
app.use((err, req, res, next) => {
  if (err.code === "23505")
    return res
      .status(409)
      .json({ message: "An account with that email already exists." });
  if (err.code === "22P02" || err.status === 400 || err.status === 413)
    return res.status(400).json({ message: "Invalid input." });
  console.error("API error", err.code);
  res
    .status(500)
    .json({ message: "Unable to complete your request. Please try again." });
});
export default app;
