const express = require("express");
const controller = require("./user.controller");
const router = require("express").Router({
  mergeParams: true,
});
const auth = require("./../../middlewares/auth");
const notificationsMiddleware = require("./../../middlewares/notifications");
const unreadMessages = require("../../middlewares/unreadMessages");

router.route("/").get(auth, unreadMessages, controller.showUserProfilePage);

router
  .route("/saved")
  .get(auth, unreadMessages, notificationsMiddleware, controller.showSavedPage);

router.route("/followers").get(auth, controller.getFollowersApi);
router.route("/followings").get(auth, controller.getFollowingsApi);
router.post("/follow", auth, controller.follow);
router.post("/unfollow", auth, controller.unFollow);
router.delete("/profile-picture", auth, controller.deleteProfilePicture);
module.exports = router;
