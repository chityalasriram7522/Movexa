"use client";

import React, { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { signIn } from "next-auth/react";
import axios from "axios";
import {
  X,
  Mail,
  Lock,
  User as UserIcon,
  ArrowRight,
  Loader2,
  CheckCircle2,
  KeyRound,
} from "lucide-react";
import { useGetMe } from "@/hooks/useGetMe";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

type AuthMode = "login" | "signup" | "otp";

export default function AuthModal({
  isOpen,
  onClose,
  onSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const fetchMe = useGetMe();

  const resetMessages = () => {
    setError("");
    setNotice("");
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setLoading(true);
    try {
      const res = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (res?.error) {
        setError(res.error || "Invalid credentials");
      } else {
        await fetchMe();
        onSuccess?.();
        onClose();
      }
    } catch {
      setError("Failed to sign in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setLoading(true);
    try {
      await axios.post("/api/auth/register", { name, email, password });
      setNotice("We sent a 6-digit verification code to your email.");
      setMode("otp");
      setOtpDigits(["", "", "", "", "", ""]);
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || "Signup failed");
      } else {
        setError("Signup failed");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    const digit = value.replace(/\D/g, "").slice(-1);
    const updated = [...otpDigits];
    updated[index] = digit;
    setOtpDigits(updated);

    if (digit && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);
    if (pasted.length === 6) {
      setOtpDigits(pasted.split(""));
      otpRefs.current[5]?.focus();
      e.preventDefault();
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    const otp = otpDigits.join("");
    if (otp.length !== 6) {
      setError("Please enter all 6 digits");
      return;
    }

    setLoading(true);
    try {
      await axios.post("/api/auth/verify-otp", { email, otp });
      setNotice("Email verified! You can now sign in.");
      setMode("login");
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || "Invalid OTP");
      } else {
        setError("Failed to verify OTP");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    resetMessages();
    setLoading(true);
    try {
      await axios.post("/api/auth/resend-otp", { email });
      setNotice("A new 6-digit code was sent to your email.");
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || "Could not resend OTP");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#262b29]/45 backdrop-blur-md p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: "spring", damping: 25, stiffness: 320 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-3xl clay-card p-6 sm:p-8 text-[#262b29]"
          >
            <button
              onClick={onClose}
              aria-label="Close modal"
              className="absolute right-5 top-5 rounded-full p-2 clay-pill text-[#4a514e] hover:text-[#262b29] transition cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mb-6">
              <div className="inline-flex items-center gap-2 rounded-full clay-pale-sage px-3 py-1 text-xs font-bold tracking-wide mb-3">
                Movexa Account
              </div>
              <h2 className="text-2xl font-extrabold tracking-tight text-[#262b29]">
                {mode === "login" && "Welcome back"}
                {mode === "signup" && "Create your account"}
                {mode === "otp" && "Verify your email"}
              </h2>
              <p className="text-sm text-[#555b57] mt-1">
                {mode === "login" &&
                  "Sign in to book rides or manage your partner fleet."}
                {mode === "signup" &&
                  "Join Movexa in seconds with email OTP verification."}
                {mode === "otp" && `Enter the 6-digit code sent to ${email}`}
              </p>
            </div>

            {error && (
              <div className="mb-4 rounded-2xl border border-[#c4685e]/40 bg-[#eed8d5] px-4 py-3 text-sm font-medium text-[#8a3f37]">
                {error}
              </div>
            )}

            {notice && (
              <div className="mb-4 flex items-center gap-2 rounded-2xl border border-[#7e978b]/40 bg-[#d7e2da] px-4 py-3 text-sm font-medium text-[#3b5748]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{notice}</span>
              </div>
            )}

            {mode !== "otp" && (
              <>
                <button
                  type="button"
                  onClick={() => signIn("google")}
                  className="w-full flex items-center justify-center gap-3 rounded-2xl clay-pill font-bold py-3 px-4 text-[#262b29] hover:scale-[1.01] transition cursor-pointer"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  Continue with Google
                </button>

                <div className="my-5 flex items-center gap-3">
                  <div className="h-px flex-1 bg-[#c3c0b7]" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#666c68]">
                    or
                  </span>
                  <div className="h-px flex-1 bg-[#c3c0b7]" />
                </div>
              </>
            )}

            {mode === "login" && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#4a514e] mb-1.5">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-[#666c68]" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-2xl clay-well clay-focus pl-10 pr-4 py-3 text-sm text-[#262b29] placeholder:text-[#7c827e] transition"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#4a514e] mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-[#666c68]" />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-2xl clay-well clay-focus pl-10 pr-4 py-3 text-sm text-[#262b29] placeholder:text-[#7c827e] transition"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl clay-sage font-bold py-3.5 disabled:opacity-60 transition cursor-pointer"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      Sign In
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            )}

            {mode === "signup" && (
              <form onSubmit={handleSignup} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#4a514e] mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <UserIcon className="absolute left-3.5 top-3.5 h-4 w-4 text-[#666c68]" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Aarav Sharma"
                      className="w-full rounded-2xl clay-well clay-focus pl-10 pr-4 py-3 text-sm text-[#262b29] placeholder:text-[#7c827e] transition"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#4a514e] mb-1.5">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-[#666c68]" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-2xl clay-well clay-focus pl-10 pr-4 py-3 text-sm text-[#262b29] placeholder:text-[#7c827e] transition"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#4a514e] mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-[#666c68]" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full rounded-2xl clay-well clay-focus pl-10 pr-4 py-3 text-sm text-[#262b29] placeholder:text-[#7c827e] transition"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl clay-sage font-bold py-3.5 disabled:opacity-60 transition cursor-pointer"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      Send Verification OTP
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            )}

            {mode === "otp" && (
              <form onSubmit={handleVerifyOtp} className="space-y-5">
                <div className="flex items-center justify-center gap-2 sm:gap-3">
                  {otpDigits.map((digit, index) => (
                    <input
                      key={index}
                      ref={(el) => {
                        otpRefs.current[index] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleOtpChange(index, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(index, e)}
                      onPaste={handleOtpPaste}
                      className="h-12 w-11 sm:h-14 sm:w-12 rounded-2xl clay-well clay-focus text-center text-xl font-extrabold text-[#262b29] transition"
                    />
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl clay-sage font-bold py-3.5 disabled:opacity-60 transition cursor-pointer"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <KeyRound className="h-4 w-4" />
                      Verify & Continue
                    </>
                  )}
                </button>

                <div className="flex items-center justify-between text-xs text-[#555b57]">
                  <button
                    type="button"
                    onClick={() => {
                      resetMessages();
                      setMode("signup");
                    }}
                    className="hover:text-[#262b29] font-medium transition cursor-pointer"
                  >
                    Change email
                  </button>
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={loading}
                    className="font-bold text-[#5c7c6d] hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    Resend OTP
                  </button>
                </div>
              </form>
            )}

            {mode !== "otp" && (
              <div className="mt-6 text-center text-sm text-[#555b57]">
                {mode === "login" ? (
                  <>
                    New to Movexa?{" "}
                    <button
                      type="button"
                      onClick={() => {
                        resetMessages();
                        setMode("signup");
                      }}
                      className="font-bold text-[#5c7c6d] hover:underline cursor-pointer"
                    >
                      Create an account
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{" "}
                    <button
                      type="button"
                      onClick={() => {
                        resetMessages();
                        setMode("login");
                      }}
                      className="font-bold text-[#5c7c6d] hover:underline cursor-pointer"
                    >
                      Sign in
                    </button>
                  </>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
