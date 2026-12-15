const { getUnreadMessagesCount } = require("../utils/unreadMessagesCount");

const unreadMessages = async (req, res, next) => {
  try {
    if (!req.user) {
      res.locals.unreadMessagesCount = 0;
      return next();
    }

    res.locals.unreadMessagesCount = await getUnreadMessagesCount(req.user._id);

    next();
  } catch (error) {
    next(error);
  }
};

module.exports = unreadMessages;
