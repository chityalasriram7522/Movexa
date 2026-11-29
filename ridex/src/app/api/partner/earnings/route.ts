import { NextResponse } from "next/server";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import Booking from "@/models/booking.model";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== "partner") {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    await connectDB();

    const today = new Date();
    today.setHours(23, 59, 59, 999);
    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const bookings = await Booking.find({
      driver: session.user.id,
      bookingStatus: "completed",
      paymentStatus: "paid",
      updatedAt: { $gte: sevenDaysAgo, $lte: today },
    })
      .select("partnerAmount fare updatedAt")
      .lean();

    const days: { dateKey: string; label: string; earnings: number }[] = [];
    const dayMap = new Map<string, number>();

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateKey = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString("en-IN", { weekday: "short" });
      days.push({ dateKey, label, earnings: 0 });
      dayMap.set(dateKey, 0);
    }

    for (const b of bookings) {
      const dateKey = new Date(b.updatedAt).toISOString().slice(0, 10);
      if (dayMap.has(dateKey)) {
        const amt = b.partnerAmount > 0 ? b.partnerAmount : Math.round(b.fare * 0.9);
        dayMap.set(dateKey, (dayMap.get(dateKey) || 0) + amt);
      }
    }

    const dailyData = days.map((d) => ({
      day: d.label,
      date: d.dateKey,
      earnings: Math.round(dayMap.get(d.dateKey) || 0),
    }));

    const weeklyTotal = dailyData.reduce((sum, d) => sum + d.earnings, 0);
    const todayEarnings = dailyData[dailyData.length - 1]?.earnings || 0;
    const yesterdayEarnings = dailyData[dailyData.length - 2]?.earnings || 0;
    const deltaPercent =
      yesterdayEarnings > 0
        ? Math.round(((todayEarnings - yesterdayEarnings) / yesterdayEarnings) * 100)
        : todayEarnings > 0
          ? 100
          : 0;
    const bestDay = dailyData.reduce(
      (best, d) => (d.earnings > best.earnings ? d : best),
      dailyData[0] || { day: "-", earnings: 0 }
    );
    const dailyAverage = Math.round(weeklyTotal / 7);

    return NextResponse.json(
      {
        dailyData,
        weeklyTotal,
        todayEarnings,
        yesterdayEarnings,
        deltaPercent,
        bestDay,
        dailyAverage,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/partner/earnings error:", error);
    return NextResponse.json(
      { message: "Failed to load partner earnings" },
      { status: 500 }
    );
  }
}
