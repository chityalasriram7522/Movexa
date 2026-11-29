"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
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
  Sun,
  Moon,
  RefreshCw,
} from "lucide-react";
import type { RootState } from "@/redux/store";
import { clearUser } from "@/redux/userSlice";
import { useGetMe } from "@/hooks/useGetMe";
import { getSocket } from "@/lib/socket";
import AuthModal from "./AuthModal";

interface NavProps {
  onOpenAuth?: () => void;
}

const subscribeTheme = (callback: () => void) => {
  if (typeof document === "undefined") return () => {};
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
};

const getThemeSnapshot = () =>
  typeof document !== "undefined" &&
  document.documentElement.getAttribute("data-theme") === "dark";

const getServerThemeSnapshot = () => false;

export default function Nav({ onOpenAuth }: NavProps) {
  const user = useSelector((state: RootState) => state.user.user);
  const dispatch = useDispatch();
  const pathname = usePathname();
  const router = useRouter();
  const { update } = useSession();
  const fetchMe = useGetMe();
  const [switchingRole, setSwitchingRole] = useState(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const isDark = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );

  const toggleTheme = () => {
    const next = !isDark;
    if (next) {
      document.documentElement.setAttribute("data-theme", "dark");
      localStorage.setItem("movexa-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
      localStorage.setItem("movexa-theme", "light");
    }
  };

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

  const handleSwitchRole = async (targetRole: "user" | "partner") => {
    setSwitchingRole(true);
    try {
      await axios.post("/api/user/switch-role", { role: targetRole });
      await update({ role: targetRole });
      await fetchMe();
      setDropdownOpen(false);
      setMobileSheetOpen(false);
      router.push("/");
      router.refresh();
    } catch {
      // ignore if vehicle not registered yet
    } finally {
      setSwitchingRole(false);
    }
  };

  const partnerLinks = [
    { href: "/", label: "Dashboard", icon: Home },
    {
      href: "/partner/pending-requests",
      label: "Pending Requests",
      icon: Bell,
      badge: pendingCount,
    },
    { href: "/partner/bookings", label: "Bookings", icon: ClipboardList },
    { href: "/partner/active-ride", label: "Active Ride", icon: Navigation },
  ];

  const isBookingView = pathname.startsWith("/user");

  const logoHref =
    user?.role === "partner" || user?.role === "admin" ? "/?view=home" : "/";

  return (
    <>
      <header className="fixed top-4 left-0 right-0 z-40 px-3 sm:px-4 pointer-events-none">
        <nav className="mx-auto max-w-6xl rounded-full clay-card px-3 sm:px-5 py-2 flex items-center justify-between gap-2 shadow-xl pointer-events-auto">
          <Link href={logoHref} className="flex items-center gap-2 group shrink-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-full clay-sage transition-transform group-hover:scale-105">
              <Car className="h-5 w-5" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-[#262b29] hidden sm:inline">
              Move<span className="text-[#5c7c6d]">xa</span>
            </span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-1.5 shrink-0 overflow-x-auto no-scrollbar">
            {user?.role === "partner" && isBookingView && (
              <>
                <Link
                  href="/?view=home"
                  className="rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-[#4a514e] hover:bg-[#e1dfd7] hover:text-[#262b29] transition whitespace-nowrap shrink-0"
                >
                  Home
                </Link>
                <Link
                  href="/user/book"
                  className={`rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition whitespace-nowrap shrink-0 ${
                    pathname === "/user/book"
                      ? "clay-sage"
                      : "text-[#4a514e] hover:bg-[#e1dfd7] hover:text-[#262b29]"
                  }`}
                >
                  Book Ride
                </Link>
                <Link
                  href="/user/bookings"
                  className={`rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition whitespace-nowrap shrink-0 ${
                    pathname === "/user/bookings"
                      ? "clay-sage"
                      : "text-[#4a514e] hover:bg-[#e1dfd7] hover:text-[#262b29]"
                  }`}
                >
                  My Bookings
                </Link>
                <Link
                  href="/"
                  className="rounded-full clay-pale-sage px-3.5 py-1.5 text-xs font-bold transition whitespace-nowrap shrink-0 hidden lg:inline-flex"
                >
                  Partner Dashboard
                </Link>
              </>
            )}

            {user?.role === "partner" &&
              !isBookingView &&
              partnerLinks.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition whitespace-nowrap shrink-0 ${
                      active
                        ? "clay-sage"
                        : "text-[#4a514e] hover:bg-[#e1dfd7] hover:text-[#262b29]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                    {typeof item.badge === "number" && item.badge > 0 && (
                      <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full clay-lavender px-1.5 text-[11px] font-bold">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}

            {user?.role === "admin" && (
              <Link
                href="/"
                className="flex items-center gap-2 rounded-full clay-slate px-3.5 py-1.5 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="h-4 w-4" />
                Admin Console
              </Link>
            )}

            {user?.role === "user" && (
              <>
                <Link
                  href="/user/book"
                  className={`rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition whitespace-nowrap shrink-0 ${
                    pathname === "/user/book"
                      ? "clay-sage"
                      : "text-[#4a514e] hover:bg-[#e1dfd7] hover:text-[#262b29]"
                  }`}
                >
                  Book Ride
                </Link>
                <Link
                  href="/user/bookings"
                  className={`rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition whitespace-nowrap shrink-0 ${
                    pathname === "/user/bookings"
                      ? "clay-sage"
                      : "text-[#4a514e] hover:bg-[#e1dfd7] hover:text-[#262b29]"
                  }`}
                >
                  My Bookings
                </Link>
              </>
            )}
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            {/* Tactile Light / Dark Hardware Switch */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? "Switch to Light Theme" : "Switch to Dark Theme"}
              title={isDark ? "Light Tactile Theme" : "Dark Hardware Theme"}
              className="relative flex h-9 w-16 items-center rounded-full clay-well p-1 transition cursor-pointer"
            >
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full transition-transform duration-300 ${
                  isDark
                    ? "translate-x-7 clay-sage"
                    : "translate-x-0 clay-pill text-[#5c7c6d]"
                }`}
              >
                {isDark ? (
                  <Moon className="h-3.5 w-3.5" />
                ) : (
                  <Sun className="h-3.5 w-3.5" />
                )}
              </span>
            </button>

            {!user ? (
              <button
                onClick={triggerLogin}
                className="rounded-full clay-sage px-5 py-2 text-sm font-bold transition cursor-pointer"
              >
                Login
              </button>
            ) : (
              <>
                {/* Desktop profile dropdown */}
                <div className="relative hidden md:block">
                  <button
                    onClick={() => setDropdownOpen((o) => !o)}
                    className="flex items-center gap-2 rounded-full clay-pill pl-2 pr-3.5 py-1.5 text-sm font-semibold text-[#262b29] transition cursor-pointer"
                  >
                    <div className="flex h-7 w-7 items-center justify-center rounded-full clay-slate text-xs font-bold uppercase">
                      {user.name?.[0] || "U"}
                    </div>
                    <span className="max-w-[120px] truncate">{user.name}</span>
                    <ChevronDown className="h-4 w-4 text-[#555b57]" />
                  </button>

                  <AnimatePresence>
                    {dropdownOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.96 }}
                        className="absolute right-0 mt-2 w-60 rounded-3xl clay-card p-2.5"
                      >
                        <div className="px-3 py-2 border-b border-[#c3c0b7] mb-1.5">
                          <p className="text-sm font-bold text-[#262b29] truncate">
                            {user.name}
                          </p>
                          <p className="text-xs text-[#555b57] truncate">
                            {user.email}
                          </p>
                          <span className="mt-1.5 inline-block rounded-full clay-pale-sage px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                            {user.role}
                          </span>
                        </div>

                        {user.role === "partner" && (
                          <>
                            <Link
                              href="/?view=home"
                              onClick={() => setDropdownOpen(false)}
                              className="flex items-center gap-2.5 rounded-2xl px-3 py-2 text-sm font-medium text-[#2f3532] hover:bg-[#e1dfd7] transition"
                            >
                              <Home className="h-4 w-4 text-[#5c7c6d]" />
                              Booking Home
                            </Link>
                            <Link
                              href="/"
                              onClick={() => setDropdownOpen(false)}
                              className="flex items-center gap-2.5 rounded-2xl px-3 py-2 text-sm font-medium text-[#2f3532] hover:bg-[#e1dfd7] transition"
                            >
                              <Briefcase className="h-4 w-4 text-[#687c85]" />
                              Partner Dashboard
                            </Link>
                            <Link
                              href="/user/book"
                              onClick={() => setDropdownOpen(false)}
                              className="flex items-center gap-2.5 rounded-2xl px-3 py-2 text-sm font-medium text-[#2f3532] hover:bg-[#e1dfd7] transition"
                            >
                              <Car className="h-4 w-4 text-[#5c7c6d]" />
                              Book a Ride
                            </Link>
                            <Link
                              href="/user/bookings"
                              onClick={() => setDropdownOpen(false)}
                              className="flex items-center gap-2.5 rounded-2xl px-3 py-2 text-sm font-medium text-[#2f3532] hover:bg-[#e1dfd7] transition"
                            >
                              <ClipboardList className="h-4 w-4 text-[#687c85]" />
                              My Bookings
                            </Link>
                            <button
                              type="button"
                              disabled={switchingRole}
                              onClick={() => handleSwitchRole("user")}
                              className="w-full flex items-center gap-2.5 rounded-2xl px-3 py-2 text-sm font-semibold text-[#5c7c6d] hover:bg-[#e1dfd7] transition cursor-pointer"
                            >
                              <RefreshCw className="h-4 w-4" />
                              Switch to Customer Mode
                            </button>
                          </>
                        )}

                        {user.role === "user" && (
                          <>
                            <Link
                              href="/user/bookings"
                              onClick={() => setDropdownOpen(false)}
                              className="flex items-center gap-2.5 rounded-2xl px-3 py-2 text-sm font-medium text-[#2f3532] hover:bg-[#e1dfd7] transition"
                            >
                              <ClipboardList className="h-4 w-4 text-[#5c7c6d]" />
                              Bookings
                            </Link>
                            {user.partnerOnboardingSteps > 0 && (
                              <button
                                type="button"
                                disabled={switchingRole}
                                onClick={() => handleSwitchRole("partner")}
                                className="w-full flex items-center gap-2.5 rounded-2xl px-3 py-2 text-sm font-semibold text-[#5c7c6d] hover:bg-[#e1dfd7] transition cursor-pointer"
                              >
                                <RefreshCw className="h-4 w-4" />
                                Switch to Partner Mode
                              </button>
                            )}
                            <Link
                              href="/partner/onboarding/vehicle"
                              onClick={() => setDropdownOpen(false)}
                              className="flex items-center gap-2.5 rounded-2xl px-3 py-2 text-sm font-medium text-[#2f3532] hover:bg-[#e1dfd7] transition"
                            >
                              <Briefcase className="h-4 w-4 text-[#687c85]" />
                              {user.partnerOnboardingSteps > 0
                                ? "Partner Onboarding"
                                : "Become a Partner"}
                            </Link>
                          </>
                        )}

                        <button
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2.5 rounded-2xl px-3 py-2 text-sm font-semibold text-[#b35a50] hover:bg-[#e6d5d2] transition cursor-pointer"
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
                  className="md:hidden relative flex items-center justify-center h-9 w-9 rounded-full clay-pill text-[#262b29]"
                >
                  <Menu className="h-5 w-5" />
                  {user.role === "partner" && pendingCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full clay-lavender text-[10px] font-bold">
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
            className="fixed inset-0 z-50 bg-[#262b29]/45 backdrop-blur-sm md:hidden flex items-end"
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full rounded-t-3xl clay-card p-6 pb-8 space-y-4"
            >
              <div className="mx-auto h-1.5 w-12 rounded-full bg-[#b8b5ab] mb-2" />
              <div className="flex items-center justify-between pb-3 border-b border-[#c3c0b7]">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full clay-sage font-bold uppercase">
                    {user.name?.[0] || <UserIcon className="h-5 w-5" />}
                  </div>
                  <div>
                    <p className="font-bold text-[#262b29]">{user.name}</p>
                    <p className="text-xs text-[#555b57]">{user.email}</p>
                  </div>
                </div>
                <button
                  onClick={() => setMobileSheetOpen(false)}
                  className="rounded-full p-2 clay-pill text-[#4a514e]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-2">
                {user.role === "partner" && (
                  <>
                    {partnerLinks.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMobileSheetOpen(false)}
                          className="flex items-center justify-between rounded-2xl clay-pill px-4 py-3 text-sm font-semibold text-[#262b29]"
                        >
                          <span className="flex items-center gap-3">
                            <Icon className="h-4 w-4 text-[#5c7c6d]" />
                            {item.label}
                          </span>
                          {typeof item.badge === "number" && item.badge > 0 && (
                            <span className="rounded-full clay-lavender px-2 py-0.5 text-xs font-bold">
                              {item.badge}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                    <Link
                      href="/?view=home"
                      onClick={() => setMobileSheetOpen(false)}
                      className="flex items-center gap-3 rounded-2xl clay-pill px-4 py-3 text-sm font-semibold text-[#262b29]"
                    >
                      <Home className="h-4 w-4 text-[#5c7c6d]" />
                      Booking Home
                    </Link>
                    <Link
                      href="/user/book"
                      onClick={() => setMobileSheetOpen(false)}
                      className="flex items-center gap-3 rounded-2xl clay-pill px-4 py-3 text-sm font-semibold text-[#262b29]"
                    >
                      <Car className="h-4 w-4 text-[#5c7c6d]" />
                      Book a Ride
                    </Link>
                    <Link
                      href="/user/bookings"
                      onClick={() => setMobileSheetOpen(false)}
                      className="flex items-center gap-3 rounded-2xl clay-pill px-4 py-3 text-sm font-semibold text-[#262b29]"
                    >
                      <ClipboardList className="h-4 w-4 text-[#687c85]" />
                      My Bookings
                    </Link>
                    <button
                      type="button"
                      disabled={switchingRole}
                      onClick={() => handleSwitchRole("user")}
                      className="w-full flex items-center gap-3 rounded-2xl clay-pill px-4 py-3 text-sm font-bold text-[#5c7c6d] cursor-pointer"
                    >
                      <RefreshCw className="h-4 w-4" />
                      Switch to Customer Mode
                    </button>
                  </>
                )}

                {user.role === "user" && (
                  <>
                    <Link
                      href="/user/book"
                      onClick={() => setMobileSheetOpen(false)}
                      className="flex items-center gap-3 rounded-2xl clay-pill px-4 py-3 text-sm font-semibold text-[#262b29]"
                    >
                      <Car className="h-4 w-4 text-[#5c7c6d]" />
                      Book a Ride
                    </Link>
                    <Link
                      href="/user/bookings"
                      onClick={() => setMobileSheetOpen(false)}
                      className="flex items-center gap-3 rounded-2xl clay-pill px-4 py-3 text-sm font-semibold text-[#262b29]"
                    >
                      <ClipboardList className="h-4 w-4 text-[#687c85]" />
                      My Bookings
                    </Link>
                    {user.partnerOnboardingSteps > 0 && (
                      <button
                        type="button"
                        disabled={switchingRole}
                        onClick={() => handleSwitchRole("partner")}
                        className="w-full flex items-center gap-3 rounded-2xl clay-pill px-4 py-3 text-sm font-bold text-[#5c7c6d] cursor-pointer"
                      >
                        <RefreshCw className="h-4 w-4" />
                        Switch to Partner Mode
                      </button>
                    )}
                    <Link
                      href="/partner/onboarding/vehicle"
                      onClick={() => setMobileSheetOpen(false)}
                      className="flex items-center gap-3 rounded-2xl clay-pill px-4 py-3 text-sm font-semibold text-[#262b29]"
                    >
                      <Briefcase className="h-4 w-4 text-[#7d77a1]" />
                      {user.partnerOnboardingSteps > 0
                        ? "Partner Onboarding"
                        : "Become a Partner"}
                    </Link>
                  </>
                )}

                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 rounded-2xl bg-[#ebd8d5] border border-[#d6b6b0] px-4 py-3 text-sm font-bold text-[#9d534b] cursor-pointer"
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
