const mongoose = require("mongoose");
const crypto = require("crypto");

// ========================================
// Generate Unique Cricket ID
// ========================================

const generateCricketId = () => {
  const year = new Date().getFullYear();

  const randomId = crypto.randomBytes(6).toString("hex").toUpperCase();

  return `BB-${year}-${randomId}`;
};

// ========================================
// User Schema
// ========================================

const userSchema = new mongoose.Schema(
  {
    // Firebase Authentication

    firebaseUid: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      maxlength: 128,
      select: false,
    },

    // Cricket Identity

    cricketId: {
      type: String,
      unique: true,
      immutable: true,
      required: true,
      default: generateCricketId,
    },

    // Basic Information

    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 60,
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
      select: false,
    },

    phone: {
      type: String,
      trim: true,
      match: [/^[6-9]\d{9}$/, "Invalid mobile number"],
      select: false,

      set: (value) => {
        if (value == null || String(value).trim() === "") {
          return undefined;
        }

        return String(value).trim();
      },
    },

    profileImage: {
      type: String,
      default: "",
      trim: true,
    },

    profileImagePublicId: {
      type: String,
      default: "",
      select: false,
    },

    dateOfBirth: {
      type: Date,
      select: false,
    },

    // ========================================
    // Location Details
    // ========================================

    location: {
      state: {
        type: String,
        trim: true,
        maxlength: 80,
      },

      district: {
        type: String,
        trim: true,
        maxlength: 80,
      },

      village: {
        type: String,
        trim: true,
        maxlength: 100,
      },

      city: {
        type: String,
        trim: true,
        maxlength: 80,
      },

      pinCode: {
        type: String,
        trim: true,
        match: [/^[1-9]\d{5}$/, "Invalid PIN code"],
        select: false,
      },
    },

    // ========================================
    // Cricket Profile
    // ========================================

    playingRole: {
      type: String,

      enum: ["BATSMAN", "BOWLER", "ALL_ROUNDER", "WICKET_KEEPER"],
    },

    battingStyle: {
      type: String,

      enum: ["RIGHT_HAND", "LEFT_HAND"],
    },

    bowlingStyle: {
      type: String,

      enum: [
        "RIGHT_ARM_FAST",
        "LEFT_ARM_FAST",
        "RIGHT_ARM_MEDIUM",
        "LEFT_ARM_MEDIUM",
        "OFF_SPIN",
        "LEG_SPIN",
        "LEFT_ARM_SPIN",
        "NONE",
      ],

      default: "NONE",
    },

    preferredBall: {
      type: String,

      enum: ["TENNIS", "LEATHER", "RUBBER", "ALL"],

      default: "ALL",
    },

    // ========================================
    // Platform Permissions
    // ========================================

    role: {
      type: String,

      enum: ["USER", "SUPER_ADMIN"],

      default: "USER",
    },

    // ========================================
    // Verification Status
    // ========================================

    isEmailVerified: {
      type: Boolean,
      default: false,
    },

    isPhoneVerified: {
      type: Boolean,
      default: false,
    },

    isVillageVerified: {
      type: Boolean,
      default: false,
    },

    isOrganizerVerified: {
      type: Boolean,
      default: false,
    },

    // ========================================
    // Account Status
    // ========================================

    accountStatus: {
      type: String,

      enum: ["ACTIVE", "SUSPENDED", "BLOCKED"],

      default: "ACTIVE",
    },

    // ========================================
    // Privacy Settings
    // ========================================

    privacy: {
      showLocation: {
        type: Boolean,
        default: false,
      },

      showProfile: {
        type: Boolean,
        default: false,
      },
    },

    // ========================================
    // Login Activity
    // ========================================

    lastLogin: {
      type: Date,
      default: null,
    },
  },

  {
    timestamps: true,

    toJSON: {
      transform: (doc, ret) => {
        delete ret.firebaseUid;
        delete ret.phone;
        delete ret.email;
        delete ret.dateOfBirth;
        delete ret.__v;

        if (ret.location) {
          delete ret.location.pinCode;
        }

        return ret;
      },
    },
  },
);

// ========================================
// Database Indexes
// ========================================

// Unique mobile number when provided

userSchema.index(
  { phone: 1 },
  {
    unique: true,
    name: "unique_provided_phone",
    partialFilterExpression: {
      phone: { $type: "string" },
    },
  },
);

// Location based player search

userSchema.index({
  "location.state": 1,
  "location.district": 1,
  "location.village": 1,
});

// ========================================
// User Model
// ========================================

const User = mongoose.model("User", userSchema);

module.exports = User;
