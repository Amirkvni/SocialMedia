const express = require("express");
const controller = require("./message.controller");
const router = express.Router();
const auth = require("./../../middlewares/auth");
const unreadMessages = require("../../middlewares/unreadMessages");
router.get("/search-share-users", auth, controller.searchShareUsers);

router.get("/inbox", auth, unreadMessages, controller.showInboxPage);
router.get("/search-users", auth, controller.searchDirectUsers);

router.get(
  "/start/:username",
  auth,
  unreadMessages,
  controller.openConversation,
);

router.post("/start/:username/send", auth, controller.sendMessage);

router.post(
  "/:conversationID/messages",
  auth,
  controller.sendMessageToConversation,
);

router.get(
  "/:conversationID",
  auth,
  unreadMessages,
  controller.showConversation,
);
router.post("/share-post", auth, controller.sharePost);
router.delete(
  "/conversations/:conversationId",
  auth,
  controller.deleteConversation,
);
module.exports = router;
