const jwt = require("jsonwebtoken");
const crypto = require("crypto");

// Check JWT Configuration

const validateSecrets = () => {
  const accessSecret = process.env.JWT_ACCESS_SECRET;
  const refreshSecret = process.env.JWT_REFRESH_SECRET;

  if (!accessSecret || !refreshSecret) {
    throw new Error("JWT secrets are missing");
  }

  if (accessSecret.length < 64 || refreshSecret.length < 64) {
    throw new Error("JWT secrets are too short");
  }

  if (accessSecret === refreshSecret) {
    throw new Error("JWT secrets must be different");
  }
};

// Generate Access Token

const generateAccessToken = (userId) => {
  validateSecrets();

  return jwt.sign(
    {
      sub: userId.toString(),
      type: "access",
    },
    process.env.JWT_ACCESS_SECRET,
    {
      expiresIn: process.env.JWT_ACCESS_EXPIRES || "15m",

      algorithm: "HS256",
      issuer: "batball-api",
      audience: "batball-app",
      jwtid: crypto.randomUUID(),
    },
  );
};

// Generate Refresh Token

const generateRefreshToken = (userId) => {
  validateSecrets();

  return jwt.sign(
    {
      sub: userId.toString(),
      type: "refresh",
    },
    process.env.JWT_REFRESH_SECRET,
    {
      expiresIn: process.env.JWT_REFRESH_EXPIRES || "30d",

      algorithm: "HS256",
      issuer: "batball-api",
      audience: "batball-app",
      jwtid: crypto.randomUUID(),
    },
  );
};

// Generate Both Tokens

const generateTokens = (userId) => {
  return {
    accessToken: generateAccessToken(userId),
    refreshToken: generateRefreshToken(userId),
  };
};

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  generateTokens,
  validateSecrets,
};
