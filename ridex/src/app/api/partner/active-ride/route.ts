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

    let booking = await Booking.findOne({
      driver: session.user.id,
      bookingStatus: { $in: ["confirmed", "started"] },
    })
      .select("-pickupOtp -pickupOtpExpires -dropOtp -dropOtpExpires")
      .populate("user", "name email mobileNumber")
      .populate("vehicle", "type number vehicleModel imageUrl")
      .sort({ updatedAt: -1 })
      .lean();

    if (!booking) {
      // Allow partner / admin to manage testing rides or fleet rides they booked
      booking = await Booking.findOne({
        user: session.user.id,
        bookingStatus: { $in: ["confirmed", "started"] },
      })
        .select("-pickupOtp -pickupOtpExpires -dropOtp -dropOtpExpires")
        .populate("user", "name email mobileNumber")
        .populate("vehicle", "type number vehicleModel imageUrl")
        .sort({ updatedAt: -1 })
        .lean();
    }

    return NextResponse.json({ booking: booking || null }, { status: 200 });
  } catch (error) {
    console.error("GET /api/partner/active-ride error:", error);
    return NextResponse.json(
      { message: "Failed to load active ride" },
      { status: 500 }
    );
  }
}
