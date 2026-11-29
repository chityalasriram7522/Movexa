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
    <div className="min-h-screen bg-[#d2d0ca] text-[#262b29] pb-16">
      <Nav />

      <main className="mx-auto max-w-2xl px-4 pt-28">
        <div className="rounded-3xl clay-card p-6 sm:p-8 space-y-6">
          <div>
            <span className="inline-block rounded-full clay-pale-sage px-3.5 py-1 text-xs font-bold mb-3">
              Step 6 of 8 &bull; Vehicle Photo & Pricing
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#262b29]">
              Set Your Fares & Vehicle Photo
            </h1>
            <p className="text-sm text-[#555b57] mt-1">
              Upload a clean vehicle image and configure your rates. Admin will
              approve this before you go live.
            </p>
          </div>

          {rejectionReason && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-[#d6b6b0] bg-[#eed8d5] p-4 text-sm text-[#8a3f37]">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Vehicle review rejected</p>
                <p className="text-xs mt-0.5">{rejectionReason}</p>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-2xl border border-[#c4685e]/40 bg-[#eed8d5] px-4 py-3 text-sm font-medium text-[#8a3f37]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <label className="block rounded-2xl clay-well border-dashed border-2 border-[#adaaa0] hover:border-[#7e978b] p-5 transition cursor-pointer">
              {previewUrl ? (
                <div className="space-y-3">
                  <img
                    src={previewUrl}
                    alt="Vehicle preview"
                    className="h-48 w-full rounded-xl object-cover"
                  />
                  <div className="flex items-center justify-center gap-2 text-xs text-[#5c7c6d] font-bold">
                    <CheckCircle2 className="h-4 w-4" />
                    Photo selected (click to change)
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <Camera className="h-9 w-9 text-[#5c7c6d] mb-2" />
                  <p className="text-sm font-bold text-[#262b29]">
                    Upload Vehicle Photo
                  </p>
                  <p className="text-xs text-[#555b57] mt-1">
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
                <label className="block text-xs font-bold text-[#4a514e] mb-1.5">
                  Base Fare (₹)
                </label>
                <div className="relative">
                  <IndianRupee className="absolute left-3 top-3.5 h-4 w-4 text-[#666c68]" />
                  <input
                    type="number"
                    min="1"
                    required
                    value={baseFare}
                    onChange={(e) => setBaseFare(e.target.value)}
                    className="w-full rounded-2xl clay-well clay-focus pl-9 pr-3 py-3 text-sm text-[#262b29]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4a514e] mb-1.5">
                  Price Per Km (₹)
                </label>
                <div className="relative">
                  <IndianRupee className="absolute left-3 top-3.5 h-4 w-4 text-[#666c68]" />
                  <input
                    type="number"
                    min="1"
                    required
                    value={pricePerKm}
                    onChange={(e) => setPricePerKm(e.target.value)}
                    className="w-full rounded-2xl clay-well clay-focus pl-9 pr-3 py-3 text-sm text-[#262b29]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4a514e] mb-1.5">
                  Waiting / min (₹)
                </label>
                <div className="relative">
                  <IndianRupee className="absolute left-3 top-3.5 h-4 w-4 text-[#666c68]" />
                  <input
                    type="number"
                    min="0"
                    required
                    value={waitingCharge}
                    onChange={(e) => setWaitingCharge(e.target.value)}
                    className="w-full rounded-2xl clay-well clay-focus pl-9 pr-3 py-3 text-sm text-[#262b29]"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-2xl clay-sage py-3.5 text-sm font-bold disabled:opacity-60 transition cursor-pointer"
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
