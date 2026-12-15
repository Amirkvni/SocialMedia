const express = require("express");
const controller = require("./page.controller");
const router = express.Router();
const auth = require("./../../middlewares/auth");

module.exports = router;
