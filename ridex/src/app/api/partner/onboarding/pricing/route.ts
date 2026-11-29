import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import User from "@/models/user.model";
import Vehicle from "@/models/vehicle.model";
import { uploadOnCloudinary } from "@/lib/cloudinary";

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData();
    const imageFile = formData.get("image") as File | null;
    const baseFare = Number(formData.get("baseFare"));
    const pricePerKm = Number(formData.get("pricePerKm"));
    const waitingCharge = Number(formData.get("waitingCharge") || 0);

    if (
      !Number.isFinite(baseFare) ||
      baseFare <= 0 ||
      !Number.isFinite(pricePerKm) ||
      pricePerKm <= 0 ||
      !Number.isFinite(waitingCharge) ||
      waitingCharge < 0
    ) {
      return NextResponse.json(
        { message: "Please provide valid pricing values" },
        { status: 400 }
      );
    }

    await connectDB();

    const vehicle = await Vehicle.findOne({ owner: session.user.id });
    if (!vehicle) {
      return NextResponse.json(
        { message: "Vehicle record not found. Complete Step 1 first." },
        { status: 404 }
      );
    }

    let imageUrl = vehicle.imageUrl;
    if (imageFile && imageFile.size > 0) {
      imageUrl = await uploadOnCloudinary(imageFile, "movexa/vehicles");
    }

    if (!imageUrl) {
      return NextResponse.json(
        { message: "Vehicle image is required" },
        { status: 400 }
      );
    }

    vehicle.imageUrl = imageUrl;
    vehicle.baseFare = baseFare;
    vehicle.pricePerKm = pricePerKm;
    vehicle.waitingCharge = waitingCharge;
    vehicle.status = "pending";
    vehicle.rejectionReason = "";
    await vehicle.save();

    const user = await User.findById(session.user.id);
    if (user) {
      user.partnerOnboardingSteps = 7;
      user.partnerStatus = "pending";
      await user.save();
    }

    return NextResponse.json(
      { message: "Pricing and vehicle photo submitted for final review", vehicle },
      { status: 200 }
    );
  } catch (error: unknown) {
    const errorMsg =
      error instanceof Error ? error.message : "Failed to save pricing and vehicle image";
    console.error("Pricing onboarding error:", error);
    return NextResponse.json(
      { message: errorMsg },
      { status: 500 }
    );
  }
}
