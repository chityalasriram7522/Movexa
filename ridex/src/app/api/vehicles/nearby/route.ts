import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import User from "@/models/user.model";
import Vehicle from "@/models/vehicle.model";

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const vehicleType = String(body.vehicleType || "").toLowerCase();
    const pickupLat = Number(body.pickupLat);
    const pickupLon = Number(body.pickupLon);
    const maxDistance = Number(body.maxDistanceMeters || 10000);

    if (
      !Number.isFinite(pickupLat) ||
      !Number.isFinite(pickupLon)
    ) {
      return NextResponse.json(
        { message: "Valid pickup coordinates are required" },
        { status: 400 }
      );
    }

    await connectDB();

    const nearbyDrivers = await User.find({
      role: "partner",
      partnerStatus: "approved",
      isOnline: true,
      _id: { $ne: session.user.id },
      location: {
        $near: {
          $geometry: {
            type: "Point",
            coordinates: [pickupLon, pickupLat],
          },
          $maxDistance: maxDistance,
        },
      },
    })
      .select("_id name mobileNumber location isOnline")
      .lean();

    if (!nearbyDrivers.length) {
      return NextResponse.json({ vehicles: [] }, { status: 200 });
    }

    const driverIds = nearbyDrivers.map((d) => d._id);
    const driverMap = new Map(nearbyDrivers.map((d) => [d._id.toString(), d]));

    const vehicleQuery: Record<string, unknown> = {
      owner: { $in: driverIds },
      status: "approved",
      isActive: true,
    };

    if (vehicleType && vehicleType !== "all") {
      vehicleQuery.type = vehicleType;
    }

    const vehicles = await Vehicle.find(vehicleQuery).lean();

    const result = vehicles.map((v) => ({
      ...v,
      driver: driverMap.get(v.owner.toString()) || null,
    }));

    return NextResponse.json({ vehicles: result }, { status: 200 });
  } catch (error) {
    console.error("POST /api/vehicles/nearby error:", error);
    return NextResponse.json(
      { message: "Failed to search nearby vehicles" },
      { status: 500 }
    );
  }
}
