const multer = require("multer");
const sharp = require("sharp");

// ========================================
// Allowed Image Types
// ========================================

const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

// ========================================
// Memory Storage
// ========================================

const storage = multer.memoryStorage();

// ========================================
// File Filter
// ========================================

const fileFilter = (req, file, cb) => {
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("INVALID_IMAGE_TYPE"));
  }
};

// ========================================
// Multer Configuration
// ========================================

const upload = multer({
  storage,

  fileFilter,

  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
    fields: 0,
  },
});

// ========================================
// Profile Photo Upload Middleware
// ========================================

const uploadProfilePhoto = (req, res, next) => {
  upload.single("photo")(req, res, async (error) => {
    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({
          success: false,
          message: "Photo size must be less than or equal to 5 MB.",
        });
      }

      return res.status(400).json({
        success: false,
        message: "Please upload only one profile photo.",
      });
    }

    if (error) {
      return res.status(400).json({
        success: false,
        message: "Only JPG, PNG and WebP images are allowed.",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select a profile photo.",
      });
    }

    try {
      // Check actual image content

      const image = sharp(req.file.buffer, {
        limitInputPixels: 40000000,
      });

      const metadata = await image.metadata();

      const allowedFormats = ["jpeg", "png", "webp"];

      if (!allowedFormats.includes(metadata.format)) {
        return res.status(400).json({
          success: false,
          message: "Unsupported image format.",
        });
      }

      // Resize and compress image

      const optimizedImage = await image
        .rotate()
        .resize(500, 500, {
          fit: "cover",
          position: "centre",
        })
        .webp({
          quality: 85,
        })
        .toBuffer();

      // Store processed image

      req.file.buffer = optimizedImage;

      req.file.mimetype = "image/webp";

      req.file.size = optimizedImage.length;

      return next();
    } catch {
      return res.status(400).json({
        success: false,
        message: "Invalid or corrupted image.",
      });
    }
  });
};

// ========================================
// Export Middleware
// ========================================

module.exports = {
  uploadProfilePhoto,
};
