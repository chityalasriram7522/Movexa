import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import User from "@/models/user.model";
import PartnerDocs from "@/models/partnerDocs.model";
import { uploadOnCloudinary } from "@/lib/cloudinary";

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData();
    const aadharFile = formData.get("aadhar") as File | null;
    const licenseFile = formData.get("license") as File | null;
    const rcFile = formData.get("rc") as File | null;

    await connectDB();

    const existingDocs = await PartnerDocs.findOne({ owner: session.user.id });

    if (!existingDocs && (!aadharFile || !licenseFile || !rcFile)) {
      return NextResponse.json(
        { message: "Aadhaar, Driving License, and RC files are all required" },
        { status: 400 }
      );
    }

    const [aadharUrl, licenseUrl, rcUrl] = await Promise.all([
      aadharFile && aadharFile.size > 0
        ? uploadOnCloudinary(aadharFile, "movexa/docs")
        : Promise.resolve(existingDocs?.aadharUrl),
      licenseFile && licenseFile.size > 0
        ? uploadOnCloudinary(licenseFile, "movexa/docs")
        : Promise.resolve(existingDocs?.licenseUrl),
      rcFile && rcFile.size > 0
        ? uploadOnCloudinary(rcFile, "movexa/docs")
        : Promise.resolve(existingDocs?.rcUrl),
    ]);

    if (!aadharUrl || !licenseUrl || !rcUrl) {
      return NextResponse.json(
        { message: "All three documents must be uploaded" },
        { status: 400 }
      );
    }

    const docs = await PartnerDocs.findOneAndUpdate(
      { owner: session.user.id },
      {
        owner: session.user.id,
        aadharUrl,
        licenseUrl,
        rcUrl,
        status: "pending",
        rejectionReason: "",
      },
      { returnDocument: "after", upsert: true, setDefaultsOnInsert: true }
    );

    const user = await User.findById(session.user.id);
    if (user) {
      user.partnerOnboardingSteps = Math.max(user.partnerOnboardingSteps || 0, 2);
      if (user.partnerStatus === "rejected") {
        user.partnerStatus = "pending";
      }
      await user.save();
    }

    return NextResponse.json(
      { message: "Documents uploaded successfully", docs },
      { status: 200 }
    );
  } catch (error: unknown) {
    const errorMsg =
      error instanceof Error ? error.message : "Failed to upload documents";
    console.error("Documents upload error:", error);
    return NextResponse.json(
      { message: errorMsg },
      { status: 500 }
    );
  }
}
