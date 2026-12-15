const FollowRequestModel = require("../models/FollowRequest");
const NotificationModel = require("../models/Notification");

module.exports = async (req, res, next) => {
  try {
    if (!req.user) {
      res.locals.followRequests = [];
      res.locals.notifications = [];
      return next();
    }

    const [followRequests, notifications] = await Promise.all([
      FollowRequestModel.find({
        receiver: req.user._id,
      })
        .populate("sender", "username name profilePicture isVerified")
        .sort({ createdAt: -1 })
        .lean(),

      NotificationModel.find({
        receiver: req.user._id,
        type: { $ne: "followRequest" },
      })
        .populate("sender", "username name profilePicture isVerified")
        .populate("post", "media")
        .populate("comment", "text")
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    res.locals.followRequests = followRequests;
    res.locals.notifications = notifications;
   
    return next();
  } catch (error) {
    next(error);
  }
};
