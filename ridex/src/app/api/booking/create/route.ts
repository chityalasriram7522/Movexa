import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import Vehicle from "@/models/vehicle.model";
import { emitSocketEvent } from "@/lib/emitSocket";

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      driverId,
      vehicleId,
      pickupAddress,
      dropAddress,
      pickupLat,
      pickupLon,
      dropLat,
      dropLon,
      fare,
      userMobileNumber,
    } = body;

    if (
      !driverId ||
      !vehicleId ||
      !pickupAddress ||
      !dropAddress ||
      !Number.isFinite(Number(pickupLat)) ||
      !Number.isFinite(Number(pickupLon)) ||
      !Number.isFinite(Number(dropLat)) ||
      !Number.isFinite(Number(dropLon)) ||
      !Number.isFinite(Number(fare)) ||
      !userMobileNumber
    ) {
      return NextResponse.json(
        { message: "Missing required booking fields" },
        { status: 400 }
      );
    }

    await connectDB();

    const activeBooking = await Booking.findOne({
      user: session.user.id,
      bookingStatus: {
        $in: ["requested", "awaiting_payment", "confirmed", "started"],
      },
    });

    if (activeBooking) {
      return NextResponse.json(
        {
          message: "You already have an active ride in progress",
          activeBookingId: activeBooking._id.toString(),
        },
        { status: 409 }
      );
    }

    const [driver, vehicle, currentUser] = await Promise.all([
      User.findById(driverId).select("name mobileNumber isOnline partnerStatus"),
      Vehicle.findById(vehicleId),
      User.findById(session.user.id).select("name mobileNumber"),
    ]);

    if (!driver || !vehicle || vehicle.status !== "approved") {
      return NextResponse.json(
        { message: "Selected vehicle or driver is unavailable" },
        { status: 404 }
      );
    }

    if (currentUser && !currentUser.mobileNumber) {
      currentUser.mobileNumber = String(userMobileNumber);
      await currentUser.save();
    }

    const booking = await Booking.create({
      user: session.user.id,
      driver: driver._id,
      vehicle: vehicle._id,
      pickupAddress: String(pickupAddress),
      dropAddress: String(dropAddress),
      pickupLocation: {
        type: "Point",
        coordinates: [Number(pickupLon), Number(pickupLat)],
      },
      dropLocation: {
        type: "Point",
        coordinates: [Number(dropLon), Number(dropLat)],
      },
      fare: Math.round(Number(fare)),
      userMobileNumber: String(userMobileNumber),
      driverMobileNumber: driver.mobileNumber || "0000000000",
      bookingStatus: "requested",
      paymentStatus: "pending",
    });

    const populated = await Booking.findById(booking._id)
      .populate("user", "name email mobileNumber")
      .populate("vehicle", "type number vehicleModel")
      .lean();

    await emitSocketEvent("new-booking", driver._id.toString(), populated);

    return NextResponse.json(
      { message: "Ride requested", booking: populated },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/booking/create error:", error);
    return NextResponse.json(
      { message: "Failed to create booking" },
      { status: 500 }
    );
  }
}
