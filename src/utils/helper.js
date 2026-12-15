const UserModel = require("./../models/User");

const getUserInfo = async (userID) => {
  const user = await UserModel.findById(userID, "-password");

  return user;
};

module.exports = { getUserInfo };
