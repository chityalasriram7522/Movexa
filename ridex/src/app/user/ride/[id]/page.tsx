"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import dynamic from "next/dynamic";
import axios from "axios";
import {
  Phone,
  Clock,
  IndianRupee,
  MapPin,
  Navigation,
  Car,
  Loader2,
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

interface RideBookingDetails {
  _id: string;
  pickupAddress: string;
  dropAddress: string;
  pickupLocation: { coordinates: [number, number] };
  dropLocation: { coordinates: [number, number] };
  fare: number;
  bookingStatus: string;
  paymentStatus: string;
  driverMobileNumber: string;
  driver?: {
    name: string;
    location?: { coordinates: [number, number] };
  };
  vehicle?: {
    type: string;
    number: string;
    vehicleModel: string;
    imageUrl?: string;
  };
}

export default function UserLiveRidePage() {
  const params = useParams();
  const bookingId = String(params?.id || "");

  const [booking, setBooking] = useState<RideBookingDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [driverCoords, setDriverCoords] = useState<{
    lat: number;
    lon: number;
  } | null>(null);
  const [etaInfo, setEtaInfo] = useState({ km: 0, min: 0 });

  useEffect(() => {
    if (!bookingId) return;
    let cancelled = false;
    axios
      .get(`/api/booking/${bookingId}`)
      .then(({ data }) => {
        if (cancelled) return;
        const b: RideBookingDetails = data.booking;
        setBooking(b);
        if (b?.driver?.location?.coordinates?.length === 2) {
          setDriverCoords({
            lat: b.driver.location.coordinates[1],
            lon: b.driver.location.coordinates[0],
          });
        } else if (b?.pickupLocation?.coordinates?.length === 2) {
          setDriverCoords({
            lat: b.pickupLocation.coordinates[1],
            lon: b.pickupLocation.coordinates[0],
          });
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
  }, [bookingId]);

  useEffect(() => {
    if (!bookingId) return;

    const socket = getSocket();
    socket.emit("join-ride", bookingId);

    const onDriverLocation = ({
      latitude,
      longitude,
    }: {
      latitude: number;
      longitude: number;
    }) => {
      setDriverCoords({ lat: latitude, lon: longitude });
    };

    const onRideStarted = ({ bookingId: id }: { bookingId: string }) => {
      if (id === bookingId) {
        setBooking((prev) =>
          prev ? { ...prev, bookingStatus: "started" } : prev
        );
      }
    };

    const onRideCompleted = ({
      bookingId: id,
      paymentStatus,
    }: {
      bookingId: string;
      paymentStatus: string;
    }) => {
      if (id === bookingId) {
        setBooking((prev) =>
          prev
            ? {
                ...prev,
                bookingStatus: "completed",
                paymentStatus: paymentStatus || prev.paymentStatus,
              }
            : prev
        );
      }
    };

    socket.on("driver-location", onDriverLocation);
    socket.on("ride-started", onRideStarted);
    socket.on("ride-completed", onRideCompleted);

    return () => {
      socket.off("driver-location", onDriverLocation);
      socket.off("ride-started", onRideStarted);
      socket.off("ride-completed", onRideCompleted);
    };
  }, [bookingId]);

  const handleRouteUpdate = useCallback((km: number, min: number) => {
    setEtaInfo({ km, min });
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#d2d0ca] text-[#262b29] flex items-center justify-center">
        <Nav />
        <Loader2 className="h-8 w-8 animate-spin text-[#5c7c6d]" />
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="min-h-screen bg-[#d2d0ca] text-[#262b29]">
        <Nav />
        <div className="mx-auto max-w-lg px-4 pt-36 text-center">
          <h1 className="text-2xl font-bold text-[#262b29]">Booking Not Found</h1>
        </div>
      </div>
    );
  }

  if (booking.bookingStatus === "completed") {
    return (
      <div className="min-h-screen bg-[#d2d0ca] text-[#262b29]">
        <Nav />
        <div className="pt-20">
          <CompletedScreen
            role="user"
            pickupAddress={booking.pickupAddress}
            dropAddress={booking.dropAddress}
            fare={booking.fare}
          />
        </div>
      </div>
    );
  }

  const [pickupLon, pickupLat] = booking.pickupLocation.coordinates;
  const [dropLon, dropLat] = booking.dropLocation.coordinates;
  const dLat = driverCoords?.lat ?? pickupLat;
  const dLon = driverCoords?.lon ?? pickupLon;

  return (
    <div className="min-h-screen bg-[#d2d0ca] text-[#262b29] flex flex-col">
      <Nav />

      <main className="flex-1 mx-auto w-full max-w-7xl px-3 sm:px-6 pt-24 sm:pt-28 pb-4 sm:pb-6 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-stretch lg:h-[calc(100vh-8.5rem)] lg:min-h-[560px] lg:max-h-[760px]">
          {/* Map Column */}
          <div className="lg:col-span-7 h-[360px] sm:h-[440px] lg:h-full rounded-3xl clay-card overflow-hidden shadow-lg min-h-[320px]">
            <LiveRideMap
              bookingStatus={booking.bookingStatus}
              driverLat={dLat}
              driverLon={dLon}
              pickupLat={pickupLat}
              pickupLon={pickupLon}
              dropLat={dropLat}
              dropLon={dropLon}
              pickupAddress={booking.pickupAddress}
              dropAddress={booking.dropAddress}
              onRouteUpdate={handleRouteUpdate}
            />
          </div>

          {/* Details & Chat Panel */}
          <aside className="lg:col-span-5 h-full rounded-3xl clay-card p-4 sm:p-5 flex flex-col shadow-lg overflow-hidden justify-between">
            {/* Driver & Vehicle Header */}
            <div className="flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <span className="inline-block rounded-full clay-pale-sage px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider">
                  {booking.bookingStatus === "confirmed"
                    ? "Driver Arriving"
                    : booking.bookingStatus === "started"
                      ? "On Trip"
                      : booking.bookingStatus.replace("_", " ")}
                </span>
                <h1 className="text-lg sm:text-xl font-extrabold text-[#262b29] truncate mt-1">
                  {booking.driver?.name || "Movexa Partner"}
                </h1>
                {booking.vehicle && (
                  <p className="text-xs text-[#555b57] flex items-center gap-1.5 mt-0.5 truncate">
                    <Car className="h-3.5 w-3.5 text-[#5c7c6d] shrink-0" />
                    <span className="truncate">{booking.vehicle.vehicleModel}</span> &bull;{" "}
                    <span className="font-mono uppercase font-semibold text-[#262b29] shrink-0">
                      {booking.vehicle.number}
                    </span>
                  </p>
                )}
              </div>

              <a
                href={`tel:${booking.driverMobileNumber}`}
                className="inline-flex items-center gap-1.5 rounded-2xl clay-sage px-3.5 py-2 text-xs font-bold transition cursor-pointer shrink-0 hover:scale-105 active:scale-95"
              >
                <Phone className="h-4 w-4" />
                Call
              </a>
            </div>

            {/* Quick Stats: ETA & Fare */}
            <div className="grid grid-cols-2 gap-2.5 shrink-0 mt-2.5">
              <div className="rounded-2xl clay-well px-3 py-2">
                <p className="text-[10px] font-semibold text-[#555b57] flex items-center gap-1 uppercase tracking-wider">
                  <Clock className="h-3 w-3 text-[#5c7c6d]" />
                  Live ETA
                </p>
                <p className="text-sm sm:text-base font-extrabold text-[#262b29] mt-0.5 truncate">
                  {etaInfo.min > 0
                    ? `${etaInfo.min} min (${etaInfo.km} km)`
                    : "Tracking..."}
                </p>
              </div>
              <div className="rounded-2xl clay-well px-3 py-2">
                <p className="text-[10px] font-semibold text-[#555b57] flex items-center gap-1 uppercase tracking-wider">
                  <IndianRupee className="h-3 w-3 text-[#5c7c6d]" />
                  Fare ({booking.paymentStatus.toUpperCase()})
                </p>
                <p className="text-sm sm:text-base font-extrabold text-[#262b29] mt-0.5">
                  ₹{booking.fare}
                </p>
              </div>
            </div>

            {/* Route Summary */}
            <div className="rounded-2xl clay-well px-3 py-2 space-y-1.5 text-xs shrink-0 mt-2.5">
              <div className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-[#5c7c6d] shrink-0" />
                <p className="text-[#262b29] font-medium truncate" title={booking.pickupAddress}>
                  <span className="text-[#666c68] font-normal">Pickup: </span>
                  {booking.pickupAddress}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Navigation className="h-3.5 w-3.5 text-[#687c85] shrink-0" />
                <p className="text-[#262b29] font-medium truncate" title={booking.dropAddress}>
                  <span className="text-[#666c68] font-normal">Drop: </span>
                  {booking.dropAddress}
                </p>
              </div>
            </div>

            {/* Ride Chat fills the remaining height */}
            <div className="flex-1 min-h-[200px] mt-2.5 flex flex-col overflow-hidden">
              <RideChat
                bookingId={booking._id}
                role="user"
                disabled={booking.bookingStatus !== "confirmed"}
                className="h-full flex-1 min-h-0"
              />
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
