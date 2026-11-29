import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import { emitSocketEvent } from "@/lib/emitSocket";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const otp = String(body.otp || "").trim();

    if (!otp) {
      return NextResponse.json({ message: "OTP is required" }, { status: 400 });
    }

    await connectDB();

    const booking = await Booking.findById(id);

    if (!booking) {
      return NextResponse.json({ message: "Ride not found" }, { status: 404 });
    }

    const currentUserId = session.user.id || "";
    const currentUserEmail = session.user.email?.toLowerCase().trim() || "";

    const [passenger, driver] = await Promise.all([
      User.findById(booking.user).select("_id email").lean(),
      User.findById(booking.driver).select("_id email name").lean(),
    ]);

    const isDriver =
      booking.driver?.toString() === currentUserId ||
      Boolean(currentUserEmail && driver?.email?.toLowerCase().trim() === currentUserEmail);

    const isOwner =
      booking.user?.toString() === currentUserId ||
      Boolean(currentUserEmail && passenger?.email?.toLowerCase().trim() === currentUserEmail);

    const isFleetDriver = Boolean(
      driver?.email === "fleet@movexa.com" ||
      driver?.name?.toLowerCase().includes("fleet") ||
      booking.driverMobileNumber === "9876543210"
    );

    const isAdmin = session.user.role === "admin";

    if (!isDriver && !isOwner && !isFleetDriver && !isAdmin) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    if (booking.bookingStatus !== "started") {
      return NextResponse.json(
        { message: "Ride is not in started state" },
        { status: 400 }
      );
    }

    if (!booking.dropOtp || booking.dropOtp !== otp) {
      return NextResponse.json(
        { message: "Invalid Drop OTP" },
        { status: 400 }
      );
    }

    if (
      !booking.dropOtpExpires ||
      booking.dropOtpExpires.getTime() < Date.now()
    ) {
      return NextResponse.json(
        { message: "Drop OTP has expired. Please resend." },
        { status: 400 }
      );
    }

    // Split fare 10%/90% for cash rides (online rides already split during payment verify)
    if (booking.paymentStatus === "cash" || booking.paymentStatus === "pending") {
      booking.adminCommission = Math.round(booking.fare * 0.1 * 100) / 100;
      booking.partnerAmount =
        Math.round((booking.fare - booking.adminCommission) * 100) / 100;
      booking.paymentStatus = "paid";
    }

    booking.bookingStatus = "completed";
    booking.dropOtp = undefined;
    booking.dropOtpExpires = undefined;
    await booking.save();

    await emitSocketEvent(
      "ride-completed",
      booking.user.toString(),
      {
        bookingId: booking._id.toString(),
        bookingStatus: "completed",
        paymentStatus: booking.paymentStatus,
      },
      `ride:${booking._id.toString()}`
    );

    return NextResponse.json(
      { message: "Ride completed", booking },
      { status: 200 }
    );
  } catch (error) {
    console.error("Verify drop OTP error:", error);
    return NextResponse.json(
      { message: "Failed to verify drop OTP" },
      { status: 500 }
    );
  }
}
