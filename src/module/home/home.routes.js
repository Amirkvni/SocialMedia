const express = require("express");
const controller = require("./home.controller");
const router = express.Router();
const auth = require("./../../middlewares/auth");
const notificationsMiddleware = require("./../../middlewares/notifications");
const unreadMessages = require("../../middlewares/unreadMessages");
router
  .route("/")
  .get(auth, notificationsMiddleware, unreadMessages, controller.showHomeView);

module.exports = router;
