const StoryModel = require("../../models/Story");
const UserModel = require("../../models/User");
const FollowModel = require("../../models/Follow");
const fs = require("fs/promises");
const path = require("path");
const uploadToCloudinary = require("../../utils/uploadToCloudinary");
exports.createStory = async (req, res, next) => {
  try {
    const user = req.user;
    const file = req.file;

    if (!file) {
      req.flash("error", "Please select an image or video.");
      return res.redirect("/home");
    }

    // Determine media type
    const mediaType = file.mimetype.startsWith("image/")
      ? "image"
      : file.mimetype.startsWith("video/")
        ? "video"
        : null;

    if (!mediaType) {
      req.flash("error", "Invalid media format.");
      return res.redirect("/home");
    }
    const result = await uploadToCloudinary(file.path, "neko-social/stories");
    // Create story
    await StoryModel.create({
      user: user._id,
      media: {
        path: result.secure_url,
        filename: result.public_id,
        type: mediaType,
      },
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    req.flash("success", "Your story has been shared!");

    return res.redirect("/home");
  } catch (error) {
    console.log(error);

    next(error);
  }
};
exports.showCreateStoryView = async (req, res, next) => {
  try {
    const user = await UserModel.findById(req.user._id);

    if (!user) {
      req.flash("error", "User not found!");
      return res.redirect("/home");
    }

    return res.render("story/create-story", {
      user,
    });
  } catch (error) {
    console.log(error);

    next(error);
  }
};

exports.showUserStoryView = async (req, res, next) => {
  try {
    const { username, storyID } = req.params;
    const currentUser = req.user;

    const story = await StoryModel.findOne({
      _id: storyID,
      expiresAt: { $gt: new Date() },
    })
      .populate("user", "username name profilePicture isVerified private")
      .populate("viewers", "username name profilePicture isVerified");

    if (!story || !story.user || story.user.username !== username) {
      req.flash("error", "Story not found or has expired.");
      return res.redirect("/home");
    }

    const isOwner = story.user._id.toString() === currentUser._id.toString();

    // بررسی دسترسی به استوری اکانت خصوصی
    if (!isOwner && story.user.private) {
      const isFollowing = await FollowModel.exists({
        follower: currentUser._id,
        following: story.user._id,
      });

      if (!isFollowing) {
        req.flash("error", "You cannot view this story.");
        return res.redirect("/home");
      }
    }

    // دریافت تمام استوری‌های فعال این کاربر
    // دریافت استوری‌های فعال و دیده‌نشده کاربر
    const userStories = await StoryModel.find({
      user: story.user._id,
      expiresAt: { $gt: new Date() },
    })
      .sort({ createdAt: 1 })
      .select("_id media viewers createdAt")
      .lean();

    // پیدا کردن موقعیت استوری فعلی
    const currentIndex = userStories.findIndex(
      (item) => item._id.toString() === storyID,
    );

    if (currentIndex === -1) {
      req.flash("error", "Story not found.");
      return res.redirect("/home");
    }

    const previousStory = userStories[currentIndex - 1] || null;
    const nextStory = userStories[currentIndex + 1] || null;

    return res.render("story/show-story", {
      user: currentUser,
      story,
      isOwner,
      userStories,
      currentIndex,
      previousStory,
      nextStory,
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteStory = async (req, res, next) => {
  try {
    const { storyID } = req.params;
    const currentUser = req.user;

    const story = await StoryModel.findOne({
      _id: storyID,
      user: currentUser._id,
    });

    if (!story) {
      req.flash(
        "error",
        "Story not found or you are not allowed to delete it.",
      );
      return res.redirect("/home");
    }

    // حذف فایل از پوشه uploads
    const filePath = path.join(
      process.cwd(),
      "public",
      story.media.path.replace(/^\/+/, ""),
    );

    await StoryModel.findByIdAndDelete(story._id);

    try {
      await fs.unlink(filePath);
    } catch (fileError) {
      if (fileError.code !== "ENOENT") {
        throw fileError;
      }
    }

    req.flash("success", "Story deleted successfully.");
    return res.redirect("/home");
  } catch (error) {
    next(error);
  }
};
exports.getStories = async (req, res, next) => {
  try {
  } catch (error) {
    next(error);
  }
};

exports.viewStory = async (req, res, next) => {
  try {
    const { storyID } = req.params;
    const currentUser = req.user;

    const story = await StoryModel.findOne({
      _id: storyID,
      expiresAt: { $gt: new Date() },
    }).populate("user", "username private");

    if (!story || !story.user) {
      req.flash("error", "Story not found or has expired.");
      return res.redirect("/home");
    }

    // صاحب استوری، بازدیدکننده محسوب نمی‌شود
    if (story.user._id.toString() === currentUser._id.toString()) {
      return res.redirect(
        `/stories/${encodeURIComponent(story.user.username)}/${story._id}`,
      );
    }

    // بررسی دسترسی به استوری اکانت خصوصی
    if (story.user.private) {
      const isFollowing = await FollowModel.exists({
        follower: currentUser._id,
        following: story.user._id,
      });

      if (!isFollowing) {
        req.flash("error", "You cannot view this story.");
        return res.redirect("/home");
      }
    }

    // ثبت بازدید بدون ثبت تکراری
    await StoryModel.updateOne(
      {
        _id: story._id,
        viewers: { $ne: currentUser._id },
      },
      {
        $addToSet: {
          viewers: currentUser._id,
        },
      },
    );

    return res.redirect(
      `/stories/${encodeURIComponent(story.user.username)}/${story._id}`,
    );
  } catch (error) {
    next(error);
  }
};
