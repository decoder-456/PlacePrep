import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createServer } from "http";
import { Server as SocketIO } from "socket.io";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import passport from "passport";
import connectDB from "./config/db.js";
import configurePassport from "./config/passport.js";
import { globalLimiter } from "./middleware/rateLimiter.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { initSocket } from "./socket/socket.js";

// Routes
import authRoutes from "./routes/auth.routes.js";
import profileRoutes from "./routes/profile.routes.js";
import experienceRoutes from "./routes/experience.routes.js";
import cpRoutes from "./routes/cp.routes.js";
import chatRoutes from "./routes/chat.routes.js";
import ragRoutes from "./routes/rag.routes.js";
import resumeAgentRoutes from "./routes/resumeAgent.routes.js";
import problemsRoutes from "./routes/problems.routes.js";

const app = express();
const httpServer = createServer(app);

// Trust Render's reverse proxy (needed for rate limiting & HTTPS OAuth redirects)
app.set("trust proxy", 1);

// Build allowed CORS origins (supports comma-separated CLIENT_URL values)
const allowedOrigins = [
  "http://localhost:5173",
  ...(process.env.CLIENT_URL || "")
    .split(",")
    .map((url) => url.trim().replace(/\/+$/, ""))
    .filter(Boolean),
];

const corsOriginValidator = (origin, callback) => {
  // Allow non-browser requests (health checks, cron pings, Postman) or whitelisted origins
  if (!origin || allowedOrigins.includes(origin.replace(/\/+$/, ""))) {
    return callback(null, true);
  }
  return callback(new Error(`CORS blocked for origin: ${origin}`));
};

// Socket.IO setup
const io = new SocketIO(httpServer, {
  cors: {
    origin: corsOriginValidator,
    methods: ["GET", "POST"],
    credentials: true,
  },
  pingTimeout: 60000,
  pingInterval: 25000,
});

// Security middleware
app.use(
  helmet({
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "https:"],
        frameSrc: ["'self'", "https://res.cloudinary.com"],
      },
    },
  }),
);

// CORS
app.use(
  cors({
    origin: corsOriginValidator,
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

// Body parsing
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Logging
if (process.env.NODE_ENV !== "test") {
  app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));
}

// Health checks (mounted BEFORE rate limiter so warm-up pings never get 429'd)
const healthHandler = (_req, res) =>
  res.status(200).json({
    status: "ok",
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    env: process.env.NODE_ENV || "development",
  });

app.get("/health", healthHandler);
app.get("/api/health", healthHandler);

// Rate limiting
app.use("/api", globalLimiter);

// Passport
configurePassport();
app.use(passport.initialize());

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/profiles", profileRoutes);
app.use("/api/experiences", experienceRoutes);
app.use("/api/cp", cpRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/rag", ragRoutes);
app.use("/api/resume/agent", resumeAgentRoutes);
app.use("/api/problems", problemsRoutes);

// Catch-all API 404 handler
app.all("/api/*", (req, res) => {
  res.status(404).json({
    success: false,
    message: `API Route ${req.method} ${req.originalUrl} not found`,
  });
});

// Serve frontend build only if ../client/dist exists locally
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDistPath = path.join(__dirname, "../client/dist");

if (process.env.NODE_ENV === "production" && fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get("*", (_req, res) => {
    res.sendFile(path.resolve(clientDistPath, "index.html"));
  });
} else {
  app.get("/", (_req, res) => {
    res.json({ status: "ok", service: "PlacePrep API" });
  });
  app.all("*", (req, res) => {
    res.status(404).json({
      success: false,
      message: `Route ${req.method} ${req.originalUrl} not found`,
    });
  });
}

// Global error handler
app.use(errorHandler);

// Initialize Socket.IO
initSocket(io);

// Startup
const PORT = parseInt(process.env.PORT || "5000", 10);

const startServer = async () => {
  try {
    await connectDB();
    console.log("[Server] Database connections established");

    if (process.env.NODE_ENV !== "test") {
      import("./jobs/syncProfiles.js");
    }

    httpServer.listen(PORT, "0.0.0.0", () => {
      console.log(
        `[Server] Running on port ${PORT} in ${process.env.NODE_ENV || "development"} mode`,
      );
      console.log(`[Server] API: http://localhost:${PORT}/api`);
      console.log(`[Server] Health: http://localhost:${PORT}/api/health`);
    });
  } catch (err) {
    console.error("[Server] Fatal startup error:", err);
    process.exit(1);
  }
};

// Graceful shutdown
const shutdown = async (signal) => {
  console.log(`\n[Server] ${signal} received — graceful shutdown`);
  httpServer.close(() => {
    console.log("[Server] HTTP server closed");
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000);
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("unhandledRejection", (err) => {
  console.error("[Server] Unhandled rejection:", err);
  if (err && err.message && err.message.includes("GoogleGenerativeAI Error")) {
    console.warn(
      "[Server] Ignored GoogleGenerativeAI unhandled rejection to prevent crash.",
    );
    return;
  }
  process.exit(1);
});

startServer();

export { app, httpServer, io };
