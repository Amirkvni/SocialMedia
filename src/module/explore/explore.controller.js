const { getUserInfo } = require("../../utils/helper");
const PostModel = require("./../../models/Post");
const UserModel = require("./../../models/User");
const CommentModel = require("./../../models/Comment");
const LikeModel = require("./../../models/Like");
const FollowModel = require("./../../models/Follow");

exports.getExplore = async (req, res, next) => {
  try {
    const currentUser = req.user;

    const user = req.user;

    // Get users that current user follows
    const following = await FollowModel.find({
      follower: user._id,
    }).select("following");

    const followingIDs = following.map((item) => item.following);

    // Get all public users + current user + followed users
    const allowedUsers = await UserModel.find({
      $or: [
        { private: false },
        { _id: user._id },
        { _id: { $in: followingIDs } },
      ],
    }).select("_id");

    const allowedUserIDs = allowedUsers.map((item) => item._id);

    // Get posts from allowed users
    const posts = await PostModel.find({
      user: { $in: allowedUserIDs },
    })
      .sort({ createdAt: -1 })
      .populate("user", "username name profilePicture isVerified")
      .lean();

    // Get post statistics
    const postsWithStats = await Promise.all(
      posts.map(async (post) => {
        const [likesCount, commentsCount] = await Promise.all([
          LikeModel.countDocuments({ post: post._id }),
          CommentModel.countDocuments({ post: post._id }),
        ]);

        return {
          ...post,
          likesCount,
          commentsCount,
        };
      }),
    );

    const userInfo = await getUserInfo(user._id);

    return res.render("explore/index", {
      posts: postsWithStats,
      currentUser,
      user: userInfo,
    });
  } catch (error) {
    console.log(error);
    next(error);
  }
};

exports.searchUsers = async (req, res, next) => {
  try {
    const q = (req.query.q || "").trim();

    if (!q) {
      return res.json([]);
    }

    const escapedQuery = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escapedQuery, "i");

    const users = await UserModel.find({
      _id: { $ne: req.user._id },

      $or: [{ username: regex }, { name: regex }],
    })
      .select("username name profilePicture isVerified")
      .limit(10)
      .lean();

    return res.json(users);
  } catch (err) {
    next(err);
  }
};
