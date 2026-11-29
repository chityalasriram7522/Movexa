import { NextResponse } from "next/server";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import User from "@/models/user.model";
import Vehicle from "@/models/vehicle.model";
import PartnerDocs from "@/models/partnerDocs.model";
import PartnerBank from "@/models/partnerBank.model";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    await connectDB();

    const [user, vehicle, docs, bank] = await Promise.all([
      User.findById(session.user.id).select("-password -otp -otpExpiresAt").lean(),
      Vehicle.findOne({ owner: session.user.id }).lean(),
      PartnerDocs.findOne({ owner: session.user.id }).lean(),
      PartnerBank.findOne({ owner: session.user.id }).lean(),
    ]);

    if (!user) {
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ user, vehicle, docs, bank }, { status: 200 });
  } catch (error) {
    console.error("GET /api/partner/status error:", error);
    return NextResponse.json(
      { message: "Failed to load partner status" },
      { status: 500 }
    );
  }
}
