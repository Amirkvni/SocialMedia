const { getUserInfo } = require("./../../utils/helper");
const FollowModel = require("./../../models/Follow");
const PostModel = require("./../../models/Post");
const LikeModel = require("./../../models/Like");
const SaveModel = require("./../../models/Save");
const StoryModel = require("./../../models/Story");
const MessageModel = require("./../../models/Message");

const FollowRequestModel = require("./../../models/FollowRequest");

const CommentModel = require("./../../models/Comment");

exports.showHomeView = async (req, res, next) => {
  try {
    const currentUser = req.user;

    const following = await FollowModel.find({
      follower: currentUser._id,
    }).select("following");

    const followingIDs = following.map((item) => item.following);

    const posts = await PostModel.find({
      user: { $in: [...followingIDs, currentUser._id] },
    })
      .populate("user", "username name profilePicture isVerified")
      .sort({ createdAt: -1 })
      .lean();

    const postsWithStats = await Promise.all(
      posts.map(async (post) => {
        const [
          likesCount,
          commentsCount,
          isLiked,
          isSaved,
          likedBy,
          sharesCount,
        ] = await Promise.all([
          LikeModel.countDocuments({ post: post._id }),
          CommentModel.countDocuments({ post: post._id }),

          LikeModel.exists({
            post: post._id,
            user: currentUser._id,
          }),

          SaveModel.exists({
            post: post._id,
            user: currentUser._id,
          }),

          LikeModel.find({
            post: post._id,
            user: { $in: followingIDs },
          })
            .populate("user", "username profilePicture")
            .sort({ createdAt: -1 })
            .limit(3)
            .lean(),
          MessageModel.countDocuments({
            sharedPost: post._id,
            type: "post",
          }),
        ]);

        return {
          ...post,
          likesCount,
          commentsCount,
          sharesCount,
          isLiked: Boolean(isLiked),
          isSaved: Boolean(isSaved),
          likedBy,
        };
      }),
    );

    const user = await getUserInfo(currentUser._id);

    const allStories = await StoryModel.find({
      user: { $in: [...followingIDs, user._id] },
      expiresAt: { $gt: new Date() },

      $or: [
        // استوری‌های خود کاربر همیشه نمایش داده شوند
        { user: user._id },

        // استوری‌هایی که هنوز ندیده است
        { viewers: { $ne: user._id } },
      ],
    })
      .populate("user", "profilePicture username")
      .sort({ createdAt: 1 })
      .lean();

    // گروه‌بندی استوری‌ها بر اساس صاحب آن‌ها
    const storiesMap = new Map();

    allStories.forEach((story) => {
      const ownerID = story.user._id.toString();

      if (!storiesMap.has(ownerID)) {
        storiesMap.set(ownerID, {
          user: story.user,
          stories: [],
        });
      }

      storiesMap.get(ownerID).stories.push(story);
    });

    const stories = [...storiesMap.values()];

    stories.sort((a, b) => {
      const aIsCurrentUser = a.user._id.toString() === user._id.toString();

      const bIsCurrentUser = b.user._id.toString() === user._id.toString();

      return Number(bIsCurrentUser) - Number(aIsCurrentUser);
    });
    const followRequests = await FollowRequestModel.find({
      receiver: req.user._id,
    })
      .populate("sender", "username name profilePicture isVerified")
      .sort({ createdAt: -1 })
      .lean();
    return res.render("index", {
      user,
      currentUser,
      posts: postsWithStats,
      stories,
      returnTo: "/home",
      followRequests,
    });
  } catch (error) {
    next(error);
  }
};
