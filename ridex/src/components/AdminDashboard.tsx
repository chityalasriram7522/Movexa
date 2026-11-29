"use client";

import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from "recharts";
import {
  ShieldCheck,
  Users,
  CheckCircle2,
  XCircle,
  Video,
  FileText,
  Car,
  Loader2,
  ExternalLink,
} from "lucide-react";
import Nav from "./Nav";
import AdminEarning from "./AdminEarning";
import VideoKycRoom from "./VideoKycRoom";

interface EnrichedPartner {
  user: {
    _id: string;
    name: string;
    email: string;
    mobileNumber?: string;
    partnerOnboardingSteps: number;
    partnerStatus: string;
    kycRoomId?: string;
    kycActive?: boolean;
  };
  vehicle: {
    _id: string;
    type: string;
    number: string;
    vehicleModel: string;
    imageUrl?: string;
    baseFare?: number;
    pricePerKm?: number;
    waitingCharge?: number;
    status: string;
  } | null;
  docs: {
    _id: string;
    aadharUrl?: string;
    licenseUrl?: string;
    rcUrl?: string;
    status: string;
  } | null;
  bank: {
    accountHolder: string;
    accountNumber: string;
    ifsc: string;
    upi?: string;
  } | null;
}

interface AdminOverviewData {
  statusCounts: { approved: number; pending: number; rejected: number };
  totalPartners: number;
  totalRides: number;
  pendingDocReviews: EnrichedPartner[];
  pendingKycQueue: EnrichedPartner[];
  pendingVehicleReviews: EnrichedPartner[];
  platformEarnings: { day: string; date: string; commission: number }[];
  totalCommission: number;
}

const PIE_COLORS = ["#7a9e7e", "#d4a373", "#d97757"];

export default function AdminDashboard({ adminId, adminName }: { adminId: string; adminName: string }) {
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [activeKyc, setActiveKyc] = useState<{
    partnerId: string;
    partnerName: string;
    roomId: string;
  } | null>(null);
  const [error, setError] = useState("");

  const fetchOverview = useCallback(async () => {
    try {
      const { data } = await axios.get("/api/admin/overview");
      setOverview(data);
    } catch {
      setError("Failed to load admin dashboard data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    axios
      .get("/api/admin/overview")
      .then(({ data }) => {
        if (!cancelled) setOverview(data);
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load admin dashboard data.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleReviewDocs = async (
    partnerId: string,
    action: "approve" | "reject"
  ) => {
    setError("");
    const rejectionReason = reasons[partnerId] || "";
    if (action === "reject" && !rejectionReason.trim()) {
      setError("Please enter a rejection reason before rejecting documents.");
      return;
    }

    setBusyId(partnerId);
    try {
      await axios.post("/api/admin/review-docs", {
        partnerId,
        action,
        rejectionReason,
      });
      await fetchOverview();
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || "Document review failed");
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleStartKyc = async (partnerId: string, partnerName: string) => {
    setError("");
    const roomId = `movexa-kyc-${partnerId}`;
    setBusyId(partnerId);
    try {
      await axios.post("/api/admin/video-kyc", {
        partnerId,
        action: "start",
        roomId,
      });
      setActiveKyc({ partnerId, partnerName, roomId });
      await fetchOverview();
    } catch {
      setError("Failed to start Video KYC call");
    } finally {
      setBusyId(null);
    }
  };

  const handleKycDecision = async (
    partnerId: string,
    action: "approve" | "reject"
  ) => {
    setError("");
    const rejectionReason = reasons[`kyc-${partnerId}`] || "";
    if (action === "reject" && !rejectionReason.trim()) {
      setError("Please provide a reason to reject Video KYC.");
      return;
    }

    setBusyId(partnerId);
    try {
      await axios.post("/api/admin/video-kyc", {
        partnerId,
        action,
        rejectionReason,
      });
      setActiveKyc(null);
      await fetchOverview();
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || "KYC decision failed");
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleReviewVehicle = async (
    partnerId: string,
    vehicleId: string,
    action: "approve" | "reject"
  ) => {
    setError("");
    const rejectionReason = reasons[`veh-${partnerId}`] || "";
    if (action === "reject" && !rejectionReason.trim()) {
      setError("Please enter a rejection reason for vehicle pricing/photo.");
      return;
    }

    setBusyId(vehicleId);
    try {
      await axios.post("/api/admin/review-vehicle", {
        partnerId,
        vehicleId,
        action,
        rejectionReason,
      });
      await fetchOverview();
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || "Vehicle review failed");
      }
    } finally {
      setBusyId(null);
    }
  };

  const pieData = overview
    ? [
        { name: "Approved", value: overview.statusCounts.approved },
        { name: "Pending", value: overview.statusCounts.pending },
        { name: "Rejected", value: overview.statusCounts.rejected },
      ]
    : [];

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-50 pb-16">
      <Nav />

      <main className="mx-auto max-w-6xl px-4 pt-28 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-zinc-900 border border-zinc-800 px-3 py-1 text-xs font-semibold text-emerald-400 mb-2">
              <ShieldCheck className="h-3.5 w-3.5" />
              Movexa Admin Control Center
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white">
              Welcome, {adminName}
            </h1>
          </div>

          {overview && (
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-zinc-900 border border-zinc-800 px-4 py-2.5">
                <p className="text-[11px] text-zinc-400">Total Partners</p>
                <p className="text-xl font-bold text-white flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-zinc-400" />
                  {overview.totalPartners}
                </p>
              </div>
              <div className="rounded-2xl bg-zinc-900 border border-zinc-800 px-4 py-2.5">
                <p className="text-[11px] text-zinc-400">Completed Rides</p>
                <p className="text-xl font-bold text-white">
                  {overview.totalRides}
                </p>
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {loading || !overview ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="h-8 w-8 animate-spin text-white" />
          </div>
        ) : (
          <>
            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="rounded-3xl bg-zinc-900 border border-zinc-800 p-6 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Vendor Status
                  </p>
                  <h3 className="text-xl font-bold text-white mt-0.5">
                    Partner Approvals
                  </h3>
                </div>

                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={80}
                        paddingAngle={4}
                      >
                        {pieData.map((entry, idx) => (
                          <Cell
                            key={entry.name}
                            fill={PIE_COLORS[idx % PIE_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#09090b",
                          border: "1px solid #27272a",
                          borderRadius: "12px",
                          color: "#ffffff",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-xl bg-zinc-950 p-2 border border-zinc-800">
                    <span className="text-emerald-400 font-bold block text-base">
                      {overview.statusCounts.approved}
                    </span>
                    Approved
                  </div>
                  <div className="rounded-xl bg-zinc-950 p-2 border border-zinc-800">
                    <span className="text-amber-400 font-bold block text-base">
                      {overview.statusCounts.pending}
                    </span>
                    Pending
                  </div>
                  <div className="rounded-xl bg-zinc-950 p-2 border border-zinc-800">
                    <span className="text-red-400 font-bold block text-base">
                      {overview.statusCounts.rejected}
                    </span>
                    Rejected
                  </div>
                </div>
              </div>

              <div className="lg:col-span-2">
                <AdminEarning
                  data={overview.platformEarnings}
                  totalCommission={overview.totalCommission}
                />
              </div>
            </div>

            {/* Active Video KYC Modal/Panel */}
            {activeKyc && (
              <section className="rounded-3xl bg-zinc-900 border border-emerald-500/40 p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                      Live 1-on-1 Video KYC
                    </p>
                    <h3 className="text-xl font-bold text-white">
                      Inspecting: {activeKyc.partnerName}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      placeholder="Rejection reason (if rejecting)"
                      value={reasons[`kyc-${activeKyc.partnerId}`] || ""}
                      onChange={(e) =>
                        setReasons((r) => ({
                          ...r,
                          [`kyc-${activeKyc.partnerId}`]: e.target.value,
                        }))
                      }
                      className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white"
                    />
                    <button
                      onClick={() =>
                        handleKycDecision(activeKyc.partnerId, "approve")
                      }
                      disabled={busyId === activeKyc.partnerId}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400 cursor-pointer"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Approve KYC
                    </button>
                    <button
                      onClick={() =>
                        handleKycDecision(activeKyc.partnerId, "reject")
                      }
                      disabled={busyId === activeKyc.partnerId}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-red-500/15 border border-red-500/40 px-4 py-2 text-xs font-bold text-red-300 hover:bg-red-500/25 cursor-pointer"
                    >
                      <XCircle className="h-4 w-4" />
                      Reject KYC
                    </button>
                  </div>
                </div>

                <VideoKycRoom
                  roomId={activeKyc.roomId}
                  userId={adminId}
                  userName={adminName}
                />
              </section>
            )}

            {/* 1. Pending Vendor Document Reviews */}
            <section className="rounded-3xl bg-zinc-900 border border-zinc-800 p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <FileText className="h-5 w-5 text-white" />
                <h2 className="text-lg font-bold text-white">
                  Pending Document Reviews ({overview.pendingDocReviews.length})
                </h2>
              </div>

              {overview.pendingDocReviews.length === 0 ? (
                <p className="text-sm text-zinc-500 py-4">
                  No pending partner documents to review.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {overview.pendingDocReviews.map((item) => (
                    <div
                      key={item.user._id}
                      className="rounded-2xl bg-zinc-950 border border-zinc-800 p-5 space-y-4"
                    >
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div>
                          <h3 className="font-bold text-white text-base">
                            {item.user.name}{" "}
                            <span className="text-xs font-normal text-zinc-400">
                              ({item.user.email} &bull; {item.user.mobileNumber || "No phone"})
                            </span>
                          </h3>
                          {item.vehicle && (
                            <p className="text-xs text-zinc-400 mt-1">
                              Vehicle:{" "}
                              <span className="text-zinc-200 font-medium uppercase">
                                {item.vehicle.type} &bull; {item.vehicle.vehicleModel} &bull;{" "}
                                {item.vehicle.number}
                              </span>
                            </p>
                          )}
                          {item.bank && (
                            <p className="text-xs text-zinc-400 mt-0.5">
                              Bank: {item.bank.accountHolder} &bull;{" "}
                              {item.bank.accountNumber} ({item.bank.ifsc})
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {item.docs?.aadharUrl && (
                            <a
                              href={item.docs.aadharUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-xl bg-zinc-900 border border-zinc-700 px-3 py-1.5 text-xs text-zinc-200 hover:bg-white hover:text-zinc-950 transition"
                            >
                              Aadhaar <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                          {item.docs?.licenseUrl && (
                            <a
                              href={item.docs.licenseUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-xl bg-zinc-900 border border-zinc-700 px-3 py-1.5 text-xs text-zinc-200 hover:bg-white hover:text-zinc-950 transition"
                            >
                              License <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                          {item.docs?.rcUrl && (
                            <a
                              href={item.docs.rcUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-xl bg-zinc-900 border border-zinc-700 px-3 py-1.5 text-xs text-zinc-200 hover:bg-white hover:text-zinc-950 transition"
                            >
                              RC Book <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-zinc-900">
                        <input
                          type="text"
                          placeholder="Rejection reason (required if rejecting)"
                          value={reasons[item.user._id] || ""}
                          onChange={(e) =>
                            setReasons((r) => ({
                              ...r,
                              [item.user._id]: e.target.value,
                            }))
                          }
                          className="flex-1 rounded-xl bg-zinc-900 border border-zinc-800 px-3.5 py-2 text-xs text-white placeholder:text-zinc-500"
                        />
                        <button
                          onClick={() => handleReviewDocs(item.user._id, "reject")}
                          disabled={busyId === item.user._id}
                          className="rounded-xl bg-red-500/15 border border-red-500/30 px-4 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/25 cursor-pointer"
                        >
                          Reject Docs
                        </button>
                        <button
                          onClick={() => handleReviewDocs(item.user._id, "approve")}
                          disabled={busyId === item.user._id}
                          className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-zinc-200 cursor-pointer"
                        >
                          Approve Docs
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 2. Pending Video KYC Queue */}
            <section className="rounded-3xl bg-zinc-900 border border-zinc-800 p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <Video className="h-5 w-5 text-white" />
                <h2 className="text-lg font-bold text-white">
                  Pending Video KYC Queue ({overview.pendingKycQueue.length})
                </h2>
              </div>

              {overview.pendingKycQueue.length === 0 ? (
                <p className="text-sm text-zinc-500 py-4">
                  No partners waiting for Video KYC.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {overview.pendingKycQueue.map((item) => (
                    <div
                      key={item.user._id}
                      className="rounded-2xl bg-zinc-950 border border-zinc-800 p-5 flex items-center justify-between gap-4"
                    >
                      <div>
                        <h3 className="font-bold text-white">{item.user.name}</h3>
                        <p className="text-xs text-zinc-400">
                          {item.user.email} &bull; {item.user.mobileNumber}
                        </p>
                        <p className="text-[11px] text-amber-400 mt-1">
                          {item.user.kycActive
                            ? "Call active — join room"
                            : "Ready for Video KYC"}
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          handleStartKyc(item.user._id, item.user.name)
                        }
                        disabled={busyId === item.user._id}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-zinc-950 hover:bg-zinc-200 cursor-pointer"
                      >
                        <Video className="h-4 w-4" />
                        Start KYC
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 3. Pending Pricing & Vehicle Image Reviews */}
            <section className="rounded-3xl bg-zinc-900 border border-zinc-800 p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <Car className="h-5 w-5 text-white" />
                <h2 className="text-lg font-bold text-white">
                  Pending Vehicle & Pricing Reviews (
                  {overview.pendingVehicleReviews.length})
                </h2>
              </div>

              {overview.pendingVehicleReviews.length === 0 ? (
                <p className="text-sm text-zinc-500 py-4">
                  No pending vehicle pricing submissions.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {overview.pendingVehicleReviews.map((item) => {
                    if (!item.vehicle) return null;
                    return (
                      <div
                        key={item.vehicle._id}
                        className="rounded-2xl bg-zinc-950 border border-zinc-800 p-5 space-y-4"
                      >
                        <div className="flex flex-col sm:flex-row gap-4">
                          {item.vehicle.imageUrl && (
                            <img
                              src={item.vehicle.imageUrl}
                              alt={item.vehicle.vehicleModel}
                              className="h-28 w-44 rounded-xl object-cover border border-zinc-800"
                            />
                          )}
                          <div className="flex-1">
                            <h3 className="font-bold text-white">
                              {item.user.name} — {item.vehicle.vehicleModel} (
                              {item.vehicle.number})
                            </h3>
                            <p className="text-xs text-zinc-400 uppercase mt-0.5">
                              Type: {item.vehicle.type}
                            </p>
                            <div className="mt-3 flex flex-wrap gap-3 text-xs">
                              <span className="rounded-lg bg-zinc-900 border border-zinc-800 px-3 py-1.5">
                                Base Fare: <strong>₹{item.vehicle.baseFare}</strong>
                              </span>
                              <span className="rounded-lg bg-zinc-900 border border-zinc-800 px-3 py-1.5">
                                Per Km: <strong>₹{item.vehicle.pricePerKm}</strong>
                              </span>
                              <span className="rounded-lg bg-zinc-900 border border-zinc-800 px-3 py-1.5">
                                Waiting: <strong>₹{item.vehicle.waitingCharge}/min</strong>
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-zinc-900">
                          <input
                            type="text"
                            placeholder="Rejection reason (required if rejecting)"
                            value={reasons[`veh-${item.user._id}`] || ""}
                            onChange={(e) =>
                              setReasons((r) => ({
                                ...r,
                                [`veh-${item.user._id}`]: e.target.value,
                              }))
                            }
                            className="flex-1 rounded-xl bg-zinc-900 border border-zinc-800 px-3.5 py-2 text-xs text-white placeholder:text-zinc-500"
                          />
                          <button
                            onClick={() =>
                              handleReviewVehicle(
                                item.user._id,
                                item.vehicle!._id,
                                "reject"
                              )
                            }
                            disabled={busyId === item.vehicle._id}
                            className="rounded-xl bg-red-500/15 border border-red-500/30 px-4 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/25 cursor-pointer"
                          >
                            Reject
                          </button>
                          <button
                            onClick={() =>
                              handleReviewVehicle(
                                item.user._id,
                                item.vehicle!._id,
                                "approve"
                              )
                            }
                            disabled={busyId === item.vehicle._id}
                            className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400 cursor-pointer"
                          >
                            Approve & Go Live
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
