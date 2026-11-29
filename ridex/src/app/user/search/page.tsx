"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import axios from "axios";
import {
  Star,
  IndianRupee,
  Clock,
  Car,
  ArrowRight,
  Loader2,
  MapPin,
} from "lucide-react";
import Nav from "@/components/Nav";

const SearchMap = dynamic(() => import("@/components/SearchMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full min-h-[320px] rounded-3xl bg-zinc-900 animate-pulse" />
  ),
});

interface NearbyVehicle {
  _id: string;
  owner: string;
  type: string;
  number: string;
  vehicleModel: string;
  imageUrl?: string;
  baseFare: number;
  pricePerKm: number;
  waitingCharge: number;
  driver: {
    _id: string;
    name: string;
    mobileNumber?: string;
  } | null;
}

function SearchVehiclesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const vehicleType = searchParams.get("vehicle") || "car";
  const mobile = searchParams.get("mobile") || "";

  const [pickupAddress, setPickupAddress] = useState(
    searchParams.get("pickup") || ""
  );
  const [dropAddress, setDropAddress] = useState(
    searchParams.get("drop") || ""
  );
  const [pickupLat, setPickupLat] = useState(
    Number(searchParams.get("pickupLat")) || 28.6139
  );
  const [pickupLon, setPickupLon] = useState(
    Number(searchParams.get("pickupLon")) || 77.209
  );
  const [dropLat, setDropLat] = useState(
    Number(searchParams.get("dropLat")) || 28.5355
  );
  const [dropLon, setDropLon] = useState(
    Number(searchParams.get("dropLon")) || 77.391
  );

  const [distanceKm, setDistanceKm] = useState(1);
  const [durationMin, setDurationMin] = useState(5);
  const [vehicles, setVehicles] = useState<NearbyVehicle[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    axios
      .post("/api/vehicles/nearby", {
        vehicleType,
        pickupLat,
        pickupLon,
      })
      .then(({ data }) => {
        if (!cancelled) setVehicles(data.vehicles || []);
      })
      .catch(() => {
        if (!cancelled) setVehicles([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [vehicleType, pickupLat, pickupLon]);

  const handleRouteCalculated = useCallback((km: number, mins: number) => {
    setDistanceKm(km);
    setDurationMin(mins);
  }, []);

  const handleMarkerDragEnd = useCallback(
    (kind: "pickup" | "drop", lat: number, lon: number, address: string) => {
      if (kind === "pickup") {
        setPickupLat(lat);
        setPickupLon(lon);
        setPickupAddress(address);
      } else {
        setDropLat(lat);
        setDropLon(lon);
        setDropAddress(address);
      }
    },
    []
  );

  const handleBookVehicle = (v: NearbyVehicle) => {
    const calculatedFare = Math.round(
      (v.baseFare || 30) + (v.pricePerKm || 12) * distanceKm
    );

    const params = new URLSearchParams({
      vehicleId: v._id,
      driverId: v.driver?._id || v.owner,
      driverName: v.driver?.name || "Movexa Partner",
      driverMobile: v.driver?.mobileNumber || "",
      vehicleModel: v.vehicleModel,
      vehicleNumber: v.number,
      vehicleType: v.type,
      vehicleImage: v.imageUrl || "",
      pickup: pickupAddress,
      drop: dropAddress,
      pickupLat: String(pickupLat),
      pickupLon: String(pickupLon),
      dropLat: String(dropLat),
      dropLon: String(dropLon),
      distanceKm: String(distanceKm),
      durationMin: String(durationMin),
      fare: String(calculatedFare),
      mobile,
    });

    router.push(`/user/checkout?${params.toString()}`);
  };

  return (
    <div className="min-h-screen bg-[#d2d0ca] text-[#262b29] pb-16">
      <Nav />

      <main className="mx-auto max-w-6xl px-4 pt-24 space-y-6">
        {/* Top Half: Interactive Route Map */}
        <div className="h-[340px] sm:h-[390px] w-full">
          <SearchMap
            pickupLat={pickupLat}
            pickupLon={pickupLon}
            dropLat={dropLat}
            dropLon={dropLon}
            pickupAddress={pickupAddress}
            dropAddress={dropAddress}
            onRouteCalculated={handleRouteCalculated}
            onMarkerDragEnd={handleMarkerDragEnd}
          />
        </div>

        {/* Route Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-3xl clay-card p-5">
          <div className="space-y-1 text-xs">
            <p className="text-[#555b57] flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#5c7c6d]" />
              <span className="text-[#262b29] font-semibold">{pickupAddress}</span>
            </p>
            <p className="text-[#555b57]">
              &rarr; <span className="text-[#3d4340]">{dropAddress}</span>
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-bold">
            <span className="rounded-full clay-pill px-3.5 py-1.5">
              {distanceKm} km
            </span>
            <span className="rounded-full clay-pill px-3.5 py-1.5 flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-[#5c7c6d]" />
              {durationMin} min
            </span>
          </div>
        </div>

        {/* Nearby Vehicles Grid */}
        <div>
          <h2 className="text-xl font-extrabold text-[#262b29] mb-4 capitalize">
            Available {vehicleType}s Within 10 km ({vehicles.length})
          </h2>

          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-[#5c7c6d]" />
            </div>
          ) : vehicles.length === 0 ? (
            <div className="rounded-3xl clay-card p-12 text-center space-y-3">
              <Car className="h-10 w-10 text-[#666c68] mx-auto" />
              <p className="text-base font-bold text-[#262b29]">
                No online {vehicleType}s found nearby
              </p>
              <p className="text-sm text-[#555b57] max-w-md mx-auto">
                Only online, admin-approved partners within 10 km of your pickup
                point appear here. Try dragging the pickup pin or choosing
                another vehicle type.
              </p>
              <button
                onClick={() => router.push("/user/book")}
                className="inline-flex items-center gap-2 rounded-2xl clay-sage px-5 py-2.5 text-xs font-bold cursor-pointer mt-2"
              >
                Change Vehicle or Route
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {vehicles.map((v) => {
                const fare = Math.round(
                  (v.baseFare || 30) + (v.pricePerKm || 12) * distanceKm
                );

                return (
                  <div
                    key={v._id}
                    className="rounded-3xl clay-card overflow-hidden flex flex-col justify-between transition hover:-translate-y-0.5"
                  >
                    <div>
                      <div className="h-44 w-full bg-[#dedcd5] relative">
                        {v.imageUrl ? (
                          <img
                            src={v.imageUrl}
                            alt={v.vehicleModel}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center text-[#7c827e]">
                            <Car className="h-12 w-12" />
                          </div>
                        )}
                        <span className="absolute top-3 right-3 rounded-full clay-pill px-2.5 py-1 text-xs font-bold flex items-center gap-1 text-[#262b29]">
                          <Star className="h-3.5 w-3.5 fill-[#7e978b] text-[#7e978b]" />
                          4.9
                        </span>
                      </div>

                      <div className="p-5 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-lg font-extrabold text-[#262b29]">
                              {v.vehicleModel}
                            </h3>
                            <p className="text-xs font-mono text-[#555b57] uppercase">
                              {v.number} &bull; {v.driver?.name || "Partner"}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-2xl font-extrabold text-[#5c7c6d] flex items-center justify-end">
                              <IndianRupee className="h-4 w-4" />
                              {fare}
                            </p>
                            <p className="text-[11px] text-[#666c68]">Est. Fare</p>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 text-[11px] font-semibold text-[#3d4340]">
                          <span className="rounded-lg clay-well px-2.5 py-1">
                            Base: ₹{v.baseFare}
                          </span>
                          <span className="rounded-lg clay-well px-2.5 py-1">
                            ₹{v.pricePerKm}/km
                          </span>
                          <span className="rounded-lg clay-well px-2.5 py-1">
                            Wait: ₹{v.waitingCharge}/min
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="px-5 pb-5">
                      <button
                        onClick={() => handleBookVehicle(v)}
                        className="w-full flex items-center justify-center gap-2 rounded-2xl clay-sage py-3 text-sm font-bold transition cursor-pointer"
                      >
                        Book Now
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default function SearchVehiclesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#d2d0ca] flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#5c7c6d]" />
        </div>
      }
    >
      <SearchVehiclesContent />
    </Suspense>
  );
}
