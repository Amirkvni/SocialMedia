var jwt = require("jsonwebtoken");
const { errorResponse, successResponse } = require("../../utils/responses");
const UserModel = require("./../../models/User");
const RefreshTokenModel = require("./../../models/RefreshToken");
const { registerSchema, loginSchema } = require("./auth.validator");
const bcrypt = require("bcryptjs");

exports.register = async (req, res, next) => {
  try {
    const { email, username, name, password } = req.body;

    await registerSchema.validate(
      { email, username, name, password },
      { abortEarly: false, stripUnknown: true },
    );

    const isExistUser = await UserModel.findOne({
      $or: [{ username }, { email }],
    });

    if (isExistUser) {
      req.flash("error", "Email or username already exists!");

      return res.redirect("/");
    }

    const isFirstUser = (await UserModel.countDocuments()) === 0;
    const role = isFirstUser ? "ADMIN" : "USER";

    const user = await UserModel.create({
      email,
      username,
      password,
      name,
      role,
    });
    const accessToken = jwt.sign(
      { userID: user._id.toString() },
      process.env.JWT_SECRET,
      {
        expiresIn: "10m",
      },
    );
    const refreshToken = await RefreshTokenModel.createToken(user);
    res.cookie("access-token", accessToken, {
      sameSite: "lax",
      maxAge: 10 * 60 * 1000,
      path: "/",
      httpOnly: true,
    });
    res.cookie("refresh-token", refreshToken, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: Number(process.env.REFRESH_TOKEN_EXPIRE) * 24 * 60 * 60 * 1000,
      path: "/refresh-token",
    });
    req.flash("successs", "you are register successfully!");

    return res.redirect("/home");
  } catch (err) {
    if (err.name === "ValidationError") {
      err.errors.forEach((message) => {
        req.flash("error", message);
      });

      return res.redirect("/register");
    }
    next(err);
  }
};
exports.showRegisterView = async (req, res) => {
  return res.render("auth/register");
};
exports.showLoginView = async (req, res) => {
  return res.render("auth/login");
};
exports.login = async (req, res, next) => {
  try {
    const { identifier, password } = req.body;

    await loginSchema.validate(
      { identifier, password },
      { abortEarly: false, stripUnknown: true },
    );
    const user = await UserModel.findOne({
      $or: [
        { email: identifier.toLowerCase().trim() },
        { username: identifier.trim() },
      ],
    }).lean();
    if (!user) {
      req.flash("error", "User not found !! ");

      return res.redirect("/");
    }
    const isPasswordMatch = await bcrypt.compare(password, user.password);
    if (!isPasswordMatch) {
      req.flash("error", "Invalid Email Or Password !! ");

      return res.redirect("/");
    }

    const accessToken = jwt.sign({ userID: user._id }, process.env.JWT_SECRET, {
      expiresIn: "10m",
    });
    const refreshToken = await RefreshTokenModel.createToken(user);
    res.cookie("access-token", accessToken, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 10 * 60 * 1000,
      path: "/",
    });
    res.cookie("refresh-token", refreshToken, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: Number(process.env.REFRESH_TOKEN_EXPIRE) * 24 * 60 * 60 * 1000,
      path: "/",
    });

    return res.redirect("/home");
  } catch (error) {
    next(error);
  }
};
exports.logout = async (req, res, next) => {
  try {
    const refreshToken = req.cookies["refresh-token"];

    // باطل کردن Refresh Token در دیتابیس
    if (refreshToken) {
      await RefreshTokenModel.revokeToken(refreshToken);
    }

    // حذف Access Token
    res.clearCookie("access-token", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    });

    // حذف Refresh Token
    res.clearCookie("refresh-token", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/auth",
    });

    req.flash("success", "You have been logged out successfully.");

    return res.redirect("/login");
  } catch (error) {
    next(error);
  }
};
