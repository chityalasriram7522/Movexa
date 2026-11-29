import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import Booking from "@/models/booking.model";
import { buildOtpEmailHtml, sendMail } from "@/lib/sendMail";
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

    const booking = await Booking.findById(id).populate("user", "name email");

    if (!booking) {
      return NextResponse.json({ message: "Ride not found" }, { status: 404 });
    }

    const currentUserId = session.user.id || "";
    const currentUserEmail = session.user.email?.toLowerCase().trim() || "";

    const isDriver = booking.driver?.toString() === currentUserId;
    const isOwner =
      booking.user?._id?.toString() === currentUserId ||
      (currentUserEmail && (booking.user as { email?: string })?.email?.toLowerCase().trim() === currentUserEmail);

    const isFleet = booking.driverMobileNumber === "9876543210";
    const isAdmin = session.user.role === "admin";

    if (!isDriver && !isOwner && !isFleet && !isAdmin) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    if (booking.bookingStatus !== "started") {
      return NextResponse.json(
        { message: "Drop OTP can only be sent when trip has started" },
        { status: 400 }
      );
    }

    const otp = Math.floor(1000 + Math.random() * 9000).toString();
    booking.dropOtp = otp;
    booking.dropOtpExpires = new Date(Date.now() + 60 * 60 * 1000);
    await booking.save();

    // Broadcast Drop OTP in real-time to customer's live tracking room
    await emitSocketEvent(
      "otp-update",
      booking.user._id?.toString() || booking.user.toString(),
      {
        type: "drop",
        otp,
        bookingId: booking._id.toString(),
      },
      `ride:${booking._id.toString()}`
    );

    const customer = booking.user as unknown as { name?: string; email?: string };
    if (customer?.email) {
      try {
        await sendMail({
          to: customer.email,
          subject: "Your Movexa Drop Completion OTP",
          html: buildOtpEmailHtml(
            "Confirm Ride Drop-Off",
            `You have reached ${booking.dropAddress}. Share this 4-digit Drop OTP with your driver to complete your ride.`,
            otp
          ),
        });
      } catch (mailErr) {
        console.warn("Nodemailer drop OTP delivery skipped/failed:", mailErr);
      }
    }

    return NextResponse.json(
      { message: "Drop OTP generated and sent to customer", otp },
      { status: 200 }
    );
  } catch (error) {
    console.error("Send drop OTP error:", error);
    return NextResponse.json(
      { message: "Failed to send drop OTP" },
      { status: 500 }
    );
  }
}
