const mongoose = require("mongoose");

const conversationSchema = new mongoose.Schema(
  {
    conversationID: {
      type: String,
      required: true,
      unique: true,
    },

    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
    ],

    lastMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message",
      default: null,
    },

    pairKey: {
      type: String,
      required: true,
      unique: true,
    },
  },
  {
    timestamps: true,
  },
);

conversationSchema.path("participants").validate(function (participants) {
  return (
    Array.isArray(participants) &&
    participants.length === 2 &&
    participants[0].toString() !== participants[1].toString()
  );
}, "A conversation must have two different participants.");

conversationSchema.index({ participants: 1 });

module.exports = mongoose.model("Conversation", conversationSchema);
