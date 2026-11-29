import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import Booking from "@/models/booking.model";
import { emitSocketEvent } from "@/lib/emitSocket";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== "partner") {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    await connectDB();

    const booking = await Booking.findOne({
      _id: id,
      driver: session.user.id,
    });

    if (!booking) {
      return NextResponse.json(
        { message: "Booking request not found" },
        { status: 404 }
      );
    }

    if (booking.bookingStatus !== "requested") {
      return NextResponse.json(
        { message: `Cannot accept booking in status "${booking.bookingStatus}"` },
        { status: 400 }
      );
    }

    booking.bookingStatus = "awaiting_payment";
    booking.paymentDeadline = new Date(Date.now() + 5 * 60 * 1000);
    await booking.save();

    await emitSocketEvent("accept-booking", booking.user.toString(), {
      bookingId: booking._id.toString(),
      bookingStatus: booking.bookingStatus,
      paymentDeadline: booking.paymentDeadline,
    });

    return NextResponse.json(
      { message: "Ride accepted", booking },
      { status: 200 }
    );
  } catch (error) {
    console.error("Accept booking error:", error);
    return NextResponse.json(
      { message: "Failed to accept booking" },
      { status: 500 }
    );
  }
}
