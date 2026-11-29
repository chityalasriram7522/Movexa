import React from "react";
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

  if (session?.user?.id && view !== "home") {
    await connectDB();
    const dbUser = await User.findById(session.user.id)
      .select("-password -otp -otpExpiresAt")
      .lean();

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
  }

  return <HomeLanding />;
}
