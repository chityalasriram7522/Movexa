import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";

function getFallbackSuggestions(role: "user" | "driver"): string[] {
  if (role === "driver") {
    return [
      "🚗 On my way to pickup",
      "⏱️ Arriving in 2 minutes",
      "📍 I have reached the pickup point",
      "📞 Please come to the vehicle",
    ];
  }
  return [
    "📍 I'm at the pickup point",
    "⏱️ How far are you?",
    "📞 Call me when you arrive",
    "🛵 What color is your vehicle?",
  ];
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const role: "user" | "driver" =
      body.role === "driver" ? "driver" : "user";

    // Immediate resilient return of curated smart chips
    const suggestions = getFallbackSuggestions(role);
    return NextResponse.json({ suggestions }, { status: 200 });
  } catch (error) {
    console.warn("AI suggestions error:", error);
    return NextResponse.json(
      { suggestions: getFallbackSuggestions("user") },
      { status: 200 }
    );
  }
}
