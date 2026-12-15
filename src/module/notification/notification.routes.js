const express = require("express");
const controller = require("./notification.controller");
const router = express.Router();
const auth = require("../../middlewares/auth");
const notificationsMiddleware = require("./../../middlewares/notifications");
const unreadMessages = require("../../middlewares/unreadMessages");

router.get(
  "/",
  auth,
  unreadMessages,
  notificationsMiddleware,
  controller.showMobileNotificationView,
);
router.post(
  "/follow-requests/:requestID/accept",
  auth,
  controller.acceptFollowRequest,
);

router.post(
  "/follow-requests/:requestID/delete",
  auth,
  controller.deleteFollowRequest,
);
router.post("/mark-as-read", auth, controller.markNotificationsAsRead);
router.get("/unread-count", auth, controller.getUnreadNotificationsCount);
module.exports = router;
