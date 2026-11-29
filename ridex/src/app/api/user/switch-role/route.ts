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
    const targetRole = String(body.role || "");

    if (!["user", "partner"].includes(targetRole)) {
      return NextResponse.json(
        { message: "Invalid target role" },
        { status: 400 }
      );
    }

    await connectDB();

    const user = await User.findById(session.user.id);
    if (!user) {
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    }

    if (user.role === "admin") {
      return NextResponse.json(
        { message: "Admin role cannot be changed here" },
        { status: 403 }
      );
    }

    if (targetRole === "partner") {
      const hasVehicle = await Vehicle.exists({ owner: user._id });
      if (!hasVehicle) {
        return NextResponse.json(
          { message: "Complete Step 1 (Vehicle Details) to become a partner" },
          { status: 400 }
        );
      }
    }

    user.role = targetRole as "user" | "partner";
    await user.save();

    return NextResponse.json(
      { message: `Switched to ${targetRole} mode`, role: user.role },
      { status: 200 }
    );
  } catch (error) {
    console.error("POST /api/user/switch-role error:", error);
    return NextResponse.json(
      { message: "Failed to switch role" },
      { status: 500 }
    );
  }
}
