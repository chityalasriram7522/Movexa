"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { Landmark, Phone, ArrowRight, Loader2 } from "lucide-react";
import Nav from "@/components/Nav";
import { useGetMe } from "@/hooks/useGetMe";

export default function OnboardingBankPage() {
  const router = useRouter();
  const fetchMe = useGetMe();

  const [accountHolder, setAccountHolder] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [ifsc, setIfsc] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [upi, setUpi] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await axios.get("/api/partner/status");
        if (data?.bank) {
          setAccountHolder(data.bank.accountHolder || "");
          setAccountNumber(data.bank.accountNumber || "");
          setIfsc(data.bank.ifsc || "");
          setUpi(data.bank.upi || "");
        }
        if (data?.user?.mobileNumber) {
          setMobileNumber(data.user.mobileNumber);
        }
      } catch {
        // ignore
      }
    };
    load();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await axios.post("/api/partner/onboarding/bank", {
        accountHolder,
        accountNumber,
        ifsc,
        mobileNumber,
        upi,
      });
      await fetchMe();
      router.push("/");
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || "Failed to save bank details");
      } else {
        setError("Failed to save bank details");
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
              Step 3 of 8 &bull; Bank & Payout Setup
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#262b29]">
              Payout & Contact Details
            </h1>
            <p className="text-sm text-[#555b57] mt-1">
              Add your bank account for weekly 90% ride settlements and your
              driver contact number.
            </p>
          </div>

          {error && (
            <div className="rounded-2xl border border-[#c4685e]/40 bg-[#eed8d5] px-4 py-3 text-sm font-medium text-[#8a3f37]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#4a514e] mb-1.5">
                10-Digit Mobile Number
              </label>
              <div className="relative">
                <Phone className="absolute left-3.5 top-3.5 h-4 w-4 text-[#666c68]" />
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={mobileNumber}
                  onChange={(e) =>
                    setMobileNumber(e.target.value.replace(/\D/g, "").slice(0, 10))
                  }
                  placeholder="9876543210"
                  className="w-full rounded-2xl clay-well clay-focus pl-10 pr-4 py-3 text-sm text-[#262b29] placeholder:text-[#7c827e]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#4a514e] mb-1.5">
                Account Holder Name
              </label>
              <div className="relative">
                <Landmark className="absolute left-3.5 top-3.5 h-4 w-4 text-[#666c68]" />
                <input
                  type="text"
                  required
                  value={accountHolder}
                  onChange={(e) => setAccountHolder(e.target.value)}
                  placeholder="Name as per bank passbook"
                  className="w-full rounded-2xl clay-well clay-focus pl-10 pr-4 py-3 text-sm text-[#262b29] placeholder:text-[#7c827e]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#4a514e] mb-1.5">
                  Account Number
                </label>
                <input
                  type="text"
                  required
                  value={accountNumber}
                  onChange={(e) =>
                    setAccountNumber(e.target.value.replace(/\D/g, ""))
                  }
                  placeholder="123456789012"
                  className="w-full rounded-2xl clay-well clay-focus px-4 py-3 text-sm font-mono text-[#262b29] placeholder:text-[#7c827e]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#4a514e] mb-1.5">
                  IFSC Code
                </label>
                <input
                  type="text"
                  required
                  maxLength={11}
                  value={ifsc}
                  onChange={(e) => setIfsc(e.target.value.toUpperCase())}
                  placeholder="HDFC0001234"
                  className="w-full rounded-2xl clay-well clay-focus px-4 py-3 text-sm font-mono uppercase text-[#262b29] placeholder:text-[#7c827e]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#4a514e] mb-1.5">
                UPI ID (Optional)
              </label>
              <input
                type="text"
                value={upi}
                onChange={(e) => setUpi(e.target.value)}
                placeholder="name@upi"
                className="w-full rounded-2xl clay-well clay-focus px-4 py-3 text-sm text-[#262b29] placeholder:text-[#7c827e]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-2xl clay-sage py-3.5 text-sm font-bold disabled:opacity-60 transition cursor-pointer mt-2"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  Submit for Admin Document Review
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
