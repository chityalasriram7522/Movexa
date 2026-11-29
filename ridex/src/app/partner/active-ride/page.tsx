"use client";

import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import axios from "axios";
import { motion } from "motion/react";
import {
  Phone,
  IndianRupee,
  MapPin,
  Navigation,
  Clock,
  ChevronUp,
  ChevronDown,
  KeyRound,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import Nav from "@/components/Nav";
import RideChat from "@/components/RideChat";
import CompletedScreen from "@/components/CompletedScreen";
import { getSocket } from "@/lib/socket";

const LiveRideMap = dynamic(() => import("@/components/LiveRideMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full min-h-[360px] bg-zinc-900 animate-pulse" />
  ),
});

interface ActiveBooking {
  _id: string;
  pickupAddress: string;
  dropAddress: string;
  pickupLocation: { coordinates: [number, number] };
  dropLocation: { coordinates: [number, number] };
  fare: number;
  partnerAmount?: number;
  bookingStatus: string;
  paymentStatus: string;
  userMobileNumber: string;
  user?: { name: string; email?: string };
  vehicle?: { type: string; number: string; vehicleModel: string };
}

export default function PartnerActiveRidePage() {
  const [booking, setBooking] = useState<ActiveBooking | null>(null);
  const [loading, setLoading] = useState(true);
  const [driverCoords, setDriverCoords] = useState<{
    lat: number;
    lon: number;
  } | null>(null);
  const [etaInfo, setEtaInfo] = useState({ km: 0, min: 0 });
  const [otpSentStage, setOtpSentStage] = useState<"pickup" | "drop" | null>(
    null
  );
  const [otpInput, setOtpInput] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [mobileExpanded, setMobileExpanded] = useState(true);

  useEffect(() => {
    let cancelled = false;
    axios
      .get("/api/partner/active-ride")
      .then(({ data }) => {
        if (cancelled) return;
        setBooking(data.booking || null);
        if (data.booking) {
          const [pLon, pLat] = data.booking.pickupLocation.coordinates;
          setDriverCoords((prev) => prev || { lat: pLat, lon: pLon });
        }
      })
      .catch(() => {
        if (!cancelled) setBooking(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!booking?._id || booking.bookingStatus === "completed") return;

    const socket = getSocket();
    socket.emit("join-ride", booking._id);

    let watchId: number | null = null;
    if (typeof navigator !== "undefined" && "geolocation" in navigator) {
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          const lat = pos.coords.latitude;
          const lon = pos.coords.longitude;
          setDriverCoords({ lat, lon });
          socket.emit("driver-location-update", {
            bookingId: booking._id,
            latitude: lat,
            longitude: lon,
          });
        },
        () => {},
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
      );
    }

    return () => {
      if (
        watchId !== null &&
        typeof navigator !== "undefined" &&
        "geolocation" in navigator
      ) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [booking?._id, booking?.bookingStatus]);

  const handleRouteUpdate = useCallback((km: number, min: number) => {
    setEtaInfo({ km, min });
  }, []);

  const handleSendPickupOtp = async () => {
    if (!booking) return;
    setError("");
    setNotice("");
    setActionLoading(true);
    try {
      await axios.post(`/api/partner/ride/${booking._id}/send-pickup-otp`);
      setOtpSentStage("pickup");
      setOtpInput("");
      setNotice("4-digit Pickup OTP emailed to customer.");
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || "Failed to send Pickup OTP");
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleVerifyPickupOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking) return;
    setError("");
    setActionLoading(true);
    try {
      const { data } = await axios.post(
        `/api/partner/ride/${booking._id}/verify-pickup-otp`,
        { otp: otpInput }
      );
      setBooking((prev) =>
        prev ? { ...prev, bookingStatus: data.booking.bookingStatus } : prev
      );
      setOtpSentStage(null);
      setOtpInput("");
      setNotice("Trip started! Follow route to drop location.");
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || "Invalid Pickup OTP");
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleSendDropOtp = async () => {
    if (!booking) return;
    setError("");
    setNotice("");
    setActionLoading(true);
    try {
      await axios.post(`/api/partner/ride/${booking._id}/send-drop-otp`);
      setOtpSentStage("drop");
      setOtpInput("");
      setNotice("4-digit Drop OTP emailed to customer.");
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || "Failed to send Drop OTP");
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleVerifyDropOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking) return;
    setError("");
    setActionLoading(true);
    try {
      const { data } = await axios.post(
        `/api/partner/ride/${booking._id}/verify-drop-otp`,
        { otp: otpInput }
      );
      setBooking((prev) =>
        prev
          ? {
              ...prev,
              bookingStatus: data.booking.bookingStatus,
              paymentStatus: data.booking.paymentStatus,
              partnerAmount: data.booking.partnerAmount,
            }
          : prev
      );
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || "Invalid Drop OTP");
      }
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center">
        <Nav />
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-50">
        <Nav />
        <div className="mx-auto max-w-lg px-4 pt-36 text-center space-y-3">
          <h1 className="text-2xl font-bold text-white">No Active Ride</h1>
          <p className="text-sm text-zinc-400">
            Accept a pending request and wait for customer confirmation to start
            an active ride.
          </p>
        </div>
      </div>
    );
  }

  if (booking.bookingStatus === "completed") {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-50">
        <Nav />
        <div className="pt-20">
          <CompletedScreen
            role="driver"
            pickupAddress={booking.pickupAddress}
            dropAddress={booking.dropAddress}
            fare={booking.fare}
            partnerAmount={booking.partnerAmount}
          />
        </div>
      </div>
    );
  }

  const [pickupLon, pickupLat] = booking.pickupLocation.coordinates;
  const [dropLon, dropLat] = booking.dropLocation.coordinates;
  const currentLat = driverCoords?.lat ?? pickupLat;
  const currentLon = driverCoords?.lon ?? pickupLon;

  const PanelContent = (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950 border border-zinc-800 px-3 py-1 text-xs font-semibold uppercase text-emerald-400">
            {booking.bookingStatus === "confirmed"
              ? "Heading to Pickup"
              : "Trip in Progress"}
          </span>
          <h2 className="text-xl font-extrabold text-white mt-2">
            {booking.user?.name || "Customer"}
          </h2>
        </div>

        <a
          href={`tel:${booking.userMobileNumber}`}
          className="inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-xs font-bold text-zinc-950 hover:bg-zinc-200 transition"
        >
          <Phone className="h-4 w-4" />
          Call
        </a>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-3">
          <p className="text-[11px] text-zinc-400 flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            Live ETA
          </p>
          <p className="text-base font-bold text-white mt-0.5">
            {etaInfo.min > 0 ? `${etaInfo.min} min (${etaInfo.km} km)` : "Calculating..."}
          </p>
        </div>
        <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-3">
          <p className="text-[11px] text-zinc-400 flex items-center gap-1">
            <IndianRupee className="h-3.5 w-3.5" />
            Fare ({booking.paymentStatus.toUpperCase()})
          </p>
          <p className="text-base font-bold text-white mt-0.5">
            ₹{booking.fare}
          </p>
        </div>
      </div>

      <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-3.5 space-y-2 text-xs">
        {booking.bookingStatus === "confirmed" && (
          <div className="flex items-start gap-2">
            <MapPin className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-zinc-500">Pickup</p>
              <p className="text-zinc-200">{booking.pickupAddress}</p>
            </div>
          </div>
        )}
        <div className="flex items-start gap-2">
          <Navigation className="h-4 w-4 text-white shrink-0 mt-0.5" />
          <div>
            <p className="text-zinc-500">Drop</p>
            <p className="text-zinc-200">{booking.dropAddress}</p>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* OTP Flow */}
      {booking.bookingStatus === "confirmed" && otpSentStage !== "pickup" && (
        <button
          onClick={handleSendPickupOtp}
          disabled={actionLoading}
          className="w-full rounded-2xl bg-emerald-500 py-3.5 text-sm font-bold text-zinc-950 hover:bg-emerald-400 transition cursor-pointer"
        >
          {actionLoading ? "Sending OTP..." : "I Have Arrived at Pickup"}
        </button>
      )}

      {booking.bookingStatus === "confirmed" && otpSentStage === "pickup" && (
        <form onSubmit={handleVerifyPickupOtp} className="space-y-2.5">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <KeyRound className="absolute left-3 top-3 h-4 w-4 text-zinc-500" />
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                required
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ""))}
                placeholder="4-digit Pickup OTP"
                className="w-full rounded-xl bg-zinc-950 border border-zinc-700 pl-9 pr-3 py-2.5 text-sm text-white"
              />
            </div>
            <button
              type="submit"
              disabled={actionLoading}
              className="rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-zinc-950 cursor-pointer"
            >
              Verify & Start
            </button>
          </div>
          <button
            type="button"
            onClick={handleSendPickupOtp}
            className="text-xs text-zinc-400 hover:text-white underline"
          >
            Resend Pickup OTP
          </button>
        </form>
      )}

      {booking.bookingStatus === "started" && otpSentStage !== "drop" && (
        <button
          onClick={handleSendDropOtp}
          disabled={actionLoading}
          className="w-full rounded-2xl bg-white py-3.5 text-sm font-bold text-zinc-950 hover:bg-zinc-200 transition cursor-pointer"
        >
          {actionLoading ? "Sending OTP..." : "Mark as Dropped"}
        </button>
      )}

      {booking.bookingStatus === "started" && otpSentStage === "drop" && (
        <form onSubmit={handleVerifyDropOtp} className="space-y-2.5">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <KeyRound className="absolute left-3 top-3 h-4 w-4 text-zinc-500" />
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                required
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ""))}
                placeholder="4-digit Drop OTP"
                className="w-full rounded-xl bg-zinc-950 border border-zinc-700 pl-9 pr-3 py-2.5 text-sm text-white"
              />
            </div>
            <button
              type="submit"
              disabled={actionLoading}
              className="rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-zinc-950 cursor-pointer"
            >
              Complete Ride
            </button>
          </div>
          <button
            type="button"
            onClick={handleSendDropOtp}
            className="text-xs text-zinc-400 hover:text-white underline"
          >
            Resend Drop OTP
          </button>
        </form>
      )}

      <RideChat
        bookingId={booking._id}
        role="driver"
        disabled={booking.bookingStatus !== "confirmed"}
      />
    </div>
  );

  return (
    <div className="h-screen w-screen overflow-hidden bg-zinc-950 text-zinc-50 relative">
      <Nav />

      <div className="h-full w-full pt-16 lg:grid lg:grid-cols-12">
        {/* Desktop Side Panel */}
        <aside className="hidden lg:block lg:col-span-4 h-full overflow-y-auto bg-zinc-900 border-r border-zinc-800 p-6">
          {PanelContent}
        </aside>

        {/* Map Canvas */}
        <div className="h-full w-full lg:col-span-8 relative">
          <LiveRideMap
            bookingStatus={booking.bookingStatus}
            driverLat={currentLat}
            driverLon={currentLon}
            pickupLat={pickupLat}
            pickupLon={pickupLon}
            dropLat={dropLat}
            dropLon={dropLon}
            pickupAddress={booking.pickupAddress}
            dropAddress={booking.dropAddress}
            onRouteUpdate={handleRouteUpdate}
          />
        </div>
      </div>

      {/* Mobile Expandable Spring Bottom Sheet */}
      <motion.div
        initial={false}
        animate={{ y: mobileExpanded ? 0 : "calc(100% - 76px)" }}
        transition={{ type: "spring", damping: 28, stiffness: 280 }}
        className="lg:hidden fixed bottom-0 left-0 right-0 z-[500] max-h-[80vh] overflow-y-auto rounded-t-3xl bg-zinc-900 border-t border-zinc-800 p-5 shadow-2xl"
      >
        <button
          onClick={() => setMobileExpanded((e) => !e)}
          className="w-full flex items-center justify-center gap-2 pb-3 text-xs font-semibold text-zinc-400"
        >
          {mobileExpanded ? (
            <>
              <ChevronDown className="h-4 w-4" /> Collapse Ride Panel
            </>
          ) : (
            <>
              <ChevronUp className="h-4 w-4" /> Expand Ride Panel
            </>
          )}
        </button>
        {PanelContent}
      </motion.div>
    </div>
  );
}
