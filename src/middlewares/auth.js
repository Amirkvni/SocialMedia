const jwt = require("jsonwebtoken");
const UserModel = require("./../models/User");
const RefreshTokenModel = require("./../models/RefreshToken");

module.exports = async (req, res, next) => {
  try {
    const accessToken = req.cookies["access-token"];

    // اگر Access Token وجود دارد، ابتدا آن را بررسی کن
    if (accessToken) {
      try {
        const payload = jwt.verify(accessToken, process.env.JWT_SECRET);

        const user = await UserModel.findById(payload.userID).lean();

        if (!user) {
          return res.redirect("/");
        }

        req.user = user;
        res.locals.user = user;

        return next();
      } catch (err) {
        // فقط در صورت انقضای توکن، سراغ Refresh Token برو
        if (err.name !== "TokenExpiredError") {
          return next(err);
        }
      }
    }

    // Access Token وجود ندارد یا منقضی شده است
    const refreshToken = req.cookies["refresh-token"];

    if (!refreshToken) {
      req.flash("error", "Please Login First!");
      return res.redirect("/");
    }

    const storedToken = await RefreshTokenModel.verifyToken(refreshToken);

    if (!storedToken) {
      res.clearCookie("access-token", { path: "/" });
      res.clearCookie("refresh-token", { path: "/" });
      return res.redirect("/");
    }

    const user = await UserModel.findById(storedToken.user).lean();

    if (!user) {
      await RefreshTokenModel.revokeToken(refreshToken);

      res.clearCookie("access-token", { path: "/" });
      res.clearCookie("refresh-token", { path: "/" });

      req.flash("error", "Please Login First!");
      return res.redirect("/");
    }

    // صدور Access Token جدید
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

    req.user = user;
    res.locals.user = user;

    return next();
  } catch (err) {
    return next(err);
  }
};
