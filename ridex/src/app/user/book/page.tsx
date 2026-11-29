"use client";

import React, { Suspense, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { useSelector } from "react-redux";
import axios from "axios";
import { motion } from "motion/react";
import {
  Bike,
  Car,
  Bus,
  Truck,
  Package,
  Layers,
  Phone,
  MapPin,
  Navigation,
  LocateFixed,
  CheckCircle2,
  ArrowRight,
  ArrowUpDown,
  Loader2,
  Map,
} from "lucide-react";
import type { RootState } from "@/redux/store";
import Nav from "@/components/Nav";
import { VEHICLE_CATALOG } from "@/lib/vehicleCatalog";

const MapLocationPickerModal = dynamic(
  () => import("@/components/MapLocationPickerModal"),
  { ssr: false }
);

const ICON_MAP = {
  bike: Bike,
  auto: Bus,
  car: Car,
  loading: Package,
  truck: Truck,
} as const;

const VEHICLES = [
  {
    id: "all",
    label: "All Rides",
    rateText: "Compare all fares",
    capacity: "Every tier",
    icon: Layers,
  },
  ...VEHICLE_CATALOG.map((item) => ({
    id: item.id,
    label: item.label,
    rateText: `₹${item.baseFare} + ₹${item.pricePerKm}/km`,
    capacity: item.capacity,
    icon: ICON_MAP[item.id],
  })),
];

interface GeoSuggestion {
  formatted: string;
  lat: number;
  lon: number;
  country_code?: string;
}

function BookRideContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const user = useSelector((state: RootState) => state.user.user);

  const initialVehicle = searchParams.get("vehicle") || "all";
  const initialPickup = searchParams.get("pickup") || "";
  const initialDrop = searchParams.get("drop") || "";
  const initialPickupLat = searchParams.get("pickupLat");
  const initialPickupLon = searchParams.get("pickupLon");
  const initialDropLat = searchParams.get("dropLat");
  const initialDropLon = searchParams.get("dropLon");

  const [vehicle, setVehicle] = useState(
    VEHICLES.some((v) => v.id === initialVehicle) ? initialVehicle : "all"
  );
  const [mobileInput, setMobileInput] = useState<string | null>(null);
  const [pickupQuery, setPickupQuery] = useState(initialPickup);
  const [pickupSelected, setPickupSelected] = useState<GeoSuggestion | null>(
    initialPickup && initialPickupLat && initialPickupLon
      ? {
          formatted: initialPickup,
          lat: parseFloat(initialPickupLat),
          lon: parseFloat(initialPickupLon),
        }
      : null
  );
  const [pickupSuggestions, setPickupSuggestions] = useState<GeoSuggestion[]>(
    []
  );
  const [dropQuery, setDropQuery] = useState(initialDrop);
  const [dropSelected, setDropSelected] = useState<GeoSuggestion | null>(
    initialDrop && initialDropLat && initialDropLon
      ? {
          formatted: initialDrop,
          lat: parseFloat(initialDropLat),
          lon: parseFloat(initialDropLon),
        }
      : null
  );
  const [dropSuggestions, setDropSuggestions] = useState<GeoSuggestion[]>([]);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [error, setError] = useState("");
  const [mapPickerTarget, setMapPickerTarget] = useState<
    "pickup" | "drop" | null
  >(null);

  const mobile =
    mobileInput ?? (user?.mobileNumber?.replace(/\D/g, "").slice(0, 10) || "");

  const isMobileValid = /^[0-9]{10}$/.test(mobile);

  const completedDots = [
    Boolean(vehicle),
    isMobileValid,
    Boolean(pickupSelected),
    Boolean(dropSelected),
  ].filter(Boolean).length;

  // Autocomplete for Pickup (Geoapify with automatic Nominatim fallback)
  useEffect(() => {
    if (
      !pickupQuery.trim() ||
      pickupSelected?.formatted === pickupQuery ||
      pickupQuery.trim().length < 2
    ) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const { data } = await axios.get(
          `/api/geocode?mode=autocomplete&q=${encodeURIComponent(pickupQuery)}`
        );
        if (!cancelled) {
          setPickupSuggestions(data.suggestions || []);
        }
      } catch {
        if (!cancelled) setPickupSuggestions([]);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pickupQuery, pickupSelected?.formatted]);

  // Autocomplete for Drop (restricted to Pickup's country)
  useEffect(() => {
    if (
      !pickupSelected ||
      !dropQuery.trim() ||
      dropSelected?.formatted === dropQuery ||
      dropQuery.trim().length < 2
    ) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const country = pickupSelected.country_code || "";
        const { data } = await axios.get(
          `/api/geocode?mode=autocomplete&q=${encodeURIComponent(
            dropQuery
          )}&country=${encodeURIComponent(country)}`
        );
        if (!cancelled) {
          setDropSuggestions(data.suggestions || []);
        }
      } catch {
        if (!cancelled) setDropSuggestions([]);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [dropQuery, dropSelected?.formatted, pickupSelected]);

  const handleUseCurrentLocation = () => {
    setError("");
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setError("Geolocation is not supported by your browser.");
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        let formatted = `Current Location (${lat.toFixed(4)}, ${lon.toFixed(4)})`;
        let countryCode = "in";

        try {
          const { data } = await axios.get(
            `/api/geocode?mode=reverse&lat=${lat}&lon=${lon}`
          );
          if (data?.formatted) formatted = data.formatted;
          if (data?.country_code) countryCode = data.country_code;
        } catch {
          // keep coordinate fallback
        }

        const loc: GeoSuggestion = {
          formatted,
          lat,
          lon,
          country_code: countryCode,
        };
        setPickupSelected(loc);
        setPickupQuery(formatted);
        setPickupSuggestions([]);
        setGpsLoading(false);
      },
      (err) => {
        setError(`Location access error: ${err.message}`);
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSwapLocations = () => {
    if (!pickupSelected && !dropSelected) return;
    const nextPickup = dropSelected;
    const nextDrop = pickupSelected;
    setPickupSelected(nextPickup);
    setPickupQuery(nextPickup?.formatted || "");
    setDropSelected(nextDrop);
    setDropQuery(nextDrop?.formatted || "");
    setPickupSuggestions([]);
    setDropSuggestions([]);
  };

  const handleMapConfirm = (loc: GeoSuggestion) => {
    if (mapPickerTarget === "pickup") {
      setPickupSelected(loc);
      setPickupQuery(loc.formatted);
      setPickupSuggestions([]);
    } else if (mapPickerTarget === "drop") {
      setDropSelected(loc);
      setDropQuery(loc.formatted);
      setDropSuggestions([]);
    }
  };

  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!isMobileValid) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (!pickupSelected || !dropSelected) {
      setError("Please select both Pickup and Drop locations from suggestions or map.");
      return;
    }

    const params = new URLSearchParams({
      pickup: pickupSelected.formatted,
      drop: dropSelected.formatted,
      vehicle,
      mobile,
      pickupLat: String(pickupSelected.lat),
      pickupLon: String(pickupSelected.lon),
      dropLat: String(dropSelected.lat),
      dropLon: String(dropSelected.lon),
    });

    router.push(`/user/search?${params.toString()}`);
  };

  return (
    <div className="min-h-screen bg-[#d2d0ca] text-[#262b29] pb-16">
      <Nav />

      <main className="mx-auto max-w-3xl px-4 pt-28">
        <div className="rounded-3xl clay-card p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#262b29]">
                Book Your Ride
              </h1>
              <p className="text-sm text-[#555b57] mt-1">
                Compare Bike, Auto, Car &amp; Cargo fares or filter to your preferred ride.
              </p>
            </div>

            {/* 4-dot progress indicator */}
            <div className="flex items-center gap-2 shrink-0">
              {[1, 2, 3, 4].map((dot) => (
                <motion.span
                  key={dot}
                  animate={{
                    scale: completedDots >= dot ? 1.15 : 1,
                    backgroundColor:
                      completedDots >= dot ? "#7e978b" : "#c3c0b7",
                  }}
                  className="h-2.5 w-2.5 rounded-full block"
                />
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-2xl border border-[#c4685e]/40 bg-[#eed8d5] px-4 py-3 text-sm font-medium text-[#8a3f37]">
              {error}
            </div>
          )}

          <form onSubmit={handleContinue} className="space-y-5">
            {/* Vehicle Selection with Rates */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#555b57] mb-2.5">
                1. Ride Category &amp; Base Rates
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {VEHICLES.map((v) => {
                  const Icon = v.icon;
                  const active = vehicle === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setVehicle(v.id)}
                      className={`flex items-center gap-3 rounded-2xl p-3 text-left transition cursor-pointer ${
                        active
                          ? "clay-sage font-bold"
                          : "clay-pill text-[#3d4340] hover:scale-[1.01]"
                      }`}
                    >
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          active
                            ? "bg-white/20 text-white"
                            : "bg-black/5 text-[#5c7c6d]"
                        }`}
                      >
                        <Icon className="h-4.5 w-4.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold truncate">
                          {v.label}
                        </p>
                        <p
                          className={`text-[11px] truncate ${
                            active ? "text-white/85" : "text-[#555b57]"
                          }`}
                        >
                          {v.rateText}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 10-digit Mobile */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#555b57] mb-1.5">
                2. Mobile Number
              </label>
              <div className="relative">
                <Phone className="absolute left-3.5 top-3.5 h-4 w-4 text-[#666c68]" />
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={mobile}
                  onChange={(e) =>
                    setMobileInput(e.target.value.replace(/\D/g, "").slice(0, 10))
                  }
                  placeholder="10-digit mobile number"
                  className="w-full rounded-2xl clay-well clay-focus pl-10 pr-10 py-3 text-sm text-[#262b29] placeholder:text-[#7c827e]"
                />
                {isMobileValid && (
                  <CheckCircle2 className="absolute right-3.5 top-3.5 h-4 w-4 text-[#5c7c6d]" />
                )}
              </div>
            </div>

            {/* Pickup Input */}
            <div className="relative">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-[#555b57]">
                  3. Pickup Location
                </label>
                <div className="flex flex-wrap items-center gap-2.5">
                  {(pickupSelected || dropSelected) && (
                    <button
                      type="button"
                      onClick={handleSwapLocations}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#687c85] hover:underline cursor-pointer"
                    >
                      <ArrowUpDown className="h-3.5 w-3.5" />
                      Swap
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setMapPickerTarget("pickup")}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#262b29] hover:text-[#5c7c6d] cursor-pointer"
                  >
                    <Map className="h-3.5 w-3.5 text-[#5c7c6d]" />
                    Select on Map
                  </button>
                  <button
                    type="button"
                    onClick={handleUseCurrentLocation}
                    disabled={gpsLoading}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#5c7c6d] hover:underline cursor-pointer"
                  >
                    {gpsLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <LocateFixed className="h-3.5 w-3.5" />
                    )}
                    Use Current Location
                  </button>
                </div>
              </div>
              <div className="relative">
                <MapPin className="absolute left-3.5 top-3.5 h-4 w-4 text-[#5c7c6d]" />
                <input
                  type="text"
                  required
                  value={pickupQuery}
                  onChange={(e) => {
                    const v = e.target.value;
                    setPickupQuery(v);
                    setPickupSelected(null);
                    if (v.trim().length < 2) setPickupSuggestions([]);
                  }}
                  placeholder="Search pickup street, landmark, or city..."
                  className="w-full rounded-2xl clay-well clay-focus pl-10 pr-4 py-3 text-sm text-[#262b29] placeholder:text-[#7c827e]"
                />
              </div>

              {pickupSuggestions.length > 0 && (
                <div className="absolute z-30 mt-1.5 w-full rounded-2xl clay-card overflow-hidden">
                  {pickupSuggestions.map((s, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setPickupSelected(s);
                        setPickupQuery(s.formatted);
                        setPickupSuggestions([]);
                      }}
                      className="w-full text-left px-4 py-3 text-xs font-medium text-[#262b29] hover:bg-[#e1dfd7] border-b border-[#c3c0b7] last:border-0 cursor-pointer"
                    >
                      {s.formatted}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Drop Input */}
            <div className="relative">
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#555b57]">
                  4. Drop Location
                </label>
                <button
                  type="button"
                  onClick={() => setMapPickerTarget("drop")}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#262b29] hover:text-[#c4685e] cursor-pointer"
                >
                  <Map className="h-3.5 w-3.5 text-[#c4685e]" />
                  Select on Map
                </button>
              </div>
              <div className="relative">
                <Navigation className="absolute left-3.5 top-3.5 h-4 w-4 text-[#687c85]" />
                <input
                  type="text"
                  required
                  disabled={!pickupSelected}
                  value={dropQuery}
                  onChange={(e) => {
                    const v = e.target.value;
                    setDropQuery(v);
                    setDropSelected(null);
                    if (v.trim().length < 2) setDropSuggestions([]);
                  }}
                  placeholder={
                    pickupSelected
                      ? "Search destination or click Select on Map..."
                      : "Select Pickup location first"
                  }
                  className="w-full rounded-2xl clay-well clay-focus pl-10 pr-4 py-3 text-sm text-[#262b29] placeholder:text-[#7c827e] disabled:opacity-50"
                />
              </div>

              {dropSuggestions.length > 0 && (
                <div className="absolute z-30 mt-1.5 w-full rounded-2xl clay-card overflow-hidden">
                  {dropSuggestions.map((s, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setDropSelected(s);
                        setDropQuery(s.formatted);
                        setDropSuggestions([]);
                      }}
                      className="w-full text-left px-4 py-3 text-xs font-medium text-[#262b29] hover:bg-[#e1dfd7] border-b border-[#c3c0b7] last:border-0 cursor-pointer"
                    >
                      {s.formatted}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 rounded-2xl clay-sage py-3.5 text-sm font-bold transition cursor-pointer"
            >
              See Live Fares &amp; Available Rides
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </main>

      {/* Map Location Picker Modal */}
      {mapPickerTarget && (
        <MapLocationPickerModal
          isOpen={Boolean(mapPickerTarget)}
          onClose={() => setMapPickerTarget(null)}
          kind={mapPickerTarget}
          title={
            mapPickerTarget === "pickup"
              ? "Select Pickup Location on Map"
              : "Select Drop Location on Map"
          }
          initialLat={
            mapPickerTarget === "pickup"
              ? pickupSelected?.lat || 17.5609
              : dropSelected?.lat || pickupSelected?.lat || 17.5609
          }
          initialLon={
            mapPickerTarget === "pickup"
              ? pickupSelected?.lon || 78.4518
              : dropSelected?.lon || pickupSelected?.lon || 78.4518
          }
          initialAddress={
            mapPickerTarget === "pickup"
              ? pickupSelected?.formatted || pickupQuery
              : dropSelected?.formatted || dropQuery
          }
          onConfirm={handleMapConfirm}
        />
      )}
    </div>
  );
}

export default function BookRidePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#d2d0ca] flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#5c7c6d]" />
        </div>
      }
    >
      <BookRideContent />
    </Suspense>
  );
}
