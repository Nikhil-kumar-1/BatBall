const firebaseAuth = require("../config/firebase");

// Verify Firebase ID Token
const protect = async (req, res, next) => {
  try {
    const authorization = req.headers.authorization;

    if (!authorization || !authorization.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Please login to continue.",
      });
    }

    const token = authorization.slice(7).trim();

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication token is required.",
      });
    }

    const decodedToken = await firebaseAuth.verifyIdToken(token, true);

    req.firebaseUser = {
      uid: decodedToken.uid,
      email: decodedToken.email,
      name: decodedToken.name || "",
      emailVerified: decodedToken.email_verified === true,
      profileImage: decodedToken.picture || "",
    };

    next();
  } catch (error) {
    console.error("Authentication Error:", {
      code: error.code,
      message: error.message,
      name: error.name,
    });

    return res.status(401).json({
      success: false,
      message: "Invalid or expired session. Please login again.",
    });
  }
};

// Check Email Verification
const requireVerifiedEmail = (req, res, next) => {
  if (!req.firebaseUser?.emailVerified) {
    return res.status(403).json({
      success: false,
      message: "Please verify your email address.",
    });
  }

  next();
};

module.exports = {
  protect,
  requireVerifiedEmail,
};
