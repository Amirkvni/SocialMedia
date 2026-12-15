exports.emailVerificationTemplate = (code) => {
  return `
    <div style="
      max-width: 480px;
      margin: 30px auto;
      padding: 30px;
      font-family: Arial, sans-serif;
      text-align: center;
      background: #ffffff;
      border: 1px solid #eeeeee;
      border-radius: 12px;
    ">

      <h2 style="color: #222;">Neko Social</h2>

      <h3>Verify your email address</h3>

      <p style="color: #666; line-height: 1.7;">
        Use the verification code below to confirm your new email address.
      </p>

      <div style="
        margin: 25px 0;
        padding: 18px;
        background: #f5f5f5;
        border-radius: 8px;
        font-size: 30px;
        font-weight: bold;
        letter-spacing: 10px;
        color: #222;
      ">
        ${code}
      </div>

      <p style="color: #888; font-size: 13px;">
        This code expires in 10 minutes.
      </p>

      <p style="color: #aaa; font-size: 12px;">
        If you didn't request this change, you can ignore this email.
      </p>

    </div>
  `;
};
