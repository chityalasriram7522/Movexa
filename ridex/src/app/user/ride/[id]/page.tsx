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
    <div className="min-h-screen bg-[#d2d0ca] text-[#262b29] pb-12">
      <Nav />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 pt-24 sm:pt-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Map Column */}
          <div className="lg:col-span-7 xl:col-span-7 space-y-4 lg:sticky lg:top-24">
            <div className="h-[380px] sm:h-[460px] lg:h-[600px] w-full rounded-3xl clay-card overflow-hidden shadow-lg">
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
          </div>

          {/* Details & Chat Panel */}
          <aside className="lg:col-span-5 xl:col-span-5 rounded-3xl clay-card p-5 sm:p-6 space-y-4 shadow-lg">
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="inline-block rounded-full clay-pale-sage px-3 py-1 text-xs font-bold uppercase">
                  {booking.bookingStatus === "confirmed"
                    ? "Driver Arriving"
                    : booking.bookingStatus === "started"
                      ? "On Trip"
                      : booking.bookingStatus.replace("_", " ")}
                </span>
                <h1 className="text-xl font-extrabold text-[#262b29] mt-2">
                  {booking.driver?.name || "Movexa Partner"}
                </h1>
                {booking.vehicle && (
                  <p className="text-xs text-[#555b57] flex items-center gap-1.5 mt-0.5">
                    <Car className="h-3.5 w-3.5 text-[#5c7c6d]" />
                    {booking.vehicle.vehicleModel} &bull;{" "}
                    <span className="font-mono uppercase font-semibold text-[#262b29]">
                      {booking.vehicle.number}
                    </span>
                  </p>
                )}
              </div>

              <a
                href={`tel:${booking.driverMobileNumber}`}
                className="inline-flex items-center gap-1.5 rounded-2xl clay-sage px-4 py-2.5 text-xs font-bold transition cursor-pointer"
              >
                <Phone className="h-4 w-4" />
                Call
              </a>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl clay-well p-3">
                <p className="text-[11px] font-semibold text-[#555b57] flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-[#5c7c6d]" />
                  Live ETA
                </p>
                <p className="text-base font-extrabold text-[#262b29] mt-0.5">
                  {etaInfo.min > 0
                    ? `${etaInfo.min} min (${etaInfo.km} km)`
                    : "Tracking..."}
                </p>
              </div>
              <div className="rounded-2xl clay-well p-3">
                <p className="text-[11px] font-semibold text-[#555b57] flex items-center gap-1">
                  <IndianRupee className="h-3.5 w-3.5 text-[#5c7c6d]" />
                  Fare ({booking.paymentStatus.toUpperCase()})
                </p>
                <p className="text-base font-extrabold text-[#262b29] mt-0.5">
                  ₹{booking.fare}
                </p>
              </div>
            </div>

            <div className="rounded-2xl clay-well p-4 space-y-2.5 text-xs">
              <div className="flex items-start gap-2">
                <MapPin className="h-4 w-4 text-[#5c7c6d] shrink-0 mt-0.5" />
                <div>
                  <p className="text-[#666c68]">Pickup</p>
                  <p className="text-[#262b29] font-medium">{booking.pickupAddress}</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Navigation className="h-4 w-4 text-[#687c85] shrink-0 mt-0.5" />
                <div>
                  <p className="text-[#666c68]">Drop</p>
                  <p className="text-[#262b29] font-medium">{booking.dropAddress}</p>
                </div>
              </div>
            </div>

            <RideChat
              bookingId={booking._id}
              role="user"
              disabled={booking.bookingStatus !== "confirmed"}
            />
          </aside>
        </div>
      </main>
    </div>
  );
}
