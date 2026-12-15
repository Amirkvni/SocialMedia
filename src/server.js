const dotenv = require("dotenv");
const path = require("path");

// Load ENV before importing app and other modules
const envPath = path.resolve(__dirname, "../.env");

if (process.env.NODE_ENV !== "production") {
  dotenv.config({ path: envPath });
}

const productionMode = process.env.NODE_ENV === "production";

// Now load application modules
const app = require("./app");
const mongoose = require("mongoose");
const http = require("http");
const { Server } = require("socket.io");

console.log("Cloudinary Config:", {
  cloudName: !!process.env.CLOUDINARY_CLOUD_NAME,
  apiKey: !!process.env.CLOUDINARY_API_KEY,
  apiSecret: !!process.env.CLOUDINARY_API_SECRET,
});

// Create HTTP Server
const server = http.createServer(app);

// Create Socket.IO Server
const io = new Server(server);

// Initialize Socket.IO
require("./socket")(io);

// Database Connection
async function connectToDB() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    console.log(`MongoDB Connected Successfully: ${mongoose.connection.host}`);
  } catch (err) {
    console.error("Error in DB connection ->", err);
    process.exit(1);
  }
}

// Start Server
async function startServer() {
  try {
    await connectToDB();

    const port = +process.env.PORT || 4002;

    server.listen(port, () => {
      console.log(
        `Server running in ${
          productionMode ? "production" : "development"
        } mode on port ${port}`,
      );
    });
  } catch (error) {
    console.error("Server startup error:", error);
    process.exit(1);
  }
}

startServer();
