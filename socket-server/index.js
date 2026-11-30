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

const isAllowedOrigin = (origin) => {
  if (!origin) return true;
  if (!process.env.NEXT_BASE_URL || process.env.NEXT_BASE_URL === "*") return true;
  const configured = process.env.NEXT_BASE_URL.split(",").map((s) => s.trim().replace(/\/$/, ""));
  const cleanOrigin = origin.replace(/\/$/, "");
  return (
    configured.includes(cleanOrigin) ||
    cleanOrigin.endsWith(".vercel.app") ||
    cleanOrigin.includes("localhost") ||
    cleanOrigin.includes("127.0.0.1")
  );
};

app.use(
  cors({
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) {
        callback(null, true);
      } else {
        callback(null, true);
      }
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "100kb" }));
app.disable("x-powered-by");

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: (origin, callback) => {
      callback(null, true);
    },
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
    await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log("Socket server connected to MongoDB");
  } catch (error) {
    console.warn("MongoDB connection warning in socket-server (retrying):", error?.message || error);
    setTimeout(connectDB, 5000);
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

    const { event, userId, room, data } = req.body;
    if (!event) {
      return res.status(400).json({ message: "event is required" });
    }

    // Direct room broadcast (e.g. ride:bookingId)
    if (room) {
      io.to(room).emit(event, data);
    }

    // Direct user socket broadcast (if userId provided)
    if (userId) {
      try {
        const user = await User.findById(userId).select("socketId").maxTimeMS(3000);
        if (user?.socketId) {
          io.to(user.socketId).emit(event, data);
        }
      } catch (err) {
        console.warn("User lookup in /emit failed (skipping user socket):", err?.message);
      }
    }

    return res.json({ delivered: true, event, room: room || null });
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

server.listen(PORT, () => {
  console.log(`Movexa Socket Server listening on port ${PORT}`);
});
connectDB();
