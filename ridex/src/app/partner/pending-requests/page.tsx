"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { motion, AnimatePresence } from "motion/react";
import {
  MapPin,
  Navigation,
  Clock,
  IndianRupee,
  Check,
  X,
  Bell,
  Loader2,
} from "lucide-react";
import Nav from "@/components/Nav";
import { getSocket } from "@/lib/socket";

interface PendingRequestItem {
  _id: string;
  pickupAddress: string;
  dropAddress: string;
  fare: number;
  createdAt: string;
  user?: {
    name: string;
    mobileNumber?: string;
  };
  vehicle?: {
    type: string;
    vehicleModel: string;
    number: string;
  };
}

export default function PartnerPendingRequestsPage() {
  const router = useRouter();
  const [requests, setRequests] = useState<PendingRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    try {
      const { data } = await axios.get("/api/partner/requests");
      setRequests(data.requests || []);
    } catch {
      setRequests([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    axios
      .get("/api/partner/requests")
      .then(({ data }) => {
        if (!cancelled) setRequests(data.requests || []);
      })
      .catch(() => {
        if (!cancelled) setRequests([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    const socket = getSocket();

    const onNewBooking = (booking: PendingRequestItem) => {
      setRequests((prev) => {
        if (prev.some((item) => item._id === booking._id)) return prev;
        return [booking, ...prev];
      });
    };

    const onCancelBooking = ({ bookingId }: { bookingId: string }) => {
      setRequests((prev) => prev.filter((item) => item._id !== bookingId));
    };

    socket.on("new-booking", onNewBooking);
    socket.on("cancel-booking", onCancelBooking);

    return () => {
      cancelled = true;
      socket.off("new-booking", onNewBooking);
      socket.off("cancel-booking", onCancelBooking);
    };
  }, []);

  const handleAccept = async (id: string) => {
    setBusyId(id);
    try {
      await axios.post(`/api/partner/requests/${id}/accept`);
      router.push("/partner/bookings");
    } catch {
      await loadRequests();
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (id: string) => {
    setBusyId(id);
    try {
      await axios.post(`/api/partner/requests/${id}/reject`);
      setRequests((prev) => prev.filter((item) => item._id !== id));
    } catch {
      await loadRequests();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-50 pb-16">
      <Nav />

      <main className="mx-auto max-w-4xl px-4 pt-28 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
              <Bell className="h-3.5 w-3.5" />
              Real-Time Dispatch
            </p>
            <h1 className="text-3xl font-extrabold text-white mt-1">
              Pending Ride Requests
            </h1>
          </div>
          <span className="rounded-full bg-zinc-900 border border-zinc-800 px-4 py-1.5 text-xs font-semibold text-zinc-300">
            {requests.length} Waiting
          </span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="h-8 w-8 animate-spin text-white" />
          </div>
        ) : requests.length === 0 ? (
          <div className="rounded-3xl bg-zinc-900 border border-zinc-800 p-12 text-center space-y-2">
            <Bell className="h-10 w-10 text-zinc-600 mx-auto mb-2" />
            <h2 className="text-lg font-bold text-white">
              No pending requests
            </h2>
            <p className="text-sm text-zinc-400">
              Stay online — incoming customer requests will appear here
              instantly.
            </p>
          </div>
        ) : (
          <AnimatePresence>
            <div className="space-y-4">
              {requests.map((req) => (
                <motion.div
                  key={req._id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="rounded-3xl bg-zinc-900 border border-zinc-800 p-6 space-y-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-white">
                        {req.user?.name || "Customer"}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-zinc-400 mt-0.5">
                        <Clock className="h-3.5 w-3.5" />
                        {new Date(req.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-white text-zinc-950 px-4 py-2 font-extrabold text-lg flex items-center">
                      <IndianRupee className="h-4 w-4" />
                      {req.fare}
                    </div>
                  </div>

                  <div className="space-y-3 rounded-2xl bg-zinc-950 border border-zinc-800 p-4">
                    <div className="flex items-start gap-2.5 text-sm">
                      <MapPin className="h-4 w-4 text-emerald-400 shrink-0 mt-1" />
                      <div>
                        <p className="text-[11px] uppercase text-zinc-500">
                          Pickup
                        </p>
                        <p className="text-zinc-200">{req.pickupAddress}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5 text-sm">
                      <Navigation className="h-4 w-4 text-white shrink-0 mt-1" />
                      <div>
                        <p className="text-[11px] uppercase text-zinc-500">
                          Drop
                        </p>
                        <p className="text-zinc-200">{req.dropAddress}</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <button
                      onClick={() => handleReject(req._id)}
                      disabled={busyId === req._id}
                      className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-zinc-950 border border-zinc-800 py-3 text-sm font-semibold text-red-400 hover:bg-red-500/10 transition cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                      Reject
                    </button>
                    <button
                      onClick={() => handleAccept(req._id)}
                      disabled={busyId === req._id}
                      className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-white py-3 text-sm font-bold text-zinc-950 hover:bg-zinc-200 transition cursor-pointer"
                    >
                      {busyId === req._id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <>
                          <Check className="h-4 w-4" />
                          Accept Ride
                        </>
                      )}
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          </AnimatePresence>
        )}
      </main>
    </div>
  );
}
