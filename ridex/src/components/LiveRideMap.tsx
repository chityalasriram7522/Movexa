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
import { Plus, Minus } from "lucide-react";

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
  onRouteLoaded?: (coords: [number, number][], distanceKm: number, etaMinutes: number) => void;
}

function FitLiveBounds({ points }: { points: [number, number][] }) {
  const map = useMap();
  const fittedKeyRef = React.useRef<string>("");

  useEffect(() => {
    if (points.length >= 2) {
      const pFirst = points[0];
      const pLast = points[points.length - 1];
      const key = `${pFirst[0].toFixed(3)}_${pFirst[1].toFixed(3)}_${pLast[0].toFixed(3)}_${pLast[1].toFixed(3)}`;
      if (fittedKeyRef.current !== key) {
        fittedKeyRef.current = key;
        const bounds = L.latLngBounds(points);
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });
      }
    }
  }, [map, points]);

  return null;
}

function CustomZoomControls() {
  const map = useMap();
  return (
    <div className="absolute right-3.5 bottom-6 z-[400] flex flex-col gap-1.5 shadow-xl">
      <button
        type="button"
        onClick={() => map.zoomIn()}
        aria-label="Zoom in"
        title="Zoom in (+)"
        className="flex h-8 w-8 items-center justify-center rounded-xl clay-card text-[#262b29] font-bold hover:scale-105 active:scale-95 transition cursor-pointer"
      >
        <Plus className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => map.zoomOut()}
        aria-label="Zoom out"
        title="Zoom out (-)"
        className="flex h-8 w-8 items-center justify-center rounded-xl clay-card text-[#262b29] font-bold hover:scale-105 active:scale-95 transition cursor-pointer"
      >
        <Minus className="h-4 w-4" />
      </button>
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
  onRouteLoaded,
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

  const driverIcon = useMemo(
    () =>
      L.divIcon({
        className: "driver-marker",
        html: `
          <div style="position:relative;display:flex;flex-direction:column;align-items:center;">
            <div style="position:absolute;top:-22px;background:#1e2421;color:#7ce0a8;font-size:10px;font-weight:800;padding:2px 8px;border-radius:8px;border:1px solid rgba(124,224,168,0.3);box-shadow:0 4px 12px rgba(0,0,0,0.4);white-space:nowrap;letter-spacing:0.5px;">
              DRIVER
            </div>
            <div style="position:relative;width:38px;height:38px;display:flex;align-items:center;justify-content:center;">
              <div style="position:absolute;width:38px;height:38px;border-radius:50%;background:rgba(92,124,109,0.3);animation:ping 2s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
              <div style="position:relative;width:32px;height:32px;border-radius:50%;background:#5c7c6d;border:3px solid #f7f5f0;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(0,0,0,0.35);">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.5 2.8C2.1 10.9 2 11.2 2 11.5V16c0 .6.4 1 1 1h2"/>
                  <circle cx="7" cy="17" r="2"/>
                  <circle cx="17" cy="17" r="2"/>
                </svg>
              </div>
            </div>
          </div>
        `,
        iconSize: [38, 56],
        iconAnchor: [19, 44],
      }),
    []
  );

  const pickupIcon = useMemo(
    () =>
      L.divIcon({
        className: "pickup-marker",
        html: `
          <div style="position:relative;display:flex;flex-direction:column;align-items:center;">
            <div style="position:absolute;top:-20px;background:#262b29;color:#ffffff;font-size:9px;font-weight:700;padding:1px 6px;border-radius:6px;box-shadow:0 2px 8px rgba(0,0,0,0.3);white-space:nowrap;">
              PICKUP
            </div>
            <div style="width:24px;height:24px;border-radius:50%;background:#5c7c6d;border:3px solid #f7f5f0;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 10px rgba(0,0,0,0.3);">
              <div style="width:8px;height:8px;border-radius:50%;background:#ffffff;"></div>
            </div>
          </div>
        `,
        iconSize: [24, 40],
        iconAnchor: [12, 30],
      }),
    []
  );

  const dropIcon = useMemo(
    () =>
      L.divIcon({
        className: "drop-marker",
        html: `
          <div style="position:relative;display:flex;flex-direction:column;align-items:center;">
            <div style="position:absolute;top:-20px;background:#262b29;color:#ffffff;font-size:9px;font-weight:700;padding:1px 6px;border-radius:6px;box-shadow:0 2px 8px rgba(0,0,0,0.3);white-space:nowrap;">
              DROP
            </div>
            <div style="width:24px;height:24px;border-radius:6px;background:#c4685e;border:3px solid #f7f5f0;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 10px rgba(0,0,0,0.3);">
              <div style="width:8px;height:8px;border-radius:2px;background:#ffffff;"></div>
            </div>
          </div>
        `,
        iconSize: [24, 40],
        iconAnchor: [12, 30],
      }),
    []
  );

  useEffect(() => {
    let cancelled = false;

    const loadRoute = async () => {
      try {
        const originLon = isStarted ? pickupLon : driverLon;
        const originLat = isStarted ? pickupLat : driverLat;
        const destLon = isStarted ? dropLon : pickupLon;
        const destLat = isStarted ? dropLat : pickupLat;

        const url = `https://router.project-osrm.org/route/v1/driving/${originLon},${originLat};${destLon},${destLat}?overview=full&geometries=geojson`;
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
          onRouteLoaded?.(coords, km, mins);
        }
      } catch {
        if (!cancelled) {
          const fallback: [number, number][] = [
            [isStarted ? pickupLat : driverLat, isStarted ? pickupLon : driverLon],
            [isStarted ? dropLat : pickupLat, isStarted ? dropLon : pickupLon],
          ];
          setRouteCoords(fallback);
          onRouteUpdate?.(2.5, 5);
          onRouteLoaded?.(fallback, 2.5, 5);
        }
      }
    };

    loadRoute();
    return () => {
      cancelled = true;
    };
  }, [isStarted, pickupLat, pickupLon, dropLat, dropLon]);

  const boundsPoints: [number, number][] = useMemo(
    () =>
      routeCoords.length >= 2
        ? routeCoords
        : [
            [pickupLat, pickupLon],
            [dropLat, dropLon],
          ],
    [routeCoords, pickupLat, pickupLon, dropLat, dropLon]
  );

  return (
    <MapContainer
      key="live-ride-map-container"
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
      <CustomZoomControls />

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
