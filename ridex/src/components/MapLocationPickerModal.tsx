"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  X,
  MapPin,
  LocateFixed,
  Search,
  Check,
  Loader2,
  Navigation,
  Plus,
  Minus,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import L from "leaflet";
import {
  MapContainer,
  TileLayer,
  Marker,
  useMap,
  useMapEvents,
} from "react-leaflet";

export interface GeoSuggestion {
  formatted: string;
  lat: number;
  lon: number;
  country_code?: string;
}

interface MapLocationPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  kind?: "pickup" | "drop";
  initialLat?: number;
  initialLon?: number;
  initialAddress?: string;
  onConfirm: (loc: GeoSuggestion) => void;
}

function MapUpdater({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.flyTo(center, Math.max(map.getZoom(), 15), { duration: 0.8 });
  }, [map, center]);
  return null;
}

function ClickHandler({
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
    <div className="absolute right-3 bottom-4 z-[400] flex flex-col items-center gap-1.5 shadow-xl select-none">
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

function InnerMap({
  lat,
  lon,
  kind,
  onLocationChange,
}: {
  lat: number;
  lon: number;
  kind: "pickup" | "drop";
  onLocationChange: (lat: number, lon: number) => void;
}) {
  const geoapifyKey = process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY;
  const tileUrl = geoapifyKey
    ? `https://maps.geoapify.com/v1/tile/osm-bright/{z}/{x}/{y}.png?apiKey=${geoapifyKey}`
    : "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

  const pinIcon = useMemo(() => {
    const isPickup = kind === "pickup";
    const bg = isPickup ? "#5c7c6d" : "#c4685e";
    return L.divIcon({
      className: "",
      html: `
        <div style="position:relative;display:flex;align-items:center;justify-content:center;width:34px;height:34px;">
          <div style="width:26px;height:26px;border-radius:9999px;background:${bg};border:3px solid #ffffff;box-shadow:0 4px 14px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;">
            <div style="width:8px;height:8px;border-radius:9999px;background:#ffffff;"></div>
          </div>
          <div style="position:absolute;bottom:0px;width:3px;height:8px;background:${bg};border-radius:1px;"></div>
        </div>
      `,
      iconSize: [34, 34],
      iconAnchor: [17, 34],
    });
  }, [kind]);

  return (
    <MapContainer
      center={[lat, lon]}
      zoom={15}
      className="w-full h-full"
      zoomControl={false}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, &copy; <a href="https://www.geoapify.com/">Geoapify</a>'
        url={tileUrl}
      />
      <MapUpdater center={[lat, lon]} />
      <ClickHandler onMapClick={onLocationChange} />
      <CustomMapNavigationControls />
      <Marker
        position={[lat, lon]}
        icon={pinIcon}
        draggable={true}
        eventHandlers={{
          dragend: (e) => {
            const pos = e.target.getLatLng();
            onLocationChange(pos.lat, pos.lng);
          },
        }}
      />
    </MapContainer>
  );
}

function ModalDialogBody({
  onClose,
  title,
  kind,
  initialLat,
  initialLon,
  initialAddress,
  onConfirm,
}: {
  onClose: () => void;
  title: string;
  kind: "pickup" | "drop";
  initialLat: number;
  initialLon: number;
  initialAddress: string;
  onConfirm: (loc: GeoSuggestion) => void;
}) {
  const [selectedLat, setSelectedLat] = useState(initialLat);
  const [selectedLon, setSelectedLon] = useState(initialLon);
  const [address, setAddress] = useState(initialAddress);
  const [countryCode, setCountryCode] = useState("in");
  const [loadingAddress, setLoadingAddress] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState<GeoSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);

  const reverseGeocode = useCallback(async (lat: number, lon: number) => {
    setLoadingAddress(true);
    let formatted = `Location (${lat.toFixed(4)}, ${lon.toFixed(4)})`;
    let cc = "in";
    try {
      const { data } = await axios.get(
        `/api/geocode?mode=reverse&lat=${lat}&lon=${lon}`
      );
      if (data?.formatted) formatted = data.formatted;
      if (data?.country_code) cc = data.country_code;
    } catch {
      // fallback
    } finally {
      setAddress(formatted);
      setCountryCode(cc);
      setLoadingAddress(false);
    }
  }, []);

  const handleLocationChange = (lat: number, lon: number) => {
    setSelectedLat(lat);
    setSelectedLon(lon);
    reverseGeocode(lat, lon);
  };

  const handleQueryChange = (val: string) => {
    setSearchQuery(val);
    if (val.trim().length < 2) {
      setSearching(false);
      setSuggestions([]);
    } else {
      setSearching(true);
    }
  };

  // Search autocomplete inside modal
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const { data } = await axios.get(
          `/api/geocode?mode=autocomplete&q=${encodeURIComponent(trimmed)}`
        );
        if (!cancelled) setSuggestions(data.suggestions || []);
      } catch {
        if (!cancelled) setSuggestions([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  const activeSuggestions = searchQuery.trim().length >= 2 ? suggestions : [];

  const handleSelectSuggestion = (s: GeoSuggestion) => {
    setSelectedLat(s.lat);
    setSelectedLon(s.lon);
    setAddress(s.formatted);
    if (s.country_code) setCountryCode(s.country_code);
    setSearchQuery("");
    setSuggestions([]);
  };

  const handleGps = () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) return;
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        setSelectedLat(lat);
        setSelectedLon(lon);
        reverseGeocode(lat, lon);
        setGpsLoading(false);
      },
      () => {
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className="relative w-full max-w-2xl h-[85vh] max-h-[680px] rounded-3xl clay-card overflow-hidden flex flex-col shadow-2xl">
      {/* Header */}
      <div className="p-4 sm:p-5 flex items-center justify-between border-b border-[#c3c0b7]/40 bg-[#dedcd5]/30">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${kind === "pickup"
              ? "bg-[#5c7c6d]/15 text-[#5c7c6d]"
              : "bg-[#c4685e]/15 text-[#c4685e]"
              }`}
          >
            {kind === "pickup" ? (
              <MapPin className="h-4.5 w-4.5" />
            ) : (
              <Navigation className="h-4.5 w-4.5" />
            )}
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#262b29]">{title}</h2>
            <p className="text-[11px] text-[#555b57]">
              Click or drag the pin anywhere on the map to set exact spot
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="flex h-8 w-8 items-center justify-center rounded-full clay-pill text-[#555b57] hover:text-[#262b29] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Search bar inside map header */}
      <div className="relative px-4 py-2.5 bg-[#dedcd5]/50 border-b border-[#c3c0b7]/30 z-20">
        <div className="relative flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#7c827e]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder="Search area, street, landmark to fly pin..."
              className="w-full rounded-xl clay-well clay-focus pl-9 pr-8 py-2 text-xs text-[#262b29] placeholder:text-[#7c827e]"
            />
            {searching && (
              <Loader2 className="absolute right-3 top-2.5 h-3.5 w-3.5 animate-spin text-[#5c7c6d]" />
            )}
          </div>

          <button
            type="button"
            onClick={handleGps}
            disabled={gpsLoading}
            title="Use Current GPS Location"
            className="flex h-8.5 px-3 shrink-0 items-center gap-1.5 rounded-xl clay-pill text-xs font-bold text-[#5c7c6d] cursor-pointer"
          >
            {gpsLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LocateFixed className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">My GPS</span>
          </button>
        </div>

        {activeSuggestions.length > 0 && (
          <div className="absolute left-4 right-4 top-full mt-1 rounded-2xl clay-card overflow-hidden z-30 shadow-xl max-h-52 overflow-y-auto">
            {activeSuggestions.map((s, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSelectSuggestion(s)}
                className="w-full text-left px-3.5 py-2.5 text-xs text-[#262b29] hover:bg-[#e1dfd7] border-b border-[#c3c0b7]/40 last:border-0 cursor-pointer flex items-center gap-2"
              >
                <MapPin className="h-3.5 w-3.5 text-[#5c7c6d] shrink-0" />
                <span className="truncate">{s.formatted}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Map Container */}
      <div className="flex-1 w-full relative">
        <InnerMap
          lat={selectedLat}
          lon={selectedLon}
          kind={kind}
          onLocationChange={handleLocationChange}
        />

        {/* Floating Instruction Tag */}
        <div className="absolute top-3 left-3 z-[400] rounded-full clay-pill px-3 py-1 text-[11px] font-bold text-[#262b29] pointer-events-none shadow-md">
          📍 Tap anywhere or drag pin
        </div>
      </div>

      {/* Footer with selected address and confirm button */}
      <div className="p-4 sm:p-5 border-t border-[#c3c0b7]/40 bg-[#dedcd5]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#555b57]">
            {kind === "pickup" ? "Selected Pickup Spot" : "Selected Drop Spot"}
          </p>
          <p className="text-xs font-semibold text-[#262b29] line-clamp-2">
            {loadingAddress ? (
              <span className="inline-flex items-center gap-1.5 text-[#5c7c6d]">
                <Loader2 className="h-3 w-3 animate-spin" />
                Resolving street address...
              </span>
            ) : (
              address || `${selectedLat.toFixed(4)}, ${selectedLon.toFixed(4)}`
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            onConfirm({
              formatted:
                address ||
                `Location (${selectedLat.toFixed(4)}, ${selectedLon.toFixed(4)})`,
              lat: selectedLat,
              lon: selectedLon,
              country_code: countryCode,
            });
            onClose();
          }}
          disabled={loadingAddress}
          className="flex items-center justify-center gap-2 rounded-2xl clay-sage px-5 py-3 text-xs font-bold transition cursor-pointer shrink-0 disabled:opacity-60"
        >
          <Check className="h-4 w-4" />
          Confirm Location
        </button>
      </div>
    </div>
  );
}

export function MapLocationPickerModal({
  isOpen,
  onClose,
  title,
  kind = "pickup",
  initialLat = 17.5609,
  initialLon = 78.4518,
  initialAddress = "",
  onConfirm,
}: MapLocationPickerModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <ModalDialogBody
        key={`${initialLat}:${initialLon}:${kind}`}
        onClose={onClose}
        title={title}
        kind={kind}
        initialLat={initialLat}
        initialLon={initialLon}
        initialAddress={initialAddress}
        onConfirm={onConfirm}
      />
    </div>
  );
}

export default MapLocationPickerModal;
