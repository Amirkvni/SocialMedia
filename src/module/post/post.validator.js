const yup = require("yup");

const createPostSchema = yup.object({
  description: yup
    .string()
    .required("description is required")
    .max(1000, "description must be less than 1000 characters"),
});

module.exports = { createPostSchema };
