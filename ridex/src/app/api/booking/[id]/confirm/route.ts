import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import Booking from "@/models/booking.model";
import { emitSocketEvent } from "@/lib/emitSocket";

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

    const booking = await Booking.findOne({
      _id: id,
      user: session.user.id,
    });

    if (!booking) {
      return NextResponse.json(
        { message: "Booking not found" },
        { status: 404 }
      );
    }

    if (booking.bookingStatus === "confirmed") {
      return NextResponse.json({ booking }, { status: 200 });
    }

    if (booking.bookingStatus !== "awaiting_payment") {
      return NextResponse.json(
        { message: `Booking is in "${booking.bookingStatus}" state` },
        { status: 400 }
      );
    }

    if (
      booking.paymentDeadline &&
      booking.paymentDeadline.getTime() < Date.now()
    ) {
      booking.bookingStatus = "expired";
      await booking.save();
      return NextResponse.json(
        { message: "Payment deadline expired" },
        { status: 400 }
      );
    }

    booking.bookingStatus = "confirmed";
    booking.paymentStatus = "cash";
    if (!booking.pickupOtp) {
      booking.pickupOtp = Math.floor(1000 + Math.random() * 9000).toString();
      booking.pickupOtpExpires = new Date(Date.now() + 60 * 60 * 1000);
    }
    await booking.save();

    await emitSocketEvent(
      "booking-confirmed",
      booking.driver.toString(),
      {
        bookingId: booking._id.toString(),
        paymentStatus: "cash",
      },
      `ride:${booking._id.toString()}`
    );

    return NextResponse.json(
      { message: "Cash ride confirmed", booking },
      { status: 200 }
    );
  } catch (error) {
    console.error("Confirm cash ride error:", error);
    return NextResponse.json(
      { message: "Failed to confirm cash ride" },
      { status: 500 }
    );
  }
}
