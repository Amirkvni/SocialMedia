const express = require("express");
const controller = require("./explore.controller");
const router = express.Router();
const auth = require("./../../middlewares/auth");
const notificationsMiddleware = require("./../../middlewares/notifications");
const unreadMessages = require("../../middlewares/unreadMessages");

router.get(
  "/",
  auth,
  unreadMessages,
  notificationsMiddleware,
  controller.getExplore,
);

router.get("/search", auth, controller.searchUsers);
module.exports = router;
