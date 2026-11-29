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

function FitBounds({
  points,
}: {
  points: [number, number][];
}) {
  const map = useMap();

  useEffect(() => {
    if (points.length >= 2) {
      const bounds = L.latLngBounds(points.map(([lat, lng]) => [lat, lng]));
      map.fitBounds(bounds, { padding: [48, 48] });
    }
  }, [map, points]);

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

  const pickupIcon = useMemo(
    () =>
      L.divIcon({
        className: "",
        html: `<div style="width:18px;height:18px;border-radius:9999px;background:#7e978b;border:3px solid #f7f5f0;box-shadow:0 3px 10px rgba(38,43,41,0.35);"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      }),
    []
  );

  const dropIcon = useMemo(
    () =>
      L.divIcon({
        className: "",
        html: `<div style="width:18px;height:18px;border-radius:4px;background:#70848d;border:3px solid #f7f5f0;box-shadow:0 3px 10px rgba(38,43,41,0.35);"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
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
    const apiKey = process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY;
    let formatted = `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
    if (apiKey) {
      try {
        const { data } = await axios.get(
          `https://api.geoapify.com/v1/geocode/reverse?lat=${lat}&lon=${lon}&apiKey=${apiKey}`
        );
        formatted =
          data?.features?.[0]?.properties?.formatted || formatted;
      } catch {
        // keep coordinate fallback
      }
    }
    onMarkerDragEnd?.(kind, lat, lon, formatted);
  };

  return (
    <div className="relative w-full h-full min-h-[320px] rounded-3xl overflow-hidden clay-card">
      <MapContainer
        center={[pickupLat, pickupLon]}
        zoom={13}
        className="w-full h-full"
        zoomControl={false}
      >
        <TileLayer
          attribution="&copy; CARTO"
          url={
            isDark
              ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
              : "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
          }
        />

        <FitBounds points={routeCoords} />

        <Polyline
          positions={routeCoords}
          pathOptions={{
            color: isDark ? "#d18250" : "#5c7c6d",
            weight: 4.5,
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

      {distanceKm > 0 && (
        <div className="absolute bottom-4 left-4 z-[400] rounded-full clay-sage px-4 py-2 text-xs font-bold shadow-xl">
          {distanceKm} km &bull; {durationMin} min ETA
        </div>
      )}
    </div>
  );
}
