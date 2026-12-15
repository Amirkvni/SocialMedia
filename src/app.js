const express = require("express");
const path = require("path");
const { setHeaders } = require("./middlewares/headers");
const authRoutes = require("./module/auth/auth.routes");
const postsRoutes = require("./module/post/post.routes");
const pagesRoutes = require("./module/page/page.routes");
const userRoutes = require("./module/user/user.routes");
const homeRoutes = require("./module/home/home.routes");
const exploreRoutes = require("./module/explore/explore.routes");
const storyRoutes = require("./module/story/story.routes");
const settingRoutes = require("./module/setting/setting.routes");
const messageRoutes = require("./module/message/message.routes");
const notificationRoutes = require("./module/notification/notification.routes");
const blockRoutes = require("./module/block/block.routes");
const session = require("express-session");
const flash = require("express-flash");
const cookieparser = require("cookie-parser");
const shortTime = require("./utils/shortTime");

const app = express();

app.locals.shortTime = shortTime;

//* BodyParser
app.use(express.urlencoded({ limit: "50mb", extended: true }));
app.use(express.json({ limit: "50mb" }));
// *  cookieParser
app.use(cookieparser());

// * cors policy
app.use(setHeaders);
//* Static Folders
app.use(express.static(path.join(__dirname, "..", "public")));
app.use("/css", express.static(path.join(__dirname, "public/css")));
app.use("/js", express.static(path.join(__dirname, "public/js")));
app.use("/fonts", express.static(path.join(__dirname, "public/fonts")));
app.use("/images", express.static(path.join(__dirname, "public/images")));

//* express-flash
app.use(
  session({
    secret: "my-secret-key",
    resave: false,
    saveUninitialized: false,
  }),
);
app.use(flash());

app.use(
  "/js",
  express.static(
    path.join(__dirname, "..", "node_modules", "sweetalert2", "dist"),
  ),
);

//* Template Engine
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

//* Routes
app.get("/test", (req, res) => {
  res.send("Server Is Working!");
});

app.use("/", authRoutes);
app.use("/home", homeRoutes);
app.use("/posts", postsRoutes);
app.use("/pages", pagesRoutes);
app.use("/explore", exploreRoutes);
app.use("/notifications", notificationRoutes);

app.use("/:username", userRoutes);
app.use("/direct", messageRoutes);
app.use("/accounts", settingRoutes);
app.use("/stories", storyRoutes);
app.use("/blocks", blockRoutes);
//*404 error handler
app.use((req, res, next) => {
  res.status(404).render("errors/404");
});
module.exports = app;
