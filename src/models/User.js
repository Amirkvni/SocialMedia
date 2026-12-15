const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      unique: true,
      required: true,
      lowercase: true,
    },

    username: {
      type: String,
      unique: true,
      required: true,
    },
    biography: {
      type: String,
    },

    name: {
      type: String,
    },
    password: {
      type: String,
      required: true,
    },
    profilePicture: { type: String },
    role: {
      type: String,
      required: true,
      enum: ["USER", "ADMIN"],
      default: "USER",
    },
    private: {
      type: Boolean,
      default: false,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    website: {
      type: String,
      trim: true,
      default: "",
      maxlength: 2048,
    },
  },
  {
    timestamps: true,
  },
);
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;

  this.password = await bcrypt.hash(this.password, 10);
});
const model = mongoose.model("User", userSchema);

module.exports = model;
