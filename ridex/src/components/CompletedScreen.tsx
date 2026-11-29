"use client";

import React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { CheckCircle2, MapPin, Navigation, IndianRupee } from "lucide-react";

interface CompletedScreenProps {
  role: "user" | "driver";
  pickupAddress: string;
  dropAddress: string;
  fare: number;
  partnerAmount?: number;
}

export default function CompletedScreen({
  role,
  pickupAddress,
  dropAddress,
  fare,
  partnerAmount,
}: CompletedScreenProps) {
  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-md rounded-3xl bg-zinc-900 border border-zinc-800 p-8 text-center space-y-6 shadow-2xl"
      >
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
          <CheckCircle2 className="h-9 w-9" />
        </div>

        <div>
          <h2 className="text-2xl font-extrabold text-white">
            Ride Completed!
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            {role === "driver"
              ? "Great job! Your earnings have been recorded."
              : "Thank you for riding with Movexa."}
          </p>
        </div>

        <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-4 text-left space-y-3">
          <div className="flex items-start gap-2.5 text-xs">
            <MapPin className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-zinc-500">Pickup</p>
              <p className="text-zinc-200 font-medium">{pickupAddress}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5 text-xs">
            <Navigation className="h-4 w-4 text-white shrink-0 mt-0.5" />
            <div>
              <p className="text-zinc-500">Drop</p>
              <p className="text-zinc-200 font-medium">{dropAddress}</p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white text-zinc-950 p-4 flex items-center justify-between">
          <span className="text-sm font-semibold">
            {role === "driver" ? "Your Payout (90%)" : "Total Fare Paid"}
          </span>
          <span className="flex items-center text-2xl font-extrabold">
            <IndianRupee className="h-5 w-5" />
            {role === "driver"
              ? Math.round(partnerAmount || fare * 0.9)
              : Math.round(fare)}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <Link
            href={role === "driver" ? "/partner/bookings" : "/user/bookings"}
            className="flex-1 rounded-2xl bg-zinc-800 px-4 py-3 text-sm font-semibold text-white hover:bg-zinc-700 transition"
          >
            View Bookings
          </Link>
          <Link
            href="/"
            className="flex-1 rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-zinc-950 hover:bg-zinc-200 transition"
          >
            Back Home
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
