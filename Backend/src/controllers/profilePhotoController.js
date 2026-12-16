const User = require("../models/User");

const cloudinary = require("../config/cloudinary");

const crypto = require("crypto");

// ========================================
// Upload Image To Cloudinary
// ========================================

const uploadToCloudinary = (buffer) => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: "batball/profile-photos",

        public_id: crypto.randomUUID(),

        resource_type: "image",

        format: "webp",

        overwrite: false,
      },

      (error, result) => {
        if (error) {
          return reject(error);
        }

        if (!result?.secure_url || !result?.public_id) {
          return reject(new Error("Invalid Cloudinary response"));
        }

        resolve(result);
      },
    );

    uploadStream.end(buffer);
  });
};

// ========================================
// Delete Image From Cloudinary
// ========================================

const deleteFromCloudinary = async (publicId) => {
  if (!publicId) return;

  if (!publicId.startsWith("batball/profile-photos/")) {
    return;
  }

  try {
    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: "image",
      invalidate: true,
    });

    if (result.result !== "ok" && result.result !== "not found") {
      console.warn("Old profile image cleanup pending.");
    }
  } catch {
    console.warn("Cloudinary image cleanup failed.");
  }
};

// ========================================
// Match Current Photo
// ========================================

const currentPhotoFilter = (user) => ({
  _id: user._id,

  accountStatus: "ACTIVE",

  profileImagePublicId: user.profileImagePublicId
    ? user.profileImagePublicId
    : { $in: ["", null] },
});

// ========================================
// Upload Or Replace Profile Photo
// ========================================

const updateProfilePhoto = async (req, res) => {
  try {
    const firebaseUid = req.firebaseUser.uid;

    // Find authenticated user

    const user = await User.findOne({
      firebaseUid,
    }).select("+profileImagePublicId");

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
        message: "Your account is restricted.",
      });
    }

    // Check uploaded image

    if (!req.file?.buffer) {
      return res.status(400).json({
        success: false,
        message: "Please select a profile photo.",
      });
    }

    // Store previous image ID

    const oldPublicId = user.profileImagePublicId;

    // Upload new image

    const uploadedImage = await uploadToCloudinary(req.file.buffer);

    // Update MongoDB

    const updatedUser = await User.findOneAndUpdate(
      currentPhotoFilter(user),

      {
        $set: {
          profileImage: uploadedImage.secure_url,

          profileImagePublicId: uploadedImage.public_id,
        },
      },

      {
        new: true,
        runValidators: true,
      },
    );

    // Prevent conflicting uploads

    if (!updatedUser) {
      await deleteFromCloudinary(uploadedImage.public_id);

      return res.status(409).json({
        success: false,
        message: "Profile changed. Please try again.",
      });
    }

    // Remove previous image after MongoDB update

    if (oldPublicId) {
      await deleteFromCloudinary(oldPublicId);
    }

    return res.status(200).json({
      success: true,

      message: "Profile photo updated successfully.",

      profileImage: updatedUser.profileImage,
    });
  } catch (error) {
    console.error(
      "Profile Photo Upload Error:",
      error.code || error.name || "Upload failed",
    );

    return res.status(500).json({
      success: false,
      message: "Unable to upload photo. Please try again.",
    });
  }
};

// ========================================
// Remove Profile Photo
// ========================================

const removeProfilePhoto = async (req, res) => {
  try {
    const firebaseUid = req.firebaseUser.uid;

    const user = await User.findOne({
      firebaseUid,
    }).select("+profileImagePublicId");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User profile not found.",
      });
    }

    if (user.accountStatus !== "ACTIVE") {
      return res.status(403).json({
        success: false,
        message: "Your account is restricted.",
      });
    }

    if (!user.profileImage) {
      return res.status(200).json({
        success: true,
        message: "No profile photo to remove.",
        profileImage: "",
      });
    }

    const oldPublicId = user.profileImagePublicId;

    // Remove image details from MongoDB

    const updatedUser = await User.findOneAndUpdate(
      currentPhotoFilter(user),

      {
        $set: {
          profileImage: "",
          profileImagePublicId: "",
        },
      },

      {
        new: true,
        runValidators: true,
      },
    );

    if (!updatedUser) {
      return res.status(409).json({
        success: false,
        message: "Profile changed. Please try again.",
      });
    }

    // Remove image from Cloudinary

    if (oldPublicId) {
      await deleteFromCloudinary(oldPublicId);
    }

    return res.status(200).json({
      success: true,

      message: "Profile photo removed successfully.",

      profileImage: "",
    });
  } catch (error) {
    console.error("Remove Profile Photo Error:", error.code || error.name);

    return res.status(500).json({
      success: false,
      message: "Unable to remove profile photo.",
    });
  }
};

// ========================================
// Export Controllers
// ========================================

module.exports = {
  updateProfilePhoto,
  removeProfilePhoto,
};
