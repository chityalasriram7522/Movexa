import { NextRequest, NextResponse } from "next/server";
import Razorpay from "razorpay";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import Booking from "@/models/booking.model";

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const bookingId = String(body.bookingId || "");

    if (!bookingId) {
      return NextResponse.json(
        { message: "bookingId is required" },
        { status: 400 }
      );
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return NextResponse.json(
        { message: "Razorpay keys are not configured" },
        { status: 500 }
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

    if (booking.bookingStatus !== "awaiting_payment") {
      return NextResponse.json(
        { message: "Booking is not awaiting payment" },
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

    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });

    const order = await razorpay.orders.create({
      amount: Math.round(booking.fare * 100),
      currency: "INR",
      receipt: `movexa_${booking._id.toString()}`,
    });

    return NextResponse.json(
      {
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || keyId,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("POST /api/payment/create error:", error);
    return NextResponse.json(
      { message: "Failed to create Razorpay order" },
      { status: 500 }
    );
  }
}
