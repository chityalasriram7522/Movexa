"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import axios from "axios";
import {
  MapPin,
  Navigation,
  IndianRupee,
  ArrowRight,
  Loader2,
  Car,
  XCircle,
  AlertTriangle,
  RotateCcw,
} from "lucide-react";
import Nav from "@/components/Nav";

const STATUS_FILTERS = [
  "all",
  "requested",
  "awaiting_payment",
  "confirmed",
  "started",
  "completed",
  "cancelled",
  "rejected",
];

interface UserBookingItem {
  _id: string;
  pickupAddress: string;
  dropAddress: string;
  pickupLocation?: {
    coordinates: [number, number];
  };
  dropLocation?: {
    coordinates: [number, number];
  };
  fare: number;
  bookingStatus: string;
  paymentStatus: string;
  cancellationReason?: string;
  createdAt: string;
  driver?: {
    name: string;
    mobileNumber?: string;
  };
  vehicle?: {
    type: string;
    number: string;
    vehicleModel: string;
  };
}

function getStatusBadgeClass(status: string) {
  switch (status) {
    case "confirmed":
      return "bg-[#2d4739] text-[#7ce0a8] border border-[#7ce0a8]/30";
    case "started":
      return "bg-[#1f3e35] text-[#4ade80] border border-[#4ade80]/40";
    case "awaiting_payment":
      return "bg-[#423118] text-[#fcd34d] border border-[#fcd34d]/30";
    case "requested":
      return "bg-[#213547] text-[#93c5fd] border border-[#93c5fd]/30";
    case "completed":
      return "clay-pale-sage text-[#3d4340]";
    case "cancelled":
    case "rejected":
      return "bg-[#3a2321] text-[#f0a197] border border-[#f0a197]/30";
    default:
      return "clay-pale-sage text-[#3d4340]";
  }
}

const CANCELLATION_REASONS = [
  "Driver is taking too long to arrive",
  "Driver asked me to cancel",
  "Changed my mind / No longer needed",
  "Incorrect pickup or drop address",
  "Booked by mistake",
  "Found an alternative ride",
  "Other reason",
];

const EMPTY_DESCRIPTIONS: Record<string, { title: string; desc: string }> = {
  all: {
    title: "No bookings found",
    desc: "You haven't booked any rides yet. Start your journey by booking a ride!",
  },
  requested: {
    title: "No pending requests",
    desc: "Ride requests waiting for partner acceptance will appear here.",
  },
  awaiting_payment: {
    title: "No rides awaiting payment",
    desc: "Accepted rides waiting for cash or online payment will appear here.",
  },
  confirmed: {
    title: "No confirmed rides",
    desc: "Rides where your driver is on their way will appear here.",
  },
  started: {
    title: "No ongoing trips",
    desc: "Active trips in progress after Pickup OTP verification will appear here.",
  },
  completed: {
    title: "No completed rides yet",
    desc: "Completed trips with fare breakdown and receipts will be stored here.",
  },
  cancelled: {
    title: "No cancelled rides",
    desc: "Rides cancelled by you or your driver will be listed here with reasons.",
  },
  rejected: {
    title: "No rejected requests",
    desc: "Ride requests declined by drivers will appear here.",
  },
};

export default function UserBookingsPage() {
  const [filter, setFilter] = useState("all");
  const [bookings, setBookings] = useState<UserBookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancelModalBooking, setCancelModalBooking] = useState<UserBookingItem | null>(null);
  const [selectedReason, setSelectedReason] = useState(CANCELLATION_REASONS[0]);
  const [customReason, setCustomReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");

  const handleConfirmCancel = async () => {
    if (!cancelModalBooking) return;
    setCancelling(true);
    setCancelError("");

    const finalReason =
      selectedReason === "Other reason"
        ? customReason.trim() || "Other reason"
        : selectedReason;

    try {
      await axios.post(`/api/booking/${cancelModalBooking._id}/cancel`, {
        reason: finalReason,
      });
      setBookings((prev) =>
        prev.map((b) =>
          b._id === cancelModalBooking._id
            ? { ...b, bookingStatus: "cancelled", cancellationReason: finalReason }
            : b
        )
      );
      setCancelModalBooking(null);
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setCancelError(
          err.response?.data?.message || "Failed to cancel booking"
        );
      } else {
        setCancelError("Failed to cancel booking");
      }
    } finally {
      setCancelling(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    axios
      .get(`/api/user/bookings?status=${filter}`)
      .then(({ data }) => {
        if (!cancelled) setBookings(data.bookings || []);
      })
      .catch(() => {
        if (!cancelled) setBookings([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [filter]);

  return (
    <div className="min-h-screen bg-[#d2d0ca] text-[#262b29] pb-16">
      <Nav />

      <main className="mx-auto max-w-5xl px-4 pt-28 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-[#262b29]">My Bookings</h1>
            <p className="text-sm text-[#555b57] mt-1">
              Review your rides, live trips, and fare receipts.
            </p>
          </div>
          <Link
            href="/user/book"
            className="inline-flex items-center justify-center gap-2 rounded-2xl clay-sage px-5 py-2.5 text-sm font-bold transition"
          >
            Book New Ride
          </Link>
        </div>

        <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-2 pt-1 px-1">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st}
              onClick={() => {
                setLoading(true);
                setFilter(st);
              }}
              className={`rounded-full px-4 py-2 text-xs font-bold capitalize whitespace-nowrap transition cursor-pointer ${
                filter === st
                  ? "clay-sage"
                  : "clay-pill text-[#3d4340]"
              }`}
            >
              {st.replace("_", " ")}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-[#5c7c6d]" />
          </div>
        ) : bookings.length === 0 ? (
          <div className="rounded-3xl clay-card p-10 text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl clay-pill text-[#5c7c6d]">
              <Car className="h-7 w-7 opacity-80" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#262b29]">
                {EMPTY_DESCRIPTIONS[filter]?.title ||
                  `No rides found for "${filter.replace("_", " ")}"`}
              </h3>
              <p className="text-xs text-[#555b57] max-w-md mx-auto mt-1">
                {EMPTY_DESCRIPTIONS[filter]?.desc ||
                  "Try switching tabs to view other rides."}
              </p>
            </div>
            <div className="pt-2">
              <Link
                href="/user/book"
                className="inline-flex items-center gap-2 rounded-2xl clay-sage px-6 py-2.5 text-xs font-bold text-white transition hover:scale-105"
              >
                Book a Ride
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map((b) => (
              <div
                key={b._id}
                className="rounded-3xl clay-card p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Car className="h-4 w-4 text-[#5c7c6d]" />
                      <h3 className="font-extrabold text-[#262b29] text-base">
                        {b.vehicle?.vehicleModel || "Vehicle"} (
                        {b.vehicle?.number || "-"})
                      </h3>
                    </div>
                    <p className="text-xs text-[#555b57] mt-1">
                      Driver: {b.driver?.name || "Partner"} &bull;{" "}
                      {new Date(b.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold capitalize flex items-center gap-1.5 ${getStatusBadgeClass(
                        b.bookingStatus
                      )}`}
                    >
                      {b.bookingStatus === "started" && (
                        <span className="relative flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                        </span>
                      )}
                      {b.bookingStatus === "confirmed" && (
                        <span className="h-2 w-2 rounded-full bg-[#7ce0a8] inline-block" />
                      )}
                      {b.bookingStatus.replace("_", " ")}
                    </span>
                    <span className="rounded-xl clay-sage px-3 py-1 text-sm font-extrabold flex items-center text-white">
                      <IndianRupee className="h-3.5 w-3.5" />
                      {b.fare}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl clay-well p-4 text-xs">
                  <div className="flex items-start gap-2">
                    <MapPin className="h-4 w-4 text-[#5c7c6d] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[#666c68]">Pickup</p>
                      <p className="text-[#262b29] font-medium">{b.pickupAddress}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Navigation className="h-4 w-4 text-[#687c85] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[#666c68]">Drop</p>
                      <p className="text-[#262b29] font-medium">{b.dropAddress}</p>
                    </div>
                  </div>
                </div>

                {b.bookingStatus === "cancelled" && b.cancellationReason && (
                  <p className="text-[11px] text-[#f0a197] italic bg-[#3a2321]/40 border border-[#f0a197]/20 rounded-xl px-3 py-1.5">
                    Cancellation Reason: &ldquo;{b.cancellationReason}&rdquo;
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                  {/* Cancel Ride Button for cancellable pre-trip statuses */}
                  {["requested", "awaiting_payment", "confirmed"].includes(
                    b.bookingStatus
                  ) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedReason(CANCELLATION_REASONS[0]);
                        setCustomReason("");
                        setCancelError("");
                        setCancelModalBooking(b);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-2xl bg-[#3a2321] hover:bg-[#4d2c29] text-[#f0a197] border border-[#f0a197]/30 px-4 py-2 text-xs font-bold transition cursor-pointer hover:scale-[1.02] active:scale-95 shadow-sm"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      {b.bookingStatus === "requested" ? "Cancel Request" : "Cancel Ride"}
                    </button>
                  )}

                  {/* Re-book Button for terminal statuses */}
                  {["completed", "cancelled", "rejected"].includes(
                    b.bookingStatus
                  ) && (
                    <Link
                      href={`/user/book?${new URLSearchParams({
                        pickup: b.pickupAddress || "",
                        drop: b.dropAddress || "",
                        ...(b.pickupLocation?.coordinates
                          ? {
                              pickupLon: String(b.pickupLocation.coordinates[0]),
                              pickupLat: String(b.pickupLocation.coordinates[1]),
                            }
                          : {}),
                        ...(b.dropLocation?.coordinates
                          ? {
                              dropLon: String(b.dropLocation.coordinates[0]),
                              dropLat: String(b.dropLocation.coordinates[1]),
                            }
                          : {}),
                        ...(b.vehicle?.type ? { vehicle: b.vehicle.type } : {}),
                      }).toString()}`}
                      className="inline-flex items-center gap-1.5 rounded-2xl clay-pill px-4 py-2 text-xs font-bold text-[#262b29] hover:scale-[1.02] transition"
                    >
                      <RotateCcw className="h-3.5 w-3.5 text-[#5c7c6d]" />
                      Book Again
                    </Link>
                  )}

                  {/* Primary Contextual Action Button */}
                  <Link
                    href={`/user/ride/${b._id}`}
                    className={`inline-flex items-center gap-2 rounded-2xl px-5 py-2 text-xs font-bold transition hover:scale-[1.02] ${
                      b.bookingStatus === "confirmed"
                        ? "clay-sage text-white shadow-md shadow-[#5c7c6d]/20"
                        : b.bookingStatus === "started"
                        ? "clay-sage text-white shadow-md shadow-[#5c7c6d]/20"
                        : b.bookingStatus === "awaiting_payment"
                        ? "clay-sage text-white"
                        : "clay-pill text-[#262b29]"
                    }`}
                  >
                    {b.bookingStatus === "confirmed" ? (
                      <>
                        <Navigation className="h-3.5 w-3.5 animate-pulse text-[#7ce0a8]" />
                        Track Driver
                      </>
                    ) : b.bookingStatus === "started" ? (
                      <>
                        <span className="relative flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                        </span>
                        Live Trip
                      </>
                    ) : b.bookingStatus === "awaiting_payment" ? (
                      <>
                        <IndianRupee className="h-3.5 w-3.5" />
                        Pay & Confirm
                      </>
                    ) : b.bookingStatus === "completed" ? (
                      <>Receipt</>
                    ) : (
                      <>Details</>
                    )}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {cancelModalBooking && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl clay-card p-6 space-y-4 shadow-2xl border border-white/10 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#3a2321] text-[#f0a197] border border-[#f0a197]/30 shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#262b29]">
                  Cancel Ride Booking
                </h3>
                <p className="text-xs text-[#555b57]">
                  No cancellation charges will be applied.
                </p>
              </div>
            </div>

            <div className="rounded-2xl clay-well p-3 text-xs space-y-1">
              <p className="text-[#262b29] font-bold">
                {cancelModalBooking.vehicle?.vehicleModel || "Vehicle"} &bull; ₹
                {cancelModalBooking.fare}
              </p>
              <p className="text-[#555b57] truncate">
                Pickup: {cancelModalBooking.pickupAddress}
              </p>
            </div>

            <div>
              <p className="text-xs font-bold text-[#262b29] mb-2">
                Select reason for cancellation:
              </p>
              <div className="space-y-1.5 max-h-[200px] overflow-y-auto no-scrollbar pr-0.5">
                {CANCELLATION_REASONS.map((r) => {
                  const isSelected = selectedReason === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setSelectedReason(r)}
                      className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-left transition cursor-pointer ${
                        isSelected
                          ? "bg-[#3a2321] text-[#f0a197] border border-[#f0a197]/40 font-bold"
                          : "clay-pill text-[#262b29]"
                      }`}
                    >
                      <span
                        className={`h-3 w-3 rounded-full border flex items-center justify-center shrink-0 ${
                          isSelected
                            ? "border-[#f0a197] bg-[#f0a197]"
                            : "border-[#78868a]"
                        }`}
                      >
                        {isSelected && (
                          <span className="h-1 w-1 rounded-full bg-[#181e21]" />
                        )}
                      </span>
                      <span className="truncate">{r}</span>
                    </button>
                  );
                })}
              </div>

              {selectedReason === "Other reason" && (
                <div className="mt-2.5">
                  <input
                    type="text"
                    value={customReason}
                    onChange={(e) => setCustomReason(e.target.value)}
                    placeholder="Type your specific reason..."
                    className="w-full rounded-xl clay-well clay-focus px-3 py-2 text-xs text-[#262b29] placeholder:text-[#7c827e]"
                  />
                </div>
              )}
            </div>

            {cancelError && (
              <p className="text-xs text-[#f0a197] font-semibold bg-[#3a2321] p-2.5 rounded-xl border border-[#f0a197]/30">
                {cancelError}
              </p>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCancelModalBooking(null)}
                disabled={cancelling}
                className="rounded-2xl clay-pill px-4 py-2 text-xs font-bold text-[#262b29] hover:scale-[1.02] transition cursor-pointer"
              >
                Keep Ride
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                disabled={cancelling}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-[#8a3f37] hover:bg-[#9d4c43] text-white px-4 py-2 text-xs font-bold transition cursor-pointer hover:scale-[1.02] active:scale-95 disabled:opacity-50 shadow-md"
              >
                {cancelling ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Cancelling...
                  </>
                ) : (
                  <>
                    <XCircle className="h-3.5 w-3.5" />
                    Confirm Cancellation
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
