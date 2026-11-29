"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useSelector, useDispatch } from "react-redux";
import { AnimatePresence, motion } from "motion/react";
import axios from "axios";
import {
  Car,
  ChevronDown,
  LogOut,
  Menu,
  X,
  ClipboardList,
  Navigation,
  Bell,
  Home,
  Briefcase,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import type { RootState } from "@/redux/store";
import { clearUser } from "@/redux/userSlice";
import { getSocket } from "@/lib/socket";
import AuthModal from "./AuthModal";

interface NavProps {
  onOpenAuth?: () => void;
}

export default function Nav({ onOpenAuth }: NavProps) {
  const user = useSelector((state: RootState) => state.user.user);
  const dispatch = useDispatch();
  const pathname = usePathname();

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    if (user?.role !== "partner") return;

    const loadPending = async () => {
      try {
        const { data } = await axios.get("/api/partner/requests");
        setPendingCount(Array.isArray(data.requests) ? data.requests.length : 0);
      } catch {
        // ignore if onboarding not complete
      }
    };

    loadPending();

    const socket = getSocket();
    const handleNewBooking = () => {
      setPendingCount((c) => c + 1);
    };
    const handleCancelBooking = () => {
      setPendingCount((c) => Math.max(0, c - 1));
    };

    socket.on("new-booking", handleNewBooking);
    socket.on("cancel-booking", handleCancelBooking);

    return () => {
      socket.off("new-booking", handleNewBooking);
      socket.off("cancel-booking", handleCancelBooking);
    };
  }, [user?.role, pathname]);

  const handleLogout = async () => {
    setDropdownOpen(false);
    setMobileSheetOpen(false);
    dispatch(clearUser());
    await signOut({ callbackUrl: "/" });
  };

  const triggerLogin = () => {
    if (onOpenAuth) {
      onOpenAuth();
    } else {
      setAuthModalOpen(true);
    }
  };

  const partnerLinks = [
    { href: "/", label: "Home", icon: Home },
    {
      href: "/partner/pending-requests",
      label: "Pending Requests",
      icon: Bell,
      badge: pendingCount,
    },
    { href: "/partner/bookings", label: "Bookings", icon: ClipboardList },
    { href: "/partner/active-ride", label: "Active Ride", icon: Navigation },
  ];

  return (
    <>
      <header className="fixed top-4 left-0 right-0 z-40 px-4">
        <nav className="mx-auto max-w-6xl rounded-full bg-zinc-950/85 backdrop-blur-xl border border-zinc-800/90 px-4 sm:px-6 py-3 flex items-center justify-between shadow-2xl">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#d97757] text-[#171513] transition-transform group-hover:scale-105 shadow-md shadow-[#d97757]/20">
              <Car className="h-5 w-5" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-[#f6f1e8]">
              Move<span className="text-[#d97757]">xa</span>
            </span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-2">
            {user?.role === "partner" &&
              partnerLinks.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${
                      active
                        ? "bg-white text-zinc-950"
                        : "text-zinc-300 hover:bg-zinc-900 hover:text-white"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                    {typeof item.badge === "number" && item.badge > 0 && (
                      <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1.5 text-[11px] font-bold text-zinc-950">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}

            {user?.role === "admin" && (
              <Link
                href="/"
                className="flex items-center gap-2 rounded-full bg-zinc-900 border border-zinc-800 px-4 py-2 text-sm font-medium text-white"
              >
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Admin Console
              </Link>
            )}

            {user?.role === "user" && (
              <>
                <Link
                  href="/user/book"
                  className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                    pathname === "/user/book"
                      ? "bg-white text-zinc-950"
                      : "text-zinc-300 hover:bg-zinc-900 hover:text-white"
                  }`}
                >
                  Book Ride
                </Link>
                <Link
                  href="/user/bookings"
                  className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                    pathname === "/user/bookings"
                      ? "bg-white text-zinc-950"
                      : "text-zinc-300 hover:bg-zinc-900 hover:text-white"
                  }`}
                >
                  My Bookings
                </Link>
              </>
            )}
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            {!user ? (
              <button
                onClick={triggerLogin}
                className="rounded-full bg-[#d97757] px-5 py-2 text-sm font-semibold text-[#171513] hover:bg-[#e48668] transition cursor-pointer shadow-md shadow-[#d97757]/20"
              >
                Login
              </button>
            ) : (
              <>
                {/* Desktop profile dropdown */}
                <div className="relative hidden md:block">
                  <button
                    onClick={() => setDropdownOpen((o) => !o)}
                    className="flex items-center gap-2 rounded-full bg-zinc-900 border border-zinc-800 pl-2 pr-3.5 py-1.5 text-sm font-medium text-white hover:border-zinc-700 transition cursor-pointer"
                  >
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-zinc-950 text-xs font-bold uppercase">
                      {user.name?.[0] || "U"}
                    </div>
                    <span className="max-w-[120px] truncate">{user.name}</span>
                    <ChevronDown className="h-4 w-4 text-zinc-400" />
                  </button>

                  <AnimatePresence>
                    {dropdownOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.96 }}
                        className="absolute right-0 mt-2 w-60 rounded-2xl bg-zinc-950 border border-zinc-800 p-2 shadow-2xl"
                      >
                        <div className="px-3 py-2 border-b border-zinc-800/80 mb-1">
                          <p className="text-sm font-semibold text-white truncate">
                            {user.name}
                          </p>
                          <p className="text-xs text-zinc-400 truncate">
                            {user.email}
                          </p>
                          <span className="mt-1.5 inline-block rounded-full bg-zinc-900 border border-zinc-800 px-2 py-0.5 text-[10px] uppercase tracking-wider text-zinc-300">
                            {user.role}
                          </span>
                        </div>

                        {user.role === "user" && (
                          <>
                            <Link
                              href="/user/bookings"
                              onClick={() => setDropdownOpen(false)}
                              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-900 hover:text-white transition"
                            >
                              <ClipboardList className="h-4 w-4" />
                              Bookings
                            </Link>
                            <Link
                              href="/partner/onboarding/vehicle"
                              onClick={() => setDropdownOpen(false)}
                              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-900 hover:text-white transition"
                            >
                              <Briefcase className="h-4 w-4" />
                              Become a Partner
                            </Link>
                          </>
                        )}

                        <button
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-red-400 hover:bg-red-500/10 transition cursor-pointer"
                        >
                          <LogOut className="h-4 w-4" />
                          Logout
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Mobile drawer trigger */}
                <button
                  onClick={() => setMobileSheetOpen(true)}
                  aria-label="Open menu"
                  className="md:hidden relative flex items-center justify-center h-9 w-9 rounded-full bg-zinc-900 border border-zinc-800 text-white"
                >
                  <Menu className="h-5 w-5" />
                  {user.role === "partner" && pendingCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-bold text-zinc-950">
                      {pendingCount}
                    </span>
                  )}
                </button>
              </>
            )}
          </div>
        </nav>
      </header>

      {/* Mobile Bottom-Sheet Drawer */}
      <AnimatePresence>
        {mobileSheetOpen && user && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileSheetOpen(false)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm md:hidden flex items-end"
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full rounded-t-3xl bg-zinc-950 border-t border-zinc-800 p-6 pb-8 space-y-4"
            >
              <div className="mx-auto h-1.5 w-12 rounded-full bg-zinc-800 mb-2" />
              <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-zinc-950 font-bold uppercase">
                    {user.name?.[0] || <UserIcon className="h-5 w-5" />}
                  </div>
                  <div>
                    <p className="font-semibold text-white">{user.name}</p>
                    <p className="text-xs text-zinc-400">{user.email}</p>
                  </div>
                </div>
                <button
                  onClick={() => setMobileSheetOpen(false)}
                  className="rounded-full p-2 text-zinc-400 hover:bg-zinc-900"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-1.5">
                {user.role === "partner" &&
                  partnerLinks.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileSheetOpen(false)}
                        className="flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-medium text-zinc-200 hover:bg-zinc-900"
                      >
                        <span className="flex items-center gap-3">
                          <Icon className="h-4 w-4" />
                          {item.label}
                        </span>
                        {typeof item.badge === "number" && item.badge > 0 && (
                          <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-xs font-bold text-zinc-950">
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    );
                  })}

                {user.role === "user" && (
                  <>
                    <Link
                      href="/user/book"
                      onClick={() => setMobileSheetOpen(false)}
                      className="flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-zinc-200 hover:bg-zinc-900"
                    >
                      <Car className="h-4 w-4" />
                      Book a Ride
                    </Link>
                    <Link
                      href="/user/bookings"
                      onClick={() => setMobileSheetOpen(false)}
                      className="flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-zinc-200 hover:bg-zinc-900"
                    >
                      <ClipboardList className="h-4 w-4" />
                      My Bookings
                    </Link>
                    <Link
                      href="/partner/onboarding/vehicle"
                      onClick={() => setMobileSheetOpen(false)}
                      className="flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-zinc-200 hover:bg-zinc-900"
                    >
                      <Briefcase className="h-4 w-4" />
                      Become a Partner
                    </Link>
                  </>
                )}

                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-red-400 hover:bg-red-500/10 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {!onOpenAuth && (
        <AuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
        />
      )}
    </>
  );
}
