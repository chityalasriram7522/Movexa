import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import User from "@/models/user.model";
import { emitSocketEvent } from "@/lib/emitSocket";

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== "admin") {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const partnerId = String(body.partnerId || "");
    const action = String(body.action || "");
    const roomId = String(body.roomId || `kyc-${partnerId}`);
    const rejectionReason = String(body.rejectionReason || "").trim();

    if (!partnerId || !["start", "approve", "reject"].includes(action)) {
      return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
    }

    await connectDB();

    const user = await User.findById(partnerId);
    if (!user) {
      return NextResponse.json({ message: "Partner not found" }, { status: 404 });
    }

    if (action === "start") {
      user.kycRoomId = roomId;
      user.kycActive = true;
      user.partnerOnboardingSteps = 5;
      user.partnerStatus = "pending";
      await user.save();

      await emitSocketEvent("kyc-started", partnerId, {
        roomId,
        partnerId,
      });

      return NextResponse.json(
        { message: "Video KYC started", roomId, user },
        { status: 200 }
      );
    }

    if (action === "approve") {
      user.kycActive = false;
      user.kycRejectionReason = "";
      user.partnerOnboardingSteps = 6;
      user.partnerStatus = "pending";
      await user.save();

      await emitSocketEvent("kyc-approved", partnerId, {
        step: 6,
      });

      return NextResponse.json(
        { message: "Video KYC approved", user },
        { status: 200 }
      );
    }

    if (!rejectionReason) {
      return NextResponse.json(
        { message: "Rejection reason is required" },
        { status: 400 }
      );
    }

    user.kycActive = false;
    user.kycRejectionReason = rejectionReason;
    user.partnerStatus = "rejected";
    user.partnerOnboardingSteps = 4;
    await user.save();

    await emitSocketEvent("kyc-rejected", partnerId, {
      rejectionReason,
    });

    return NextResponse.json(
      { message: "Video KYC rejected", user },
      { status: 200 }
    );
  } catch (error) {
    console.error("Admin Video KYC error:", error);
    return NextResponse.json(
      { message: "Failed to update Video KYC status" },
      { status: 500 }
    );
  }
}
