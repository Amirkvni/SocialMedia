const jwt = require("jsonwebtoken");
const UserModel = require("./../models/User");
const RefreshTokenModel = require("./../models/RefreshToken");

module.exports = async (req, res, next) => {
  try {
    const accessToken = req.cookies["access-token"];

    if (accessToken) {
      try {
        const payload = jwt.verify(accessToken, process.env.JWT_SECRET);

        const user = await UserModel.findById(payload.userID)
          .select("_id")
          .lean();

        if (user) {
          return res.redirect("/home");
        }
      } catch (err) {
        if (err.name !== "TokenExpiredError") {
          // توکن نامعتبر است؛ Refresh Token را بررسی می‌کنیم.
        } else {
          // Access Token منقضی شده؛ Refresh Token بررسی می‌شود.
        }
      }
    }

    const refreshToken = req.cookies["refresh-token"];

    if (!refreshToken) return next();

    const storedToken = await RefreshTokenModel.verifyToken(refreshToken);

    if (!storedToken) return next();

    const user = await UserModel.findById(storedToken.user)
      .select("_id")
      .lean();

    if (!user) return next();

    const newAccessToken = jwt.sign(
      { userID: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "10m" },
    );

    res.cookie("access-token", newAccessToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 10 * 60 * 1000,
      path: "/",
    });

    return res.redirect("/home");
  } catch (err) {
    next(err);
  }
};
