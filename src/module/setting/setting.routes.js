const express = require("express");
const controller = require("./setting.controller");
const auth = require("../../middlewares/auth");
const router = express.Router();
const { multerStorage } = require("./../../middlewares/uploaderConfigs");

const upload = multerStorage("public/images/profiles");
const unreadMessages = require("../../middlewares/unreadMessages");
router
  .route("/edit")
  .get(auth, unreadMessages, controller.editProfile)
  .post(auth, upload.single("profilePicture"), controller.updateProfile);
router
  .route("/edit/profile")
  .get(auth, unreadMessages, controller.showEditProfile);
router.route("/privacy").get(auth, unreadMessages, controller.getPrivacy);
router
  .route("/privacy/profile")
  .get(auth, unreadMessages, controller.showEditPrivacy);

router.route("/privacy").post(auth, controller.updatePrivacy);

router.route("/update-email").post(auth, controller.updateEmail);
router.route("/verify-email").post(auth, controller.verifyEmailChange);

router.route("/update-password").post(auth, controller.updatePassword);
module.exports = router;


