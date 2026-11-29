import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import Booking from "@/models/booking.model";
import ChatMessage from "@/models/chatMessage.model";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { bookingId } = await params;
    await connectDB();

    const booking = await Booking.findById(bookingId).select("user driver");
    if (!booking) {
      return NextResponse.json(
        { message: "Booking not found" },
        { status: 404 }
      );
    }

    if (
      booking.user.toString() !== session.user.id &&
      booking.driver.toString() !== session.user.id
    ) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const messages = await ChatMessage.find({ bookingId })
      .sort({ createdAt: 1 })
      .lean();

    return NextResponse.json({ messages }, { status: 200 });
  } catch (error) {
    console.error("GET /api/chat/[bookingId] error:", error);
    return NextResponse.json(
      { message: "Failed to fetch messages" },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { bookingId } = await params;
    const body = await req.json();
    const text = String(body.text || "").trim();

    if (!text) {
      return NextResponse.json(
        { message: "Message text is required" },
        { status: 400 }
      );
    }

    await connectDB();

    const booking = await Booking.findById(bookingId).select("user driver");
    if (!booking) {
      return NextResponse.json(
        { message: "Booking not found" },
        { status: 404 }
      );
    }

    let sender: "user" | "driver";
    if (booking.user.toString() === session.user.id) {
      sender = "user";
    } else if (booking.driver.toString() === session.user.id) {
      sender = "driver";
    } else {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const message = await ChatMessage.create({
      bookingId,
      sender,
      text,
    });

    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    console.error("POST /api/chat/[bookingId] error:", error);
    return NextResponse.json(
      { message: "Failed to save message" },
      { status: 500 }
    );
  }
}
