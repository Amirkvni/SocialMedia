const express = require("express");
const controller = require("./story.controller");
const auth = require("../../middlewares/auth");
const router = express.Router();
const { multerStorage } = require("./../../middlewares/uploaderConfigs");

const upload = multerStorage(
  "public/images/stories",
  /jpeg|jpg|png|webp|mp4|mkv/,
);
router.route("/").get(auth, controller.getStories);

router
  .route("/upload")
  .get(auth, controller.showCreateStoryView)
  .post(auth, upload.single("media"), controller.createStory);
router.route("/:username/:storyID").get(auth, controller.showUserStoryView);
router.route("/:storyID").post(auth, controller.deleteStory);

router.route("/:storyID/view").post(auth, controller.viewStory);

module.exports = router;
