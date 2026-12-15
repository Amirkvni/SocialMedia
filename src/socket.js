const jwt = require("jsonwebtoken");
const ConversationModel = require("./models/Conversation");
const MessageModel = require("./models/Message");

module.exports = (io) => {
  // احراز هویت اتصال Socket
  io.use((socket, next) => {
    try {
      const cookies = socket.handshake.headers.cookie || "";

      const accessToken = cookies
        .split("; ")
        .find((cookie) => cookie.startsWith("access-token="))
        ?.split("=")
        .slice(1)
        .join("=");

      if (!accessToken) {
        return next(new Error("Authentication required"));
      }

      const payload = jwt.verify(
        decodeURIComponent(accessToken),
        process.env.JWT_SECRET,
      );

      socket.userID = payload.userID;

      next();
    } catch (error) {
      next(new Error("Invalid or expired token"));
    }
  });

  io.on("connection", (socket) => {

    // اتاق اختصاصی هر کاربر
    socket.join(`user:${socket.userID}`);

    // ورود به اتاق Conversation
    socket.on("conversation:join", async (conversationID, callback) => {
      try {
        const conversation = await ConversationModel.findOne({
          conversationID,
          participants: socket.userID,
        });

        if (!conversation) {
          return callback?.({
            success: false,
            message: "Conversation not found",
          });
        }

        socket.join(`conversation:${conversationID}`);

        callback?.({ success: true });
      } catch (error) {
        callback?.({
          success: false,
          message: "Could not join conversation",
        });
      }
    });

    // ارسال پیام
    socket.on("message:send", async (data, callback) => {
      try {
        const { conversationID, text } = data;
        const messageText = text?.trim();

        if (!conversationID || !messageText || messageText.length > 5000) {
          return callback?.({
            success: false,
            message: "Invalid message",
          });
        }

        // بررسی عضویت کاربر در Conversation
        const conversation = await ConversationModel.findOne({
          conversationID,
          participants: socket.userID,
        });

        if (!conversation) {
          return callback?.({
            success: false,
            message: "Conversation not found",
          });
        }

        // ذخیره پیام در دیتابیس
        const message = await MessageModel.create({
          conversation: conversation._id,
          sender: socket.userID,
          text: messageText,
          readBy: [socket.userID],
        });

        // به‌روزرسانی آخرین پیام
        conversation.lastMessage = message._id;
        await conversation.save();

        await message.populate("sender", "username name profilePicture");

        // ارسال پیام به تمام اعضای اتاق
        io.to(`conversation:${conversationID}`).emit("message:new", message);

        callback?.({
          success: true,
          message: "Message sent",
        });
      } catch (error) {
        console.error("Socket message error:", error);

        callback?.({
          success: false,
          message: "Could not send message",
        });
      }
    });

    socket.on("disconnect", () => {
      console.log("User disconnected:", socket.userID);
    });
  });
};
