const yup = require("yup");

const settingSchema = yup.object({
  username: yup
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters")
    .required("Username is required"),
  name: yup
    .string()
    .trim()
    .min(3, "Name must be at least 3 characters")
    .max(50, "Name must be less than 50 characters")
    .required("Name is required"),
  biography: yup.string().trim().optional().default(""),
  website: yup
    .string()
    .trim()
    .url("Please enter a valid website URL.")
    .max(2048)
    .optional()
    .default(""),
});

module.exports = { settingSchema };
