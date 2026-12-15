const express = require("express");
const controller = require("./auth.controller");
const redirectIfAuthenticated = require("../../middlewares/redirectIfAuthenticated");
const auth = require("./../../middlewares/auth");

const router = express.Router();

router
  .route("/register")
  .get(redirectIfAuthenticated, controller.showRegisterView)
  .post(controller.register);
router
  .route("/")
  .get(redirectIfAuthenticated, controller.showLoginView)
  .post(controller.login);
router.route("/logout").post(auth, controller.logout);

module.exports = router;
