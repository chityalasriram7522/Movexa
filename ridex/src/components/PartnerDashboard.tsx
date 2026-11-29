"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import axios from "axios";
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  Video,
  ArrowRight,
  Bell,
  Navigation,
  ClipboardList,
  Radio,
} from "lucide-react";
import Nav from "./Nav";
import PartnerEarning from "./PartnerEarning";
import VideoKycRoom from "./VideoKycRoom";
import { getSocket } from "@/lib/socket";

interface PartnerStatusPayload {
  user: {
    _id: string;
    name: string;
    email: string;
    partnerOnboardingSteps: number;
    partnerStatus: "pending" | "approved" | "rejected";
    kycRoomId?: string;
    kycActive?: boolean;
    kycRejectionReason?: string;
    isOnline?: boolean;
  };
  vehicle: {
    type: string;
    number: string;
    vehicleModel: string;
    status: string;
    rejectionReason?: string;
  } | null;
  docs: {
    status: string;
    rejectionReason?: string;
  } | null;
  bank: {
    status: string;
  } | null;
}

const ONBOARDING_STEPS = [
  { step: 1, label: "Vehicle Info", href: "/partner/onboarding/vehicle" },
  { step: 2, label: "Documents", href: "/partner/onboarding/documents" },
  { step: 3, label: "Bank & Mobile", href: "/partner/onboarding/bank" },
  { step: 4, label: "Doc Review" },
  { step: 5, label: "Video KYC" },
  { step: 6, label: "Pricing & Photo", href: "/partner/onboarding/pricing" },
  { step: 7, label: "Final Review" },
  { step: 8, label: "Live Fleet" },
];

export default function PartnerDashboard() {
  const [statusData, setStatusData] = useState<PartnerStatusPayload | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [joinedKyc, setJoinedKyc] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      const { data } = await axios.get("/api/partner/status");
      setStatusData(data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    axios
      .get("/api/partner/status")
      .then(({ data }) => {
        if (!cancelled) setStatusData(data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    const socket = getSocket();
    const refresh = () => loadStatus();

    socket.on("kyc-started", refresh);
    socket.on("kyc-approved", refresh);
    socket.on("kyc-rejected", refresh);
    socket.on("partner-status-update", refresh);

    return () => {
      cancelled = true;
      socket.off("kyc-started", refresh);
      socket.off("kyc-approved", refresh);
      socket.off("kyc-rejected", refresh);
      socket.off("partner-status-update", refresh);
    };
  }, [loadStatus]);

  const user = statusData?.user;
  const currentStep = user?.partnerOnboardingSteps ?? 0;
  const isLive = currentStep >= 8 && user?.partnerStatus === "approved";

  const nextStepLink =
    currentStep < 1
      ? "/partner/onboarding/vehicle"
      : currentStep === 1
        ? "/partner/onboarding/documents"
        : currentStep === 2
          ? "/partner/onboarding/bank"
          : currentStep === 6
            ? "/partner/onboarding/pricing"
            : null;

  return (
    <div className="min-h-screen bg-[#d2d0ca] text-[#262b29] pb-16">
      <Nav />

      <main className="mx-auto max-w-6xl px-4 pt-28 space-y-8">
        {loading || !user ? (
          <div className="rounded-3xl clay-card h-64 animate-pulse" />
        ) : (
          <>
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold ${
                      isLive ? "clay-sage" : "clay-pale-sage"
                    }`}
                  >
                    <Radio className="h-3.5 w-3.5" />
                    {isLive ? "Live Partner" : `Onboarding Step ${currentStep}/8`}
                  </span>
                </div>
                <h1 className="text-3xl font-extrabold text-[#262b29]">
                  Partner Dashboard — {user.name}
                </h1>
                {statusData?.vehicle && (
                  <p className="text-sm text-[#555b57] mt-1">
                    {statusData.vehicle.vehicleModel} &bull;{" "}
                    <span className="font-mono font-semibold text-[#262b29]">
                      {statusData.vehicle.number}
                    </span>
                  </p>
                )}
              </div>

              {isLive && (
                <div className="flex flex-wrap gap-2.5">
                  <Link
                    href="/partner/pending-requests"
                    className="inline-flex items-center gap-2 rounded-2xl clay-sage px-4 py-2.5 text-sm font-bold transition"
                  >
                    <Bell className="h-4 w-4" />
                    Pending Requests
                  </Link>
                  <Link
                    href="/partner/active-ride"
                    className="inline-flex items-center gap-2 rounded-2xl clay-slate px-4 py-2.5 text-sm font-bold transition"
                  >
                    <Navigation className="h-4 w-4" />
                    Active Ride
                  </Link>
                  <Link
                    href="/partner/bookings"
                    className="inline-flex items-center gap-2 rounded-2xl clay-pill px-4 py-2.5 text-sm font-bold text-[#262b29] transition"
                  >
                    <ClipboardList className="h-4 w-4" />
                    Bookings
                  </Link>
                </div>
              )}
            </div>

            {/* Rejection Alert */}
            {(statusData?.docs?.status === "rejected" ||
              statusData?.vehicle?.status === "rejected" ||
              user.kycRejectionReason) && (
              <div className="rounded-3xl border border-[#d6b6b0] bg-[#eed8d5] p-6 space-y-3 text-[#8a3f37]">
                <div className="flex items-center gap-2 font-bold">
                  <AlertTriangle className="h-5 w-5" />
                  Action Required — Review Rejected
                </div>
                {statusData?.docs?.status === "rejected" && (
                  <div className="space-y-2">
                    <p className="text-sm">
                      Documents Rejected: {statusData.docs.rejectionReason}
                    </p>
                    <Link
                      href="/partner/onboarding/documents"
                      className="inline-flex items-center gap-2 rounded-xl clay-sage px-4 py-2 text-xs font-bold"
                    >
                      Re-upload Documents <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                )}
                {user.kycRejectionReason && (
                  <p className="text-sm">
                    Video KYC Rejected: {user.kycRejectionReason}. Please wait
                    for the next Video KYC slot.
                  </p>
                )}
                {statusData?.vehicle?.status === "rejected" && (
                  <div className="space-y-2">
                    <p className="text-sm">
                      Vehicle / Pricing Rejected:{" "}
                      {statusData.vehicle.rejectionReason}
                    </p>
                    <Link
                      href="/partner/onboarding/pricing"
                      className="inline-flex items-center gap-2 rounded-xl clay-sage px-4 py-2 text-xs font-bold"
                    >
                      Update Photo & Pricing{" "}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                )}
              </div>
            )}

            {/* Video KYC Live Join Banner */}
            {user.kycActive && user.kycRoomId && (
              <div className="rounded-3xl clay-pale-sage p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl clay-sage">
                      <Video className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-[#262b29]">
                        Admin started Video KYC — Join Call
                      </h3>
                      <p className="text-xs text-[#4a514e]">
                        Keep your original Aadhaar, DL, and RC ready on camera.
                      </p>
                    </div>
                  </div>
                  {!joinedKyc && (
                    <button
                      onClick={() => setJoinedKyc(true)}
                      className="rounded-2xl clay-sage px-5 py-2.5 text-sm font-bold transition cursor-pointer"
                    >
                      Join Call Now
                    </button>
                  )}
                </div>

                {joinedKyc && (
                  <VideoKycRoom
                    roomId={user.kycRoomId}
                    userId={user._id}
                    userName={user.name}
                  />
                )}
              </div>
            )}

            {/* 8-Step Onboarding Stepper */}
            {!isLive && (
              <div className="rounded-3xl clay-card p-6 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-extrabold text-[#262b29]">
                      Partner Onboarding Progress
                    </h2>
                    <p className="text-xs text-[#555b57] mt-0.5">
                      Complete all 8 steps to start receiving ride bookings.
                    </p>
                  </div>
                  {nextStepLink && (
                    <Link
                      href={nextStepLink}
                      className="inline-flex items-center gap-2 rounded-2xl clay-sage px-5 py-2.5 text-sm font-bold transition"
                    >
                      Continue Onboarding
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {ONBOARDING_STEPS.map((s) => {
                    const completed = currentStep >= s.step;
                    const isCurrent = currentStep + 1 === s.step;
                    return (
                      <div
                        key={s.step}
                        className={`rounded-2xl p-4 transition ${
                          completed
                            ? "clay-pale-sage"
                            : isCurrent
                              ? "clay-lavender"
                              : "clay-well opacity-75"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[11px] font-mono font-bold">
                            STEP {s.step}
                          </span>
                          {completed ? (
                            <CheckCircle2 className="h-4 w-4 text-[#476456]" />
                          ) : (
                            <Clock className="h-4 w-4 opacity-70" />
                          )}
                        </div>
                        <p className="text-sm font-bold">{s.label}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Partner Earnings Chart */}
            <PartnerEarning />
          </>
        )}
      </main>
    </div>
  );
}
