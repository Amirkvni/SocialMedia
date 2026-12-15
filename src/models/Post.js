const mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    media: {
      type: {
        type: String,
        enum: ["image", "video"],
        required: true,
      },
      path: {
        type: String,
        required: true,
      },
      filename: {
        type: String,
        required: true,
      },
    },

    description: {
      type: String,
      required: true,
    },

    hashtags: {
      type: [String],
      default: [],
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

module.exports = mongoose.model("Post", schema);
