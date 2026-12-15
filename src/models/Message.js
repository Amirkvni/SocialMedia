const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
    },

    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    text: {
      type: String,
      trim: true,
      default: "",
      maxlength: 5000,
    },
    type: {
      type: String,
      enum: ["text", "post"],
      default: "text",
    },
    sharedPost: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Post",
      default: null,
    },

    readBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
  },
  {
    timestamps: true,
  },
);

messageSchema.index({ conversation: 1, createdAt: -1 });
messageSchema.pre("validate", function () {
  if (this.type === "text" && !this.text?.trim()) {
    this.invalidate("text", "Message text is required.");
  }

  if (this.type === "post" && !this.sharedPost) {
    this.invalidate("sharedPost", "Shared post is required.");
  }
});
module.exports = mongoose.model("Message", messageSchema);
