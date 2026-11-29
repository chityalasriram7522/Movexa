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
    <div className="min-h-screen bg-zinc-950 text-zinc-50 pb-16">
      <Nav />

      <main className="mx-auto max-w-2xl px-4 pt-28">
        <div className="rounded-3xl bg-zinc-900 border border-zinc-800 p-6 sm:p-8 space-y-6">
          <div>
            <span className="inline-block rounded-full bg-zinc-950 border border-zinc-800 px-3 py-1 text-xs font-semibold text-zinc-300 mb-3">
              Step 2 of 8 &bull; Document Verification
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              Upload Partner Documents
            </h1>
            <p className="text-sm text-zinc-400 mt-1">
              Upload clear photos or PDFs of your Aadhaar, Driving License, and
              Vehicle RC.
            </p>
          </div>

          {existing?.status === "rejected" && existing.rejectionReason && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200">
              <AlertCircle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Previous submission rejected</p>
                <p className="text-xs mt-0.5">{existing.rejectionReason}</p>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {fields.map((field) => (
              <label
                key={field.label}
                className="block rounded-2xl bg-zinc-950 border border-dashed border-zinc-700 hover:border-white p-5 transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 text-white">
                      {field.file || field.existingUrl ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                      ) : (
                        <FileUp className="h-5 w-5" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {field.label}
                      </p>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        {field.file
                          ? field.file.name
                          : field.existingUrl
                            ? "Already uploaded (click to replace)"
                            : "PNG, JPG, WEBP or PDF"}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-zinc-900 border border-zinc-800 px-3 py-1 text-xs font-medium text-zinc-300">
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
              className="w-full flex items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-sm font-bold text-zinc-950 hover:bg-zinc-200 disabled:opacity-60 transition cursor-pointer mt-2"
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
