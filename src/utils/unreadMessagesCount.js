const ConversationModel = require("../models/Conversation");
const MessageModel = require("../models/Message");

const getUnreadMessagesCount = async (userId) => {
  const unreadConversations = await MessageModel.distinct("conversation", {
    sender: { $ne: userId },
    readBy: { $ne: userId },
    conversation: {
      $in: await ConversationModel.distinct("_id", {
        participants: userId,
      }),
    },
  });

  return unreadConversations.length;
};

module.exports = {
  getUnreadMessagesCount,
};
