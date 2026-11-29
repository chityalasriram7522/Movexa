"use client";

import React, { Suspense, useEffect, useState } from "react";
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
  Phone,
  MapPin,
  Navigation,
  LocateFixed,
  CheckCircle2,
  ArrowRight,
  Loader2,
} from "lucide-react";
import type { RootState } from "@/redux/store";
import Nav from "@/components/Nav";

const VEHICLES = [
  { id: "bike", label: "Bike", icon: Bike },
  { id: "auto", label: "Auto", icon: Bus },
  { id: "car", label: "Car", icon: Car },
  { id: "loading", label: "Loading", icon: Package },
  { id: "truck", label: "Truck", icon: Truck },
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

  const initialVehicle = searchParams.get("vehicle") || "car";
  const [vehicle, setVehicle] = useState(
    VEHICLES.some((v) => v.id === initialVehicle) ? initialVehicle : "car"
  );
  const [mobileInput, setMobileInput] = useState<string | null>(null);
  const [pickupQuery, setPickupQuery] = useState("");
  const [pickupSelected, setPickupSelected] = useState<GeoSuggestion | null>(
    null
  );
  const [pickupSuggestions, setPickupSuggestions] = useState<GeoSuggestion[]>(
    []
  );
  const [dropQuery, setDropQuery] = useState("");
  const [dropSelected, setDropSelected] = useState<GeoSuggestion | null>(null);
  const [dropSuggestions, setDropSuggestions] = useState<GeoSuggestion[]>([]);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [error, setError] = useState("");

  const mobile =
    mobileInput ?? (user?.mobileNumber?.replace(/\D/g, "").slice(0, 10) || "");

  const isMobileValid = /^[0-9]{10}$/.test(mobile);

  const completedDots = [
    Boolean(vehicle),
    isMobileValid,
    Boolean(pickupSelected),
    Boolean(dropSelected),
  ].filter(Boolean).length;

  // Geoapify Autocomplete for Pickup
  useEffect(() => {
    if (
      !pickupQuery.trim() ||
      pickupSelected?.formatted === pickupQuery ||
      pickupQuery.trim().length < 3
    ) {
      return;
    }

    const apiKey = process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY;
    if (!apiKey) return;

    const timer = setTimeout(async () => {
      try {
        const { data } = await axios.get(
          `https://api.geoapify.com/v1/geocode/autocomplete?text=${encodeURIComponent(
            pickupQuery
          )}&limit=5&apiKey=${apiKey}`
        );
        const list: GeoSuggestion[] = (data.features || []).map(
          (f: { properties: GeoSuggestion }) => ({
            formatted: f.properties.formatted,
            lat: f.properties.lat,
            lon: f.properties.lon,
            country_code: f.properties.country_code,
          })
        );
        setPickupSuggestions(list);
      } catch {
        setPickupSuggestions([]);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [pickupQuery, pickupSelected?.formatted]);

  // Geoapify Autocomplete for Drop (restricted to Pickup's country)
  useEffect(() => {
    if (
      !pickupSelected ||
      !dropQuery.trim() ||
      dropSelected?.formatted === dropQuery ||
      dropQuery.trim().length < 3
    ) {
      return;
    }

    const apiKey = process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY;
    if (!apiKey) return;

    const timer = setTimeout(async () => {
      try {
        const countryFilter = pickupSelected.country_code
          ? `&filter=countrycode:${pickupSelected.country_code}`
          : "";
        const { data } = await axios.get(
          `https://api.geoapify.com/v1/geocode/autocomplete?text=${encodeURIComponent(
            dropQuery
          )}${countryFilter}&limit=5&apiKey=${apiKey}`
        );
        const list: GeoSuggestion[] = (data.features || []).map(
          (f: { properties: GeoSuggestion }) => ({
            formatted: f.properties.formatted,
            lat: f.properties.lat,
            lon: f.properties.lon,
            country_code: f.properties.country_code,
          })
        );
        setDropSuggestions(list);
      } catch {
        setDropSuggestions([]);
      }
    }, 300);

    return () => clearTimeout(timer);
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

        const apiKey = process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY;
        if (apiKey) {
          try {
            const { data } = await axios.get(
              `https://api.geoapify.com/v1/geocode/reverse?lat=${lat}&lon=${lon}&apiKey=${apiKey}`
            );
            const props = data?.features?.[0]?.properties;
            if (props?.formatted) formatted = props.formatted;
            if (props?.country_code) countryCode = props.country_code;
          } catch {
            // keep coordinate fallback
          }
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

  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!isMobileValid) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (!pickupSelected || !dropSelected) {
      setError("Please select both Pickup and Drop locations from suggestions.");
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
    <div className="min-h-screen bg-zinc-950 text-zinc-50 pb-16">
      <Nav />

      <main className="mx-auto max-w-2xl px-4 pt-28">
        <div className="rounded-3xl bg-zinc-900 border border-zinc-800 p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
                Book Your Ride
              </h1>
              <p className="text-sm text-zinc-400 mt-1">
                Choose a vehicle and route to see live nearby partners.
              </p>
            </div>

            {/* 4-dot progress indicator */}
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4].map((dot) => (
                <motion.span
                  key={dot}
                  animate={{
                    scale: completedDots >= dot ? 1.15 : 1,
                    backgroundColor:
                      completedDots >= dot ? "#ffffff" : "#27272a",
                  }}
                  className="h-2.5 w-2.5 rounded-full block"
                />
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {error}
            </div>
          )}

          <form onSubmit={handleContinue} className="space-y-5">
            {/* Vehicle Selection */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2.5">
                1. Vehicle Category
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {VEHICLES.map((v) => {
                  const Icon = v.icon;
                  const active = vehicle === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setVehicle(v.id)}
                      className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border p-3 transition cursor-pointer ${
                        active
                          ? "bg-white text-zinc-950 border-white font-bold"
                          : "bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-700"
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                      <span className="text-xs">{v.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 10-digit Mobile */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                2. Mobile Number
              </label>
              <div className="relative">
                <Phone className="absolute left-3.5 top-3.5 h-4 w-4 text-zinc-500" />
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={mobile}
                  onChange={(e) =>
                    setMobileInput(e.target.value.replace(/\D/g, "").slice(0, 10))
                  }
                  placeholder="10-digit mobile number"
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-800 pl-10 pr-10 py-3 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
                />
                {isMobileValid && (
                  <CheckCircle2 className="absolute right-3.5 top-3.5 h-4 w-4 text-emerald-400" />
                )}
              </div>
            </div>

            {/* Pickup Input */}
            <div className="relative">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  3. Pickup Location
                </label>
                <button
                  type="button"
                  onClick={handleUseCurrentLocation}
                  disabled={gpsLoading}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  {gpsLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <LocateFixed className="h-3.5 w-3.5" />
                  )}
                  Use Current Location
                </button>
              </div>
              <div className="relative">
                <MapPin className="absolute left-3.5 top-3.5 h-4 w-4 text-emerald-400" />
                <input
                  type="text"
                  required
                  value={pickupQuery}
                  onChange={(e) => {
                    const v = e.target.value;
                    setPickupQuery(v);
                    setPickupSelected(null);
                    if (v.trim().length < 3) setPickupSuggestions([]);
                  }}
                  placeholder="Search pickup street, landmark, or city..."
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-800 pl-10 pr-4 py-3 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
                />
              </div>

              {pickupSuggestions.length > 0 && (
                <div className="absolute z-30 mt-1.5 w-full rounded-2xl bg-zinc-950 border border-zinc-700 shadow-2xl overflow-hidden">
                  {pickupSuggestions.map((s, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setPickupSelected(s);
                        setPickupQuery(s.formatted);
                        setPickupSuggestions([]);
                      }}
                      className="w-full text-left px-4 py-3 text-xs text-zinc-200 hover:bg-zinc-900 border-b border-zinc-900 last:border-0 cursor-pointer"
                    >
                      {s.formatted}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Drop Input */}
            <div className="relative">
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                4. Drop Location
              </label>
              <div className="relative">
                <Navigation className="absolute left-3.5 top-3.5 h-4 w-4 text-white" />
                <input
                  type="text"
                  required
                  disabled={!pickupSelected}
                  value={dropQuery}
                  onChange={(e) => {
                    const v = e.target.value;
                    setDropQuery(v);
                    setDropSelected(null);
                    if (v.trim().length < 3) setDropSuggestions([]);
                  }}
                  placeholder={
                    pickupSelected
                      ? "Search destination..."
                      : "Select Pickup location first"
                  }
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-800 pl-10 pr-4 py-3 text-sm text-white placeholder:text-zinc-600 disabled:opacity-50 focus:outline-none focus:border-white"
                />
              </div>

              {dropSuggestions.length > 0 && (
                <div className="absolute z-30 mt-1.5 w-full rounded-2xl bg-zinc-950 border border-zinc-700 shadow-2xl overflow-hidden">
                  {dropSuggestions.map((s, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setDropSelected(s);
                        setDropQuery(s.formatted);
                        setDropSuggestions([]);
                      }}
                      className="w-full text-left px-4 py-3 text-xs text-zinc-200 hover:bg-zinc-900 border-b border-zinc-900 last:border-0 cursor-pointer"
                    >
                      {s.formatted}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-sm font-bold text-zinc-950 hover:bg-zinc-200 transition cursor-pointer"
            >
              Continue to Available Vehicles
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}

export default function BookRidePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-white" />
        </div>
      }
    >
      <BookRideContent />
    </Suspense>
  );
}
