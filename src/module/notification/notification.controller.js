const FollowRequestModel = require("./../../models/FollowRequest");
const FollowModel = require("./../../models/Follow");
const NotificationModel = require("./../../models/Notification");
exports.acceptFollowRequest = async (req, res, next) => {
  try {
    const { requestID } = req.params;

    const request = await FollowRequestModel.findOne({
      _id: requestID,
      receiver: req.user._id,
    });

    if (!request) {
      req.flash("error", "Follow request not found");
      return res.redirect("/home");
    }

    await FollowModel.updateOne(
      {
        follower: request.sender,
        following: request.receiver,
      },
      {
        $setOnInsert: {
          follower: request.sender,
          following: request.receiver,
        },
      },
      { upsert: true },
    );

    // Delete related notification
    await NotificationModel.deleteOne({
      followRequest: request._id,
    });

    // Delete follow request
    await FollowRequestModel.deleteOne({
      _id: request._id,
      receiver: req.user._id,
    });

    req.flash("success", "Follow request accepted");

    return res.redirect("/home");
  } catch (error) {
    next(error);
  }
};
exports.deleteFollowRequest = async (req, res, next) => {
  try {
    const { requestID } = req.params;

    const deletedRequest = await FollowRequestModel.findOneAndDelete({
      _id: requestID,
      receiver: req.user._id,
    });

    if (!deletedRequest) {
      req.flash("error", "Follow request not found");
      return res.redirect("/home");
    }

    // Delete related notification
    await NotificationModel.deleteOne({
      followRequest: deletedRequest._id,
    });

    req.flash("success", "Follow request deleted");

    return res.redirect("/home");
  } catch (error) {
    next(error);
  }
};
exports.markNotificationsAsRead = async (req, res, next) => {
  try {
    await NotificationModel.updateMany(
      {
        receiver: req.user._id,
        isRead: false,
      },
      {
        $set: { isRead: true },
      },
    );

    return res.json({
      success: true,
      message: "Notifications marked as read.",
    });
  } catch (error) {
    next(error);
  }
};
exports.getUnreadNotificationsCount = async (req, res, next) => {
  try {
    const unreadCount = await NotificationModel.countDocuments({
      receiver: req.user._id,
      isRead: false,
    });

    return res.json({
      success: true,
      unreadCount,
    });
  } catch (error) {
    next(error);
  }
};
exports.showMobileNotificationView = async (req, res, next) => {
  try {
    const currentUser = req.user;

    return res.render("notification/index", { currentUser });
  } catch (error) {
    console.log("error==>", error);

    next(error);
  }
};
