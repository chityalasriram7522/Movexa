import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import Booking from "@/models/booking.model";

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const statusFilter = req.nextUrl.searchParams.get("status");
    await connectDB();

    const query: Record<string, unknown> = { user: session.user.id };
    if (statusFilter && statusFilter !== "all") {
      query.bookingStatus = statusFilter;
    }

    const bookings = await Booking.find(query)
      .select("-pickupOtp -pickupOtpExpires -dropOtp -dropOtpExpires")
      .populate("driver", "name email mobileNumber")
      .populate("vehicle", "type number vehicleModel imageUrl")
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({ bookings }, { status: 200 });
  } catch (error) {
    console.error("GET /api/user/bookings error:", error);
    return NextResponse.json(
      { message: "Failed to fetch bookings" },
      { status: 500 }
    );
  }
}
