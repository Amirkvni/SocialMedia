const UserModel = require("./../../models/User");
const SaveModel = require("./../../models/Save");
const LikeModel = require("./../../models/Like");
const CommentModel = require("./../../models/Comment");
const { getUserInfo } = require("../../utils/helper");
const checkAccess = require("../../utils/checkAccess");
const FollowModel = require("./../../models/Follow");
const PostModel = require("./../../models/Post");
const StoryModel = require("./../../models/Story");
const MessageModel = require("./../../models/Message");
const BlockModel = require("./../../models/Block");
const NotificationModel = require("./../../models/Notification");

const FollowRequestModel = require("./../../models/FollowRequest");

exports.showSavedPage = async (req, res, next) => {
  try {
    const user = req.user;

    const posts = await SaveModel.find({ user: user._id })
      .populate("post")
      .sort({ createdAt: -1 })
      .lean();

    const postsWithStats = await Promise.all(
      posts.map(async (savedPost) => {
        if (!savedPost.post) return null;

        const postID = savedPost.post._id;

        const [likesCount, commentsCount] = await Promise.all([
          LikeModel.countDocuments({ post: postID }),
          CommentModel.countDocuments({ post: postID }),
        ]);

        return {
          ...savedPost,
          post: {
            ...savedPost.post,
            likesCount,
            commentsCount,
          },
        };
      }),
    );

    const userInfo = await getUserInfo(user._id);

    return res.render("post/saves", {
      posts: postsWithStats.filter(Boolean),
      user: userInfo,
      currentUser: user,
    });
  } catch (error) {
    next(error);
  }
};

exports.showUserProfilePage = async (req, res, next) => {
  try {
    const currentUser = req.user;
    const { username } = req.params;

    // Find profile owner
    const profileUser = await UserModel.findOne({ username })
      .select("name username biography profilePicture isVerified private")
      .lean();

    if (!profileUser) {
      return res.status(404).render("404");
    }

    const isOwnProfile =
      currentUser._id.toString() === profileUser._id.toString();

    // Check block status
    let isBlockedByMe = false;
    let hasBlockedMe = false;

    if (!isOwnProfile) {
      [isBlockedByMe, hasBlockedMe] = await Promise.all([
        BlockModel.exists({
          blocker: currentUser._id,
          blocked: profileUser._id,
        }),

        BlockModel.exists({
          blocker: profileUser._id,
          blocked: currentUser._id,
        }),
      ]);

      isBlockedByMe = !!isBlockedByMe;
      hasBlockedMe = !!hasBlockedMe;
    }

    // Blocked profiles must not expose their content or relationship lists
    if (isBlockedByMe || hasBlockedMe) {
      return res.render("profile/index", {
        user: profileUser,
        currentUser,
        username,

        followed: false,
        followRequestSent: false,

        userFollowers: [],
        userFollowings: [],

        page: profileUser,
        posts: [],
        stories: [],

        hasAccess: false,
        isBlockedByMe,
        hasBlockedMe,
      });
    }

    // Check access
    const hasAccess =
      isOwnProfile || (await checkAccess(currentUser._id, username));

    // Check follow status and pending request
    const [followed, followRequestSent, userFollowers, userFollowings] =
      await Promise.all([
        FollowModel.exists({
          follower: currentUser._id,
          following: profileUser._id,
        }),

        FollowRequestModel.exists({
          sender: currentUser._id,
          receiver: profileUser._id,
        }),

        FollowModel.find({
          following: profileUser._id,
        })
          .select("follower")
          .populate("follower", "name username _id profilePicture"),

        FollowModel.find({
          follower: profileUser._id,
        })
          .select("following")
          .populate("following", "name username _id profilePicture"),
      ]);
    const postsCount = await PostModel.countDocuments({
      user: profileUser._id,
    });
    // Private profile without access
    if (!hasAccess) {
      return res.render("profile/index", {
        user: profileUser,
        currentUser,
        username,

        followed: Boolean(followed),
        followRequestSent: Boolean(followRequestSent),

        userFollowers,
        userFollowings,

        page: profileUser,
        posts: [],
        postsCount,
        stories: [],

        hasAccess: false,
        isBlockedByMe: false,
        hasBlockedMe: false,
      });
    }

    // Get stories of profile owner
    const allStories = await StoryModel.find({
      user: profileUser._id,
      expiresAt: { $gt: new Date() },
    })
      .populate("user", "username profilePicture isVerified")
      .sort({ createdAt: 1 })
      .lean();

    // Same stories structure as Home page
    const stories = allStories.length
      ? [
          {
            user: allStories[0].user,
            stories: allStories,
          },
        ]
      : [];

    // Get posts
    const posts = await PostModel.find({
      user: profileUser._id,
    })
      .sort({ _id: -1 })
      .lean();

    const postsWithStats = await Promise.all(
      posts.map(async (post) => {
        const [likesCount, commentsCount, sharesCount] = await Promise.all([
          LikeModel.countDocuments({ post: post._id }),

          CommentModel.countDocuments({ post: post._id }),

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
        };
      }),
    );

    return res.render("profile/index", {
      user: profileUser,
      currentUser,
      username,

      followed: Boolean(followed),
      followRequestSent: Boolean(followRequestSent),

      userFollowers,
      userFollowings,

      page: profileUser,
      posts: postsWithStats,
      postsCount,
      stories,

      hasAccess: true,
      isBlockedByMe: false,
      hasBlockedMe: false,
    });
  } catch (err) {
    next(err);
  }
};
const getFollowList = async (req, res, next, listType) => {
  try {
    const { username } = req.params;
    const currentUserId = req.user._id;

    // پیدا کردن صاحب پروفایل
    const profileUser = await UserModel.findOne({ username })
      .select("_id username private")
      .lean();

    if (!profileUser) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    // بررسی بلاک بودن دوطرفه
    const isBlocked = await BlockModel.exists({
      $or: [
        { blocker: currentUserId, blocked: profileUser._id },
        { blocker: profileUser._id, blocked: currentUserId },
      ],
    });

    if (isBlocked) {
      return res.status(403).json({
        success: false,
        message: "You cannot access this user's follow list.",
      });
    }

    // بررسی دسترسی به پروفایل خصوصی
    const isOwnProfile =
      currentUserId.toString() === profileUser._id.toString();

    const isFollowingProfile = await FollowModel.exists({
      follower: currentUserId,
      following: profileUser._id,
    });

    if (profileUser.private && !isOwnProfile && !isFollowingProfile) {
      return res.status(403).json({
        success: false,
        message: "This account is private.",
      });
    }

    // دریافت لیست Followers یا Following
    const followQuery =
      listType === "followers"
        ? { following: profileUser._id }
        : { follower: profileUser._id };

    const followDocuments = await FollowModel.find(followQuery)
      .populate({
        path: listType === "followers" ? "follower" : "following",
        select: "_id name username profilePicture isVerified private",
      })
      .sort({ createdAt: -1 })
      .lean();

    // استخراج اطلاعات کاربران
    let users = followDocuments
      .map((item) =>
        listType === "followers" ? item.follower : item.following,
      )
      .filter(Boolean);

    const userIds = users.map((item) => item._id);

    // دریافت وضعیت Follow و Follow Request کاربران
    const [followedUsers, pendingRequests, blockedUsers] = await Promise.all([
      FollowModel.find({
        follower: currentUserId,
        following: { $in: userIds },
      })
        .select("following")
        .lean(),

      FollowRequestModel.find({
        sender: currentUserId,
        receiver: { $in: userIds },
      })
        .select("receiver")
        .lean(),

      BlockModel.find({
        $or: [
          {
            blocker: currentUserId,
            blocked: { $in: userIds },
          },
          {
            blocked: currentUserId,
            blocker: { $in: userIds },
          },
        ],
      })
        .select("blocker blocked")
        .lean(),
    ]);

    const followedIds = new Set(
      followedUsers.map((item) => item.following.toString()),
    );

    const requestedIds = new Set(
      pendingRequests.map((item) => item.receiver.toString()),
    );

    const blockedIds = new Set();

    blockedUsers.forEach((item) => {
      const blockerId = item.blocker.toString();
      const blockedId = item.blocked.toString();

      blockedIds.add(
        blockerId === currentUserId.toString() ? blockedId : blockerId,
      );
    });

    // حذف افرادی که با کاربر فعلی رابطه Block دارند
    users = users
      .filter((item) => !blockedIds.has(item._id.toString()))
      .map((item) => {
        const userId = item._id.toString();

        return {
          _id: item._id,
          name: item.name,
          username: item.username,
          profilePicture: item.profilePicture,
          isVerified: item.isVerified,
          isPrivate: item.private,

          isOwnUser: userId === currentUserId.toString(),
          isFollowing: followedIds.has(userId),
          isRequested: requestedIds.has(userId),
        };
      });

    return res.status(200).json({
      success: true,
      type: listType,
      total: users.length,
      users,
    });
  } catch (error) {
    next(error);
  }
};
exports.getFollowersApi = async (req, res, next) => {
  return getFollowList(req, res, next, "followers");
};

exports.getFollowingsApi = async (req, res, next) => {
  return getFollowList(req, res, next, "followings");
};
const isAjaxRequest = (req) => req.xhr || req.accepts("json") === "json";
exports.follow = async (req, res, next) => {
  try {
    const user = req.user;
    const { username } = req.params;
    const ajax = isAjaxRequest(req);

    const following = await UserModel.findOne({ username });

    if (!following) {
      if (ajax) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      req.flash("error", "User not found");
      return res.redirect("/");
    }

    if (user._id.toString() === following._id.toString()) {
      if (ajax) {
        return res.status(400).json({
          success: false,
          message: "You cannot follow yourself",
        });
      }

      req.flash("error", "You cannot follow yourself");
      return res.redirect("/");
    }

    // بررسی اینکه قبلاً فالو کرده یا نه
    const followed = await FollowModel.exists({
      follower: user._id,
      following: following._id,
    });

    if (followed) {
      if (ajax) {
        return res.status(409).json({
          success: false,
          message: "You already follow this user",
        });
      }

      req.flash("error", "You already follow this user");
      return res.redirect(`/${username}`);
    }

    // اکانت Private
    if (following.private) {
      const followRequest = await FollowRequestModel.findOneAndUpdate(
        {
          sender: user._id,
          receiver: following._id,
        },
        {
          $setOnInsert: {
            sender: user._id,
            receiver: following._id,
          },
        },
        {
          upsert: true,
          new: true,
        },
      );

      // ایجاد نوتیفیکیشن فقط در صورت نیاز
      await NotificationModel.findOneAndUpdate(
        {
          receiver: following._id,
          sender: user._id,
          type: "followRequest",
          followRequest: followRequest._id,
        },
        {
          $setOnInsert: {
            receiver: following._id,
            sender: user._id,
            type: "followRequest",
            followRequest: followRequest._id,
          },
        },
        { upsert: true },
      );

      if (ajax) {
        return res.json({
          success: true,
          status: "requested",
          message: "Follow request sent",
        });
      }

      req.flash("success", "Follow request sent");
      return res.redirect(`/${username}`);
    }

    // اکانت Public
    await FollowModel.create({
      follower: user._id,
      following: following._id,
    });

    await NotificationModel.create({
      receiver: following._id,
      sender: user._id,
      type: "follow",
    });

    if (ajax) {
      return res.json({
        success: true,
        status: "following",
        message: "User followed successfully",
      });
    }

    req.flash("success", "User followed successfully");
    return res.redirect(`/${username}`);
  } catch (err) {
    next(err);
  }
};
exports.unFollow = async (req, res, next) => {
  try {
    const user = req.user;
    const { username } = req.params;
    const ajax = isAjaxRequest(req);

    const following = await UserModel.findOne({ username });

    if (!following) {
      if (ajax) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      req.flash("error", "User not found");
      return res.redirect(`/${username}`);
    }

    if (user._id.toString() === following._id.toString()) {
      if (ajax) {
        return res.status(400).json({
          success: false,
          message: "You cannot unfollow yourself",
        });
      }

      req.flash("error", "You cannot unfollow yourself");
      return res.redirect(`/${username}`);
    }

    // ابتدا بررسی درخواست Follow در انتظار
    const followRequest = await FollowRequestModel.findOneAndDelete({
      sender: user._id,
      receiver: following._id,
    });

    if (followRequest) {
      if (ajax) {
        return res.json({
          success: true,
          status: "not-following",
          message: "Follow request canceled",
        });
      }

      req.flash("success", "Follow request canceled");
      return res.redirect(`/${username}`);
    }

    // حذف رابطه Follow
    const followed = await FollowModel.findOneAndDelete({
      follower: user._id,
      following: following._id,
    });

    if (!followed) {
      if (ajax) {
        return res.status(400).json({
          success: false,
          message: "You are not following this user",
        });
      }

      req.flash("error", "You are not following this user");
      return res.redirect(`/${username}`);
    }

    if (ajax) {
      return res.json({
        success: true,
        status: "not-following",
        message: "User unfollowed successfully",
      });
    }

    req.flash("success", "User unfollowed successfully");
    return res.redirect(`/${username}`);
  } catch (err) {
    next(err);
  }
};
exports.deleteProfilePicture = async (req, res, next) => {
  try {
    const user = await UserModel.findByIdAndUpdate(
      req.user._id,
      {
        $set: {
          profilePicture: "/images/defaultUserIcon.png",
        },
      },
      { new: true },
    ).select("profilePicture");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile picture deleted successfully.",
      profilePicture: user.profilePicture,
    });
  } catch (error) {
    next(error);
  }
};
