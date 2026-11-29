import { NextResponse } from "next/server";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import User from "@/models/user.model";
import Vehicle from "@/models/vehicle.model";
import PartnerDocs from "@/models/partnerDocs.model";
import PartnerBank from "@/models/partnerBank.model";
import Booking from "@/models/booking.model";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== "admin") {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    await connectDB();

    const partners = await User.find({ role: "partner" })
      .select("-password -otp -otpExpiresAt")
      .sort({ createdAt: -1 })
      .lean();

    const partnerIds = partners.map((p) => p._id);

    const [vehicles, docsList, banks] = await Promise.all([
      Vehicle.find({ owner: { $in: partnerIds } }).lean(),
      PartnerDocs.find({ owner: { $in: partnerIds } }).lean(),
      PartnerBank.find({ owner: { $in: partnerIds } }).lean(),
    ]);

    const vehicleMap = new Map(vehicles.map((v) => [v.owner.toString(), v]));
    const docsMap = new Map(docsList.map((d) => [d.owner.toString(), d]));
    const bankMap = new Map(banks.map((b) => [b.owner.toString(), b]));

    const statusCounts = {
      approved: 0,
      pending: 0,
      rejected: 0,
    };

    const enrichedPartners = partners.map((p) => {
      if (p.partnerStatus === "approved") statusCounts.approved += 1;
      else if (p.partnerStatus === "rejected") statusCounts.rejected += 1;
      else statusCounts.pending += 1;

      const id = p._id.toString();
      return {
        user: p,
        vehicle: vehicleMap.get(id) || null,
        docs: docsMap.get(id) || null,
        bank: bankMap.get(id) || null,
      };
    });

    const pendingDocReviews = enrichedPartners.filter(
      (item) =>
        item.docs &&
        item.docs.status === "pending" &&
        item.user.partnerOnboardingSteps >= 3
    );

    const pendingKycQueue = enrichedPartners.filter(
      (item) =>
        item.docs?.status === "approved" &&
        (item.user.partnerOnboardingSteps === 4 ||
          item.user.partnerOnboardingSteps === 5)
    );

    const pendingVehicleReviews = enrichedPartners.filter(
      (item) =>
        item.vehicle &&
        item.vehicle.imageUrl &&
        item.vehicle.status === "pending" &&
        item.user.partnerOnboardingSteps >= 6
    );

    // 7-day platform earnings (10% adminCommission)
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const paidBookings = await Booking.find({
      paymentStatus: "paid",
      updatedAt: { $gte: sevenDaysAgo, $lte: today },
    })
      .select("adminCommission fare updatedAt")
      .lean();

    const dayMap = new Map<string, number>();
    const days: { dateKey: string; label: string }[] = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateKey = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString("en-IN", { weekday: "short" });
      days.push({ dateKey, label });
      dayMap.set(dateKey, 0);
    }

    for (const b of paidBookings) {
      const dateKey = new Date(b.updatedAt).toISOString().slice(0, 10);
      if (dayMap.has(dateKey)) {
        const comm =
          b.adminCommission > 0 ? b.adminCommission : Math.round(b.fare * 0.1);
        dayMap.set(dateKey, (dayMap.get(dateKey) || 0) + comm);
      }
    }

    const platformEarnings = days.map((d) => ({
      day: d.label,
      date: d.dateKey,
      commission: Math.round(dayMap.get(d.dateKey) || 0),
    }));

    const totalCommission = platformEarnings.reduce(
      (sum, d) => sum + d.commission,
      0
    );

    const totalRides = await Booking.countDocuments({ bookingStatus: "completed" });

    return NextResponse.json(
      {
        statusCounts,
        totalPartners: partners.length,
        totalRides,
        pendingDocReviews,
        pendingKycQueue,
        pendingVehicleReviews,
        platformEarnings,
        totalCommission,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/admin/overview error:", error);
    return NextResponse.json(
      { message: "Failed to fetch admin overview" },
      { status: 500 }
    );
  }
}
