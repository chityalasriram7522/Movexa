import express from "express";
import http from "http";
import { Server } from "socket.io";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";
import User from "./models/user.model.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;
const allowedOrigin = process.env.NEXT_BASE_URL || "http://localhost:3000";

app.use(
  cors({
    origin: allowedOrigin,
    credentials: true,
  })
);
app.use(express.json({ limit: "100kb" }));
app.disable("x-powered-by");

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: allowedOrigin,
    methods: ["GET", "POST"],
    credentials: true,
  },
});

const connectDB = async () => {
  if (!process.env.MONGODB_URI) {
    console.error("MONGODB_URI is missing in socket-server environment");
    return;
  }
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("Socket server connected to MongoDB");
  } catch (error) {
    console.error("MongoDB connection error:", error);
    process.exit(1);
  }
};

app.get("/", (_req, res) => {
  res.json({ status: "ok", service: "movexa-socket-server" });
});

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    dbState: mongoose.connection.readyState,
    timestamp: new Date().toISOString(),
  });
});

// REST-to-Socket Bridge
app.post("/emit", async (req, res) => {
  try {
    const expectedSecret = process.env.SOCKET_INTERNAL_SECRET;
    if (
      expectedSecret &&
      req.headers["x-internal-secret"] !== expectedSecret
    ) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const { event, userId, data } = req.body;
    if (!event || !userId) {
      return res.status(400).json({ message: "event and userId are required" });
    }

    const user = await User.findById(userId).select("socketId");
    if (user?.socketId) {
      io.to(user.socketId).emit(event, data);
      return res.json({ delivered: true, socketId: user.socketId });
    }

    return res.json({ delivered: false, reason: "User offline or socketId missing" });
  } catch (error) {
    console.error("Error in POST /emit:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
});

io.on("connection", (socket) => {
  console.log(`Socket connected: ${socket.id}`);

  socket.on("identity", async (userId) => {
    try {
      if (!userId) return;
      socket.userId = userId;
      await User.findByIdAndUpdate(userId, {
        socketId: socket.id,
        isOnline: true,
      });
    } catch (error) {
      console.error("Socket identity error:", error);
    }
  });

  socket.on("update-location", async ({ userId, latitude, longitude } = {}) => {
    try {
      if (!userId || typeof latitude !== "number" || typeof longitude !== "number") {
        return;
      }
      await User.findByIdAndUpdate(userId, {
        location: {
          type: "Point",
          coordinates: [longitude, latitude],
        },
        isOnline: true,
      });
    } catch (error) {
      console.error("Socket update-location error:", error);
    }
  });

  socket.on("join-ride", (bookingId) => {
    if (!bookingId) return;
    socket.join(`ride:${bookingId}`);
  });

  socket.on("driver-location-update", ({ bookingId, latitude, longitude } = {}) => {
    if (!bookingId || typeof latitude !== "number" || typeof longitude !== "number") {
      return;
    }
    io.to(`ride:${bookingId}`).emit("driver-location", { latitude, longitude });
  });

  socket.on("chat-message", (messageDoc) => {
    if (!messageDoc?.bookingId) return;
    io.to(`ride:${messageDoc.bookingId}`).emit("chat-message", messageDoc);
  });

  socket.on("disconnect", async () => {
    try {
      if (socket.userId) {
        await User.findByIdAndUpdate(socket.userId, {
          socketId: null,
          isOnline: false,
        });
      }
      console.log(`Socket disconnected: ${socket.id}`);
    } catch (error) {
      console.error("Socket disconnect error:", error);
    }
  });
});

app.use((err, _req, res, _next) => {
  if (err?.type === "entity.parse.failed" || err instanceof SyntaxError) {
    return res.status(400).json({ message: "Invalid JSON payload" });
  }
  console.error("Unhandled socket-server error:", err);
  return res.status(500).json({ message: "Internal server error" });
});

connectDB().then(() => {
  server.listen(PORT, () => {
    console.log(`Movexa Socket Server listening on port ${PORT}`);
  });
});
