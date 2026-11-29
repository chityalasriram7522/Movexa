import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import User from "@/models/user.model";
import PartnerDocs from "@/models/partnerDocs.model";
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
    const rejectionReason = String(body.rejectionReason || "").trim();

    if (!partnerId || !["approve", "reject"].includes(action)) {
      return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
    }

    if (action === "reject" && !rejectionReason) {
      return NextResponse.json(
        { message: "Rejection reason is required" },
        { status: 400 }
      );
    }

    await connectDB();

    const [user, docs] = await Promise.all([
      User.findById(partnerId),
      PartnerDocs.findOne({ owner: partnerId }),
    ]);

    if (!user || !docs) {
      return NextResponse.json(
        { message: "Partner or documents not found" },
        { status: 404 }
      );
    }

    if (action === "approve") {
      docs.status = "approved";
      docs.rejectionReason = "";
      user.partnerOnboardingSteps = Math.max(user.partnerOnboardingSteps || 0, 4);
      user.partnerStatus = "pending";
    } else {
      docs.status = "rejected";
      docs.rejectionReason = rejectionReason;
      user.partnerStatus = "rejected";
      user.partnerOnboardingSteps = 2;
    }

    await Promise.all([docs.save(), user.save()]);

    await emitSocketEvent("partner-status-update", partnerId, {
      step: user.partnerOnboardingSteps,
      docsStatus: docs.status,
      rejectionReason: docs.rejectionReason,
    });

    return NextResponse.json(
      { message: `Documents ${action}d`, docs, user },
      { status: 200 }
    );
  } catch (error) {
    console.error("Review docs error:", error);
    return NextResponse.json(
      { message: "Failed to review documents" },
      { status: 500 }
    );
  }
}
