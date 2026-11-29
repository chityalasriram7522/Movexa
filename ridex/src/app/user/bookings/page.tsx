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

const CANCELLATION_REASONS = [
  "Driver is taking too long to arrive",
  "Driver asked me to cancel",
  "Changed my mind / No longer needed",
  "Incorrect pickup or drop address",
  "Booked by mistake",
  "Found an alternative ride",
  "Other reason",
];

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
          <div className="rounded-3xl clay-card p-10 text-center text-sm font-medium text-[#555b57]">
            No rides found for &ldquo;{filter.replace("_", " ")}&rdquo;.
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
                    <span className="rounded-full clay-pale-sage px-3 py-1 text-xs font-bold capitalize">
                      {b.bookingStatus.replace("_", " ")}
                    </span>
                    <span className="rounded-xl clay-sage px-3 py-1 text-sm font-extrabold flex items-center">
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
                  <p className="text-[11px] text-[#78868a] italic">
                    Reason: &ldquo;{b.cancellationReason}&rdquo;
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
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
                      Cancel Ride
                    </button>
                  )}
                  <Link
                    href={`/user/ride/${b._id}`}
                    className="inline-flex items-center gap-2 rounded-2xl clay-pill px-5 py-2 text-xs font-bold text-[#262b29] hover:scale-[1.02] transition"
                  >
                    Details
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
