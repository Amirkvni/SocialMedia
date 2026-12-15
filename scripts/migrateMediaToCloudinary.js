require("dotenv").config();

const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");
const cloudinary = require("../src/config/cloudinary");

const UserModel = require("../src/models/User");
const PostModel = require("../src/models/Post");
const StoryModel = require("../src/models/Story");

const mediaFolders = [
  {
    localPath: path.join(__dirname, "../public/images/posts"),
    cloudinaryFolder: "neko-social/posts",
    databaseType: "post",
  },
  {
    localPath: path.join(__dirname, "../public/images/profiles"),
    cloudinaryFolder: "neko-social/profiles",
    databaseType: "profile",
  },
  {
    localPath: path.join(__dirname, "../public/images/stories"),
    cloudinaryFolder: "neko-social/stories",
    databaseType: "story",
  },
];

async function uploadFile(filePath, folder) {
  const extension = path.extname(filePath);
  const filename = path.basename(filePath, extension);

  return await cloudinary.uploader.upload(filePath, {
    folder,
    public_id: filename,
    resource_type: "auto",
    overwrite: false,
  });
}

async function migrate() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connected to MongoDB!");

    for (const folder of mediaFolders) {
      if (!fs.existsSync(folder.localPath)) {
        console.log(`Folder not found: ${folder.localPath}`);
        continue;
      }

      const files = fs.readdirSync(folder.localPath);

      for (const filename of files) {
        const filePath = path.join(folder.localPath, filename);

        if (!fs.statSync(filePath).isFile()) continue;

        console.log(`Uploading: ${filename}`);

        const result = await uploadFile(filePath, folder.cloudinaryFolder);

        const oldPath = `/images/${
          folder.databaseType === "post"
            ? "posts"
            : folder.databaseType === "profile"
              ? "profiles"
              : "stories"
        }/${filename}`;

        if (folder.databaseType === "post") {
          await PostModel.updateMany(
            { "media.path": oldPath },
            { $set: { "media.path": result.secure_url } },
          );
        }

        if (folder.databaseType === "story") {
          await StoryModel.updateMany(
            { "media.path": oldPath },
            { $set: { "media.path": result.secure_url } },
          );
        }

        if (folder.databaseType === "profile") {
          await UserModel.updateMany(
            { profilePicture: oldPath },
            { $set: { profilePicture: result.secure_url } },
          );
        }

        console.log(`Migrated: ${filename}`);
      }
    }

    console.log("Migration completed successfully!");
  } catch (error) {
    console.error("Migration error:", error);
  } finally {
    await mongoose.disconnect();
  }
}

migrate();
