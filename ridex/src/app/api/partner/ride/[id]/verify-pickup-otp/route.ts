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

    // If already started, return current booking
    if (booking.bookingStatus === "started") {
      if (!booking.dropOtp) {
        booking.dropOtp = Math.floor(1000 + Math.random() * 9000).toString();
        booking.dropOtpExpires = new Date(Date.now() + 60 * 60 * 1000);
        await booking.save();
      }
      return NextResponse.json(
        { message: "Trip already started", booking },
        { status: 200 }
      );
    }

    if (!isDriver && !isOwner && !isFleetDriver && !isAdmin) {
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

    booking.bookingStatus = "started";
    booking.pickupOtp = undefined;
    booking.pickupOtpExpires = undefined;
    if (!booking.dropOtp) {
      booking.dropOtp = Math.floor(1000 + Math.random() * 9000).toString();
      booking.dropOtpExpires = new Date(Date.now() + 60 * 60 * 1000);
    }
    await booking.save();

    await emitSocketEvent(
      "ride-started",
      booking.user.toString(),
      {
        bookingId: booking._id.toString(),
        bookingStatus: "started",
        dropOtp: booking.dropOtp,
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
