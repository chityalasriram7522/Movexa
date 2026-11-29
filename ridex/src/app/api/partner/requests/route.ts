import { NextResponse } from "next/server";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import Booking from "@/models/booking.model";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== "partner") {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    await connectDB();

    const requests = await Booking.find({
      driver: session.user.id,
      bookingStatus: "requested",
    })
      .populate("user", "name email mobileNumber")
      .populate("vehicle", "type number vehicleModel")
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({ requests }, { status: 200 });
  } catch (error) {
    console.error("GET /api/partner/requests error:", error);
    return NextResponse.json(
      { message: "Failed to fetch pending requests" },
      { status: 500 }
    );
  }
}
