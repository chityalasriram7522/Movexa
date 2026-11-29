"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import {
  FileUp,
  CheckCircle2,
  ArrowRight,
  Loader2,
  AlertCircle,
} from "lucide-react";
import Nav from "@/components/Nav";

export default function OnboardingDocumentsPage() {
  const router = useRouter();
  const [aadhar, setAadhar] = useState<File | null>(null);
  const [license, setLicense] = useState<File | null>(null);
  const [rc, setRc] = useState<File | null>(null);
  const [existing, setExisting] = useState<{
    aadharUrl?: string;
    licenseUrl?: string;
    rcUrl?: string;
    status?: string;
    rejectionReason?: string;
  } | null>(null);
  const [stepNum, setStepNum] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await axios.get("/api/partner/status");
        if (data?.docs) setExisting(data.docs);
        if (data?.user?.partnerOnboardingSteps) {
          setStepNum(data.user.partnerOnboardingSteps);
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

    if (!existing && (!aadhar || !license || !rc)) {
      setError("Please upload all three required documents.");
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      if (aadhar) formData.append("aadhar", aadhar);
      if (license) formData.append("license", license);
      if (rc) formData.append("rc", rc);

      await axios.post("/api/partner/onboarding/documents", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      if (stepNum >= 3) {
        router.push("/");
      } else {
        router.push("/partner/onboarding/bank");
      }
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || "Failed to upload documents");
      } else {
        setError("Failed to upload documents");
      }
    } finally {
      setLoading(false);
    }
  };

  const fields = [
    {
      label: "Aadhaar / Government ID Proof",
      file: aadhar,
      existingUrl: existing?.aadharUrl,
      onChange: (f: File | null) => setAadhar(f),
    },
    {
      label: "Valid Driving License",
      file: license,
      existingUrl: existing?.licenseUrl,
      onChange: (f: File | null) => setLicense(f),
    },
    {
      label: "Vehicle RC (Registration Certificate)",
      file: rc,
      existingUrl: existing?.rcUrl,
      onChange: (f: File | null) => setRc(f),
    },
  ];

  return (
    <div className="min-h-screen bg-[#d2d0ca] text-[#262b29] pb-16">
      <Nav />

      <main className="mx-auto max-w-2xl px-4 pt-28">
        <div className="rounded-3xl clay-card p-6 sm:p-8 space-y-6">
          <div>
            <span className="inline-block rounded-full clay-pale-sage px-3.5 py-1 text-xs font-bold mb-3">
              Step 2 of 8 &bull; Document Verification
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#262b29]">
              Upload Partner Documents
            </h1>
            <p className="text-sm text-[#555b57] mt-1">
              Upload clear photos or PDFs of your Aadhaar, Driving License, and
              Vehicle RC.
            </p>
          </div>

          {existing?.status === "rejected" && existing.rejectionReason && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-[#d6b6b0] bg-[#eed8d5] p-4 text-sm text-[#8a3f37]">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Previous submission rejected</p>
                <p className="text-xs mt-0.5">{existing.rejectionReason}</p>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-2xl border border-[#c4685e]/40 bg-[#eed8d5] px-4 py-3 text-sm font-medium text-[#8a3f37]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {fields.map((field) => (
              <label
                key={field.label}
                className="block rounded-2xl clay-well border-dashed border-2 border-[#adaaa0] hover:border-[#7e978b] p-5 transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl clay-pill">
                      {field.file || field.existingUrl ? (
                        <CheckCircle2 className="h-5 w-5 text-[#5c7c6d]" />
                      ) : (
                        <FileUp className="h-5 w-5 text-[#555b57]" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#262b29]">
                        {field.label}
                      </p>
                      <p className="text-xs text-[#555b57] mt-0.5">
                        {field.file
                          ? field.file.name
                          : field.existingUrl
                            ? "Already uploaded (click to replace)"
                            : "PNG, JPG, WEBP or PDF"}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full clay-pill px-3 py-1 text-xs font-bold text-[#262b29]">
                    Choose File
                  </span>
                </div>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) =>
                    field.onChange(e.target.files?.[0] || null)
                  }
                />
              </label>
            ))}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-2xl clay-sage py-3.5 text-sm font-bold disabled:opacity-60 transition cursor-pointer mt-2"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Uploading to Cloud...
                </>
              ) : (
                <>
                  {stepNum >= 3
                    ? "Re-submit Documents"
                    : "Continue to Bank & Payout"}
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
