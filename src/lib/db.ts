import dns from "node:dns";
import mongoose from "mongoose";

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = global.mongooseCache ?? {
  conn: null,
  promise: null,
};

global.mongooseCache = cached;

async function connectWithSrvFallback(uri: string, dbName: string) {
  try {
    return await mongoose.connect(uri, {
      dbName,
      bufferCommands: false,
    });
  } catch (error) {
    const errCode = (error as { code?: string })?.code;
    if (
      uri.startsWith("mongodb+srv://") &&
      (errCode === "ECONNREFUSED" || errCode === "ETIMEOUT" || errCode === "ENOTFOUND")
    ) {
      dns.setServers(["8.8.8.8", "1.1.1.1"]);
      return await mongoose.connect(uri, {
        dbName,
        bufferCommands: false,
      });
    }
    throw error;
  }
}

export async function connectDB(): Promise<typeof mongoose> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("Biến môi trường MONGODB_URI chưa được cấu hình.");
  }

  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const dbName = process.env.MONGODB_DB || "quanlyxuongxe";
    cached.promise = connectWithSrvFallback(uri, dbName);
  }

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    cached.promise = null;
    throw error;
  }

  return cached.conn;
}
