"use client";

import React, { useEffect, useMemo, useState } from "react";
import L from "leaflet";
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  Popup,
  useMap,
} from "react-leaflet";
import axios from "axios";
import {
  Plus,
  Minus,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

interface LiveRideMapProps {
  bookingStatus: string;
  driverLat: number;
  driverLon: number;
  pickupLat: number;
  pickupLon: number;
  dropLat: number;
  dropLon: number;
  pickupAddress: string;
  dropAddress: string;
  onRouteUpdate?: (distanceKm: number, etaMinutes: number) => void;
}

function FitLiveBounds({ points }: { points: [number, number][] }) {
  const map = useMap();

  useEffect(() => {
    if (points.length >= 2) {
      const bounds = L.latLngBounds(points);
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });
    }
  }, [map, points]);

  return null;
}

function CustomMapNavigationControls() {
  const map = useMap();
  const panStep = 120;

  return (
    <div className="absolute right-3.5 bottom-6 z-[400] flex flex-col items-center gap-1.5 shadow-xl select-none">
      {/* Pan D-Pad: Top, Left, Right, Down */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl clay-card shadow-md">
        <div />
        <button
          type="button"
          onClick={() => map.panBy([0, -panStep], { animate: true })}
          aria-label="Pan up"
          title="Pan Top (↑)"
          className="flex h-7 w-7 items-center justify-center rounded-lg clay-pill text-[#262b29] hover:scale-105 active:scale-95 transition cursor-pointer"
        >
          <ChevronUp className="h-4 w-4" />
        </button>
        <div />

        <button
          type="button"
          onClick={() => map.panBy([-panStep, 0], { animate: true })}
          aria-label="Pan left"
          title="Pan Left (←)"
          className="flex h-7 w-7 items-center justify-center rounded-lg clay-pill text-[#262b29] hover:scale-105 active:scale-95 transition cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="flex items-center justify-center">
          <span className="h-1.5 w-1.5 rounded-full bg-[#5c7c6d]/60" />
        </div>
        <button
          type="button"
          onClick={() => map.panBy([panStep, 0], { animate: true })}
          aria-label="Pan right"
          title="Pan Right (→)"
          className="flex h-7 w-7 items-center justify-center rounded-lg clay-pill text-[#262b29] hover:scale-105 active:scale-95 transition cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        <div />
        <button
          type="button"
          onClick={() => map.panBy([0, panStep], { animate: true })}
          aria-label="Pan down"
          title="Pan Down (↓)"
          className="flex h-7 w-7 items-center justify-center rounded-lg clay-pill text-[#262b29] hover:scale-105 active:scale-95 transition cursor-pointer"
        >
          <ChevronDown className="h-4 w-4" />
        </button>
        <div />
      </div>

      {/* Zoom In & Out */}
      <div className="flex items-center gap-1 p-1 rounded-xl clay-card shadow-md">
        <button
          type="button"
          onClick={() => map.zoomIn()}
          aria-label="Zoom in"
          title="Zoom in (+)"
          className="flex h-7 w-7 items-center justify-center rounded-lg clay-pill text-[#262b29] font-bold hover:scale-105 active:scale-95 transition cursor-pointer"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => map.zoomOut()}
          aria-label="Zoom out"
          title="Zoom out (-)"
          className="flex h-7 w-7 items-center justify-center rounded-lg clay-pill text-[#262b29] font-bold hover:scale-105 active:scale-95 transition cursor-pointer"
        >
          <Minus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export default function LiveRideMap({
  bookingStatus,
  driverLat,
  driverLon,
  pickupLat,
  pickupLon,
  dropLat,
  dropLon,
  pickupAddress,
  dropAddress,
  onRouteUpdate,
}: LiveRideMapProps) {
  const [routeCoords, setRouteCoords] = useState<[number, number][]>([]);
  const [isDark, setIsDark] = useState(() =>
    typeof document !== "undefined"
      ? document.documentElement.getAttribute("data-theme") === "dark"
      : false
  );

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(
        document.documentElement.getAttribute("data-theme") === "dark"
      );
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  const geoapifyKey = process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY;
  const tileUrl = geoapifyKey
    ? `https://maps.geoapify.com/v1/tile/osm-bright/{z}/{x}/{y}.png?apiKey=${geoapifyKey}`
    : "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

  const isStarted = bookingStatus === "started";
  const targetLat = isStarted ? dropLat : pickupLat;
  const targetLon = isStarted ? dropLon : pickupLon;

  const driverIcon = useMemo(
    () =>
      L.divIcon({
        className: "",
        html: `<div style="width:24px;height:24px;border-radius:9999px;background:#7e978b;border:4px solid #f7f5f0;box-shadow:0 0 0 4px rgba(126,151,139,0.35);"></div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      }),
    []
  );

  const pickupIcon = useMemo(
    () =>
      L.divIcon({
        className: "",
        html: `<div style="width:18px;height:18px;border-radius:9999px;background:#5c7c6d;border:3px solid #f7f5f0;"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      }),
    []
  );

  const dropIcon = useMemo(
    () =>
      L.divIcon({
        className: "",
        html: `<div style="width:18px;height:18px;border-radius:4px;background:#c4685e;border:3px solid #f7f5f0;"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      }),
    []
  );

  useEffect(() => {
    let cancelled = false;

    const loadRoute = async () => {
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${driverLon},${driverLat};${targetLon},${targetLat}?overview=full&geometries=geojson`;
        const { data } = await axios.get(url);
        const route = data?.routes?.[0];
        if (!cancelled && route) {
          const coords: [number, number][] = route.geometry.coordinates.map(
            ([lon, lat]: [number, number]) => [lat, lon]
          );
          const km = Number((route.distance / 1000).toFixed(2));
          const mins = Math.max(1, Math.round(route.duration / 60));
          setRouteCoords(coords);
          onRouteUpdate?.(km, mins);
        }
      } catch {
        if (!cancelled) {
          setRouteCoords([
            [driverLat, driverLon],
            [targetLat, targetLon],
          ]);
        }
      }
    };

    loadRoute();
    return () => {
      cancelled = true;
    };
  }, [driverLat, driverLon, targetLat, targetLon, onRouteUpdate]);

  const boundsPoints: [number, number][] = useMemo(
    () =>
      routeCoords.length >= 2
        ? routeCoords
        : [
            [driverLat, driverLon],
            [targetLat, targetLon],
          ],
    [routeCoords, driverLat, driverLon, targetLat, targetLon]
  );

  return (
    <MapContainer
      center={[driverLat, driverLon]}
      zoom={14}
      className="w-full h-full min-h-[360px]"
      zoomControl={false}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, &copy; <a href="https://www.geoapify.com/">Geoapify</a>'
        url={tileUrl}
      />

      <FitLiveBounds points={boundsPoints} />
      <CustomMapNavigationControls />

      {routeCoords.length >= 2 && (
        <Polyline
          positions={routeCoords}
          pathOptions={{
            color: isDark ? "#f39c12" : "#5c7c6d",
            weight: 4.5,
            opacity: 0.95,
            dashArray: isStarted ? undefined : "8, 8",
          }}
        />
      )}

      <Marker position={[driverLat, driverLon]} icon={driverIcon}>
        <Popup>Driver Live Location</Popup>
      </Marker>

      {!isStarted && (
        <Marker position={[pickupLat, pickupLon]} icon={pickupIcon}>
          <Popup>Pickup: {pickupAddress}</Popup>
        </Marker>
      )}

      {isStarted && (
        <Marker position={[dropLat, dropLon]} icon={dropIcon}>
          <Popup>Drop: {dropAddress}</Popup>
        </Marker>
      )}
    </MapContainer>
  );
}
