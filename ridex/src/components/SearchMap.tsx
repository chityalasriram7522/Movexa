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
import {
  MapPin,
  Navigation,
  Layers,
  Plus,
  Minus,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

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

type MapThemeStyle = "streets" | "clean" | "smooth";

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
  const [mapStyle, setMapStyle] = useState<MapThemeStyle>("streets");

  const geoapifyKey = process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY;
  const tileUrl = useMemo(() => {
    if (!geoapifyKey) return "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
    switch (mapStyle) {
      case "clean":
        return `https://maps.geoapify.com/v1/tile/klokantech-basic/{z}/{x}/{y}.png?apiKey=${geoapifyKey}`;
      case "smooth":
        return `https://maps.geoapify.com/v1/tile/osm-bright-smooth/{z}/{x}/{y}.png?apiKey=${geoapifyKey}`;
      case "streets":
      default:
        return `https://maps.geoapify.com/v1/tile/osm-bright/{z}/{x}/{y}.png?apiKey=${geoapifyKey}`;
    }
  }, [geoapifyKey, mapStyle]);

  const pickupIcon = useMemo(
    () =>
      L.divIcon({
        className: "",
        html: `
          <div style="position:relative;display:flex;align-items:center;justify-content:center;width:36px;height:36px;">
            <div style="width:26px;height:26px;border-radius:9999px;background:#2d8a5e;border:3px solid #ffffff;box-shadow:0 4px 14px rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;">
              <div style="width:8px;height:8px;border-radius:9999px;background:#ffffff;"></div>
            </div>
            <div style="position:absolute;bottom:0px;width:3px;height:8px;background:#2d8a5e;border-radius:1px;"></div>
          </div>
        `,
        iconSize: [36, 36],
        iconAnchor: [18, 36],
      }),
    []
  );

  const dropIcon = useMemo(
    () =>
      L.divIcon({
        className: "",
        html: `
          <div style="position:relative;display:flex;align-items:center;justify-content:center;width:36px;height:36px;">
            <div style="width:26px;height:26px;border-radius:6px;background:#e11d48;border:3px solid #ffffff;box-shadow:0 4px 14px rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;">
              <div style="width:8px;height:8px;border-radius:2px;background:#ffffff;"></div>
            </div>
            <div style="position:absolute;bottom:0px;width:3px;height:8px;background:#e11d48;border-radius:1px;"></div>
          </div>
        `,
        iconSize: [36, 36],
        iconAnchor: [18, 36],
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
    <div className="relative w-full h-full min-h-[340px] rounded-3xl overflow-hidden clay-card shadow-lg">
      <MapContainer
        center={[pickupLat, pickupLon]}
        zoom={13}
        className="w-full h-full"
        zoomControl={false}
      >
        <TileLayer
          key={tileUrl}
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, &copy; <a href="https://www.geoapify.com/">Geoapify</a>'
          url={tileUrl}
          maxZoom={20}
        />

        <FitBounds points={routeCoords} />
        <MapClickHandler onMapClick={handleMapClick} />
        <CustomMapNavigationControls />

        {/* Outer glow route line */}
        <Polyline
          positions={routeCoords}
          pathOptions={{
            color: "#1e293b",
            weight: 7,
            opacity: 0.35,
          }}
        />

        {/* Main high-visibility route line */}
        <Polyline
          positions={routeCoords}
          pathOptions={{
            color: "#2563eb",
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

      {/* Floating interactive toolbar: Tap map to set pin */}
      <div className="absolute top-3 left-3 z-[400] flex items-center gap-1.5 rounded-full clay-card p-1.5 shadow-xl backdrop-blur-md">
        <span className="text-[10px] font-bold text-[#555b57] px-2 hidden sm:inline">
          Tap Map to Set:
        </span>
        <button
          type="button"
          onClick={() => setActivePinTarget("pickup")}
          className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
            activePinTarget === "pickup"
              ? "bg-[#2d8a5e] text-white shadow-sm"
              : "clay-pill text-[#555b57]"
          }`}
        >
          <MapPin className="h-3 w-3" />
          Pickup
        </button>
        <button
          type="button"
          onClick={() => setActivePinTarget("drop")}
          className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
            activePinTarget === "drop"
              ? "bg-[#e11d48] text-white shadow-sm"
              : "clay-pill text-[#555b57]"
          }`}
        >
          <Navigation className="h-3 w-3" />
          Drop
        </button>
      </div>

      {/* Floating Map Style Selector */}
      <div className="absolute top-3 right-3 z-[400] flex items-center gap-1 rounded-full clay-card p-1 shadow-xl backdrop-blur-md">
        <span className="flex items-center gap-1 text-[10px] font-bold text-[#555b57] px-1.5">
          <Layers className="h-3 w-3 text-[#2563eb]" />
        </span>
        <button
          type="button"
          onClick={() => setMapStyle("streets")}
          className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition cursor-pointer ${
            mapStyle === "streets"
              ? "clay-sage"
              : "text-[#555b57] hover:text-[#262b29]"
          }`}
        >
          Streets
        </button>
        <button
          type="button"
          onClick={() => setMapStyle("clean")}
          className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition cursor-pointer ${
            mapStyle === "clean"
              ? "clay-sage"
              : "text-[#555b57] hover:text-[#262b29]"
          }`}
        >
          Clean
        </button>
      </div>

      {distanceKm > 0 && (
        <div className="absolute bottom-4 left-4 z-[400] rounded-full clay-sage px-4 py-2 text-xs font-bold shadow-xl flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
          {distanceKm} km &bull; {durationMin} min ETA
        </div>
      )}
    </div>
  );
}
