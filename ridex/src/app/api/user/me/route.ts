import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import User from "@/models/user.model";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id && !session?.user?.email) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    await connectDB();
    let user = null;

    if (session.user.id && mongoose.Types.ObjectId.isValid(session.user.id)) {
      user = await User.findById(session.user.id)
        .select("-password -otp -otpExpiresAt")
        .lean();
    }

    if (!user && session.user.email) {
      user = await User.findOne({
        email: session.user.email.toLowerCase().trim(),
      })
        .select("-password -otp -otpExpiresAt")
        .lean();
    }

    if (!user) {
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ user }, { status: 200 });
  } catch (error) {
    console.error("GET /api/user/me error:", error);
    return NextResponse.json(
      { message: "Failed to fetch user profile" },
      { status: 500 }
    );
  }
}
