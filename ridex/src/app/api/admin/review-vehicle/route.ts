import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import User from "@/models/user.model";
import Vehicle from "@/models/vehicle.model";
import PartnerBank from "@/models/partnerBank.model";
import { emitSocketEvent } from "@/lib/emitSocket";

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== "admin") {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const partnerId = String(body.partnerId || "");
    const vehicleId = String(body.vehicleId || "");
    const action = String(body.action || "");
    const rejectionReason = String(body.rejectionReason || "").trim();

    if (!partnerId || !vehicleId || !["approve", "reject"].includes(action)) {
      return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
    }

    if (action === "reject" && !rejectionReason) {
      return NextResponse.json(
        { message: "Rejection reason is required" },
        { status: 400 }
      );
    }

    await connectDB();

    const [user, vehicle] = await Promise.all([
      User.findById(partnerId),
      Vehicle.findById(vehicleId),
    ]);

    if (!user || !vehicle) {
      return NextResponse.json(
        { message: "Partner or vehicle not found" },
        { status: 404 }
      );
    }

    if (action === "approve") {
      vehicle.status = "approved";
      vehicle.rejectionReason = "";
      vehicle.isActive = true;
      user.partnerStatus = "approved";
      user.partnerOnboardingSteps = 8;
      await Promise.all([
        vehicle.save(),
        user.save(),
        PartnerBank.findOneAndUpdate({ owner: partnerId }, { status: "verified" }),
      ]);
    } else {
      vehicle.status = "rejected";
      vehicle.rejectionReason = rejectionReason;
      user.partnerStatus = "rejected";
      user.partnerOnboardingSteps = 6;
      await Promise.all([vehicle.save(), user.save()]);
    }

    await emitSocketEvent("partner-status-update", partnerId, {
      step: user.partnerOnboardingSteps,
      partnerStatus: user.partnerStatus,
      vehicleStatus: vehicle.status,
      rejectionReason: vehicle.rejectionReason,
    });

    return NextResponse.json(
      { message: `Vehicle ${action}d`, vehicle, user },
      { status: 200 }
    );
  } catch (error) {
    console.error("Review vehicle error:", error);
    return NextResponse.json(
      { message: "Failed to review vehicle" },
      { status: 500 }
    );
  }
}
