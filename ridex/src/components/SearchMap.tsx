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
  useMapEvents,
} from "react-leaflet";
import axios from "axios";
import { MapPin, Navigation } from "lucide-react";

interface SearchMapProps {
  pickupLat: number;
  pickupLon: number;
  dropLat: number;
  dropLon: number;
  pickupAddress: string;
  dropAddress: string;
  onRouteCalculated?: (distanceKm: number, durationMin: number) => void;
  onMarkerDragEnd?: (
    kind: "pickup" | "drop",
    lat: number,
    lon: number,
    address: string
  ) => void;
}

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap();

  useEffect(() => {
    if (points.length >= 2) {
      const bounds = L.latLngBounds(points.map(([lat, lng]) => [lat, lng]));
      map.fitBounds(bounds, { padding: [52, 52] });
    }
  }, [map, points]);

  return null;
}

function MapClickHandler({
  onMapClick,
}: {
  onMapClick: (lat: number, lon: number) => void;
}) {
  useMapEvents({
    click(e) {
      onMapClick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

export default function SearchMap({
  pickupLat,
  pickupLon,
  dropLat,
  dropLon,
  pickupAddress,
  dropAddress,
  onRouteCalculated,
  onMarkerDragEnd,
}: SearchMapProps) {
  const [routeCoords, setRouteCoords] = useState<[number, number][]>([
    [pickupLat, pickupLon],
    [dropLat, dropLon],
  ]);
  const [distanceKm, setDistanceKm] = useState<number>(0);
  const [durationMin, setDurationMin] = useState<number>(0);
  const [activePinTarget, setActivePinTarget] = useState<"pickup" | "drop">(
    "pickup"
  );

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
    ? isDark
      ? `https://maps.geoapify.com/v1/tile/dark-matter-yellow-roads/{z}/{x}/{y}.png?apiKey=${geoapifyKey}`
      : `https://maps.geoapify.com/v1/tile/osm-bright/{z}/{x}/{y}.png?apiKey=${geoapifyKey}`
    : "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

  const pickupIcon = useMemo(
    () =>
      L.divIcon({
        className: "",
        html: `
          <div style="position:relative;display:flex;align-items:center;justify-content:center;width:34px;height:34px;">
            <div style="width:24px;height:24px;border-radius:9999px;background:#5c7c6d;border:3px solid #ffffff;box-shadow:0 4px 12px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;">
              <div style="width:7px;height:7px;border-radius:9999px;background:#ffffff;"></div>
            </div>
            <div style="position:absolute;bottom:1px;width:3px;height:7px;background:#5c7c6d;border-radius:1px;"></div>
          </div>
        `,
        iconSize: [34, 34],
        iconAnchor: [17, 34],
      }),
    []
  );

  const dropIcon = useMemo(
    () =>
      L.divIcon({
        className: "",
        html: `
          <div style="position:relative;display:flex;align-items:center;justify-content:center;width:34px;height:34px;">
            <div style="width:24px;height:24px;border-radius:6px;background:#c4685e;border:3px solid #ffffff;box-shadow:0 4px 12px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;">
              <div style="width:7px;height:7px;border-radius:2px;background:#ffffff;"></div>
            </div>
            <div style="position:absolute;bottom:1px;width:3px;height:7px;background:#c4685e;border-radius:1px;"></div>
          </div>
        `,
        iconSize: [34, 34],
        iconAnchor: [17, 34],
      }),
    []
  );

  useEffect(() => {
    let cancelled = false;

    const fetchRoute = async () => {
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${pickupLon},${pickupLat};${dropLon},${dropLat}?overview=full&geometries=geojson`;
        const { data } = await axios.get(url);
        const route = data?.routes?.[0];
        if (!cancelled && route) {
          const coords: [number, number][] = route.geometry.coordinates.map(
            ([lon, lat]: [number, number]) => [lat, lon]
          );
          const km = Number((route.distance / 1000).toFixed(2));
          const mins = Math.max(1, Math.round(route.duration / 60));
          setRouteCoords(coords);
          setDistanceKm(km);
          setDurationMin(mins);
          onRouteCalculated?.(km, mins);
        }
      } catch {
        // fallback haversine distance
        const R = 6371;
        const dLat = ((dropLat - pickupLat) * Math.PI) / 180;
        const dLon = ((dropLon - pickupLon) * Math.PI) / 180;
        const a =
          Math.sin(dLat / 2) ** 2 +
          Math.cos((pickupLat * Math.PI) / 180) *
            Math.cos((dropLat * Math.PI) / 180) *
            Math.sin(dLon / 2) ** 2;
        const km = Number(
          (R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2)
        );
        const mins = Math.max(2, Math.round(km * 2.5));
        if (!cancelled) {
          setRouteCoords([
            [pickupLat, pickupLon],
            [dropLat, dropLon],
          ]);
          setDistanceKm(km);
          setDurationMin(mins);
          onRouteCalculated?.(km, mins);
        }
      }
    };

    fetchRoute();
    return () => {
      cancelled = true;
    };
  }, [pickupLat, pickupLon, dropLat, dropLon, onRouteCalculated]);

  const reverseGeocode = async (
    kind: "pickup" | "drop",
    lat: number,
    lon: number
  ) => {
    let formatted = `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
    try {
      const { data } = await axios.get(
        `/api/geocode?mode=reverse&lat=${lat}&lon=${lon}`
      );
      formatted = data?.formatted || formatted;
    } catch {
      // keep coordinate fallback
    }
    onMarkerDragEnd?.(kind, lat, lon, formatted);
  };

  const handleMapClick = (lat: number, lon: number) => {
    reverseGeocode(activePinTarget, lat, lon);
  };

  return (
    <div className="relative w-full h-full min-h-[340px] rounded-3xl overflow-hidden clay-card">
      <MapContainer
        center={[pickupLat, pickupLon]}
        zoom={13}
        className="w-full h-full"
        zoomControl={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, &copy; <a href="https://www.geoapify.com/">Geoapify</a>'
          url={tileUrl}
        />

        <FitBounds points={routeCoords} />
        <MapClickHandler onMapClick={handleMapClick} />

        <Polyline
          positions={routeCoords}
          pathOptions={{
            color: isDark ? "#f39c12" : "#5c7c6d",
            weight: 5,
            opacity: 0.95,
          }}
        />

        <Marker
          position={[pickupLat, pickupLon]}
          icon={pickupIcon}
          draggable={Boolean(onMarkerDragEnd)}
          eventHandlers={{
            dragend: (e) => {
              const pos = e.target.getLatLng();
              reverseGeocode("pickup", pos.lat, pos.lng);
            },
          }}
        >
          <Popup>Pickup: {pickupAddress}</Popup>
        </Marker>

        <Marker
          position={[dropLat, dropLon]}
          icon={dropIcon}
          draggable={Boolean(onMarkerDragEnd)}
          eventHandlers={{
            dragend: (e) => {
              const pos = e.target.getLatLng();
              reverseGeocode("drop", pos.lat, pos.lng);
            },
          }}
        >
          <Popup>Drop: {dropAddress}</Popup>
        </Marker>
      </MapContainer>

      {/* Floating interactive toolbar to click/select pin on map */}
      <div className="absolute top-3 left-3 z-[400] flex items-center gap-1.5 rounded-full clay-card p-1.5 shadow-lg backdrop-blur-md">
        <span className="text-[10px] font-bold text-[#555b57] px-2 hidden sm:inline">
          Tap Map to Set:
        </span>
        <button
          type="button"
          onClick={() => setActivePinTarget("pickup")}
          className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
            activePinTarget === "pickup"
              ? "clay-sage"
              : "clay-pill text-[#555b57]"
          }`}
        >
          <MapPin className="h-3 w-3" />
          Pickup Pin
        </button>
        <button
          type="button"
          onClick={() => setActivePinTarget("drop")}
          className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
            activePinTarget === "drop"
              ? "bg-[#c4685e] text-white shadow-sm"
              : "clay-pill text-[#555b57]"
          }`}
        >
          <Navigation className="h-3 w-3" />
          Drop Pin
        </button>
      </div>

      {distanceKm > 0 && (
        <div className="absolute bottom-4 left-4 z-[400] rounded-full clay-sage px-4 py-2 text-xs font-bold shadow-xl">
          {distanceKm} km &bull; {durationMin} min ETA
        </div>
      )}
    </div>
  );
}
