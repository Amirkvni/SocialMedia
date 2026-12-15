const UserModel = require("./../models/User");
const FollowModel = require("./../models/Follow");

module.exports = async (userID, pageUsername) => {
  try {
    // Find profile owner
    const page = await UserModel.findOne({
      username: pageUsername,
    }).select("_id private");

    if (!page) return false;

    // Profile owner has access to their own page
    if (userID.toString() === page._id.toString()) {
      return true;
    }

    // Public profile
    if (!page.private) {
      return true;
    }

    // Check follow relationship
    const followed = await FollowModel.exists({
      follower: userID,
      following: page._id,
    });

    return Boolean(followed);
  } catch (err) {
    console.error("Check access error:", err);
    throw err;
  }
};
