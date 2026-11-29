"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import axios from "axios";
import {
  MapPin,
  Navigation,
  Phone,
  IndianRupee,
  ArrowRight,
  Loader2,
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

interface PartnerBookingItem {
  _id: string;
  pickupAddress: string;
  dropAddress: string;
  fare: number;
  bookingStatus: string;
  paymentStatus: string;
  userMobileNumber: string;
  createdAt: string;
  user?: {
    name: string;
  };
  vehicle?: {
    type: string;
    number: string;
    vehicleModel: string;
  };
}

export default function PartnerBookingsPage() {
  const [filter, setFilter] = useState("all");
  const [bookings, setBookings] = useState<PartnerBookingItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    axios
      .get(`/api/partner/bookings?status=${filter}`)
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
    <div className="min-h-screen bg-zinc-950 text-zinc-50 pb-16">
      <Nav />

      <main className="mx-auto max-w-5xl px-4 pt-28 space-y-6">
        <div>
          <h1 className="text-3xl font-extrabold text-white">
            Partner Bookings
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Track all ride requests, active trips, and completed payouts.
          </p>
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st}
              onClick={() => {
                setLoading(true);
                setFilter(st);
              }}
              className={`rounded-full px-4 py-2 text-xs font-semibold capitalize whitespace-nowrap transition cursor-pointer ${
                filter === st
                  ? "bg-white text-zinc-950"
                  : "bg-zinc-900 border border-zinc-800 text-zinc-300 hover:border-zinc-700"
              }`}
            >
              {st.replace("_", " ")}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-white" />
          </div>
        ) : bookings.length === 0 ? (
          <div className="rounded-3xl bg-zinc-900 border border-zinc-800 p-10 text-center text-sm text-zinc-400">
            No bookings found for &ldquo;{filter.replace("_", " ")}&rdquo;.
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map((b) => (
              <div
                key={b._id}
                className="rounded-3xl bg-zinc-900 border border-zinc-800 p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-white text-base">
                        {b.user?.name || "Customer"}
                      </h3>
                      {b.vehicle && (
                        <span className="rounded-full bg-zinc-950 border border-zinc-800 px-2.5 py-0.5 text-[11px] uppercase text-zinc-300">
                          {b.vehicle.type} &bull; {b.vehicle.number}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-400 flex items-center gap-1.5 mt-1">
                      <Phone className="h-3 w-3" />
                      {b.userMobileNumber} &bull;{" "}
                      {new Date(b.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-zinc-950 border border-zinc-800 px-3 py-1 text-xs font-semibold capitalize text-zinc-200">
                      {b.bookingStatus.replace("_", " ")}
                    </span>
                    <span className="rounded-full bg-zinc-950 border border-zinc-800 px-3 py-1 text-xs font-semibold capitalize text-emerald-400">
                      {b.paymentStatus}
                    </span>
                    <span className="rounded-xl bg-white text-zinc-950 px-3 py-1 text-sm font-extrabold flex items-center">
                      <IndianRupee className="h-3.5 w-3.5" />
                      {b.fare}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl bg-zinc-950 border border-zinc-800 p-4 text-xs">
                  <div className="flex items-start gap-2">
                    <MapPin className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-zinc-500">Pickup</p>
                      <p className="text-zinc-200">{b.pickupAddress}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Navigation className="h-4 w-4 text-white shrink-0 mt-0.5" />
                    <div>
                      <p className="text-zinc-500">Drop</p>
                      <p className="text-zinc-200">{b.dropAddress}</p>
                    </div>
                  </div>
                </div>

                {(b.bookingStatus === "confirmed" ||
                  b.bookingStatus === "started") && (
                  <div className="flex justify-end">
                    <Link
                      href="/partner/active-ride"
                      className="inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-2.5 text-xs font-bold text-zinc-950 hover:bg-zinc-200 transition"
                    >
                      Details & Live Ride
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
