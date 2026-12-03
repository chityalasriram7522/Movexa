"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import axios from "axios";
import {
  Phone,
  Clock,
  IndianRupee,
  MapPin,
  Navigation,
  Car,
  Loader2,
  XCircle,
  AlertTriangle,
  KeyRound,
  Banknote,
  CreditCard,
  CheckCircle2,
  MapPinCheck,
  FastForward,
  BellRing,
} from "lucide-react";
import Nav from "@/components/Nav";
import RideChat from "@/components/RideChat";
import CompletedScreen from "@/components/CompletedScreen";
import { getSocket } from "@/lib/socket";
import { resampleRoute } from "@/lib/routeUtils";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

const LiveRideMap = dynamic(() => import("@/components/LiveRideMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full min-h-[360px] bg-zinc-900 animate-pulse" />
  ),
});

interface RideBookingDetails {
  _id: string;
  pickupAddress: string;
  dropAddress: string;
  pickupLocation: { coordinates: [number, number] };
  dropLocation: { coordinates: [number, number] };
  fare: number;
  bookingStatus: string;
  paymentStatus: string;
  cancellationReason?: string;
  driverMobileNumber: string;
  pickupOtp?: string;
  dropOtp?: string;
  distanceKm?: number;
  durationMin?: number;
  driver?: {
    name: string;
    location?: { coordinates: [number, number] };
  };
  vehicle?: {
    type: string;
    number: string;
    vehicleModel: string;
    imageUrl?: string;
  };
}

function playArrivalChime() {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const now = ctx.currentTime;

    const o1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    o1.type = "sine";
    o1.frequency.setValueAtTime(659.25, now);
    g1.gain.setValueAtTime(0.18, now);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    o1.connect(g1);
    g1.connect(ctx.destination);
    o1.start(now);
    o1.stop(now + 0.35);

    const o2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    o2.type = "sine";
    o2.frequency.setValueAtTime(830.61, now + 0.15);
    g2.gain.setValueAtTime(0.2, now + 0.15);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    o2.connect(g2);
    g2.connect(ctx.destination);
    o2.start(now + 0.15);
    o2.stop(now + 0.55);

    const o3 = ctx.createOscillator();
    const g3 = ctx.createGain();
    o3.type = "sine";
    o3.frequency.setValueAtTime(987.77, now + 0.3);
    g3.gain.setValueAtTime(0.22, now + 0.3);
    g3.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    o3.connect(g3);
    g3.connect(ctx.destination);
    o3.start(now + 0.3);
    o3.stop(now + 0.85);
  } catch {
    // Autoplay or audio context permission, ignore
  }
}

const CANCELLATION_REASONS = [
  "Driver is taking too long to arrive",
  "Driver asked me to cancel",
  "Changed my mind / No longer needed",
  "Incorrect pickup or drop address",
  "Booked by mistake",
  "Found an alternative ride",
  "Other reason",
];

export default function UserLiveRidePage() {
  const params = useParams();
  const bookingId = String(params?.id || "");

  const [booking, setBooking] = useState<RideBookingDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [driverCoords, setDriverCoords] = useState<{
    lat: number;
    lon: number;
  } | null>(null);
  const [etaInfo, setEtaInfo] = useState({ km: 0, min: 0 });
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [selectedReason, setSelectedReason] = useState(CANCELLATION_REASONS[0]);
  const [customReason, setCustomReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");

  const [confirmingCash, setConfirmingCash] = useState(false);
  const [payingOnline, setPayingOnline] = useState(false);
  const [confirmError, setConfirmError] = useState("");
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [verifyNotice, setVerifyNotice] = useState("");

  const [activeRoute, setActiveRoute] = useState<{
    phase: "confirmed" | "started";
    coords: [number, number][];
    km: number;
    min: number;
  } | null>(null);
  const hasLiveSocketGpsRef = useRef(false);
  const [destinationReached, setDestinationReached] = useState(false);
  const chimePlayedRef = useRef(false);
  const [settlingPayment, setSettlingPayment] = useState<"cash" | "online" | null>(null);

  const handleSettlePayment = async (method: "cash" | "online") => {
    if (!booking) return;
    setSettlingPayment(method);
    setVerifyNotice("");
    try {
      const { data } = await axios.post(`/api/booking/${booking._id}/pay`, {
        method,
      });

      if (data?.booking) {
        setBooking(data.booking);
      } else {
        setBooking((prev) => (prev ? { ...prev, paymentStatus: "paid" } : null));
      }

      setVerifyNotice(
        method === "cash"
          ? `Cash payment of ₹${booking.fare} confirmed! Share your Drop PIN below.`
          : `Online payment of ₹${booking.fare} successful! Share your Drop PIN below.`
      );
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setVerifyNotice(
          err.response?.data?.message || "Failed to record payment"
        );
      } else {
        setVerifyNotice("Failed to record payment");
      }
    } finally {
      setSettlingPayment(null);
    }
  };

  const handleConfirmCash = async () => {
    if (!booking) return;
    setConfirmingCash(true);
    setConfirmError("");
    try {
      const { data } = await axios.get(`/api/booking/${booking._id}/confirm`);
      if (data?.booking) {
        setBooking(data.booking);
      } else {
        setBooking((prev) =>
          prev
            ? {
                ...prev,
                bookingStatus: "confirmed",
                paymentStatus: "cash",
              }
            : null
        );
      }
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setConfirmError(
          err.response?.data?.message || "Failed to confirm cash ride"
        );
      } else {
        setConfirmError("Failed to confirm cash ride");
      }
    } finally {
      setConfirmingCash(false);
    }
  };

  const handleOnlinePayment = async () => {
    if (!booking) return;
    setConfirmError("");
    setPayingOnline(true);
    try {
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setConfirmError("Failed to load Razorpay Checkout SDK");
        setPayingOnline(false);
        return;
      }

      const { data } = await axios.post("/api/payment/create", {
        bookingId: booking._id,
      });

      const rzp = new window.Razorpay({
        key: data.key,
        amount: data.amount,
        currency: data.currency,
        name: "Movexa",
        description: `Ride from ${booking.pickupAddress} to ${booking.dropAddress}`,
        order_id: data.orderId,
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            await axios.post("/api/payment/verify", {
              bookingId: booking._id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            const fresh = await axios.get(`/api/booking/${booking._id}`);
            if (fresh.data?.booking) setBooking(fresh.data.booking);
          } catch {
            setConfirmError("Payment verification failed");
          }
        },
        theme: {
          color: "#5c7c6d",
        },
      });

      rzp.open();
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setConfirmError(
          err.response?.data?.message || "Could not initiate payment"
        );
      } else {
        setConfirmError("Could not initiate payment");
      }
    } finally {
      setPayingOnline(false);
    }
  };

  const handleVerifyPickupOtp = async () => {
    if (!booking?.pickupOtp) return;
    setVerifyingOtp(true);
    setVerifyNotice("");
    try {
      let res;
      try {
        res = await axios.post(
          `/api/booking/${booking._id}/verify-pickup-otp`,
          { otp: booking.pickupOtp }
        );
      } catch (err: unknown) {
        res = await axios.post(
          `/api/partner/ride/${booking._id}/verify-pickup-otp`,
          { otp: booking.pickupOtp }
        );
      }
      if (res?.data?.booking) {
        setBooking(res.data.booking);
      } else {
        const fresh = await axios.get(`/api/booking/${booking._id}`);
        if (fresh.data?.booking) setBooking(fresh.data.booking);
      }
      if (
        !hasLiveSocketGpsRef.current &&
        booking?.pickupLocation?.coordinates?.length === 2
      ) {
        const [pLon, pLat] = booking.pickupLocation.coordinates;
        setDriverCoords({ lat: pLat, lon: pLon });
      }
      setActiveRoute((prev) => (prev?.phase === "started" ? prev : null));
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setVerifyNotice(err.response?.data?.message || "Verification failed");
      } else {
        setVerifyNotice("Verification failed");
      }
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleVerifyDropOtp = async () => {
    if (!booking?.dropOtp) return;
    setVerifyingOtp(true);
    setVerifyNotice("");
    try {
      try {
        await axios.post(`/api/booking/${booking._id}/verify-drop-otp`, {
          otp: booking.dropOtp,
        });
      } catch (err: unknown) {
        await axios.post(`/api/partner/ride/${booking._id}/verify-drop-otp`, {
          otp: booking.dropOtp,
        });
      }
      setBooking((prev) =>
        prev
          ? { ...prev, bookingStatus: "completed", paymentStatus: "paid" }
          : null
      );
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setVerifyNotice(err.response?.data?.message || "Verification failed");
      } else {
        setVerifyNotice("Verification failed");
      }
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleCancelBooking = async () => {
    if (!booking) return;
    setCancelling(true);
    setCancelError("");

    const finalReason =
      selectedReason === "Other reason"
        ? customReason.trim() || "Other reason"
        : selectedReason;

    try {
      await axios.post(`/api/booking/${booking._id}/cancel`, {
        reason: finalReason,
      });
      setBooking((prev) =>
        prev
          ? {
              ...prev,
              bookingStatus: "cancelled",
              cancellationReason: finalReason,
            }
          : null
      );
      setShowCancelModal(false);
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setCancelError(err.response?.data?.message || "Failed to cancel ride");
      } else {
        setCancelError("Failed to cancel ride");
      }
    } finally {
      setCancelling(false);
    }
  };

  useEffect(() => {
    if (!bookingId) return;
    let cancelled = false;
    axios
      .get(`/api/booking/${bookingId}`)
      .then(({ data }) => {
        if (cancelled) return;
        const b: RideBookingDetails = data.booking;
        setBooking(b);
        if (
          b?.driver?.location?.coordinates?.length === 2 &&
          (b.driver.location.coordinates[0] !== b.pickupLocation.coordinates[0] ||
            b.driver.location.coordinates[1] !== b.pickupLocation.coordinates[1])
        ) {
          setDriverCoords({
            lat: b.driver.location.coordinates[1],
            lon: b.driver.location.coordinates[0],
          });
        } else if (b?.pickupLocation?.coordinates?.length === 2) {
          const [pLon, pLat] = b.pickupLocation.coordinates;
          if (b.bookingStatus === "started") {
            setDriverCoords({ lat: pLat, lon: pLon });
          } else {
            // Driver is arriving: spawn nearby on approach road so Driver & Pickup do NOT overlap!
            setDriverCoords({
              lat: pLat + 0.0055,
              lon: pLon - 0.0045,
            });
          }
        }
      })
      .catch(() => {
        if (!cancelled) setBooking(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [bookingId]);

  useEffect(() => {
    if (!bookingId) return;

    const socket = getSocket();
    socket.emit("join-ride", bookingId);

    const onDriverLocation = ({
      latitude,
      longitude,
    }: {
      latitude: number;
      longitude: number;
    }) => {
      hasLiveSocketGpsRef.current = true;
      setDriverCoords({ lat: latitude, lon: longitude });
    };

    const onRideStarted = ({ bookingId: id }: { bookingId: string }) => {
      if (id === bookingId) {
        setActiveRoute((prev) => (prev?.phase === "started" ? prev : null));
        setBooking((prev) => {
          if (
            prev &&
            !hasLiveSocketGpsRef.current &&
            prev.pickupLocation?.coordinates?.length === 2
          ) {
            const [pLon, pLat] = prev.pickupLocation.coordinates;
            setDriverCoords({ lat: pLat, lon: pLon });
          }
          return prev ? { ...prev, bookingStatus: "started" } : prev;
        });
      }
    };

    const onRideCompleted = ({
      bookingId: id,
      paymentStatus,
    }: {
      bookingId: string;
      paymentStatus: string;
    }) => {
      if (id === bookingId) {
        setBooking((prev) =>
          prev
            ? {
                ...prev,
                bookingStatus: "completed",
                paymentStatus: paymentStatus || prev.paymentStatus,
              }
            : prev
        );
      }
    };

    const onRideCancelled = ({ bookingId: id }: { bookingId: string }) => {
      if (id === bookingId) {
        setBooking((prev) =>
          prev ? { ...prev, bookingStatus: "cancelled" } : prev
        );
      }
    };

    const onOtpUpdate = ({
      type,
      otp,
    }: {
      type: "pickup" | "drop";
      otp: string;
    }) => {
      setBooking((prev) =>
        prev
          ? {
              ...prev,
              ...(type === "pickup" ? { pickupOtp: otp } : { dropOtp: otp }),
            }
          : prev
      );
    };

    const onBookingConfirmed = ({
      bookingId: id,
    }: {
      bookingId: string;
      paymentStatus?: string;
    }) => {
      if (id === bookingId) {
        axios.get(`/api/booking/${bookingId}`).then(({ data }) => {
          if (data?.booking) setBooking(data.booking);
        });
      }
    };

    socket.on("driver-location", onDriverLocation);
    socket.on("ride-started", onRideStarted);
    socket.on("ride-completed", onRideCompleted);
    socket.on("cancel-booking", onRideCancelled);
    socket.on("ride-cancelled", onRideCancelled);
    socket.on("otp-update", onOtpUpdate);
    socket.on("booking-confirmed", onBookingConfirmed);

    return () => {
      socket.off("driver-location", onDriverLocation);
      socket.off("ride-started", onRideStarted);
      socket.off("ride-completed", onRideCompleted);
      socket.off("cancel-booking", onRideCancelled);
      socket.off("ride-cancelled", onRideCancelled);
      socket.off("otp-update", onOtpUpdate);
      socket.off("booking-confirmed", onBookingConfirmed);
    };
  }, [bookingId]);

  const handleRouteUpdate = useCallback((km: number, min: number) => {
    setEtaInfo({ km, min });
  }, []);

  const handleRouteLoaded = useCallback(
    (
      coords: [number, number][],
      distanceKm: number,
      etaMinutes: number,
      phase: "confirmed" | "started"
    ) => {
      if (coords && coords.length >= 2) {
        if (!hasLiveSocketGpsRef.current) {
          setDriverCoords({ lat: coords[0][0], lon: coords[0][1] });
        }
        setActiveRoute({ phase, coords, km: distanceKm, min: etaMinutes });
        setEtaInfo({ km: distanceKm, min: etaMinutes });
      }
    },
    []
  );

  const handleFastForwardToDestination = useCallback(() => {
    if (!booking) return;
    const [dLon, dLat] = booking.dropLocation.coordinates;
    setDriverCoords({ lat: dLat, lon: dLon });
    setDestinationReached(true);
    setEtaInfo({ km: 0, min: 0 });
    playArrivalChime();
  }, [booking]);

  // Smooth road-following movement for fleet vehicles (yields if real partner GPS streams over socket)
  useEffect(() => {
    if (
      !booking ||
      hasLiveSocketGpsRef.current ||
      (booking.bookingStatus !== "confirmed" && booking.bookingStatus !== "started")
    ) {
      return;
    }

    // SCENARIO 1: Driver Arriving along road route to Pickup (status === "confirmed")
    if (booking.bookingStatus === "confirmed") {
      if (!activeRoute || activeRoute.phase !== "confirmed" || activeRoute.coords.length < 2) {
        return;
      }

      const pLat = booking.pickupLocation.coordinates[1];
      const pLon = booking.pickupLocation.coordinates[0];
      const waypoints = resampleRoute(activeRoute.coords, 34);
      const totalSteps = waypoints.length;
      const baseKm = activeRoute.km || 1.2;
      const baseMin = activeRoute.min || 3;

      let currentIndex = 0;

      const interval = setInterval(() => {
        if (hasLiveSocketGpsRef.current) {
          clearInterval(interval);
          return;
        }
        currentIndex++;
        if (currentIndex >= totalSteps) {
          setDriverCoords({ lat: pLat, lon: pLon });
          setEtaInfo({ km: 0, min: 0 });
          clearInterval(interval);
          return;
        }

        const point = waypoints[currentIndex];
        setDriverCoords({ lat: point[0], lon: point[1] });

        const progress = currentIndex / (totalSteps - 1);
        const remaining = Math.max(0, 1 - progress);
        setEtaInfo({
          km: Number((baseKm * remaining).toFixed(1)),
          min: Math.max(1, Math.round(baseMin * remaining)),
        });
      }, 650);

      return () => clearInterval(interval);
    }

    // SCENARIO 2: Ride in Progress along road route to Destination (status === "started")
    if (booking.bookingStatus === "started") {
      if (destinationReached) return;
      if (!activeRoute || activeRoute.phase !== "started" || activeRoute.coords.length < 2) {
        return;
      }

      const dLat = booking.dropLocation.coordinates[1];
      const dLon = booking.dropLocation.coordinates[0];
      const waypoints = resampleRoute(activeRoute.coords, 40);
      const totalSteps = waypoints.length;
      const baseKm = activeRoute.km || booking.distanceKm || 1.5;
      const baseMin = activeRoute.min || booking.durationMin || 4;

      let currentIndex = 0;

      const interval = setInterval(() => {
        if (hasLiveSocketGpsRef.current) {
          clearInterval(interval);
          return;
        }
        currentIndex++;
        if (currentIndex >= totalSteps) {
          setDriverCoords({ lat: dLat, lon: dLon });
          setDestinationReached(true);
          setEtaInfo({ km: 0, min: 0 });
          clearInterval(interval);
          return;
        }

        const point = waypoints[currentIndex];
        setDriverCoords({ lat: point[0], lon: point[1] });

        const progress = currentIndex / (totalSteps - 1);
        const remaining = Math.max(0, 1 - progress);
        setEtaInfo({
          km: Number((baseKm * remaining).toFixed(1)),
          min: Math.max(1, Math.round(baseMin * remaining)),
        });
      }, 650);

      return () => clearInterval(interval);
    }
  }, [
    booking?.bookingStatus,
    activeRoute,
    destinationReached,
    booking?.distanceKm,
    booking?.durationMin,
    booking?.pickupLocation,
    booking?.dropLocation,
  ]);

  useEffect(() => {
    if (destinationReached && !chimePlayedRef.current) {
      chimePlayedRef.current = true;
      playArrivalChime();
    }
  }, [destinationReached]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#d2d0ca] text-[#262b29] flex items-center justify-center">
        <Nav />
        <Loader2 className="h-8 w-8 animate-spin text-[#5c7c6d]" />
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="min-h-screen bg-[#d2d0ca] text-[#262b29]">
        <Nav />
        <div className="mx-auto max-w-lg px-4 pt-36 text-center">
          <h1 className="text-2xl font-bold text-[#262b29]">Booking Not Found</h1>
        </div>
      </div>
    );
  }

  if (booking.bookingStatus === "cancelled") {
    return (
      <div className="min-h-screen bg-[#d2d0ca] text-[#262b29] flex flex-col">
        <Nav />
        <main className="flex-1 mx-auto max-w-lg px-4 pt-36 text-center space-y-4">
          <div className="inline-flex h-16 w-16 items-center justify-center rounded-3xl bg-[#3a2321] text-[#f0a197] border border-[#f0a197]/30 shadow-lg">
            <XCircle className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#262b29]">
            Ride Cancelled
          </h1>
          <p className="text-sm text-[#555b57]">
            This ride has been cancelled successfully. No cancellation charges
            were applied.
          </p>
          {booking.cancellationReason && (
            <div className="rounded-2xl bg-[#3a2321] text-[#f0a197] border border-[#f0a197]/30 p-3 text-xs font-semibold">
              Reason: &ldquo;{booking.cancellationReason}&rdquo;
            </div>
          )}
          <div className="rounded-2xl clay-well p-4 text-xs text-left space-y-2 mt-4">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#5c7c6d] shrink-0" />
              <p className="truncate text-[#262b29]">
                <span className="text-[#666c68]">Pickup: </span>
                {booking.pickupAddress}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Navigation className="h-4 w-4 text-[#687c85] shrink-0" />
              <p className="truncate text-[#262b29]">
                <span className="text-[#666c68]">Drop: </span>
                {booking.dropAddress}
              </p>
            </div>
          </div>
          <div className="flex items-center justify-center gap-3 pt-3">
            <Link
              href="/user/book"
              className="inline-flex items-center gap-2 rounded-2xl clay-sage px-5 py-2.5 text-sm font-bold text-white transition hover:scale-105"
            >
              Book New Ride
            </Link>
            <Link
              href="/user/bookings"
              className="inline-flex items-center gap-2 rounded-2xl clay-pill px-5 py-2.5 text-sm font-bold text-[#262b29] transition hover:scale-105"
            >
              My Bookings
            </Link>
          </div>
        </main>
      </div>
    );
  }

  if (booking.bookingStatus === "completed") {
    return (
      <div className="min-h-screen bg-[#d2d0ca] text-[#262b29]">
        <Nav />
        <div className="pt-20">
          <CompletedScreen
            role="user"
            pickupAddress={booking.pickupAddress}
            dropAddress={booking.dropAddress}
            fare={booking.fare}
          />
        </div>
      </div>
    );
  }

  const [pickupLon, pickupLat] = booking.pickupLocation.coordinates;
  const [dropLon, dropLat] = booking.dropLocation.coordinates;
  const dLat = driverCoords?.lat ?? pickupLat;
  const dLon = driverCoords?.lon ?? pickupLon;

  const isDriverNearPickup =
    driverCoords && booking.bookingStatus === "confirmed"
      ? Math.sqrt(
          Math.pow(pickupLat - driverCoords.lat, 2) +
            Math.pow(pickupLon - driverCoords.lon, 2)
        ) < 0.0006
      : false;

  return (
    <div className="min-h-screen bg-[#d2d0ca] text-[#262b29] flex flex-col">
      <Nav />

      <main className="flex-1 mx-auto w-full max-w-7xl px-3 sm:px-6 pt-24 sm:pt-28 pb-4 sm:pb-6 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-stretch lg:h-[calc(100vh-8.5rem)] lg:min-h-[580px]">
          {/* Map Column */}
          <div className="lg:col-span-7 h-[360px] sm:h-[440px] lg:h-full rounded-3xl clay-card overflow-hidden shadow-lg min-h-[320px] relative z-0">
            <LiveRideMap
              bookingStatus={booking.bookingStatus}
              driverLat={dLat}
              driverLon={dLon}
              pickupLat={pickupLat}
              pickupLon={pickupLon}
              dropLat={dropLat}
              dropLon={dropLon}
              pickupAddress={booking.pickupAddress}
              dropAddress={booking.dropAddress}
              onRouteUpdate={handleRouteUpdate}
              onRouteLoaded={handleRouteLoaded}
            />
          </div>

          {/* Details & Chat Panel */}
          <aside className="lg:col-span-5 h-full rounded-3xl clay-card p-3.5 sm:p-4 flex flex-col shadow-lg overflow-y-auto no-scrollbar justify-between">
            {/* Driver & Vehicle Header */}
            <div className="flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                    destinationReached && booking.bookingStatus === "started"
                      ? "bg-emerald-600 text-white animate-pulse"
                      : isDriverNearPickup && booking.bookingStatus === "confirmed"
                        ? "clay-sage text-white animate-pulse"
                        : "clay-pale-sage text-[#262b29]"
                  }`}
                >
                  {booking.bookingStatus === "confirmed"
                    ? isDriverNearPickup
                      ? "Driver Has Arrived"
                      : "Driver Arriving"
                    : booking.bookingStatus === "started"
                      ? destinationReached
                        ? "🎉 Destination Reached"
                        : "On Trip"
                      : booking.bookingStatus.replace("_", " ")}
                </span>
                <h1 className="text-lg sm:text-xl font-extrabold text-[#262b29] truncate mt-1">
                  {booking.driver?.name?.replace(/\s*\([^)]*\)/, "") || "Movexa Fleet Partner"}
                </h1>
                {booking.vehicle && (
                  <p className="text-xs text-[#555b57] flex items-center gap-1.5 mt-0.5 truncate">
                    <Car className="h-3.5 w-3.5 text-[#5c7c6d] shrink-0" />
                    <span className="truncate">{booking.vehicle.vehicleModel}</span> &bull;{" "}
                    <span className="font-mono uppercase font-semibold text-[#262b29] shrink-0">
                      {booking.vehicle.number}
                    </span>
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {["requested", "awaiting_payment", "confirmed"].includes(
                  booking.bookingStatus
                ) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedReason(CANCELLATION_REASONS[0]);
                      setCustomReason("");
                      setCancelError("");
                      setShowCancelModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-[#3a2321] hover:bg-[#4d2c29] text-[#f0a197] border border-[#f0a197]/30 px-3.5 py-2 text-xs font-bold transition cursor-pointer hover:scale-105 active:scale-95 shadow-sm"
                  >
                    <XCircle className="h-4 w-4" />
                    Cancel
                  </button>
                )}
                <a
                  href={`tel:${booking.driverMobileNumber}`}
                  className="inline-flex items-center gap-1.5 rounded-2xl clay-sage px-3.5 py-2 text-xs font-bold transition cursor-pointer shrink-0 hover:scale-105 active:scale-95"
                >
                  <Phone className="h-4 w-4" />
                  Call
                </a>
              </div>
            </div>

            {/* Quick Stats: ETA & Fare */}
            <div className="grid grid-cols-2 gap-2.5 shrink-0 mt-2.5">
              <div className="rounded-2xl clay-well px-3 py-2">
                <p className="text-[10px] font-semibold text-[#555b57] flex items-center gap-1 uppercase tracking-wider">
                  <Clock className="h-3 w-3 text-[#5c7c6d]" />
                  Live ETA
                </p>
                <p className="text-sm sm:text-base font-extrabold text-[#262b29] mt-0.5 truncate">
                  {etaInfo.min > 0
                    ? `${etaInfo.min} min (${etaInfo.km} km)`
                    : "Tracking..."}
                </p>
              </div>
              <div className="rounded-2xl clay-well px-3 py-2">
                <p className="text-[10px] font-semibold text-[#555b57] flex items-center gap-1 uppercase tracking-wider">
                  <IndianRupee className="h-3 w-3 text-[#5c7c6d]" />
                  Fare ({booking.paymentStatus.toUpperCase()})
                </p>
                <p className="text-sm sm:text-base font-extrabold text-[#262b29] mt-0.5">
                  ₹{booking.fare}
                </p>
              </div>
            </div>

            {/* Route Summary */}
            <div className="rounded-2xl clay-well px-3 py-2 space-y-1.5 text-xs shrink-0 mt-2.5">
              <div className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-[#5c7c6d] shrink-0" />
                <p className="text-[#262b29] font-medium truncate" title={booking.pickupAddress}>
                  <span className="text-[#666c68] font-normal">Pickup: </span>
                  {booking.pickupAddress}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Navigation className="h-3.5 w-3.5 text-[#687c85] shrink-0" />
                <p className="text-[#262b29] font-medium truncate" title={booking.dropAddress}>
                  <span className="text-[#666c68] font-normal">Drop: </span>
                  {booking.dropAddress}
                </p>
              </div>
            </div>

            {/* Awaiting Payment: Confirm Cash or Pay Online */}
            {booking.bookingStatus === "awaiting_payment" && (
              <div className="rounded-2xl clay-card p-3.5 bg-[#eae8e1] border border-[#5c7c6d]/40 shadow-sm space-y-2.5 mt-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-[#262b29] text-xs uppercase tracking-wider flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
                    Driver Assigned & Ready
                  </span>
                  <span className="text-xs font-extrabold text-[#262b29]">₹{booking.fare}</span>
                </div>
                <p className="text-[11px] text-[#555b57]">
                  Choose payment method to confirm ride & receive your 4-digit Pickup PIN:
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleConfirmCash}
                    disabled={confirmingCash || payingOnline}
                    className="rounded-xl clay-sage px-3 py-2 text-xs font-bold text-white transition hover:scale-[1.02] active:scale-98 flex items-center justify-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50"
                  >
                    {confirmingCash ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Banknote className="h-3.5 w-3.5" />
                    )}
                    Pay Cash (₹{booking.fare})
                  </button>
                  <button
                    type="button"
                    onClick={handleOnlinePayment}
                    disabled={confirmingCash || payingOnline}
                    className="rounded-xl clay-pill px-3 py-2 text-xs font-bold text-[#262b29] transition hover:scale-[1.02] active:scale-98 flex items-center justify-center gap-1.5 cursor-pointer border border-[#5c7c6d]/30 disabled:opacity-50"
                  >
                    {payingOnline ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#5c7c6d]" />
                    ) : (
                      <CreditCard className="h-3.5 w-3.5 text-[#5c7c6d]" />
                    )}
                    Pay Online
                  </button>
                </div>
                {confirmError && (
                  <p className="text-[11px] text-[#8a3f37] font-semibold bg-[#ebd8d5] p-2 rounded-xl">
                    {confirmError}
                  </p>
                )}
              </div>
            )}

            {/* Destination Reached & Settle Fare Notification Card */}
            {destinationReached && booking.bookingStatus === "started" && (
              <div className="rounded-2xl p-4 bg-[#1e2522] border-2 border-emerald-500 shadow-2xl space-y-3 mt-2.5 animate-in fade-in slide-in-from-top-3 duration-300">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500 text-black shadow-lg shadow-emerald-500/20 shrink-0">
                      <MapPinCheck className="h-5 w-5 stroke-[2.5]" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-extrabold text-white flex items-center gap-1.5">
                        🎉 Reached Destination!
                      </h4>
                      <p className="text-xs text-emerald-300/90 font-medium">
                        Driver arrived at drop location &bull; Settle fare
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] uppercase font-black bg-emerald-500 text-black px-2.5 py-1 rounded-full shadow-md shrink-0">
                    Arrived
                  </span>
                </div>

                {/* Bright Luminous Trip Fare Box */}
                <div className="rounded-xl bg-[#141a17] border border-emerald-500/40 p-3.5 flex items-center justify-between shadow-inner">
                  <div>
                    <p className="text-[11px] font-bold text-emerald-400 uppercase tracking-widest flex items-center gap-1">
                      <IndianRupee className="h-3.5 w-3.5" /> Total Trip Fare
                    </p>
                    <p className="text-3xl font-black text-white tracking-tight mt-0.5 drop-shadow">
                      ₹{booking.fare}
                    </p>
                  </div>
                  <div className="text-right flex flex-col items-end">
                    {booking.paymentStatus === "paid" ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-black px-3 py-1 rounded-full bg-emerald-500 text-black shadow-md shadow-emerald-500/30">
                        <CheckCircle2 className="h-3.5 w-3.5 stroke-[3]" />
                        PAID ✓
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-black px-3 py-1 rounded-full bg-amber-400 text-black shadow-md shadow-amber-400/30 animate-pulse">
                        ● PAYMENT DUE
                      </span>
                    )}
                    <p className="text-[11px] text-gray-300 font-medium mt-1">
                      {booking.paymentStatus === "paid"
                        ? "Payment settled & verified"
                        : `Pay ₹${booking.fare} to driver`}
                    </p>
                  </div>
                </div>

                {booking.paymentStatus !== "paid" ? (
                  <div className="grid grid-cols-2 gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => handleSettlePayment("online")}
                      disabled={settlingPayment !== null}
                      className="w-full rounded-xl bg-gradient-to-r from-amber-600 to-orange-700 hover:from-amber-500 hover:to-orange-600 active:scale-98 text-white px-3 py-2.5 text-xs font-extrabold transition flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-orange-900/30 border border-amber-400/40 disabled:opacity-50"
                    >
                      {settlingPayment === "online" ? (
                        <Loader2 className="h-4 w-4 animate-spin text-white" />
                      ) : (
                        <CreditCard className="h-4 w-4 text-amber-200" />
                      )}
                      Pay ₹{booking.fare} Online
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSettlePayment("cash")}
                      disabled={settlingPayment !== null}
                      className="w-full rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 active:scale-98 text-white px-3 py-2.5 text-xs font-extrabold transition flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-900/30 border border-emerald-400/40 disabled:opacity-50"
                    >
                      {settlingPayment === "cash" ? (
                        <Loader2 className="h-4 w-4 animate-spin text-white" />
                      ) : (
                        <Banknote className="h-4 w-4 text-emerald-200" />
                      )}
                      Handed Cash (₹{booking.fare})
                    </button>
                  </div>
                ) : (
                  <div className="rounded-xl bg-emerald-950/40 border border-emerald-500/30 p-2.5 flex items-center gap-2 text-xs text-emerald-200">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>Fare settled! Share your 4-digit Drop PIN below with driver to complete trip.</span>
                  </div>
                )}
              </div>
            )}

            {/* Live Verification OTP Banner (Pickup & Drop) */}
            {((booking.bookingStatus === "confirmed" && booking.pickupOtp) ||
              (booking.bookingStatus === "started" && booking.dropOtp)) && (
              <div className="rounded-2xl clay-card p-3 flex items-center justify-between gap-3 shrink-0 mt-2.5 shadow-sm border border-[#5c7c6d]/40 bg-[#dedcd5]">
                <div>
                  <div className="flex items-center gap-1.5">
                    <KeyRound className="h-4 w-4 text-[#5c7c6d]" />
                    <p className="text-xs font-extrabold text-[#262b29]">
                      {booking.bookingStatus === "started"
                        ? "Drop-Off OTP"
                        : "Pickup OTP"}
                    </p>
                  </div>
                  <p className="text-[11px] text-[#555b57] mt-0.5">
                    {booking.bookingStatus === "started"
                      ? "Share with driver at drop"
                      : "Share with driver to start ride"}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {(booking.bookingStatus === "started"
                    ? booking.dropOtp
                    : booking.pickupOtp
                  )
                    ?.split("")
                    .map((digit, idx) => (
                      <span
                        key={idx}
                        className="flex h-9 w-8 items-center justify-center rounded-xl clay-sage text-white font-mono text-base font-extrabold shadow-md"
                      >
                        {digit}
                      </span>
                    ))}
                </div>
              </div>
            )}

            {/* Movexa Fleet Self-Service Testing Controls */}
            {(booking.driver?.name?.toLowerCase().includes("fleet") ||
              booking.vehicle?.number?.startsWith("MOVEXA-") ||
              booking.driverMobileNumber === "9876543210") && (
              <>
                {booking.bookingStatus === "confirmed" && booking.pickupOtp && (
                  <div className="rounded-2xl clay-card p-3 bg-[#e8e6df] border border-[#5c7c6d]/30 text-xs space-y-2 mt-2 shrink-0 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#262b29] flex items-center gap-1.5 text-[11px]">
                        <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
                        Movexa Fleet Simulation
                      </span>
                      <span className="text-[10px] text-[#555b57]">Self-Service Test</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleVerifyPickupOtp}
                      disabled={verifyingOtp}
                      className="w-full rounded-xl clay-sage px-3 py-2 text-xs font-bold text-white transition hover:scale-[1.01] active:scale-98 flex items-center justify-center gap-2 cursor-pointer shadow-sm disabled:opacity-50"
                    >
                      {verifyingOtp ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      {isDriverNearPickup
                        ? `Driver Arrived at Pickup! Start Ride (Verify PIN ${booking.pickupOtp})`
                        : `Start Ride (Driver verifies PIN ${booking.pickupOtp})`}
                    </button>
                    {verifyNotice && (
                      <p className="text-[11px] text-[#8a3f37] font-semibold">{verifyNotice}</p>
                    )}
                  </div>
                )}

                {booking.bookingStatus === "started" && booking.dropOtp && (
                  <div className="rounded-2xl clay-card p-3 bg-[#e8e6df] border border-[#5c7c6d]/30 text-xs space-y-2 mt-2 shrink-0 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#262b29] flex items-center gap-1.5 text-[11px]">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            destinationReached
                              ? "bg-emerald-500"
                              : "bg-emerald-500 animate-ping"
                          }`}
                        />
                        Movexa Fleet Simulation
                      </span>
                      {!destinationReached && (
                        <button
                          type="button"
                          onClick={handleFastForwardToDestination}
                          className="text-[10px] text-[#5c7c6d] hover:underline font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <FastForward className="h-3 w-3" />
                          Skip to Destination
                        </button>
                      )}
                      {destinationReached && (
                        <span className="text-[10px] text-emerald-700 font-bold">
                          At Destination ✓
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={handleVerifyDropOtp}
                      disabled={verifyingOtp}
                      className={`w-full rounded-xl px-3 py-2 text-xs font-bold text-white transition hover:scale-[1.01] active:scale-98 flex items-center justify-center gap-2 cursor-pointer shadow-sm disabled:opacity-50 ${
                        destinationReached
                          ? "bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 shadow-md animate-pulse"
                          : "clay-sage"
                      }`}
                    >
                      {verifyingOtp ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      {destinationReached
                        ? `Driver Confirms Payment & Ends Ride (PIN ${booking.dropOtp})`
                        : `Complete Ride (Driver verifies PIN ${booking.dropOtp})`}
                    </button>
                    {verifyNotice && (
                      <p className="text-[11px] text-[#8a3f37] font-semibold">{verifyNotice}</p>
                    )}
                  </div>
                )}
              </>
            )}

            {/* Ride Chat fills the remaining height */}
            <div className="flex-1 min-h-[200px] mt-2.5 flex flex-col overflow-hidden">
              <RideChat
                bookingId={booking._id}
                role="user"
                destinationReached={destinationReached}
                fare={booking.fare}
                dropOtp={booking.dropOtp}
                disabled={
                  booking.bookingStatus === "cancelled" ||
                  booking.bookingStatus === "completed"
                }
                className="h-full flex-1 min-h-0"
              />
            </div>
          </aside>
        </div>
      </main>

      {showCancelModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl clay-card p-6 space-y-4 shadow-2xl border border-white/10 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#3a2321] text-[#f0a197] border border-[#f0a197]/30 shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#262b29]">
                  Cancel This Ride?
                </h3>
                <p className="text-xs text-[#555b57]">
                  No cancellation charges will be applied.
                </p>
              </div>
            </div>

            <div className="rounded-2xl clay-well p-3 text-xs space-y-1">
              <p className="text-[#262b29] font-bold">
                {booking.vehicle?.vehicleModel || "Vehicle"} &bull; ₹{booking.fare}
              </p>
              <p className="text-[#555b57] truncate">
                Pickup: {booking.pickupAddress}
              </p>
            </div>

            <div>
              <p className="text-xs font-bold text-[#262b29] mb-2">
                Select reason for cancellation:
              </p>
              <div className="space-y-1.5 max-h-[200px] overflow-y-auto no-scrollbar pr-0.5">
                {CANCELLATION_REASONS.map((r) => {
                  const isSelected = selectedReason === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setSelectedReason(r)}
                      className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-left transition cursor-pointer ${
                        isSelected
                          ? "bg-[#3a2321] text-[#f0a197] border border-[#f0a197]/40 font-bold"
                          : "clay-pill text-[#262b29]"
                      }`}
                    >
                      <span
                        className={`h-3 w-3 rounded-full border flex items-center justify-center shrink-0 ${
                          isSelected
                            ? "border-[#f0a197] bg-[#f0a197]"
                            : "border-[#78868a]"
                        }`}
                      >
                        {isSelected && (
                          <span className="h-1 w-1 rounded-full bg-[#181e21]" />
                        )}
                      </span>
                      <span className="truncate">{r}</span>
                    </button>
                  );
                })}
              </div>

              {selectedReason === "Other reason" && (
                <div className="mt-2.5">
                  <input
                    type="text"
                    value={customReason}
                    onChange={(e) => setCustomReason(e.target.value)}
                    placeholder="Type your specific reason..."
                    className="w-full rounded-xl clay-well clay-focus px-3 py-2 text-xs text-[#262b29] placeholder:text-[#7c827e]"
                  />
                </div>
              )}
            </div>

            {cancelError && (
              <p className="text-xs text-[#f0a197] font-semibold bg-[#3a2321] p-2.5 rounded-xl border border-[#f0a197]/30">
                {cancelError}
              </p>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                disabled={cancelling}
                className="rounded-2xl clay-pill px-4 py-2 text-xs font-bold text-[#262b29] hover:scale-[1.02] transition cursor-pointer"
              >
                Keep Ride
              </button>
              <button
                type="button"
                onClick={handleCancelBooking}
                disabled={cancelling}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-[#8a3f37] hover:bg-[#9d4c43] text-white px-4 py-2 text-xs font-bold transition cursor-pointer hover:scale-[1.02] active:scale-95 disabled:opacity-50 shadow-md"
              >
                {cancelling ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Cancelling...
                  </>
                ) : (
                  <>
                    <XCircle className="h-3.5 w-3.5" />
                    Confirm Cancellation
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
