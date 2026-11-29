import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import Booking from "@/models/booking.model";
import { emitSocketEvent } from "@/lib/emitSocket";

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      bookingId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = body;

    if (
      !bookingId ||
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature
    ) {
      return NextResponse.json(
        { message: "Missing Razorpay payment fields" },
        { status: 400 }
      );
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) {
      return NextResponse.json(
        { message: "Razorpay secret not configured" },
        { status: 500 }
      );
    }

    const expectedSignature = crypto
      .createHmac("sha256", keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (expectedSignature !== razorpay_signature) {
      return NextResponse.json(
        { message: "Invalid payment signature" },
        { status: 400 }
      );
    }

    await connectDB();

    const booking = await Booking.findOne({
      _id: bookingId,
      user: session.user.id,
    });

    if (!booking) {
      return NextResponse.json(
        { message: "Booking not found" },
        { status: 404 }
      );
    }

    booking.paymentStatus = "paid";
    booking.bookingStatus = "confirmed";
    if (!booking.pickupOtp) {
      booking.pickupOtp = Math.floor(1000 + Math.random() * 9000).toString();
      booking.pickupOtpExpires = new Date(Date.now() + 60 * 60 * 1000);
    }
    booking.adminCommission = Math.round(booking.fare * 0.1 * 100) / 100;
    booking.partnerAmount =
      Math.round((booking.fare - booking.adminCommission) * 100) / 100;
    await booking.save();

    await emitSocketEvent(
      "booking-confirmed",
      booking.driver.toString(),
      {
        bookingId: booking._id.toString(),
        paymentStatus: "paid",
      },
      `ride:${booking._id.toString()}`
    );

    return NextResponse.json(
      { message: "Payment verified and ride confirmed", booking },
      { status: 200 }
    );
  } catch (error) {
    console.error("POST /api/payment/verify error:", error);
    return NextResponse.json(
      { message: "Payment verification failed" },
      { status: 500 }
    );
  }
}
