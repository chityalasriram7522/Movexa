import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import User from "@/models/user.model";
import Vehicle from "@/models/vehicle.model";

const VALID_TYPES = ["bike", "auto", "car", "loading", "truck"];
const VEHICLE_NUMBER_REGEX = /^[A-Z]{2}[0-9]{1,2}[A-Z]{1,3}[0-9]{3,4}$/;

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const type = String(body.type || "").toLowerCase().trim();
    const number = String(body.number || "")
      .replace(/[^A-Za-z0-9]/g, "")
      .toUpperCase();
    const vehicleModel = String(body.vehicleModel || "").trim();

    if (!VALID_TYPES.includes(type)) {
      return NextResponse.json(
        { message: "Please select a valid vehicle type" },
        { status: 400 }
      );
    }

    if (!VEHICLE_NUMBER_REGEX.test(number)) {
      return NextResponse.json(
        { message: "Invalid vehicle number format (e.g., MH12AB1234)" },
        { status: 400 }
      );
    }

    if (!vehicleModel || vehicleModel.length < 2) {
      return NextResponse.json(
        { message: "Please enter a valid vehicle model" },
        { status: 400 }
      );
    }

    await connectDB();

    const duplicate = await Vehicle.findOne({
      number,
      owner: { $ne: session.user.id },
    });
    if (duplicate) {
      return NextResponse.json(
        { message: "This vehicle number is already registered" },
        { status: 409 }
      );
    }

    const vehicle = await Vehicle.findOneAndUpdate(
      { owner: session.user.id },
      {
        owner: session.user.id,
        type,
        number,
        vehicleModel,
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    const existingUser = await User.findById(session.user.id);
    if (!existingUser) {
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    }

    existingUser.role = existingUser.role === "admin" ? "admin" : "partner";
    existingUser.partnerOnboardingSteps = Math.max(
      existingUser.partnerOnboardingSteps || 0,
      1
    );
    await existingUser.save();

    return NextResponse.json(
      { message: "Vehicle details saved", vehicle, step: existingUser.partnerOnboardingSteps },
      { status: 200 }
    );
  } catch (error) {
    console.error("Vehicle onboarding error:", error);
    return NextResponse.json(
      { message: "Failed to save vehicle details" },
      { status: 500 }
    );
  }
}
