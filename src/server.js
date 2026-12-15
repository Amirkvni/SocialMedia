const app = require("./app");
const { mongoose } = require("mongoose");
const dotenv = require("dotenv");
const http = require("http");
const { Server } = require("socket.io");
console.log("EMAIL_HOST:", process.env.EMAIL_HOST);
console.log("EMAIL_PORT:", process.env.EMAIL_PORT);
console.log("EMAIL_USER:", process.env.EMAIL_USER);
console.log("EMAIL_PASS:", process.env.EMAIL_PASS ? "EXISTS" : "MISSING");
console.log(process.env.NODE_ENV);

// Load ENV
const productionMode = process.env.NODE_ENV === "production";

if (!productionMode) {
  dotenv.config();
}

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
