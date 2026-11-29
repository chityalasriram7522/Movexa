import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import Vehicle from "@/models/vehicle.model";
import { emitSocketEvent } from "@/lib/emitSocket";
import type { VehicleType } from "@/models/vehicle.model";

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
      vehicleType,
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
      !pickupAddress ||
      !dropAddress ||
      !Number.isFinite(Number(pickupLat)) ||
      !Number.isFinite(Number(pickupLon)) ||
      !Number.isFinite(Number(dropLat)) ||
      !Number.isFinite(Number(dropLon)) ||
      !Number.isFinite(Number(fare))
    ) {
      return NextResponse.json(
        { message: "Missing required booking route fields" },
        { status: 400 }
      );
    }

    await connectDB();

    // Check for an active ongoing ride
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

    let driver = null;
    let vehicle = null;
    const reqType: VehicleType = (
      ["bike", "auto", "car", "loading", "truck"].includes(
        String(vehicleType || "").toLowerCase()
      )
        ? String(vehicleType).toLowerCase()
        : "car"
    ) as VehicleType;

    // 1. Try to find requested specific driver & vehicle
    if (
      driverId &&
      vehicleId &&
      mongoose.isValidObjectId(driverId) &&
      mongoose.isValidObjectId(vehicleId)
    ) {
      [driver, vehicle] = await Promise.all([
        User.findById(driverId).select("name mobileNumber isOnline partnerStatus"),
        Vehicle.findById(vehicleId),
      ]);
    }

    // 2. If no specific driver, look for any approved vehicle of requested type
    if (!driver || !vehicle) {
      vehicle = await Vehicle.findOne({
        type: reqType,
        status: "approved",
        isActive: true,
      });
      if (vehicle) {
        driver = await User.findById(vehicle.owner).select(
          "name mobileNumber isOnline partnerStatus"
        );
      }
    }

    // 3. If no partner in DB (test / on-demand fleet dispatch), auto-assign Movexa Priority Fleet
    let isFleetAssigned = false;
    if (!driver || !vehicle) {
      isFleetAssigned = true;
      let fleetUser = await User.findOne({ email: "fleet@movexa.com" });
      if (!fleetUser) {
        fleetUser = await User.create({
          name: "Movexa Fleet Partner",
          email: "fleet@movexa.com",
          role: "partner",
          partnerStatus: "approved",
          isOnline: true,
          mobileNumber: "9876543210",
        });
      } else {
        fleetUser.name = "Movexa Fleet Partner";
        fleetUser.role = "partner";
        fleetUser.partnerStatus = "approved";
        fleetUser.isOnline = true;
        await fleetUser.save();
      }

      vehicle = await Vehicle.findOne({ owner: fleetUser._id, type: reqType });
      if (!vehicle) {
        vehicle = await Vehicle.create({
          owner: fleetUser._id,
          type: reqType,
          number: `MOVEXA-${reqType.slice(0, 3).toUpperCase()}-01`,
          vehicleModel: `Movexa Priority ${reqType.charAt(0).toUpperCase() + reqType.slice(1)}`,
          status: "approved",
          isActive: true,
          baseFare: 30,
          pricePerKm: 12,
          waitingCharge: 2,
        });
      }
      driver = fleetUser;
    }

    const currentUser = await User.findById(session.user.id).select(
      "name mobileNumber"
    );
    if (currentUser && !currentUser.mobileNumber && userMobileNumber) {
      currentUser.mobileNumber = String(userMobileNumber);
      await currentUser.save();
    }

    const finalMobile =
      userMobileNumber || currentUser?.mobileNumber || "9876543210";

    const isFleetDriver =
      isFleetAssigned ||
      driver?.email === "fleet@movexa.com" ||
      driver?.name?.toLowerCase().includes("fleet") ||
      vehicle?.number?.startsWith("MOVEXA-");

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
      userMobileNumber: String(finalMobile),
      driverMobileNumber: driver.mobileNumber || "9876543210",
      bookingStatus: isFleetDriver ? "awaiting_payment" : "requested",
      paymentStatus: "pending",
      paymentDeadline: isFleetDriver
        ? new Date(Date.now() + 10 * 60 * 1000)
        : undefined,
    });

    const populated = await Booking.findById(booking._id)
      .populate("user", "name email mobileNumber")
      .populate("driver", "name email mobileNumber location isOnline")
      .populate("vehicle", "type number vehicleModel")
      .lean();

    // Notify driver or user via socket
    if (isFleetDriver) {
      await emitSocketEvent("accept-booking", session.user.id, {
        bookingId: booking._id.toString(),
        bookingStatus: "awaiting_payment",
      });
    } else {
      await emitSocketEvent("new-booking", driver._id.toString(), populated);
    }

    return NextResponse.json(
      {
        message: isFleetDriver
          ? "Fleet partner assigned and accepted! Proceed to payment."
          : "Ride requested",
        booking: populated,
      },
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
