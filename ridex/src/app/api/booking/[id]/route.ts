import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import Vehicle from "@/models/vehicle.model";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    await connectDB();

    // Ensure models are registered in Mongoose
    void User;
    void Vehicle;

    const booking = await Booking.findById(id)
      .populate("user", "name email mobileNumber")
      .populate("driver", "name email mobileNumber location isOnline")
      .populate("vehicle", "type number vehicleModel imageUrl baseFare pricePerKm waitingCharge");

    if (!booking) {
      return NextResponse.json(
        { message: "Booking not found" },
        { status: 404 }
      );
    }

    const userId = session.user.id;
    const isOwner = booking.user?._id
      ? booking.user._id.toString() === userId
      : booking.user?.toString() === userId;
    const isDriver = booking.driver?._id
      ? booking.driver._id.toString() === userId
      : booking.driver?.toString() === userId;
    const isFleetRide =
      booking.driverMobileNumber === "9876543210" ||
      (booking.driver as { email?: string })?.email === "fleet@movexa.com";
    const isAdmin = session.user.role === "admin";

    if (!isOwner && !isDriver && !isFleetRide && !isAdmin) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    // Auto-generate Pickup OTP when ride is confirmed if not yet present
    if (booking.bookingStatus === "confirmed" && !booking.pickupOtp) {
      booking.pickupOtp = Math.floor(1000 + Math.random() * 9000).toString();
      booking.pickupOtpExpires = new Date(Date.now() + 60 * 60 * 1000);
      await booking.save();
    }

    // Auto-generate Drop OTP when trip has started if not yet present
    if (booking.bookingStatus === "started" && !booking.dropOtp) {
      booking.dropOtp = Math.floor(1000 + Math.random() * 9000).toString();
      booking.dropOtpExpires = new Date(Date.now() + 60 * 60 * 1000);
      await booking.save();
    }

    if (
      booking.bookingStatus === "awaiting_payment" &&
      booking.paymentDeadline &&
      booking.paymentDeadline.getTime() < Date.now()
    ) {
      booking.bookingStatus = "expired";
      await booking.save();
    } else if (booking.bookingStatus === "requested") {
      const driverObj = booking.driver as {
        email?: string;
        name?: string;
      } | null;
      const isFleet =
        driverObj?.email === "fleet@movexa.com" ||
        driverObj?.name?.toLowerCase().includes("fleet") ||
        Date.now() - new Date(booking.createdAt).getTime() > 3000;

      if (isFleet) {
        booking.bookingStatus = "awaiting_payment";
        booking.paymentDeadline = new Date(Date.now() + 10 * 60 * 1000);
        await booking.save();
      }
    }

    const bookingData = booking.toObject();
    // Security: Driver must verify OTP from passenger verbally/chat, so hide OTP from driver payload
    if (isDriver && !isAdmin) {
      delete bookingData.pickupOtp;
      delete bookingData.pickupOtpExpires;
      delete bookingData.dropOtp;
      delete bookingData.dropOtpExpires;
    }

    return NextResponse.json({ booking: bookingData }, { status: 200 });
  } catch (error) {
    console.error("GET /api/booking/[id] error:", error);
    return NextResponse.json(
      { message: "Failed to fetch booking" },
      { status: 500 }
    );
  }
}
