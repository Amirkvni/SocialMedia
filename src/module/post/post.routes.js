const express = require("express");
const controller = require("./post.controller");
const auth = require("./../../middlewares/auth");
const router = express.Router();
const accountVerify = require("./../../middlewares/accountVerify");
const { multerStorage } = require("./../../middlewares/uploaderConfigs");
const unreadMessages = require("../../middlewares/unreadMessages");

const upload = multerStorage(
  "public/images/posts",
  /jpeg|jpg|png|webp|mp4|mkv/,
);

router
  .route("/upload")
  .get(auth, unreadMessages, accountVerify, controller.uploadPostView)
  .post(auth, upload.single("media"), controller.createPost);
router.route("/:id").get(auth, unreadMessages, controller.showPostView);

router.post("/:id/like", auth, controller.like);
router.post("/:id/dislike", auth, controller.dislike);

router.post("/:id/save", auth, controller.save);
router.post("/:id/unsave", auth, controller.unsave);

router.route("/:postID/delete").post(auth, controller.removePost);
router
  .route("/:postID/edit")
  .get(auth, controller.showEditPostView)
  .post(auth, controller.editPost);

router.route("/:id/comments").post(auth, controller.createComment);
router.route("/comments/:id/like").post(auth, controller.toggleLike);
router.route("/:postId/likes").get(auth, controller.getPostLikes);
router.route("/comments/:commentId").delete(auth, controller.deleteComment);
module.exports = router;
