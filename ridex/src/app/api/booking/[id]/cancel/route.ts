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

    if (
      !["requested", "awaiting_payment", "confirmed"].includes(booking.bookingStatus)
    ) {
      return NextResponse.json(
        { message: "Cannot cancel booking at this stage" },
        { status: 400 }
      );
    }

    booking.bookingStatus = "cancelled";
    await booking.save();

    if (booking.driver) {
      await emitSocketEvent("cancel-booking", booking.driver.toString(), {
        bookingId: booking._id.toString(),
      });
      await emitSocketEvent("ride-cancelled", booking.driver.toString(), {
        bookingId: booking._id.toString(),
      });
    }

    return NextResponse.json(
      { message: "Booking cancelled", booking },
      { status: 200 }
    );
  } catch (error) {
    console.error("Cancel booking error:", error);
    return NextResponse.json(
      { message: "Failed to cancel booking" },
      { status: 500 }
    );
  }
}
