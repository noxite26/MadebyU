require("dotenv").config();
const express = require("express");
const cors = require("cors");
const net = require("net");

const app = express();

// ── Request logger ─────────────────────────────────────────────────────────────
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
  next();
});

// ── CORS ──────────────────────────────────────────────────────────────────────
// Wildcard in dev so any localhost port (3000, 5500, 5173, etc.) works
// Also allow Origin: "null" which browsers send when opening file:// pages
app.use(
  cors({
    origin: function (origin, callback) {
      // Allow requests with no origin (curl, Postman)
      if (!origin) return callback(null, true);
      // Allow file:// pages — browsers send Origin: "null" for these
      if (origin === 'null') return callback(null, true);
      // Allow any localhost or 127.0.0.1 origin (any port)
      if (origin.match(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked: ${origin}`));
    },
    credentials: true,
  }),
);

// ── Body parsing — 50 mb limit to support base64 canvas images ───────────────
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// ── DB connection test on startup ─────────────────────────────────────────────
const db = require("./config/db");
db.query("SELECT 1 AS ok")
  .then(() => console.log("✅ MySQL connected successfully"))
  .catch((err) => console.error("❌ MySQL connection FAILED:", err.message));

// ── Routes ────────────────────────────────────────────────────────────────────
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/designs", require("./routes/designRoutes"));
app.use("/api/cart", require("./routes/cartRoutes"));
app.use("/api/likes", require("./routes/likesRoutes"));
app.use("/api/orders", require("./routes/orderRoutes"));
app.use("/api/community", require("./routes/communityRoutes"));

// ── Health check ──────────────────────────────────────────────────────────────
app.get("/api/health", async (req, res) => {
  try {
    const [rows] = await db.query("SELECT 1 AS db_ok");
    res.json({
      status: "API is running ✅",
      db: rows[0].db_ok === 1 ? "MySQL connected ✅" : "MySQL error ❌",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res
      .status(500)
      .json({ status: "API up but DB error ❌", error: err.message });
  }
});

// ── 404 catch-all ─────────────────────────────────────────────────────────────
app.use((req, res) => {
  console.warn(`[404] ${req.method} ${req.originalUrl}`);
  res
    .status(404)
    .json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
});

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error("[SERVER ERROR]", err);
  res
    .status(500)
    .json({ message: "Internal server error", error: err.message });
});

// ── Smart port binding: auto-release existing process on same port ─────────────
function startServer(port) {
  const server = app.listen(port, () => {
    console.log(`\n🚀 MadebyU API running on http://localhost:${port}`);
    console.log(`   Health: http://localhost:${port}/api/health`);
    console.log(`   Routes: /api/auth  /api/cart  /api/likes  /api/orders\n`);
  });

  server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      console.warn(`⚠️  Port ${port} is in use. Trying port ${port + 1}...`);
      // Try to kill what's on this port via net trick then retry
      const retryPort = port + 1;
      setTimeout(() => startServer(retryPort), 500);
    } else {
      console.error("❌ Server error:", err);
      process.exit(1);
    }
  });
}

const PORT = parseInt(process.env.PORT || "5001", 10);
startServer(PORT);
