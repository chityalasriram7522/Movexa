import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import User from "@/models/user.model";
import PartnerBank from "@/models/partnerBank.model";

const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const accountHolder = String(body.accountHolder || "").trim();
    const accountNumber = String(body.accountNumber || "").trim();
    const ifsc = String(body.ifsc || "").toUpperCase().trim();
    const mobileNumber = String(body.mobileNumber || "").replace(/\D/g, "");
    const upi = String(body.upi || "").trim();

    if (!accountHolder || accountHolder.length < 2) {
      return NextResponse.json(
        { message: "Account holder name is required" },
        { status: 400 }
      );
    }

    if (!/^[0-9]{9,18}$/.test(accountNumber)) {
      return NextResponse.json(
        { message: "Valid bank account number (9-18 digits) is required" },
        { status: 400 }
      );
    }

    if (!IFSC_REGEX.test(ifsc)) {
      return NextResponse.json(
        { message: "Valid 11-character IFSC code is required (e.g. HDFC0001234)" },
        { status: 400 }
      );
    }

    if (!/^[0-9]{10}$/.test(mobileNumber)) {
      return NextResponse.json(
        { message: "Valid 10-digit mobile number is required" },
        { status: 400 }
      );
    }

    await connectDB();

    const duplicateBank = await PartnerBank.findOne({
      accountNumber,
      owner: { $ne: session.user.id },
    });
    if (duplicateBank) {
      return NextResponse.json(
        { message: "This bank account number is already linked to another partner" },
        { status: 409 }
      );
    }

    const bank = await PartnerBank.findOneAndUpdate(
      { owner: session.user.id },
      {
        owner: session.user.id,
        accountHolder,
        accountNumber,
        ifsc,
        upi: upi || undefined,
        status: "added",
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    const user = await User.findById(session.user.id);
    if (user) {
      user.mobileNumber = mobileNumber;
      user.partnerOnboardingSteps = Math.max(user.partnerOnboardingSteps || 0, 3);
      if (user.partnerStatus === "rejected") {
        user.partnerStatus = "pending";
      }
      await user.save();
    }

    return NextResponse.json(
      { message: "Bank details saved", bank },
      { status: 200 }
    );
  } catch (error) {
    console.error("Bank onboarding error:", error);
    return NextResponse.json(
      { message: "Failed to save bank details" },
      { status: 500 }
    );
  }
}
