import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import Booking from "@/models/booking.model";
import ChatMessage from "@/models/chatMessage.model";
import User from "@/models/user.model";
import Vehicle from "@/models/vehicle.model";
import { emitSocketEvent } from "@/lib/emitSocket";

function generateAiDriverResponse(
  userText: string,
  vehicleModel: string,
  pickupAddress: string
): string {
  const lower = userText.toLowerCase().trim();
  const shortPickup =
    pickupAddress.split(",").slice(0, 2).join(",").trim() || "your pickup spot";

  if (
    lower.includes("where") ||
    lower.includes("bike") ||
    lower.includes("car") ||
    lower.includes("auto") ||
    lower.includes("location") ||
    lower.includes("far") ||
    lower.includes("reach") ||
    lower.includes("eta") ||
    lower.includes("track")
  ) {
    return `I am about 1-2 minutes away riding your ${vehicleModel || "Movexa ride"}, heading directly to ${shortPickup}!`;
  }

  if (
    lower.includes("pickup") ||
    lower.includes("gate") ||
    lower.includes("here") ||
    lower.includes("standing") ||
    lower.includes("outside") ||
    lower.includes("entrance") ||
    lower.includes("spot")
  ) {
    return `Got it! I see your pickup spot at ${shortPickup} and will pull up right beside you.`;
  }

  if (
    lower.includes("hi") ||
    lower.includes("hello") ||
    lower.includes("hey") ||
    lower.includes("good")
  ) {
    return `Hello! I am navigating to your pickup location now. Please be ready near ${shortPickup}.`;
  }

  if (
    lower.includes("call") ||
    lower.includes("phone") ||
    lower.includes("ring") ||
    lower.includes("number")
  ) {
    return "Sure! I will give you a phone call as soon as I pull up to the pickup point.";
  }

  if (
    lower.includes("wait") ||
    lower.includes("coming") ||
    lower.includes("minute") ||
    lower.includes("slow")
  ) {
    return "No problem at all! Take your time, I will wait at the designated pickup spot.";
  }

  if (lower.includes("ok") || lower.includes("thanks") || lower.includes("thank")) {
    return "You're welcome! See you shortly.";
  }

  return `Got your message: "${userText}". I am on route to ${shortPickup} and will arrive shortly!`;
}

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

    const booking = await Booking.findById(bookingId)
      .select("user driver pickupAddress dropAddress vehicle")
      .lean();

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

    // 1. Save user's message
    const message = await ChatMessage.create({
      bookingId,
      sender,
      text,
    });

    // Notify other real partner via socket (if not fleet)
    const recipientId =
      sender === "user" ? booking.driver.toString() : booking.user.toString();

    // 2. Broadcast sender's message to the ride room in real-time
    await emitSocketEvent("chat-message", recipientId, message, `ride:${bookingId}`);

    // 3. If passenger sent the message and driver is Movexa Fleet, generate helpful automated response
    let autoReplyMessage = null;
    if (sender === "user") {
      const driver = await User.findById(booking.driver).select("email role name").lean();
      const isFleet =
        driver?.email === "fleet@movexa.com" ||
        driver?.name?.toLowerCase().includes("movexa fleet");

      if (isFleet) {
        const vehicle = await Vehicle.findById(booking.vehicle).select("vehicleModel type number").lean();
        const replyText = generateAiDriverResponse(
          text,
          vehicle?.vehicleModel || "Movexa Priority Vehicle",
          booking.pickupAddress
        );

        // Created with slight delay timestamp to ensure strict chronological ordering
        autoReplyMessage = await ChatMessage.create({
          bookingId,
          sender: "driver",
          text: replyText,
          createdAt: new Date(Date.now() + 50),
        });

        // Broadcast fleet auto-reply to the room as well
        await emitSocketEvent("chat-message", undefined, autoReplyMessage, `ride:${bookingId}`);
      }
    }

    return NextResponse.json(
      {
        message,
        autoReply: autoReplyMessage,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/chat/[bookingId] error:", error);
    return NextResponse.json(
      { message: "Failed to save message" },
      { status: 500 }
    );
  }
}
