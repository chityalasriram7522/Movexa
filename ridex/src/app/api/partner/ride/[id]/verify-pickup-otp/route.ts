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

    const isDriver = booking.driver.toString() === session.user.id;
    const isOwner = booking.user.toString() === session.user.id;
    const driverUser = await User.findById(booking.driver).select("email name").lean();
    const isFleetDriver =
      driverUser?.email === "fleet@movexa.com" ||
      driverUser?.name?.toLowerCase().includes("fleet");

    if (!isDriver && !(isOwner && isFleetDriver) && session.user.role !== "admin") {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    if (booking.bookingStatus !== "confirmed") {
      return NextResponse.json(
        { message: "Ride is not in confirmed state" },
        { status: 400 }
      );
    }

    if (!booking.pickupOtp || booking.pickupOtp !== otp) {
      return NextResponse.json(
        { message: "Invalid Pickup OTP" },
        { status: 400 }
      );
    }

    if (
      !booking.pickupOtpExpires ||
      booking.pickupOtpExpires.getTime() < Date.now()
    ) {
      return NextResponse.json(
        { message: "Pickup OTP has expired. Please resend." },
        { status: 400 }
      );
    }

    booking.bookingStatus = "started";
    booking.pickupOtp = undefined;
    booking.pickupOtpExpires = undefined;
    await booking.save();

    await emitSocketEvent(
      "ride-started",
      booking.user.toString(),
      {
        bookingId: booking._id.toString(),
        bookingStatus: "started",
      },
      `ride:${booking._id.toString()}`
    );

    return NextResponse.json(
      { message: "Trip started", booking },
      { status: 200 }
    );
  } catch (error) {
    console.error("Verify pickup OTP error:", error);
    return NextResponse.json(
      { message: "Failed to verify pickup OTP" },
      { status: 500 }
    );
  }
}
