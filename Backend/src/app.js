const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const authRoutes = require("./routes/authRoutes");
const teamRoutes = require("./routes/teamRoutes");

const app = express();

// Middleware

app.use(helmet());

app.use(cors());


app.use(express.json({ limit: "10mb" }));
// Authentication Routes

app.use("/api/v1/auth", authRoutes);
// Tournament Routes

app.use(
  "/api/v1/tournaments",
  require("./routes/tournamentRoutes")
);
app.use("/api/v1/teams", teamRoutes);

app.use(express.urlencoded({ extended: true }));

app.use(morgan("dev"));

// Home Route

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to BatBall Backend",
    version: "1.0.0",
  });
});

// Health Check API

app.get("/api/v1/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "BatBall server is running",
    timestamp: new Date().toISOString(),
  });
});

module.exports = app;
