const multer = require("multer");
const fs = require("fs");
const path = require("path");

exports.multerStorage = (
  destination,
  allowedTypes = /jpeg|jpg|png|webp|gif|mp4|webm|quicktime/,
) => {
  if (!fs.existsSync(destination)) {
    fs.mkdirSync(destination, { recursive: true });
  }

  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, destination);
    },

    filename: (req, file, cb) => {
      const uniqueName = Date.now() + "-" + Math.round(Math.random() * 1e9);

      cb(null, uniqueName + path.extname(file.originalname));
    },
  });

  const fileFilter = (req, file, cb) => {
    if (allowedTypes.test(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("File type not allowed!"));
    }
  };

  const uploader = multer({
    storage,
    limits: {
      fileSize: 100 * 1024 * 1024,
    },
    fileFilter,
  });

  return uploader;
};
