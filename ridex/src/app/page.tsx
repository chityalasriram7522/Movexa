import React from "react";
import mongoose from "mongoose";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import User from "@/models/user.model";
import HomeLanding from "@/components/HomeLanding";
import PartnerDashboard from "@/components/PartnerDashboard";
import AdminDashboard from "@/components/AdminDashboard";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { view } = await searchParams;
  const session = await auth();

  if (session?.user && view !== "home") {
    try {
      await connectDB();
      const userId = session.user.id;
      let dbUser = null;

      if (userId && mongoose.Types.ObjectId.isValid(userId)) {
        dbUser = await User.findById(userId)
          .select("-password -otp -otpExpiresAt")
          .lean();
      }

      if (!dbUser && session.user.email) {
        dbUser = await User.findOne({
          email: session.user.email.toLowerCase().trim(),
        })
          .select("-password -otp -otpExpiresAt")
          .lean();
      }

      const plainUser = dbUser ? JSON.parse(JSON.stringify(dbUser)) : null;

      if (plainUser?.role === "admin") {
        return (
          <AdminDashboard
            adminId={plainUser._id}
            adminName={plainUser.name || "Admin"}
          />
        );
      }

      if (plainUser?.role === "partner") {
        return <PartnerDashboard />;
      }
    } catch (err) {
      console.error("[HomePage] Error loading user role:", err);
    }
  }

  return <HomeLanding />;
}
