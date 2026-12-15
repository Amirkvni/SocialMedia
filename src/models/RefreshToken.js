const mongoose = require("mongoose");
const { v4: uuidv4 } = require("uuid");
const crypto = require("crypto");

const RefreshTokenSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    token: {
      type: String,
      unique: true,
      required: true,
    },

    expire: {
      type: Date,
      required: true,
    },

    revokedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);
function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}
RefreshTokenSchema.statics.createToken = async function (user) {
  const expireInDays = +process.env.REFRESH_TOKEN_EXPIRE;
  if (!Number.isFinite(expireInDays) || expireInDays <= 0) {
    throw new Error("Invalid REFRESH_TOKEN_EXPIRE");
  }
  const rawToken = uuidv4();
  await this.create({
    user: user._id,
    token: hashToken(rawToken),
    expire: new Date(Date.now() + expireInDays * 24 * 60 * 60 * 1000),
  });
  return rawToken;
};
RefreshTokenSchema.statics.verifyToken = async function (rawToken) {
  const document = await this.findOne({
    token: hashToken(rawToken),
    expire: { $gt: new Date() },
    revokedAt: null,
  });
  if (!document) {
    return null;
  }
  return document;
};
RefreshTokenSchema.statics.revokeToken = async function (rawToken) {
  return this.updateOne(
    {
      token: hashToken(rawToken),
      expire: { $gt: new Date() },
      revokedAt: null,
    },
    {
      $set: { revokedAt: new Date() },
    },
  );
};
const model = mongoose.model("RefreshToken", RefreshTokenSchema);

module.exports = model;
