import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import Booking from "@/models/booking.model";
import { buildOtpEmailHtml, sendMail } from "@/lib/sendMail";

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
    }).populate("user", "name email");

    if (!booking) {
      return NextResponse.json({ message: "Ride not found" }, { status: 404 });
    }

    if (booking.bookingStatus !== "confirmed") {
      return NextResponse.json(
        { message: "Pickup OTP can only be sent when ride is confirmed" },
        { status: 400 }
      );
    }

    const otp = Math.floor(1000 + Math.random() * 9000).toString();
    booking.pickupOtp = otp;
    booking.pickupOtpExpires = new Date(Date.now() + 5 * 60 * 1000);
    await booking.save();

    const customer = booking.user as unknown as { name?: string; email?: string };
    if (customer?.email) {
      await sendMail({
        to: customer.email,
        subject: "Your Movexa Pickup OTP",
        html: buildOtpEmailHtml(
          "Driver Has Arrived at Pickup",
          `Share this 4-digit Pickup OTP with your driver to start your trip to ${booking.dropAddress}. Valid for 5 minutes.`,
          otp
        ),
      });
    }

    return NextResponse.json(
      { message: "Pickup OTP sent to customer's email" },
      { status: 200 }
    );
  } catch (error) {
    console.error("Send pickup OTP error:", error);
    return NextResponse.json(
      { message: "Failed to send pickup OTP" },
      { status: 500 }
    );
  }
}
