const UserModel = require("./../../models/User");
const bcrypt = require("bcryptjs");
const { settingSchema } = require("./setting.validator");
const EmailVerificationModel = require("./../../models/EmailVerification");
const {
  generateVerificationCode,
  hashVerificationCode,
} = require("./../../utils/emailVerification");
const { sendEmail } = require("./../../services/mail.service");

const {
  emailVerificationTemplate,
} = require("./../../services/emailTemplates");
const uploadToCloudinary = require("../../utils/uploadToCloudinary");

exports.editProfile = async (req, res, next) => {
  try {
    const user = await UserModel.findOne({ _id: req.user._id });
    const currentUser = req.user;

    return res.render("setting/edit", { user, currentUser });
  } catch (error) {
    next(error);
  }
};
exports.updateProfile = async (req, res, next) => {
  try {
    const userID = req.user._id;
    const { name, username, biography, website } = req.body;
    await settingSchema.validate(
      { name, username, biography, website },
      { abortEarly: false, stripUnknown: true },
    );
    const user = await UserModel.findById(userID);

    if (!user) {
      req.flash("error", "User not found!");
      return res.redirect("/");
    }

    const trimmedUsername = username.trim();

    // Check duplicate username
    const duplicateUsername = await UserModel.findOne({
      username: trimmedUsername,
      _id: { $ne: userID },
    });

    if (duplicateUsername) {
      req.flash("error", "This username is already taken.");
      return res.redirect("/accounts/edit");
    }

    user.name = name.trim();
    user.username = trimmedUsername;
    user.biography = biography?.trim() || "";
    user.website = website?.trim() || "";

    // Update profile picture
    if (req.file) {
      const result = await uploadToCloudinary(
        req.file.path,
        "neko-social/profiles",
      );

      user.profilePicture = result.secure_url;
    }

    await user.save();

    req.flash("success", "Profile updated successfully!");

    return res.redirect("/accounts/edit");
  } catch (err) {
    next(err);
  }
};
exports.getPrivacy = async (req, res, next) => {
  try {
    const user = await UserModel.findOne({ _id: req.user._id });
    const currentUser = req.user;

    return res.render("setting/privacy", { user, currentUser });
  } catch (error) {
    next(error);
  }
};
exports.updatePrivacy = async (req, res, next) => {
  try {
    const isPrivate = req.body.private === "true";

    await UserModel.findByIdAndUpdate(req.user._id, {
      private: isPrivate,
    });

    req.flash(
      "success",
      `Your account is now ${isPrivate ? "private" : "public"}.`,
    );

    return res.redirect("/accounts/privacy");
  } catch (err) {
    next(err);
  }
};

exports.updateEmail = async (req, res, next) => {
  try {
    const normalizedEmail = req.body.email?.trim().toLowerCase();

    const user = await UserModel.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (!normalizedEmail) {
      return res.status(400).json({
        success: false,
        message: "Please enter an email address.",
      });
    }

    if (user.email?.toLowerCase() === normalizedEmail) {
      return res.status(400).json({
        success: false,
        message: "This is already your current email.",
      });
    }

    const duplicateEmail = await UserModel.findOne({
      email: normalizedEmail,
      _id: { $ne: user._id },
    });

    if (duplicateEmail) {
      return res.status(409).json({
        success: false,
        message: "This email is already registered.",
      });
    }

    const code = generateVerificationCode();

    await EmailVerificationModel.findOneAndUpdate(
      { user: user._id },
      {
        email: normalizedEmail,
        codeHash: hashVerificationCode(code),
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        attempts: 0,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );

    try {
      await sendEmail({
        to: normalizedEmail,
        subject: "Neko Social - Email Verification",
        html: emailVerificationTemplate(code),
      });
    } catch (error) {
      await EmailVerificationModel.deleteOne({ user: user._id });
      throw error;
    }

    return res.json({
      success: true,
      message: "Verification code sent successfully.",
    });
  } catch (err) {
    next(err);
  }
};

exports.verifyEmailChange = async (req, res, next) => {
  try {
    const code = req.body.code?.trim();

    const verification = await EmailVerificationModel.findOne({
      user: req.user._id,
    });

    if (!verification) {
      return res.status(404).json({
        success: false,
        message: "Verification request not found. Please try again.",
      });
    }

    if (verification.expiresAt <= new Date()) {
      await verification.deleteOne();

      return res.status(400).json({
        success: false,
        message: "Verification code has expired. Please request a new one.",
      });
    }

    if (verification.attempts >= 5) {
      await verification.deleteOne();

      return res.status(429).json({
        success: false,
        message: "Too many attempts. Please request a new code.",
      });
    }

    const submittedCodeHash = hashVerificationCode(code);

    if (submittedCodeHash !== verification.codeHash) {
      verification.attempts += 1;
      await verification.save();

      return res.status(400).json({
        success: false,
        message: "Incorrect verification code.",
      });
    }

    const duplicateEmail = await UserModel.findOne({
      email: verification.email,
      _id: { $ne: req.user._id },
    });

    if (duplicateEmail) {
      await verification.deleteOne();

      return res.status(409).json({
        success: false,
        message: "This email is already registered.",
      });
    }

    const user = await UserModel.findById(req.user._id);

    if (!user) {
      await verification.deleteOne();

      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    user.email = verification.email;

    await user.save();
    await verification.deleteOne();

    return res.json({
      success: true,
      message: "Email updated successfully!",
    });
  } catch (err) {
    next(err);
  }
};

exports.updatePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    const user = await UserModel.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "All password fields are required.",
      });
    }

    const isPasswordCorrect = await bcrypt.compare(
      currentPassword,
      user.password,
    );

    if (!isPasswordCorrect) {
      return res.status(400).json({
        success: false,
        message: "Current password is incorrect.",
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 8 characters.",
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "New passwords do not match.",
      });
    }

    if (newPassword === currentPassword) {
      return res.status(400).json({
        success: false,
        message: "New password must be different from the current password.",
      });
    }

    user.password = await bcrypt.hash(newPassword, 10);

    await user.save();

    return res.json({
      success: true,
      message: "Your password has been changed successfully!",
    });
  } catch (err) {
    next(err);
  }
};
exports.showEditProfile = async (req, res) => {
  const currentUser = req.user;

  res.render("setting/edit-profile", { currentUser });
};
exports.showEditPrivacy = async (req, res) => {
  const currentUser = req.user;

  res.render("setting/edit-privacy", { currentUser });
};
