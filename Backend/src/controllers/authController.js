const User = require("../models/User");

// ========================================
// Format User Response
// ========================================

const formatUser = (user) => ({
  id: user._id,
  cricketId: user.cricketId,
  name: user.name,
  email: user.email,
  phone: user.phone || null,
  profileImage: user.profileImage,

  location: user.location,

  playingRole: user.playingRole,
  battingStyle: user.battingStyle,
  bowlingStyle: user.bowlingStyle,
  preferredBall: user.preferredBall,

  role: user.role,

  isEmailVerified: user.isEmailVerified,
  isPhoneVerified: user.isPhoneVerified,
  isVillageVerified: user.isVillageVerified,
  isOrganizerVerified: user.isOrganizerVerified,

  accountStatus: user.accountStatus,
  privacy: user.privacy,

  createdAt: user.createdAt,
  lastLogin: user.lastLogin,
});

// ========================================
// Register or Sync Firebase User
// ========================================

const syncUser = async (req, res) => {
  try {
    const { uid, email, name, emailVerified, profileImage } = req.firebaseUser;

    if (!uid || !email) {
      return res.status(400).json({
        success: false,
        message: "Firebase account details are incomplete.",
      });
    }

    if (!emailVerified) {
      return res.status(403).json({
        success: false,
        message: "Please verify your email first.",
      });
    }

    let user = await User.findOne({
      firebaseUid: uid,
    }).select("+email +phone");

    // Existing User

    if (user) {
      if (user.accountStatus !== "ACTIVE") {
        return res.status(403).json({
          success: false,
          message: "Your account is blocked or suspended.",
        });
      }

      user.email = email;
      user.isEmailVerified = emailVerified;
      user.lastLogin = new Date();

      await user.save();

      return res.status(200).json({
        success: true,
        message: "Welcome back to BatBall!",
        isNewUser: false,
        user: formatUser(user),
      });
    }

    // New User

    const fullName =
      typeof req.body?.name === "string"
        ? req.body.name.trim()
        : (name || "").trim();

    if (fullName.length < 2 || fullName.length > 60) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid full name.",
      });
    }

    user = await User.create({
      firebaseUid: uid,
      name: fullName,
      email,
      profileImage: profileImage || "",
      isEmailVerified: emailVerified,
      lastLogin: new Date(),
    });

    return res.status(201).json({
      success: true,
      message: "Welcome to the BatBall cricket community!",
      isNewUser: true,
      user: formatUser(user),
    });
  } catch (error) {
    console.error("Sync User Error:", error.code || error.name);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A unique account detail already exists.",
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: "Invalid registration details.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to sync your account. Please try again.",
    });
  }
};

// ========================================
// Get Logged-in User Profile
// ========================================

const getMyProfile = async (req, res) => {
  try {
    const user = await User.findOne({
      firebaseUid: req.firebaseUser.uid,
    }).select("+email +phone +dateOfBirth +location.pinCode");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User profile not found.",
      });
    }

    if (user.accountStatus !== "ACTIVE") {
      return res.status(403).json({
        success: false,
        message: "Your account is blocked or suspended.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile fetched successfully.",
      user: {
        ...formatUser(user),
        dateOfBirth: user.dateOfBirth || null,
      },
    });
  } catch (error) {
    console.error("Profile Error:", error.code || error.name);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch your profile.",
    });
  }
};

// ========================================
// Export Controllers
// ========================================

// ========================================
// Update Logged-in User Profile
// ========================================

const updateMyProfile = async (req, res) => {
  try {
    const firebaseUid = req.firebaseUser.uid;

    // Find authenticated user

    const user = await User.findOne({
      firebaseUid,
    }).select("+email +phone +dateOfBirth +location.pinCode");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User profile not found.",
      });
    }

    // Check account status

    if (user.accountStatus !== "ACTIVE") {
      return res.status(403).json({
        success: false,
        message: "Your account is blocked or suspended.",
      });
    }

    if (
      !req.body ||
      typeof req.body !== "object" ||
      Array.isArray(req.body)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid profile details.",
      });
    }

    // Allowed profile fields

    const {
      name,
      phone,
      dateOfBirth,
      location,
      playingRole,
      battingStyle,
      bowlingStyle,
      preferredBall,
    } = req.body;

    // ========================================
    // Full Name Validation
    // ========================================

    if (name !== undefined) {
      if (
        typeof name !== "string" ||
        name.trim().length < 2 ||
        name.trim().length > 60
      ) {
        return res.status(400).json({
          success: false,
          message: "Enter a valid full name.",
        });
      }

      user.name = name.trim();
    }

    // ========================================
    // Mobile Number Validation
    // ========================================

    if (phone !== undefined) {
      if (typeof phone !== "string") {
        return res.status(400).json({
          success: false,
          message: "Invalid mobile number.",
        });
      }

      const mobile = phone.trim();

      if (mobile && !/^[6-9]\d{9}$/.test(mobile)) {
        return res.status(400).json({
          success: false,
          message: "Enter a valid 10-digit mobile number.",
        });
      }

      if (mobile !== (user.phone || "")) {
        user.phone = mobile || undefined;

        // Reset verification if mobile changes

        user.isPhoneVerified = false;
      }
    }

    // ========================================
    // Date of Birth Validation
    // ========================================

    if (dateOfBirth !== undefined) {
      if (dateOfBirth === "" || dateOfBirth === null) {
        user.dateOfBirth = undefined;
      } else {
        if (
          typeof dateOfBirth !== "string" ||
          !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)
        ) {
          return res.status(400).json({
            success: false,
            message: "Invalid date of birth.",
          });
        }

        const dob = new Date(
          `${dateOfBirth}T00:00:00.000Z`
        );

        if (
          Number.isNaN(dob.getTime()) ||
          dob.toISOString().slice(0, 10) !== dateOfBirth ||
          dob > new Date()
        ) {
          return res.status(400).json({
            success: false,
            message: "Enter a valid date of birth.",
          });
        }

        user.dateOfBirth = dob;
      }
    }

    // ========================================
    // Address Details
    // ========================================

    if (location !== undefined) {
      if (
        !location ||
        typeof location !== "object" ||
        Array.isArray(location)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid location details.",
        });
      }

      const addressFields = [
        "state",
        "district",
        "village",
        "city",
        "pinCode",
      ];

      let addressChanged = false;

      for (const field of addressFields) {
        if (location[field] === undefined) {
          continue;
        }

        if (typeof location[field] !== "string") {
          return res.status(400).json({
            success: false,
            message: `Invalid ${field}.`,
          });
        }

        const value = location[field].trim();

        if (
          field === "pinCode" &&
          value &&
          !/^[1-9]\d{5}$/.test(value)
        ) {
          return res.status(400).json({
            success: false,
            message: "Enter a valid 6-digit PIN code.",
          });
        }

        if (value !== (user.location[field] || "")) {
          addressChanged = true;

          user.location[field] = value || undefined;
        }
      }

      // Reset village verification when address changes

      if (addressChanged) {
        user.isVillageVerified = false;
      }
    }

    // ========================================
    // Playing Role
    // ========================================

    if (playingRole !== undefined) {
      const validRoles = [
        "BATSMAN",
        "BOWLER",
        "ALL_ROUNDER",
        "WICKET_KEEPER",
      ];

      if (
        playingRole !== "" &&
        !validRoles.includes(playingRole)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid playing role.",
        });
      }

      user.playingRole = playingRole || undefined;
    }

    // ========================================
    // Batting Style
    // ========================================

    if (battingStyle !== undefined) {
      const validBattingStyles = [
        "RIGHT_HAND",
        "LEFT_HAND",
      ];

      if (
        battingStyle !== "" &&
        !validBattingStyles.includes(battingStyle)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid batting style.",
        });
      }

      user.battingStyle = battingStyle || undefined;
    }

    // ========================================
    // Bowling Style
    // ========================================

    if (bowlingStyle !== undefined) {
      const validBowlingStyles = [
        "RIGHT_ARM_FAST",
        "LEFT_ARM_FAST",
        "RIGHT_ARM_MEDIUM",
        "LEFT_ARM_MEDIUM",
        "OFF_SPIN",
        "LEG_SPIN",
        "LEFT_ARM_SPIN",
        "NONE",
      ];

      if (!validBowlingStyles.includes(bowlingStyle)) {
        return res.status(400).json({
          success: false,
          message: "Invalid bowling style.",
        });
      }

      user.bowlingStyle = bowlingStyle;
    }

    // ========================================
    // Preferred Ball
    // ========================================

    if (preferredBall !== undefined) {
      const validBallTypes = [
        "TENNIS",
        "LEATHER",
        "RUBBER",
        "ALL",
      ];

      if (!validBallTypes.includes(preferredBall)) {
        return res.status(400).json({
          success: false,
          message: "Invalid preferred ball type.",
        });
      }

      user.preferredBall = preferredBall;
    }

    // ========================================
    // Save Updated Profile
    // ========================================

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully.",

      user: {
        ...formatUser(user),
        dateOfBirth: user.dateOfBirth || null,
      },
    });
  } catch (error) {
    console.error(
      "Profile Update Error:",
      error.code || error.name
    );

    // Duplicate mobile number

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This mobile number is already registered.",
      });
    }

    // Mongoose validation error

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: "Please check your profile details.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to update profile. Please try again.",
    });
  }
};

// ========================================
// Export Controllers
// ========================================

module.exports = {
  syncUser,
  getMyProfile,
  updateMyProfile,
};
