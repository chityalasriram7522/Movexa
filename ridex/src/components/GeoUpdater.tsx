"use client";

import { useEffect } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "@/redux/store";
import { getSocket } from "@/lib/socket";

export default function GeoUpdater() {
  const user = useSelector((state: RootState) => state.user.user);

  useEffect(() => {
    if (!user?._id) return;

    const socket = getSocket();

    const emitIdentity = () => {
      socket.emit("identity", user._id);
    };

    if (socket.connected) {
      emitIdentity();
    }
    socket.on("connect", emitIdentity);

    let watchId: number | null = null;

    if (typeof navigator !== "undefined" && "geolocation" in navigator) {
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          socket.emit("update-location", {
            userId: user._id,
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
        },
        (err) => {
          console.warn("Geolocation watchPosition error:", err.message);
        },
        {
          enableHighAccuracy: true,
          maximumAge: 10000,
          timeout: 15000,
        }
      );
    }

    return () => {
      socket.off("connect", emitIdentity);
      if (watchId !== null && typeof navigator !== "undefined" && "geolocation" in navigator) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [user?._id]);

  return null;
}
