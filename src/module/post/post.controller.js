const { createPostSchema } = require("./../../module/post/post.validator");

const PostModel = require("./../../models/Post");
const LikeModel = require("./../../models/Like");
const SaveModel = require("./../../models/Save");
const CommentModel = require("./../../models/Comment");
const MessageModel = require("./../../models/Message");
const CommentLikeModel = require("./../../models/CommentLike");
const NotificationModel = require("./../../models/Notification");
const FollowModel = require("./../../models/Follow");
const FollowRequestModel = require("./../../models/FollowRequest");
const fs = require("fs/promises");
const path = require("path");
const moment = require("moment/moment");
const uploadToCloudinary = require("../../utils/uploadToCloudinary");
const { default: mongoose } = require("mongoose");

exports.uploadPostView = async (req, res, next) => {
  try {
    const user = req.user;

    return res.render("post/upload", {
      currentUser: user,
    });
  } catch (error) {
    next(error);
  }
};

exports.createPost = async (req, res, next) => {
  try {
    const { description, hashtags } = req.body;
    const user = req.user;

    if (!req.file) {
      req.flash("error", "Media is required!");
      return res.redirect("/posts/upload");
    }

    await createPostSchema.validate({ description }, { abortEarly: false });

    // تشخیص نوع فایل
    const mediaType = req.file.mimetype.startsWith("video/")
      ? "video"
      : "image";
    const result = await uploadToCloudinary(req.file.path, "neko-social/posts");

    const tags = hashtags
      ? hashtags
          .split("#")
          .map((tag) => tag.trim())
          .filter(Boolean)
      : [];

    const mediaUrlPath = `/images/posts/${req.file.filename}`;

    await PostModel.create({
      media: {
        type: mediaType,
        filename: result.public_id,
        path: result.secure_url,
      },
      description,
      hashtags: tags,
      user: user._id,
    });

    return res.redirect(`/${user.username}`);
  } catch (err) {
    next(err);
  }
};

exports.like = async (req, res, next) => {
  try {
    const user = req.user;
    const { id } = req.params;

    const post = await PostModel.findById(id);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Post not found",
      });
    }

    const existingLike = await LikeModel.findOne({
      user: user._id,
      post: post._id,
    });

    if (!existingLike) {
      await LikeModel.create({
        post: post._id,
        user: user._id,
      });

      if (post.user.toString() !== user._id.toString()) {
        await NotificationModel.create({
          receiver: post.user,
          sender: user._id,
          type: "like",
          post: post._id,
        });
      }
    }
    const likesCount = await LikeModel.countDocuments({
      post: post._id,
    });
    return res.status(200).json({
      success: true,
      isLiked: true,
      likesCount,
    });
  } catch (err) {
    next(err);
  }
};

exports.dislike = async (req, res, next) => {
  try {
    const user = req.user;
    const { id: postID } = req.params;

    const post = await PostModel.findById(postID);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Post not found",
      });
    }

    await LikeModel.findOneAndDelete({
      user: user._id,
      post: post._id,
    });
    const likesCount = await LikeModel.countDocuments({
      post: post._id,
    });
    return res.status(200).json({
      success: true,
      isLiked: false,
      likesCount,
    });
  } catch (err) {
    next(err);
  }
};
exports.save = async (req, res, next) => {
  try {
    const user = req.user;
    const { id: postID } = req.params;

    const post = await PostModel.findById(postID);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Post not found",
      });
    }

    const existingSave = await SaveModel.findOne({
      user: user._id,
      post: post._id,
    });

    if (!existingSave) {
      await SaveModel.create({
        user: user._id,
        post: post._id,
      });
    }

    return res.status(200).json({
      success: true,
      isSaved: true,
    });
  } catch (err) {
    next(err);
  }
};

exports.unsave = async (req, res, next) => {
  try {
    const user = req.user;
    const { id: postID } = req.params;

    const post = await PostModel.findById(postID);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Post not found",
      });
    }

    await SaveModel.findOneAndDelete({
      user: user._id,
      post: post._id,
    });

    return res.status(200).json({
      success: true,
      isSaved: false,
    });
  } catch (err) {
    next(err);
  }
};

exports.removePost = async (req, res, next) => {
  try {
    const user = req.user;
    const { postID } = req.params;

    const post = await PostModel.findById(postID);

    if (!post || post.user.toString() !== user._id.toString()) {
      req.flash("error", "You can't remove this post!");
      return res.redirect(`/${user.username}`);
    }

    // Delete related data
    await Promise.all([
      LikeModel.deleteMany({ post: postID }),
      SaveModel.deleteMany({ post: postID }),
      CommentModel.deleteMany({ post: postID }),
    ]);

    // Delete post from database
    await PostModel.findByIdAndDelete(postID);

    // Delete media file
    if (post.media?.filename) {
      const mediaPath = path.join(
        __dirname,
        "..",
        "..",
        "..",
        "public",
        "images",
        "posts",
        path.basename(post.media.filename),
      );

      try {
        await fs.unlink(mediaPath);
      } catch (err) {
        if (err.code !== "ENOENT") {
          console.error("Post media deletion error:", err);
        }
      }
    }

    req.flash("success", "Post removed successfully!");
    return res.redirect(`/${user.username}`);
  } catch (err) {
    next(err);
  }
};

exports.showPostView = async (req, res, next) => {
  try {
    const post = await PostModel.findById(req.params.id).populate("user");

    if (!post) {
      return res.status(404).render("404");
    }
    const sharePostCount = await MessageModel.countDocuments({
      sharedPost: post._id,
      type: "post",
    });

    const createdAt = moment(post.createdAt).fromNow();
    const currentUser = req.user;

    const isLiked = Boolean(
      await LikeModel.exists({
        user: currentUser._id,
        post: post._id,
      }),
    );

    // Get post likes
    const likes = await LikeModel.find({
      post: post._id,
    })
      .populate("user")
      .sort({ createdAt: -1 });

    // Check whether current user saved the post
    const isSaved = Boolean(
      await SaveModel.exists({
        user: currentUser._id,
        post: post._id,
      }),
    );

    // Get all comments and replies
    const allComments = await CommentModel.find({
      post: post._id,
    })
      .populate("user", "username name profilePicture isVerified")
      .sort({ createdAt: 1 })
      .lean();

    // Get comment IDs
    const commentIds = allComments.map((comment) => comment._id);

    // Get like counts for all comments and replies
    const likesStats = await CommentLikeModel.aggregate([
      {
        $match: {
          comment: { $in: commentIds },
        },
      },
      {
        $group: {
          _id: "$comment",
          count: { $sum: 1 },
        },
      },
    ]);

    const likesMap = new Map(
      likesStats.map((item) => [item._id.toString(), item.count]),
    );

    // Get comments liked by current user
    const myLikes = await CommentLikeModel.find({
      user: currentUser._id,
      comment: { $in: commentIds },
    })
      .select("comment")
      .lean();

    const myLikedComments = new Set(
      myLikes.map((item) => item.comment.toString()),
    );

    // Add like stats to all comments and replies
    const commentsWithStats = allComments.map((comment) => ({
      ...comment,
      likesCount: likesMap.get(comment._id.toString()) || 0,
      isLiked: myLikedComments.has(comment._id.toString()),
    }));

    // Render page
    return res.render("post/index", {
      post,
      comments: commentsWithStats,
      likes,
      currentUser,
      isLiked,
      isSaved,
      createdAt,
      returnTo: `/posts/${post._id}`,
      sharePostCount,
    });
  } catch (error) {
    next(error);
  }
};

exports.createComment = async (req, res, next) => {
  try {
    const user = req.user;
    const { id: postID } = req.params;
    const { text, parentComment } = req.body;

    const post = await PostModel.findById(postID);

    if (!post) {
      return res.status(404).send("Post not found");
    }

    if (!text || !text.trim()) {
      return res.redirect(`/posts/${post._id}`);
    }

    // Prepare comment data
    const commentData = {
      text: text.trim(),
      user: user._id,
      post: post._id,
    };

    // If this is a reply, validate the parent comment
    if (parentComment) {
      const parent = await CommentModel.findOne({
        _id: parentComment,
        post: post._id,
        parentComment: null,
      });

      if (!parent) {
        return res.status(400).send("Invalid parent comment");
      }

      commentData.parentComment = parent._id;
    }

    const comment = await CommentModel.create(commentData);
    if (post.user.toString() !== req.user._id.toString()) {
      await NotificationModel.create({
        receiver: post.user,
        sender: req.user._id,
        type: "comment",
        post: post._id,
        comment: comment._id,
      });
    }
    return res.redirect(`/posts/${post._id}`);
  } catch (err) {
    next(err);
  }
};

exports.toggleLike = async (req, res, next) => {
  try {
    const user = req.user;
    const { id: commentID } = req.params;

    const comment = await CommentModel.findById(commentID);

    if (!comment) {
      return res.status(404).json({
        success: false,
        message: "Comment not found",
      });
    }

    const existingLike = await CommentLikeModel.findOne({
      user: user._id,
      comment: comment._id,
    });

    let isLiked;

    if (existingLike) {
      await CommentLikeModel.deleteOne({
        _id: existingLike._id,
      });

      isLiked = false;
    } else {
      await CommentLikeModel.create({
        user: user._id,
        comment: comment._id,
      });

      isLiked = true;
    }

    const likesCount = await CommentLikeModel.countDocuments({
      comment: comment._id,
    });

    return res.json({
      success: true,
      isLiked,
      likesCount,
    });
  } catch (err) {
    next(err);
  }
};

exports.showEditPostView = async (req, res, next) => {
  try {
    const user = req.user;
    const { postID } = req.params;

    const post = await PostModel.findById(postID)
      .populate("user", "username name profilePicture")
      .lean();

    if (!post) {
      req.flash("error", "Post not found!");
      return res.redirect(`/${user.username}`);
    }

    // Check post ownership
    if (post.user._id.toString() !== user._id.toString()) {
      req.flash("error", "You can't edit this post!");
      return res.redirect(`/${user.username}`);
    }

    return res.render("post/edit-post", {
      user,
      post,
    });
  } catch (error) {
    next(error);
  }
};
exports.editPost = async (req, res, next) => {
  try {
    const user = req.user;
    const { postID } = req.params;
    const { caption, hashtags } = req.body;

    // Find post
    const post = await PostModel.findById(postID);

    if (!post) {
      req.flash("error", "Post not found!");
      return res.redirect(`/${user.username}`);
    }

    // Check ownership
    if (post.user.toString() !== user._id.toString()) {
      req.flash("error", "You can't edit this post!");
      return res.redirect(`/${user.username}`);
    }

    // Validate caption
    if (typeof caption !== "string" || caption.trim().length > 2200) {
      req.flash("error", "Invalid caption!");
      return res.redirect(`/posts/${postID}/edit`);
    }

    // Process hashtags
    const processedHashtags = [
      ...new Set(
        (typeof hashtags === "string" ? hashtags : "")
          .split(/\s+/)
          .map((tag) => tag.trim())
          .filter(Boolean)
          .map((tag) => (tag.startsWith("#") ? tag.slice(1) : tag))
          .filter(Boolean)
          .map((tag) => tag.toLowerCase()),
      ),
    ];

    // Update post
    post.description = caption.trim();
    post.hashtags = processedHashtags;

    await post.save();

    req.flash("success", "Post updated successfully!");

    return res.redirect(`/posts/${postID}`);
  } catch (error) {
    next(error);
  }
};

exports.getPostLikes = async (req, res, next) => {
  try {
    const { postId } = req.params;
    const currentUserId = req.user._id;

    if (!mongoose.isValidObjectId(postId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid post ID.",
      });
    }

    const post = await PostModel.findById(postId).select("user").lean();

    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Post not found.",
      });
    }

    const likes = await LikeModel.find({
      post: postId,
    })
      .populate("user", "name username profilePicture isVerified")
      .sort({ createdAt: -1 })
      .lean();

    const likedUserIds = likes
      .filter((like) => like.user)
      .map((like) => like.user._id);

    // دریافت وضعیت Follow و درخواست‌های ارسال‌شده
    const [followedUsers, pendingRequests] = await Promise.all([
      FollowModel.find({
        follower: currentUserId,
        following: { $in: likedUserIds },
      })
        .select("following")
        .lean(),

      FollowRequestModel.find({
        sender: currentUserId,
        receiver: { $in: likedUserIds },
      })
        .select("receiver")
        .lean(),
    ]);

    const followedUserIds = new Set(
      followedUsers.map((item) => item.following.toString()),
    );

    const pendingRequestIds = new Set(
      pendingRequests.map((item) => item.receiver.toString()),
    );

    const likesWithFollowStatus = likes
      .filter((like) => like.user)
      .map((like) => {
        const userId = like.user._id.toString();

        return {
          ...like.user,

          isFollowedByMe: followedUserIds.has(userId),

          followRequestSent: pendingRequestIds.has(userId),

          isOwnUser: userId === currentUserId.toString(),
        };
      });

    return res.json({
      success: true,
      likes: likesWithFollowStatus,
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteComment = async (req, res, next) => {
  try {
    const { commentId } = req.params;
    const currentUserId = req.user._id;

    // Validate comment ID
    if (!mongoose.isValidObjectId(commentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid comment ID.",
      });
    }

    // Find comment
    const comment = await CommentModel.findById(commentId)
      .select("user post parentComment")
      .lean();

    if (!comment) {
      return res.status(404).json({
        success: false,
        message: "Comment not found.",
      });
    }

    // Find post
    const post = await PostModel.findById(comment.post).select("user").lean();

    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Post not found.",
      });
    }

    // Check permissions
    const isCommentOwner = comment.user.toString() === currentUserId.toString();

    const isPostOwner = post.user.toString() === currentUserId.toString();

    if (!isCommentOwner && !isPostOwner) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to delete this comment.",
      });
    }

    // If it is a parent comment, delete its replies too
    if (!comment.parentComment) {
      await CommentModel.deleteMany({
        parentComment: comment._id,
      });
    }

    // Delete the selected comment
    await CommentModel.findByIdAndDelete(comment._id);

    return res.status(200).json({
      success: true,
      message: "Comment deleted successfully.",
      commentId: comment._id,
    });
  } catch (error) {
    next(error);
  }
};
