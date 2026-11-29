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

export default function UserBookingsPage() {
  const [filter, setFilter] = useState("all");
  const [bookings, setBookings] = useState<UserBookingItem[]>([]);
  const [loading, setLoading] = useState(true);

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

                <div className="flex justify-end">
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
    </div>
  );
}
