import { NextRequest, NextResponse } from "next/server";
import axios from "axios";
import { auth } from "@/auth";

function getFallbackSuggestions(role: "user" | "driver"): string[] {
  if (role === "driver") {
    return [
      "I am on my way to pickup",
      "Arriving in 2 minutes",
      "I am at the pickup point",
    ];
  }
  return [
    "I am waiting at pickup",
    "How far are you?",
    "Call me when you arrive",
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
    const lastMessage = String(body.lastMessage || "").trim();

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { suggestions: getFallbackSuggestions(role) },
        { status: 200 }
      );
    }

    const prompt = `You are generating 3 short, polite, realistic ride-hailing quick-reply chat chips (under 7 words each) for the ${role === "driver" ? "driver" : "passenger"}.
${lastMessage ? `The other person's last message was: "${lastMessage}".` : "No messages have been sent yet."}
Return ONLY a valid JSON array of 3 strings, e.g. ["Reply 1", "Reply 2", "Reply 3"]. Do not include markdown or extra text.`;

    const response = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.5,
          maxOutputTokens: 120,
        },
      },
      { timeout: 6000 }
    );

    const rawText: string =
      response.data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const cleaned = rawText.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(cleaned);

    if (Array.isArray(parsed) && parsed.length > 0) {
      const suggestions = parsed
        .slice(0, 3)
        .map((item) => String(item).trim())
        .filter(Boolean);
      if (suggestions.length > 0) {
        return NextResponse.json({ suggestions }, { status: 200 });
      }
    }

    return NextResponse.json(
      { suggestions: getFallbackSuggestions(role) },
      { status: 200 }
    );
  } catch (error) {
    console.warn("AI suggestions fallback used:", error);
    return NextResponse.json(
      { suggestions: getFallbackSuggestions("user") },
      { status: 200 }
    );
  }
}
