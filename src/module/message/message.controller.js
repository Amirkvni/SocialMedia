const crypto = require("crypto");

const UserModel = require("./../../models/User");
const ConversationModel = require("./../../models/Conversation");
const MessageModel = require("./../../models/Message");
const PostModel = require("./../../models/Post");
const FollowModel = require("./../../models/Follow");
const mongoose = require("mongoose");
// تولید شناسه یکتای ۱۵ رقمی
function generateConversationID() {
  const number = crypto.randomBytes(8).readBigUInt64BE();

  return (100000000000000n + (number % 900000000000000n)).toString();
}
async function getOrCreateConversation(userId, targetUserId) {
  const participants = [userId.toString(), targetUserId.toString()].sort();

  const pairKey = participants.join(":");

  let conversation = await ConversationModel.findOne({ pairKey });

  if (!conversation) {
    try {
      conversation = await ConversationModel.create({
        conversationID: generateConversationID(),
        participants,
        pairKey,
      });
    } catch (error) {
      if (error.code === 11000) {
        conversation = await ConversationModel.findOne({ pairKey });
      } else {
        throw error;
      }
    }
  }

  if (!conversation) {
    throw new Error("Could not create or find conversation.");
  }

  return conversation;
}
// دریافت لیست Conversationها
async function getInbox(userId) {
  const conversations = await ConversationModel.find({
    participants: userId,
  })
    .populate("participants", "username name profilePicture isVerified")
    .populate("lastMessage", "sender readBy text createdAt")
    .sort({ updatedAt: -1 })
    .lean();

  return conversations.map((conversation) => {
    const lastMessage = conversation.lastMessage;

    const isUnread =
      lastMessage &&
      lastMessage.sender.toString() !== userId.toString() &&
      !lastMessage.readBy.some((id) => id.toString() === userId.toString());

    return {
      ...conversation,

      otherUser: conversation.participants.find(
        (participant) => participant._id.toString() !== userId.toString(),
      ),

      isUnread: Boolean(isUnread),
    };
  });
}

// صفحه Inbox
exports.showInboxPage = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const currentUser = req.user;

    const conversations = await getInbox(userId);

    return res.render("message/inbox", {
      user: req.user,
      conversations,
      selectedConversation: null,
      newChatUser: null,
      messages: [],
      currentUser,
    });
  } catch (err) {
    next(err);
  }
};

// ایجاد یا باز کردن Conversation
exports.openConversation = async (req, res, next) => {
  try {
    const currentUser = req.user;
    const { username } = req.params;

    const targetUser = await UserModel.findOne({ username }).select(
      "_id username name profilePicture isVerified",
    );

    if (!targetUser) {
      req.flash("error", "User not found.");
      return res.redirect("/direct/inbox");
    }

    if (currentUser._id.toString() === targetUser._id.toString()) {
      return res.redirect("/direct/inbox");
    }

    const participants = [
      currentUser._id.toString(),
      targetUser._id.toString(),
    ].sort();

    const pairKey = participants.join(":");

    const conversation = await ConversationModel.findOne({ pairKey });

    // اگر مکالمه از قبل وجود داشته باشد
    if (conversation) {
      return res.redirect(`/direct/${conversation.conversationID}`);
    }

    // اگر وجود نداشته باشد، فعلاً چیزی ایجاد نمی‌کنیم
    return res.render("message/inbox", {
      user: currentUser,
      currentUser,
      conversations: await getInbox(currentUser._id),
      selectedConversation: null,
      newChatUser: targetUser,
      messages: [],
    });
  } catch (error) {
    next(error);
  }
};

// نمایش یک Conversation
exports.showConversation = async (req, res, next) => {
  try {
    const { conversationID } = req.params;
    const currentUser = req.user;

    // دریافت لیست سمت چپ
    const conversations = await getInbox(currentUser._id);

    // پیدا کردن Conversation انتخاب‌شده
    const selectedConversation = conversations.find(
      (item) => item.conversationID === conversationID,
    );

    if (!selectedConversation) {
      req.flash("error", "Conversation not found.");
      return res.redirect("/direct/inbox");
    }

    const messages = await MessageModel.find({
      conversation: selectedConversation._id,
    })
      .populate("sender", "username name profilePicture")
      .populate({
        path: "sharedPost",
        populate: {
          path: "user",
          select: "username name profilePicture",
        },
      })
      .sort({ createdAt: 1 })
      .lean();

    // علامت‌گذاری پیام‌های دریافتی به‌عنوان خوانده‌شده
    await MessageModel.updateMany(
      {
        conversation: selectedConversation._id,
        sender: { $ne: currentUser._id },
        readBy: { $ne: currentUser._id },
      },
      {
        $addToSet: { readBy: currentUser._id },
      },
    );

    return res.render("message/inbox", {
      user: currentUser,
      currentUser,
      conversations,
      selectedConversation,
      newChatUser: null,
      messages,
    });
  } catch (error) {
    next(error);
  }
};
exports.sendMessage = async (req, res, next) => {
  try {
    const currentUser = req.user;
    const { username } = req.params;
    const messageText = req.body.text?.trim();

    if (!messageText) {
      return res.redirect("/direct/inbox");
    }

    const targetUser = await UserModel.findOne({ username }).select("_id");

    if (!targetUser) {
      req.flash("error", "User not found.");
      return res.redirect("/direct/inbox");
    }

    if (currentUser._id.toString() === targetUser._id.toString()) {
      return res.redirect("/direct/inbox");
    }

    const conversation = await getOrCreateConversation(
      currentUser._id,
      targetUser._id,
    );
    // ایجاد پیام اول
    const message = await MessageModel.create({
      conversation: conversation._id,
      sender: currentUser._id,
      text: messageText,
      readBy: [currentUser._id],
    });

    conversation.lastMessage = message._id;
    await conversation.save();

    return res.redirect(`/direct/${conversation.conversationID}`);
  } catch (error) {
    next(error);
  }
};
exports.sendMessageToConversation = async (req, res, next) => {
  try {
    const currentUser = req.user;
    const { conversationID } = req.params;
    const messageText = req.body.text?.trim();

    const conversation = await ConversationModel.findOne({
      conversationID,
      participants: currentUser._id,
    });

    if (!conversation) {
      req.flash("error", "Conversation not found.");
      return res.redirect("/direct/inbox");
    }

    if (!messageText) {
      return res.redirect(`/direct/${conversationID}`);
    }

    const message = await MessageModel.create({
      conversation: conversation._id,
      sender: currentUser._id,
      text: messageText,
      readBy: [currentUser._id],
    });

    conversation.lastMessage = message._id;
    await conversation.save();

    return res.redirect(`/direct/${conversationID}`);
  } catch (error) {
    next(error);
  }
};
exports.sharePost = async (req, res, next) => {
  try {
    const currentUser = req.user;

    const { postId, recipientIds } = req.body;

    // بررسی ورودی‌ها
    if (!postId || !Array.isArray(recipientIds) || recipientIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid share request.",
      });
    }

    // حذف شناسه‌های تکراری و جلوگیری از ارسال به خود
    const uniqueRecipientIds = [
      ...new Set(recipientIds.map((id) => id.toString())),
    ].filter((id) => id !== currentUser._id.toString());

    if (!uniqueRecipientIds.length || uniqueRecipientIds.length > 20) {
      return res.status(400).json({
        success: false,
        message: "Invalid recipients.",
      });
    }

    // پیدا کردن پست
    const post = await PostModel.findById(postId);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Post not found.",
      });
    }

    // بررسی اینکه کاربر اجازه مشاهده و اشتراک‌گذاری پست را دارد
    // این قسمت باید با قوانین Privacy پروژه‌ات هماهنگ شود.

    // بررسی گیرنده‌ها
    const recipients = await UserModel.find({
      _id: { $in: uniqueRecipientIds },
    }).select("_id");

    if (recipients.length !== uniqueRecipientIds.length) {
      return res.status(400).json({
        success: false,
        message: "One or more users were not found.",
      });
    }

    // ارسال پست برای هر گیرنده
    for (const recipient of recipients) {
      const conversation = await getOrCreateConversation(
        currentUser._id,
        recipient._id,
      );

      const message = await MessageModel.create({
        conversation: conversation._id,
        sender: currentUser._id,
        type: "post",
        text: "",
        sharedPost: post._id,
        readBy: [currentUser._id],
      });

      conversation.lastMessage = message._id;
      await conversation.save();
    }

    return res.json({
      success: true,
      message: "Post shared successfully.",
    });
  } catch (error) {
    next(error);
  }
};
exports.searchShareUsers = async (req, res, next) => {
  try {
    const currentUserId = req.user._id;

    const query = req.query.q?.trim();
    console.log(query);

    let users = [];

    // حالت اول: هنوز چیزی سرچ نشده
    // نمایش کاربرانی که currentUser آن‌ها را Follow کرده
    if (!query) {
      const follows = await FollowModel.find({
        follower: currentUserId,
      })
        .populate({
          path: "following",
          select: "_id username name profilePicture",
        })
        .lean();

      users = follows.map((follow) => follow.following).filter(Boolean);
    }

    // حالت دوم: جست‌وجو در تمام کاربران دیتابیس
    else {
      const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      users = await UserModel.find({
        _id: { $ne: currentUserId },
        $or: [
          {
            username: {
              $regex: escapedQuery,
              $options: "i",
            },
          },
          {
            name: {
              $regex: escapedQuery,
              $options: "i",
            },
          },
        ],
      })
        .select("_id username name profilePicture")
        .limit(20)
        .lean();
    }

    return res.json({
      success: true,
      users,
    });
  } catch (error) {
    console.log(error);
    next(error);
  }
};

exports.deleteConversation = async (req, res, next) => {
  try {
    const { conversationId } = req.params;
    const currentUserId = req.user._id;

    // Validate ID
    if (!mongoose.isValidObjectId(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID.",
      });
    }

    // Check conversation and user permission
    const conversation = await ConversationModel.findOne({
      _id: conversationId,
      participants: currentUserId,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    // Delete all messages
    await MessageModel.deleteMany({
      conversation: conversation._id,
    });

    // Delete conversation
    await ConversationModel.findByIdAndDelete(conversation._id);

    return res.status(200).json({
      success: true,
      message: "Conversation deleted successfully.",
      conversationId: conversation._id,
    });
  } catch (error) {
    next(error);
  }
};

exports.searchDirectUsers = async (req, res, next) => {
  try {
    const { q = "" } = req.query;
    const currentUserId = req.user._id;

    const searchCondition = q.trim()
      ? {
          $or: [
            { username: { $regex: q.trim(), $options: "i" } },
            { name: { $regex: q.trim(), $options: "i" } },
          ],
        }
      : {};

    // Find users, excluding current user
    const users = await UserModel.find({
      _id: { $ne: currentUserId },
      ...searchCondition,
    })
      .select("username name profilePicture isVerified")
      .limit(15)
      .lean();

    // Find existing conversations with these users
    const conversations = await ConversationModel.find({
      participants: {
        $all: [currentUserId, ...users.map((user) => user._id)],
      },
      $expr: {
        $eq: [{ $size: "$participants" }, 2],
      },
    })
      .select("conversationID participants")
      .lean();

    // Map each other user's ID to their conversation
    const conversationMap = new Map();

    conversations.forEach((conversation) => {
      const otherUserId = conversation.participants.find(
        (participantId) =>
          participantId.toString() !== currentUserId.toString(),
      );

      if (otherUserId) {
        conversationMap.set(
          otherUserId.toString(),
          conversation.conversationID,
        );
      }
    });

    const result = users.map((user) => ({
      ...user,
      conversationID: conversationMap.get(user._id.toString()) || null,
    }));

    return res.json({
      success: true,
      users: result,
    });
  } catch (error) {
    next(error);
  }
};
