const cloudinary = require("../config/cloudinary");
const fs = require("fs");

async function uploadToCloudinary(filePath, folder) {
  try {
    const result = await cloudinary.uploader.upload(filePath, {
      folder,
      resource_type: "auto",
    });

    return result;
  } finally {
    // حذف فایل موقت از سرور، حتی در صورت بروز خطا
    await fs.promises.unlink(filePath).catch(() => {});
  }
}

module.exports = uploadToCloudinary;
