"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import axios from "axios";
import {
  Star,
  IndianRupee,
  Clock,
  Car,
  Bike,
  Bus,
  Truck,
  Package,
  Layers,
  ArrowRight,
  Loader2,
  MapPin,
  Navigation,
  Users,
  Sparkles,
  Radar,
  Pencil,
} from "lucide-react";
import Nav from "@/components/Nav";
import {
  VEHICLE_CATALOG,
  VEHICLE_META_MAP,
  calculateEstimatedFare,
} from "@/lib/vehicleCatalog";
import type { VehicleType } from "@/models/vehicle.model";

const SearchMap = dynamic(() => import("@/components/SearchMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full min-h-[340px] rounded-3xl clay-card animate-pulse" />
  ),
});

interface NearbyVehicle {
  _id: string;
  owner: string;
  type: VehicleType;
  number: string;
  vehicleModel: string;
  imageUrl?: string;
  baseFare?: number;
  pricePerKm?: number;
  waitingCharge?: number;
  driver: {
    _id: string;
    name: string;
    mobileNumber?: string;
  } | null;
}

const CATEGORY_ICONS: Record<VehicleType, React.ComponentType<{ className?: string }>> = {
  bike: Bike,
  auto: Bus,
  car: Car,
  loading: Package,
  truck: Truck,
};

const RADIUS_OPTIONS = [10, 25, 50] as const;

function SearchVehiclesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialVehicle = searchParams.get("vehicle") || "all";
  const mobile = searchParams.get("mobile") || "";

  const [selectedCategory, setSelectedCategory] = useState<string>(
    initialVehicle === "all" || initialVehicle in VEHICLE_META_MAP
      ? initialVehicle
      : "all"
  );
  const [radiusKm, setRadiusKm] = useState<number>(10);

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
  const [allVehicles, setAllVehicles] = useState<NearbyVehicle[]>([]);
  const currentFetchKey = `${pickupLat}:${pickupLon}:${radiusKm}`;
  const [fetchedKey, setFetchedKey] = useState<string>("");
  const loading = fetchedKey !== currentFetchKey;

  useEffect(() => {
    let cancelled = false;
    axios
      .post("/api/vehicles/nearby", {
        vehicleType: "all",
        pickupLat,
        pickupLon,
        maxDistanceMeters: radiusKm * 1000,
      })
      .then(({ data }) => {
        if (!cancelled) setAllVehicles(data.vehicles || []);
      })
      .catch(() => {
        if (!cancelled) setAllVehicles([]);
      })
      .finally(() => {
        if (!cancelled) setFetchedKey(`${pickupLat}:${pickupLon}:${radiusKm}`);
      });
    return () => {
      cancelled = true;
    };
  }, [pickupLat, pickupLon, radiusKm]);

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

  const vehiclesByCategory = useMemo(() => {
    const grouped: Record<string, NearbyVehicle[]> = {
      bike: [],
      auto: [],
      car: [],
      loading: [],
      truck: [],
    };
    for (const v of allVehicles) {
      if (grouped[v.type]) {
        grouped[v.type].push(v);
      }
    }
    return grouped;
  }, [allVehicles]);

  const filteredVehicles = useMemo(() => {
    if (selectedCategory === "all") return allVehicles;
    return allVehicles.filter((v) => v.type === selectedCategory);
  }, [allVehicles, selectedCategory]);

  const categorySummaries = useMemo(() => {
    return VEHICLE_CATALOG.map((meta) => {
      const list = vehiclesByCategory[meta.id] || [];
      const liveFares = list.map((v) =>
        calculateEstimatedFare(v.type, distanceKm, v.baseFare, v.pricePerKm)
      );
      const standardFare = calculateEstimatedFare(meta.id, distanceKm);
      const lowestFare =
        liveFares.length > 0 ? Math.min(...liveFares) : standardFare;

      return {
        ...meta,
        onlineCount: list.length,
        hasLive: list.length > 0,
        displayFare: lowestFare,
        standardFare,
        etaMin: Math.max(2, meta.etaOffsetMin),
      };
    });
  }, [vehiclesByCategory, distanceKm]);

  const activeCategoryMeta =
    selectedCategory !== "all"
      ? VEHICLE_META_MAP[selectedCategory as VehicleType]
      : null;

  const handleBookCategory = (type: VehicleType) => {
    const meta = VEHICLE_META_MAP[type] || VEHICLE_META_MAP.bike;
    const calculatedFare = calculateEstimatedFare(type, distanceKm);
    const params = new URLSearchParams({
      vehicleType: meta.id,
      vehicleModel: `Movexa Priority ${meta.label}`,
      vehicleNumber: `MOVEXA-${meta.id.toUpperCase()}-01`,
      driverName: `Movexa Fleet ${meta.label} Partner`,
      driverMobile: mobile || "9876543210",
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

  const handleBookVehicle = (v: NearbyVehicle) => {
    const calculatedFare = calculateEstimatedFare(
      v.type,
      distanceKm,
      v.baseFare,
      v.pricePerKm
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

      <main className="mx-auto max-w-7xl px-4 pt-24 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Live Map + Route Details */}
          <div className="lg:col-span-7 space-y-4 lg:sticky lg:top-24">
            <div className="h-[340px] sm:h-[420px] lg:h-[500px] w-full">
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

            {/* Route & Radius Summary Card */}
            <div className="rounded-3xl clay-card p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1.5 text-xs min-w-0">
                  <p className="text-[#555b57] flex items-start gap-2">
                    <MapPin className="h-3.5 w-3.5 text-[#5c7c6d] shrink-0 mt-0.5" />
                    <span className="text-[#262b29] font-semibold line-clamp-1">
                      {pickupAddress || "Pickup Point"}
                    </span>
                  </p>
                  <p className="text-[#555b57] flex items-start gap-2">
                    <Navigation className="h-3.5 w-3.5 text-[#687c85] shrink-0 mt-0.5" />
                    <span className="text-[#3d4340] line-clamp-1">
                      {dropAddress || "Drop Point"}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs font-bold shrink-0">
                  <span className="rounded-full clay-pill px-3.5 py-1.5">
                    {distanceKm} km
                  </span>
                  <span className="rounded-full clay-pill px-3.5 py-1.5 flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[#5c7c6d]" />
                    {durationMin} min
                  </span>
                  <button
                    type="button"
                    onClick={() => router.push("/user/book")}
                    className="rounded-full clay-pill px-3 py-1.5 flex items-center gap-1 text-[#5c7c6d] hover:scale-[1.03] transition cursor-pointer"
                    title="Edit Pickup or Drop"
                  >
                    <Pencil className="h-3 w-3" />
                    Edit
                  </button>
                </div>
              </div>

              {/* Search Radius Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#c3c0b7]/40 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#555b57]">
                  <Radar className="h-3.5 w-3.5 text-[#5c7c6d]" />
                  Search Radius:
                </span>
                <div className="flex items-center gap-1.5">
                  {RADIUS_OPTIONS.map((km) => (
                    <button
                      key={km}
                      type="button"
                      onClick={() => setRadiusKm(km)}
                      className={`rounded-full px-3 py-1 text-xs font-bold transition cursor-pointer ${radiusKm === km
                        ? "clay-sage"
                        : "clay-pill text-[#555b57] hover:text-[#262b29]"
                        }`}
                    >
                      {km} km
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Ride Categories, Live Fares & Available Vehicles */}
          <div className="lg:col-span-5 space-y-5">
            {/* Ride Categories & Estimated Fares */}
            <div className="rounded-3xl clay-card p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-lg font-extrabold text-[#262b29]">
                    Choose a Ride
                  </h1>
                  <p className="text-xs text-[#555b57]">
                    Live estimated fares for {distanceKm} km &bull; {allVehicles.length} online within {radiusKm} km
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCategory("all")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition cursor-pointer ${selectedCategory === "all"
                    ? "clay-sage"
                    : "clay-pill text-[#555b57]"
                    }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  All ({allVehicles.length})
                </button>
              </div>

              <div className="space-y-2">
                {categorySummaries.map((cat) => {
                  const Icon = CATEGORY_ICONS[cat.id];
                  const active = selectedCategory === cat.id;

                  return (
                    <div
                      key={cat.id}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          setSelectedCategory(cat.id);
                        }
                      }}
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`w-full flex items-center justify-between gap-3 rounded-2xl p-3.5 text-left transition cursor-pointer ${active
                        ? "clay-sage"
                        : "clay-well hover:scale-[1.01]"
                        }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${active
                            ? "bg-white/20 text-white"
                            : "bg-[#dedcd5] text-[#5c7c6d]"
                            }`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-extrabold">
                              {cat.label}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${active
                                ? "bg-white/20 text-white"
                                : cat.hasLive
                                  ? "bg-[#7e978b]/20 text-[#5c7c6d]"
                                  : "bg-black/5 text-[#666c68]"
                                }`}
                            >
                              <Users className="h-2.5 w-2.5" />
                              {cat.capacity}
                            </span>
                          </div>
                          <p
                            className={`text-[11px] truncate ${active ? "text-white/85" : "text-[#555b57]"
                              }`}
                          >
                            {cat.hasLive
                              ? `${cat.onlineCount} online • ~${cat.etaMin} min pickup`
                              : `Base ₹${cat.baseFare} + ₹${cat.pricePerKm}/km • 0 online`}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="text-right">
                          <p className="text-base font-extrabold flex items-center justify-end">
                            {!cat.hasLive && (
                              <span className="text-xs font-semibold mr-0.5 opacity-80">
                                ~
                              </span>
                            )}
                            <IndianRupee className="h-3.5 w-3.5" />
                            {cat.displayFare}
                          </p>
                          <p
                            className={`text-[10px] font-semibold ${active
                              ? "text-white/80"
                              : cat.hasLive
                                ? "text-[#5c7c6d]"
                                : "text-[#666c68]"
                              }`}
                          >
                            {cat.hasLive ? "Live Fare" : "Est. Fare"}
                          </p>
                        </div>

                        {active && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleBookCategory(cat.id);
                            }}
                            className="rounded-xl bg-white text-[#262b29] px-3 py-1.5 text-xs font-bold shadow-md hover:bg-white/90 cursor-pointer flex items-center gap-1"
                          >
                            Book
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Available Partners List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-base font-extrabold text-[#262b29] capitalize">
                  {selectedCategory === "all"
                    ? `Available Rides (${filteredVehicles.length})`
                    : `Available ${activeCategoryMeta?.pluralLabel || selectedCategory} (${filteredVehicles.length})`}
                </h2>
                <span className="text-xs font-semibold text-[#555b57]">
                  Within {radiusKm} km
                </span>
              </div>

              {loading ? (
                <div className="rounded-3xl clay-card flex flex-col items-center justify-center py-14 gap-2">
                  <Loader2 className="h-7 w-7 animate-spin text-[#5c7c6d]" />
                  <p className="text-xs font-semibold text-[#555b57]">
                    Scanning nearby live partners...
                  </p>
                </div>
              ) : filteredVehicles.length === 0 ? (
                <div className="rounded-3xl clay-card p-6 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl clay-well text-[#5c7c6d]">
                      {activeCategoryMeta ? (
                        React.createElement(
                          CATEGORY_ICONS[activeCategoryMeta.id],
                          { className: "h-5 w-5" }
                        )
                      ) : (
                        <Car className="h-5 w-5" />
                      )}
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-extrabold text-[#262b29]">
                        No online{" "}
                        {activeCategoryMeta
                          ? activeCategoryMeta.pluralLabel.toLowerCase()
                          : "vehicles"}{" "}
                        within {radiusKm} km
                      </p>
                      <p className="text-xs text-[#555b57] leading-relaxed">
                        Only online, admin-approved partners appear for instant
                        dispatch. You can expand your search radius or check
                        other categories above.
                      </p>
                    </div>
                  </div>

                  {/* Estimated Fare Breakdown for the selected category */}
                  {activeCategoryMeta ? (
                    <div className="rounded-2xl clay-well p-4 space-y-3.5">
                      <div className="flex items-center justify-between font-bold text-[#262b29]">
                        <span className="inline-flex items-center gap-1.5 text-xs">
                          <Sparkles className="h-4 w-4 text-[#5c7c6d]" />
                          Standard {activeCategoryMeta.label} Fare ({distanceKm} km)
                        </span>
                        <span className="text-xl font-extrabold text-[#5c7c6d] flex items-center">
                          <IndianRupee className="h-4 w-4" />
                          {calculateEstimatedFare(
                            activeCategoryMeta.id,
                            distanceKm
                          )}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2 text-[11px] text-[#555b57]">
                        <span>Base: ₹{activeCategoryMeta.baseFare}</span>
                        <span>&bull;</span>
                        <span>Rate: ₹{activeCategoryMeta.pricePerKm}/km</span>
                        <span>&bull;</span>
                        <span>Wait: ₹{activeCategoryMeta.waitingCharge}/min</span>
                        <span>&bull;</span>
                        <span>Capacity: {activeCategoryMeta.capacity}</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleBookCategory(activeCategoryMeta.id)}
                        className="w-full flex items-center justify-center gap-2 rounded-2xl clay-sage py-3.5 text-sm font-bold shadow-lg hover:scale-[1.01] transition cursor-pointer"
                      >
                        Book {activeCategoryMeta.label} Priority Ride &bull; ₹
                        {calculateEstimatedFare(
                          activeCategoryMeta.id,
                          distanceKm
                        )}
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <p className="text-xs font-bold text-[#555b57]">
                        Choose any vehicle to book instant priority dispatch:
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {categorySummaries.map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => handleBookCategory(cat.id)}
                            className="flex items-center justify-between p-3 rounded-2xl clay-well hover:scale-[1.01] transition cursor-pointer text-left"
                          >
                            <div>
                              <p className="text-xs font-extrabold text-[#262b29]">
                                {cat.label}
                              </p>
                              <p className="text-[10px] text-[#555b57]">
                                {cat.capacity}
                              </p>
                            </div>
                            <span className="flex items-center gap-1 text-xs font-extrabold text-[#5c7c6d]">
                              <IndianRupee className="h-3 w-3" />
                              {cat.displayFare} &rarr;
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {radiusKm < 50 && (
                      <button
                        type="button"
                        onClick={() =>
                          setRadiusKm(radiusKm === 10 ? 25 : 50)
                        }
                        className="inline-flex items-center gap-1.5 rounded-2xl clay-sage px-4 py-2.5 text-xs font-bold cursor-pointer"
                      >
                        <Radar className="h-3.5 w-3.5" />
                        Expand Radius to {radiusKm === 10 ? 25 : 50} km
                      </button>
                    )}
                    {selectedCategory !== "all" && allVehicles.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedCategory("all")}
                        className="inline-flex items-center gap-1.5 rounded-2xl clay-pill px-4 py-2.5 text-xs font-bold text-[#262b29] cursor-pointer"
                      >
                        Show All {allVehicles.length} Available Rides
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => router.push("/user/book")}
                      className="inline-flex items-center gap-1.5 rounded-2xl clay-pill px-4 py-2.5 text-xs font-bold text-[#555b57] cursor-pointer"
                    >
                      Change Route
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {filteredVehicles.map((v) => {
                    const meta =
                      VEHICLE_META_MAP[v.type] || VEHICLE_META_MAP.car;
                    const Icon = CATEGORY_ICONS[v.type] || Car;
                    const baseFare = v.baseFare || meta.baseFare;
                    const pricePerKm = v.pricePerKm || meta.pricePerKm;
                    const waitingCharge = v.waitingCharge ?? meta.waitingCharge;
                    const fare = calculateEstimatedFare(
                      v.type,
                      distanceKm,
                      baseFare,
                      pricePerKm
                    );

                    return (
                      <div
                        key={v._id}
                        className="rounded-3xl clay-card overflow-hidden transition hover:-translate-y-0.5"
                      >
                        <div className="p-4 sm:p-5 space-y-3.5">
                          <div className="flex items-start gap-3.5">
                            <div className="h-16 w-20 shrink-0 rounded-2xl bg-[#dedcd5] overflow-hidden relative flex items-center justify-center">
                              {v.imageUrl ? (
                                <img
                                  src={v.imageUrl}
                                  alt={v.vehicleModel}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <Icon className="h-7 w-7 text-[#5c7c6d]" />
                              )}
                            </div>

                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <h3 className="text-base font-extrabold text-[#262b29] truncate">
                                      {v.vehicleModel}
                                    </h3>
                                    <span className="rounded-full clay-pill px-2 py-0.5 text-[10px] font-bold uppercase text-[#5c7c6d]">
                                      {meta.label}
                                    </span>
                                  </div>
                                  <p className="text-xs font-mono text-[#555b57] uppercase mt-0.5">
                                    {v.number} &bull;{" "}
                                    {v.driver?.name || "Movexa Partner"}
                                  </p>
                                  <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#555b57] mt-1">
                                    <Star className="h-3 w-3 fill-[#7e978b] text-[#7e978b]" />
                                    4.9 &bull; ~{meta.etaOffsetMin} min away
                                  </p>
                                </div>

                                <div className="text-right shrink-0">
                                  <p className="text-xl font-extrabold text-[#5c7c6d] flex items-center justify-end">
                                    <IndianRupee className="h-4 w-4" />
                                    {fare}
                                  </p>
                                  <p className="text-[10px] font-semibold text-[#666c68]">
                                    Total Fare
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#c3c0b7]/40">
                            <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold text-[#3d4340]">
                              <span className="rounded-lg clay-well px-2 py-1">
                                Base ₹{baseFare}
                              </span>
                              <span className="rounded-lg clay-well px-2 py-1">
                                ₹{pricePerKm}/km
                              </span>
                              <span className="rounded-lg clay-well px-2 py-1">
                                Wait ₹{waitingCharge}/min
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleBookVehicle(v)}
                              className="inline-flex items-center gap-1.5 rounded-2xl clay-sage px-4 py-2 text-xs font-bold transition cursor-pointer"
                            >
                              Book {meta.label}
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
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
