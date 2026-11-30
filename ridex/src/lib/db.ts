import mongoose from "mongoose";

export async function connectDB(): Promise<typeof mongoose> {
  const MONGODB_URI = process.env.MONGODB_URI;
  if (!MONGODB_URI) {
    throw new Error("Please define the MONGODB_URI environment variable");
  }

  if (!global.mongooseCache) {
    global.mongooseCache = { conn: null, promise: null };
  }

  if (global.mongooseCache.conn && mongoose.connection.readyState === 1) {
    return global.mongooseCache.conn;
  }

  if (!global.mongooseCache.promise || mongoose.connection.readyState === 0) {
    global.mongooseCache.promise = mongoose
      .connect(MONGODB_URI, {
        bufferCommands: false,
        serverSelectionTimeoutMS: 8000,
      })
      .then((m) => m);
  }

  try {
    global.mongooseCache.conn = await global.mongooseCache.promise;
  } catch (err) {
    global.mongooseCache.promise = null;
    global.mongooseCache.conn = null;
    throw err;
  }

  return global.mongooseCache.conn;
}

export default connectDB;
