"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import axios from "axios";
import {
  Bike,
  Car,
  Bus,
  Truck,
  Package,
  ArrowRight,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import Nav from "@/components/Nav";
import { useGetMe } from "@/hooks/useGetMe";

const VEHICLE_TYPES = [
  { id: "bike", label: "Bike", icon: Bike, desc: "2-Wheeler" },
  { id: "auto", label: "Auto", icon: Bus, desc: "3-Wheeler" },
  { id: "car", label: "Car", icon: Car, desc: "Sedan / SUV" },
  { id: "loading", label: "Loading", icon: Package, desc: "Mini Pickup" },
  { id: "truck", label: "Truck", icon: Truck, desc: "Heavy Cargo" },
];

export default function OnboardingVehiclePage() {
  const router = useRouter();
  const { update } = useSession();
  const fetchMe = useGetMe();

  const [type, setType] = useState("car");
  const [number, setNumber] = useState("");
  const [vehicleModel, setVehicleModel] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadExisting = async () => {
      try {
        const { data } = await axios.get("/api/partner/status");
        if (data?.vehicle) {
          setType(data.vehicle.type || "car");
          setNumber(data.vehicle.number || "");
          setVehicleModel(data.vehicle.vehicleModel || "");
        }
      } catch {
        // ignore
      }
    };
    loadExisting();
  }, []);

  const handleNumberChange = (val: string) => {
    setNumber(val.replace(/[^A-Za-z0-9]/g, "").toUpperCase());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await axios.post("/api/partner/onboarding/vehicle", {
        type,
        number,
        vehicleModel,
      });
      await update({ role: "partner" });
      await fetchMe();
      router.push("/partner/onboarding/documents");
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || "Failed to save vehicle details");
      } else {
        setError("Failed to save vehicle details");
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
              Step 1 of 8 &bull; Vehicle Registration
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              Register Your Vehicle
            </h1>
            <p className="text-sm text-zinc-400 mt-1">
              Select your vehicle category and enter registration details.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-3">
                Vehicle Type
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {VEHICLE_TYPES.map((vt) => {
                  const Icon = vt.icon;
                  const active = type === vt.id;
                  return (
                    <button
                      key={vt.id}
                      type="button"
                      onClick={() => setType(vt.id)}
                      className={`relative rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                        active
                          ? "bg-white text-zinc-950 border-white"
                          : "bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-700"
                      }`}
                    >
                      {active && (
                        <CheckCircle2 className="absolute right-2.5 top-2.5 h-3.5 w-3.5" />
                      )}
                      <Icon className="h-5 w-5 mb-2" />
                      <p className="text-sm font-bold">{vt.label}</p>
                      <p
                        className={`text-[11px] ${
                          active ? "text-zinc-600" : "text-zinc-500"
                        }`}
                      >
                        {vt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Vehicle Registration Number
              </label>
              <input
                type="text"
                required
                value={number}
                onChange={(e) => handleNumberChange(e.target.value)}
                placeholder="e.g. MH12AB1234"
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-4 py-3 text-sm font-mono uppercase text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Vehicle Model & Make
              </label>
              <input
                type="text"
                required
                value={vehicleModel}
                onChange={(e) => setVehicleModel(e.target.value)}
                placeholder="e.g. Swift Dzire / Honda Activa / Tata Ace"
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-4 py-3 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-sm font-bold text-zinc-950 hover:bg-zinc-200 disabled:opacity-60 transition cursor-pointer"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  Save & Continue to Documents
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
