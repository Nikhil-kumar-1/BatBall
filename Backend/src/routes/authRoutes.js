const express = require("express");

const router = express.Router();

// ========================================
// Authentication Controllers
// ========================================

const {
  syncUser,
  getMyProfile,
  updateMyProfile,
} = require("../controllers/authController");

// ========================================
// Profile Photo Controllers
// ========================================

const {
  updateProfilePhoto,
  removeProfilePhoto,
} = require("../controllers/profilePhotoController");

// ========================================
// Authentication Middleware
// ========================================

const {
  protect,
  requireVerifiedEmail,
} = require("../middlewares/authMiddleware");

// ========================================
// Upload Middleware
// ========================================

const { uploadProfilePhoto } = require("../middlewares/uploadMiddleware");

// ========================================
// Register / Sync Firebase User
// ========================================

router.post("/sync", protect, requireVerifiedEmail, syncUser);

// ========================================
// Get Logged-in User Profile
// ========================================

router.get("/me", protect, requireVerifiedEmail, getMyProfile);

// ========================================
// Update Profile Details
// ========================================

router.patch("/profile", protect, requireVerifiedEmail, updateMyProfile);

// ========================================
// Upload / Replace Profile Photo
// ========================================

router.post(
  "/profile/photo",
  protect,
  requireVerifiedEmail,
  uploadProfilePhoto,
  updateProfilePhoto,
);

// ========================================
// Remove Profile Photo
// ========================================

router.delete(
  "/profile/photo",
  protect,
  requireVerifiedEmail,
  removeProfilePhoto,
);

// ========================================
// Export Router
// ========================================

module.exports = router;
