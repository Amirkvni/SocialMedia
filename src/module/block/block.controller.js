const mongoose = require("mongoose");

const UserModel = require("./../../models/User");
const BlockModel = require("./../../models/Block");
const FollowModel = require("./../../models/Follow");

exports.blockUser = async (req, res, next) => {
  try {
    const blockerId = req.user._id;
    const { userId: blockedId } = req.params;

    // 1. Validate user ID
    if (!mongoose.isValidObjectId(blockedId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID.",
      });
    }

    // 2. Prevent blocking yourself
    if (blockerId.toString() === blockedId) {
      return res.status(400).json({
        success: false,
        message: "You cannot block yourself.",
      });
    }

    // 3. Check whether target user exists
    const blockedUser = await UserModel.findById(blockedId).select("_id");

    if (!blockedUser) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    // 4. Check whether user is already blocked
    const existingBlock = await BlockModel.findOne({
      blocker: blockerId,
      blocked: blockedId,
    });

    if (existingBlock) {
      return res.json({
        success: true,
        message: "This user is already blocked.",
        isBlocked: true,
      });
    }

    // 5. Create block
    await BlockModel.create({
      blocker: blockerId,
      blocked: blockedId,
    });

    // 6. Remove follow relationships in both directions
    await FollowModel.deleteMany({
      $or: [
        { follower: blockerId, following: blockedId },
        { follower: blockedId, following: blockerId },
      ],
    });

    return res.status(200).json({
      success: true,
      message: "User blocked successfully.",
      isBlocked: true,
    });
  } catch (error) {
    // Handle duplicate block caused by simultaneous requests
    if (error.code === 11000) {
      return res.json({
        success: true,
        message: "This user is already blocked.",
        isBlocked: true,
      });
    }

    next(error);
  }
};
exports.unblockUser = async (req, res, next) => {
  try {
    const blockerId = req.user._id;
    const { userId: blockedId } = req.params;

    if (!mongoose.isValidObjectId(blockedId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID.",
      });
    }

    if (blockerId.toString() === blockedId) {
      return res.status(400).json({
        success: false,
        message: "Invalid request.",
      });
    }

    const result = await BlockModel.deleteOne({
      blocker: blockerId,
      blocked: blockedId,
    });

    if (result.deletedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "This user is not blocked by you.",
      });
    }

    return res.json({
      success: true,
      message: "User unblocked successfully.",
      isBlocked: false,
    });
  } catch (error) {
    next(error);
  }
};
