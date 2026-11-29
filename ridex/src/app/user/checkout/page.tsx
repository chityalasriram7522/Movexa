"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import axios from "axios";
import { motion, AnimatePresence } from "motion/react";
import {
  ShieldCheck,
  MapPin,
  Navigation,
  IndianRupee,
  Loader2,
  CheckCircle2,
  CreditCard,
  Banknote,
  ArrowRight,
  XCircle,
  Car,
} from "lucide-react";
import Nav from "@/components/Nav";
import { getSocket } from "@/lib/socket";

type CheckoutStage =
  | "idle"
  | "requested"
  | "awaiting_payment"
  | "payment"
  | "confirmed"
  | "rejected";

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

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const vehicleId = searchParams.get("vehicleId") || "";
  const driverId = searchParams.get("driverId") || "";
  const driverName = searchParams.get("driverName") || "Movexa Partner";
  const vehicleModel = searchParams.get("vehicleModel") || "";
  const vehicleNumber = searchParams.get("vehicleNumber") || "";
  const vehicleImage = searchParams.get("vehicleImage") || "";
  const pickupAddress = searchParams.get("pickup") || "";
  const dropAddress = searchParams.get("drop") || "";
  const pickupLat = Number(searchParams.get("pickupLat"));
  const pickupLon = Number(searchParams.get("pickupLon"));
  const dropLat = Number(searchParams.get("dropLat"));
  const dropLon = Number(searchParams.get("dropLon"));
  const fare = Number(searchParams.get("fare")) || 0;
  const userMobileNumber = searchParams.get("mobile") || "";

  const [stage, setStage] = useState<CheckoutStage>("idle");
  const [bookingId, setBookingId] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const socket = getSocket();

    const onAccept = ({ bookingId: acceptedId }: { bookingId: string }) => {
      if (!bookingId || acceptedId === bookingId) {
        setStage("awaiting_payment");
      }
    };

    const onReject = ({ bookingId: rejectedId }: { bookingId: string }) => {
      if (!bookingId || rejectedId === bookingId) {
        setStage("rejected");
        setError("Driver rejected the request. You can try requesting again.");
      }
    };

    socket.on("accept-booking", onAccept);
    socket.on("reject-booking", onReject);

    return () => {
      socket.off("accept-booking", onAccept);
      socket.off("reject-booking", onReject);
    };
  }, [bookingId]);

  // Poll fallback while in "requested" state in case socket event was missed
  useEffect(() => {
    if (stage !== "requested" || !bookingId) return;

    const timer = setInterval(async () => {
      try {
        const { data } = await axios.get(`/api/booking/${bookingId}`);
        const st = data?.booking?.bookingStatus;
        if (st === "awaiting_payment") {
          setStage("awaiting_payment");
        } else if (st === "rejected") {
          setStage("rejected");
          setError("Driver declined this ride request.");
        } else if (st === "confirmed") {
          setStage("confirmed");
        }
      } catch {
        // ignore poll error
      }
    }, 3500);

    return () => clearInterval(timer);
  }, [stage, bookingId]);

  // 2-second animated transition from awaiting_payment -> payment
  useEffect(() => {
    if (stage !== "awaiting_payment") return;
    const t = setTimeout(() => {
      setStage("payment");
    }, 2000);
    return () => clearTimeout(t);
  }, [stage]);

  const handleRequestRide = async () => {
    setError("");
    setBusy(true);
    try {
      const { data } = await axios.post("/api/booking/create", {
        driverId,
        vehicleId,
        pickupAddress,
        dropAddress,
        pickupLat,
        pickupLon,
        dropLat,
        dropLon,
        fare,
        userMobileNumber,
      });
      setBookingId(data.booking._id);
      setStage("requested");
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        const activeId = err.response?.data?.activeBookingId;
        if (activeId) {
          setError("You already have an active ride. Redirecting...");
          setTimeout(() => router.push(`/user/ride/${activeId}`), 1200);
        } else {
          setError(err.response?.data?.message || "Failed to request ride");
        }
      } else {
        setError("Failed to request ride");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCancelRequest = async () => {
    if (!bookingId) return;
    setBusy(true);
    try {
      await axios.post(`/api/booking/${bookingId}/cancel`);
      setStage("idle");
      setBookingId("");
    } catch {
      setError("Failed to cancel request");
    } finally {
      setBusy(false);
    }
  };

  const handleCashConfirm = async () => {
    if (!bookingId) return;
    setError("");
    setBusy(true);
    try {
      await axios.get(`/api/booking/${bookingId}/confirm`);
      setStage("confirmed");
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || "Failed to confirm cash ride");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleOnlinePayment = async () => {
    if (!bookingId) return;
    setError("");
    setBusy(true);

    try {
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setError("Failed to load Razorpay Checkout SDK");
        setBusy(false);
        return;
      }

      const { data } = await axios.post("/api/payment/create", { bookingId });

      const rzp = new window.Razorpay({
        key: data.key,
        amount: data.amount,
        currency: data.currency,
        name: "Movexa",
        description: `Ride from ${pickupAddress} to ${dropAddress}`,
        order_id: data.orderId,
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            await axios.post("/api/payment/verify", {
              bookingId,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            setStage("confirmed");
          } catch {
            setError("Payment verification failed");
          }
        },
        theme: {
          color: "#09090b",
        },
      });

      rzp.open();
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || "Could not initiate payment");
      } else {
        setError("Could not initiate payment");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-50 pb-16">
      <Nav />

      <main className="mx-auto max-w-5xl px-4 pt-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Card: Ride & Fare Summary */}
          <div className="lg:col-span-5 rounded-3xl bg-zinc-900 border border-zinc-800 p-6 space-y-5 h-fit">
            <div className="flex items-center gap-4">
              {vehicleImage ? (
                <img
                  src={vehicleImage}
                  alt={vehicleModel}
                  className="h-16 w-24 rounded-2xl object-cover border border-zinc-800"
                />
              ) : (
                <div className="flex h-16 w-20 items-center justify-center rounded-2xl bg-zinc-950 border border-zinc-800">
                  <Car className="h-7 w-7 text-zinc-500" />
                </div>
              )}
              <div>
                <h2 className="text-lg font-bold text-white">{vehicleModel}</h2>
                <p className="text-xs font-mono text-zinc-400 uppercase">
                  {vehicleNumber} &bull; {driverName}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-4 space-y-3 text-xs">
              <div className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-zinc-500">Pickup</p>
                  <p className="text-zinc-200 font-medium">{pickupAddress}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Navigation className="h-4 w-4 text-white shrink-0 mt-0.5" />
                <div>
                  <p className="text-zinc-500">Drop</p>
                  <p className="text-zinc-200 font-medium">{dropAddress}</p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-white text-zinc-950 p-4 flex items-center justify-between">
              <span className="text-sm font-bold">Total Estimated Fare</span>
              <span className="text-2xl font-extrabold flex items-center">
                <IndianRupee className="h-5 w-5" />
                {fare}
              </span>
            </div>
          </div>

          {/* Right Card: Booking State Machine */}
          <div className="lg:col-span-7 rounded-3xl bg-zinc-900 border border-zinc-800 p-6 sm:p-8 flex flex-col justify-center min-h-[380px]">
            {error && (
              <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                {error}
              </div>
            )}

            <AnimatePresence mode="wait">
              {(stage === "idle" || stage === "rejected") && (
                <motion.div
                  key="idle"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  className="space-y-6"
                >
                  <div>
                    <h1 className="text-2xl font-extrabold text-white">
                      Confirm Your Ride Request
                    </h1>
                    <p className="text-sm text-zinc-400 mt-1">
                      You pay only after the driver accepts your request.
                    </p>
                  </div>

                  <div className="space-y-3 rounded-2xl bg-zinc-950 border border-zinc-800 p-5 text-xs text-zinc-300">
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="h-4 w-4 text-emerald-400" />
                      <span>Video-KYC verified driver & insured vehicle</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="h-4 w-4 text-emerald-400" />
                      <span>4-digit Pickup & Drop OTP trip security</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="h-4 w-4 text-emerald-400" />
                      <span>Pay via Cash or Razorpay Online</span>
                    </div>
                  </div>

                  <button
                    onClick={handleRequestRide}
                    disabled={busy}
                    className="w-full flex items-center justify-center gap-2 rounded-2xl bg-white py-4 text-sm font-bold text-zinc-950 hover:bg-zinc-200 disabled:opacity-60 transition cursor-pointer"
                  >
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        Request Ride
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </motion.div>
              )}

              {stage === "requested" && (
                <motion.div
                  key="requested"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  className="text-center space-y-6 py-6"
                >
                  <div className="relative mx-auto h-20 w-20 flex items-center justify-center">
                    <span className="absolute inset-0 rounded-full bg-white/20 animate-ping" />
                    <div className="relative h-14 w-14 rounded-full bg-white text-zinc-950 flex items-center justify-center">
                      <Loader2 className="h-7 w-7 animate-spin" />
                    </div>
                  </div>
                  <div>
                    <h2 className="text-2xl font-extrabold text-white">
                      Finding Your Driver
                    </h2>
                    <p className="text-sm text-zinc-400 mt-1">
                      Waiting for {driverName} to accept your ride request...
                    </p>
                  </div>
                  <button
                    onClick={handleCancelRequest}
                    disabled={busy}
                    className="inline-flex items-center gap-2 rounded-2xl bg-zinc-950 border border-zinc-800 px-6 py-3 text-sm font-semibold text-red-400 hover:bg-red-500/10 transition cursor-pointer"
                  >
                    <XCircle className="h-4 w-4" />
                    Cancel Request
                  </button>
                </motion.div>
              )}

              {stage === "awaiting_payment" && (
                <motion.div
                  key="awaiting_payment"
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.94 }}
                  className="text-center space-y-4 py-8"
                >
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-400">
                    <CheckCircle2 className="h-8 w-8" />
                  </div>
                  <h2 className="text-2xl font-extrabold text-white">
                    Driver Accepted!
                  </h2>
                  <p className="text-sm text-zinc-400">
                    Preparing your payment options...
                  </p>
                </motion.div>
              )}

              {stage === "payment" && (
                <motion.div
                  key="payment"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  className="space-y-5"
                >
                  <div>
                    <h2 className="text-2xl font-extrabold text-white">
                      Choose Payment Method
                    </h2>
                    <p className="text-sm text-zinc-400 mt-1">
                      Complete confirmation within 5 minutes to lock your driver.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <button
                      onClick={handleCashConfirm}
                      disabled={busy}
                      className="rounded-2xl bg-zinc-950 border border-zinc-700 hover:border-white p-5 text-left space-y-3 transition cursor-pointer"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 text-white">
                        <Banknote className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-bold text-white">Cash on Drop</p>
                        <p className="text-xs text-zinc-400 mt-0.5">
                          Pay ₹{fare} directly to driver after ride
                        </p>
                      </div>
                      <span className="inline-block text-xs font-bold text-emerald-400">
                        Confirm Cash Ride &rarr;
                      </span>
                    </button>

                    <button
                      onClick={handleOnlinePayment}
                      disabled={busy}
                      className="rounded-2xl bg-white text-zinc-950 hover:bg-zinc-200 p-5 text-left space-y-3 transition cursor-pointer"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-950 text-white">
                        <CreditCard className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-bold">Pay Online (Razorpay)</p>
                        <p className="text-xs text-zinc-600 mt-0.5">
                          UPI, Cards, Netbanking & Wallets
                        </p>
                      </div>
                      <span className="inline-block text-xs font-bold">
                        Proceed to Payment &rarr;
                      </span>
                    </button>
                  </div>
                </motion.div>
              )}

              {stage === "confirmed" && (
                <motion.div
                  key="confirmed"
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="text-center space-y-5 py-6"
                >
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 text-zinc-950">
                    <CheckCircle2 className="h-9 w-9" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-extrabold text-white">
                      Booking Confirmed!
                    </h2>
                    <p className="text-sm text-zinc-400 mt-1">
                      {driverName} is on the way to your pickup location.
                    </p>
                  </div>
                  <button
                    onClick={() => router.push(`/user/ride/${bookingId}`)}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-8 py-4 text-sm font-bold text-zinc-950 hover:bg-zinc-200 transition cursor-pointer"
                  >
                    Track Your Ride
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-white" />
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
