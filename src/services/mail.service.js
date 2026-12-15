const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 587,
  secure: false,
  auth: {
    user: "amirhosein8292@gmail.com",
    pass: "ooeygdchnrblrulv",
  },
});

exports.sendEmail = async ({ to, subject, html }) => {
  return await transporter.sendMail({
    from: {
      name: "social media",
      address: "amirhosein8292@gmail.com",
    },
    to,
    subject,
    html,
  });
};

exports.verifyMailConnection = async () => {
  return await transporter.verify();
};
