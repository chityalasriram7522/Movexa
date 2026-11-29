"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import {
  Camera,
  IndianRupee,
  ArrowRight,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import Nav from "@/components/Nav";

export default function OnboardingPricingPage() {
  const router = useRouter();

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [baseFare, setBaseFare] = useState("40");
  const [pricePerKm, setPricePerKm] = useState("15");
  const [waitingCharge, setWaitingCharge] = useState("2");
  const [rejectionReason, setRejectionReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await axios.get("/api/partner/status");
        if (data?.vehicle) {
          if (data.vehicle.imageUrl) setPreviewUrl(data.vehicle.imageUrl);
          if (data.vehicle.baseFare) setBaseFare(String(data.vehicle.baseFare));
          if (data.vehicle.pricePerKm)
            setPricePerKm(String(data.vehicle.pricePerKm));
          if (data.vehicle.waitingCharge !== undefined) {
            setWaitingCharge(String(data.vehicle.waitingCharge));
          }
          if (
            data.vehicle.status === "rejected" &&
            data.vehicle.rejectionReason
          ) {
            setRejectionReason(data.vehicle.rejectionReason);
          }
        }
      } catch {
        // ignore
      }
    };
    load();
  }, []);

  const handleFileChange = (file: File | null) => {
    setImageFile(file);
    if (file) {
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!imageFile && !previewUrl) {
      setError("Please upload a clear photo of your vehicle.");
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      if (imageFile) formData.append("image", imageFile);
      formData.append("baseFare", baseFare);
      formData.append("pricePerKm", pricePerKm);
      formData.append("waitingCharge", waitingCharge);

      await axios.post("/api/partner/onboarding/pricing", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      router.push("/");
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || "Failed to save pricing");
      } else {
        setError("Failed to save pricing");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-50 pb-16">
      <Nav />

      <main className="mx-auto max-w-2xl px-4 pt-28">
        <div className="rounded-3xl bg-zinc-900 border border-zinc-800 p-6 sm:p-8 space-y-6">
          <div>
            <span className="inline-block rounded-full bg-zinc-950 border border-zinc-800 px-3 py-1 text-xs font-semibold text-zinc-300 mb-3">
              Step 6 of 8 &bull; Vehicle Photo & Pricing
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              Set Your Fares & Vehicle Photo
            </h1>
            <p className="text-sm text-zinc-400 mt-1">
              Upload a clean vehicle image and configure your rates. Admin will
              approve this before you go live.
            </p>
          </div>

          {rejectionReason && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200">
              <AlertCircle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Vehicle review rejected</p>
                <p className="text-xs mt-0.5">{rejectionReason}</p>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <label className="block rounded-2xl bg-zinc-950 border border-dashed border-zinc-700 hover:border-white p-5 transition cursor-pointer">
              {previewUrl ? (
                <div className="space-y-3">
                  <img
                    src={previewUrl}
                    alt="Vehicle preview"
                    className="h-48 w-full rounded-xl object-cover"
                  />
                  <div className="flex items-center justify-center gap-2 text-xs text-emerald-400 font-semibold">
                    <CheckCircle2 className="h-4 w-4" />
                    Photo selected (click to change)
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <Camera className="h-9 w-9 text-zinc-400 mb-2" />
                  <p className="text-sm font-semibold text-white">
                    Upload Vehicle Photo
                  </p>
                  <p className="text-xs text-zinc-500 mt-1">
                    Front/side angle showing number plate clearly
                  </p>
                </div>
              )}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Base Fare (₹)
                </label>
                <div className="relative">
                  <IndianRupee className="absolute left-3 top-3.5 h-4 w-4 text-zinc-500" />
                  <input
                    type="number"
                    min="1"
                    required
                    value={baseFare}
                    onChange={(e) => setBaseFare(e.target.value)}
                    className="w-full rounded-xl bg-zinc-950 border border-zinc-800 pl-9 pr-3 py-3 text-sm text-white focus:outline-none focus:border-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Price Per Km (₹)
                </label>
                <div className="relative">
                  <IndianRupee className="absolute left-3 top-3.5 h-4 w-4 text-zinc-500" />
                  <input
                    type="number"
                    min="1"
                    required
                    value={pricePerKm}
                    onChange={(e) => setPricePerKm(e.target.value)}
                    className="w-full rounded-xl bg-zinc-950 border border-zinc-800 pl-9 pr-3 py-3 text-sm text-white focus:outline-none focus:border-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Waiting / min (₹)
                </label>
                <div className="relative">
                  <IndianRupee className="absolute left-3 top-3.5 h-4 w-4 text-zinc-500" />
                  <input
                    type="number"
                    min="0"
                    required
                    value={waitingCharge}
                    onChange={(e) => setWaitingCharge(e.target.value)}
                    className="w-full rounded-xl bg-zinc-950 border border-zinc-800 pl-9 pr-3 py-3 text-sm text-white focus:outline-none focus:border-white"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-sm font-bold text-zinc-950 hover:bg-zinc-200 disabled:opacity-60 transition cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  Submit for Final Approval
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
