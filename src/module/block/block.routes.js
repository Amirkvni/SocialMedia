const express = require("express");
const controller = require("./block.controller");
const router = express.Router();
const auth = require("./../../middlewares/auth");
router.route("/:userId").post(auth, controller.blockUser);
router.route("/:userId").delete(auth, controller.unblockUser);
module.exports = router;
