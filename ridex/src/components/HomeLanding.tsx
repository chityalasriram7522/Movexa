"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import { motion } from "motion/react";
import {
  Bike,
  Car,
  Bus,
  Truck,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Layers,
  Clock,
  ShieldCheck,
  Navigation,
  Sparkles,
} from "lucide-react";
import type { RootState } from "@/redux/store";
import Nav from "./Nav";
import AuthModal from "./AuthModal";

const CATEGORIES = [
  {
    id: "all",
    title: "All Vehicles",
    subtitle: "Instant fleet access across every category",
    tag: "Popular",
    icon: Layers,
    tone: "clay-sage",
    darkText: false,
  },
  {
    id: "bike",
    title: "Bikes",
    subtitle: "Beat city traffic with agile two-wheelers",
    tag: "Fastest",
    icon: Bike,
    tone: "clay-pale-sage",
    darkText: true,
  },
  {
    id: "car",
    title: "Cars",
    subtitle: "Comfortable sedans & hatchbacks for daily travel",
    tag: "Comfort",
    icon: Car,
    tone: "clay-slate",
    darkText: false,
  },
  {
    id: "auto",
    title: "Autos & SUVs",
    subtitle: "Spacious city autos and multi-passenger rides",
    tag: "Value",
    icon: Bus,
    tone: "clay-card",
    darkText: true,
  },
  {
    id: "truck",
    title: "Cargo & Trucks",
    subtitle: "Reliable loading vans and trucks for heavy hauls",
    tag: "Logistics",
    icon: Truck,
    tone: "clay-pale-sage",
    darkText: true,
  },
];

export default function HomeLanding() {
  const user = useSelector((state: RootState) => state.user.user);
  const router = useRouter();
  const sliderRef = useRef<HTMLDivElement>(null);
  const [authOpen, setAuthOpen] = useState(false);

  const handleBookNow = (vehicleParam?: string) => {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    const target = vehicleParam
      ? `/user/book?vehicle=${vehicleParam}`
      : "/user/book";
    router.push(target);
  };

  const scrollSlider = (dir: "left" | "right") => {
    if (!sliderRef.current) return;
    const offset = dir === "left" ? -340 : 340;
    sliderRef.current.scrollBy({ left: offset, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-[#d2d0ca] text-[#262b29] flex flex-col">
      <Nav onOpenAuth={() => setAuthOpen(true)} />

      {/* Hero Section */}
      <section className="relative min-h-[90vh] flex items-center justify-center overflow-hidden pt-28 pb-16 px-4">
        {/* Stylized Soft Tactile Map Blueprint Background */}
        <div className="absolute inset-0 pointer-events-none opacity-65">
          <svg
            className="h-full w-full"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 1200 800"
            preserveAspectRatio="xMidYMid slice"
          >
            <defs>
              <pattern
                id="grid"
                width="60"
                height="60"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 60 0 L 0 0 0 60"
                  fill="none"
                  className="hero-grid-line"
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect width="1200" height="800" fill="url(#grid)" />
            <path
              d="M -50 520 Q 280 420 460 360 T 920 260 T 1280 120"
              fill="none"
              className="hero-route-line"
              strokeOpacity="0.6"
              strokeWidth="3.5"
              strokeDasharray="10 8"
            />
            <path
              d="M 180 -20 Q 340 240 520 400 T 980 780"
              fill="none"
              stroke="#70848d"
              strokeOpacity="0.4"
              strokeWidth="2.5"
            />
            <circle cx="460" cy="360" r="8" fill="#7e978b" />
            <circle
              cx="460"
              cy="360"
              r="24"
              fill="none"
              stroke="#a9a4c7"
              strokeWidth="2"
              strokeOpacity="0.7"
            />
            <circle cx="920" cy="260" r="7" fill="#70848d" />
          </svg>
        </div>

        <div className="absolute inset-0 bg-gradient-to-b from-[#d2d0ca]/60 via-transparent to-[#d2d0ca] pointer-events-none" />

        <div className="relative z-10 mx-auto max-w-5xl text-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 rounded-full clay-pill px-4 py-1.5 text-xs font-semibold text-[#47524e] mb-6"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#7e978b]" />
            Smart Multi-Partner Vehicle Booking Platform
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.08 }}
            className="text-5xl sm:text-7xl font-extrabold tracking-tight text-[#252a28] leading-[1.06]"
          >
            Book Any Vehicle
            <span className="block text-[#5c7c6d] mt-2">
              In Seconds, Live Tracked.
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.16 }}
            className="mx-auto mt-6 max-w-2xl text-base sm:text-lg text-[#555b57]"
          >
            From agile bikes and city autos to sedans and heavy cargo trucks.
            Verified partners, instant OSRM route pricing, and real-time GPS
            tracking from pickup to drop.
          </motion.p>

          {/* Animated Vehicle Pills Row */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.24 }}
            className="mt-8 flex flex-wrap items-center justify-center gap-3 sm:gap-4"
          >
            {[
              { icon: Bike, label: "Bike" },
              { icon: Car, label: "Car" },
              { icon: Bus, label: "Auto / SUV" },
              { icon: Truck, label: "Truck" },
            ].map((v) => {
              const Icon = v.icon;
              return (
                <div
                  key={v.label}
                  className="flex items-center gap-2 rounded-full clay-pill px-4 py-2 text-xs font-semibold text-[#333936]"
                >
                  <Icon className="h-4 w-4 text-[#5c7c6d]" />
                  <span>{v.label}</span>
                </div>
              );
            })}
          </motion.div>

          {/* Tactile 3D CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4"
          >
            <button
              onClick={() => handleBookNow()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-full clay-sage px-8 py-4 text-base font-bold transition cursor-pointer"
            >
              Book Now
              <ArrowRight className="h-5 w-5" />
            </button>

            <button
              onClick={() => {
                if (!user) setAuthOpen(true);
                else router.push("/partner/onboarding/vehicle");
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full clay-lavender px-8 py-4 text-base font-bold transition cursor-pointer"
            >
              <Navigation className="h-4 w-4" />
              Drive with Movexa
            </button>
          </motion.div>
        </div>
      </section>

      {/* Vehicle Category Slider */}
      <section className="mx-auto w-full max-w-6xl px-4 py-16">
        <div className="flex items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#666c68]">
              Fleet Categories
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#262b29] mt-1">
              Choose your ride or haul
            </h2>
          </div>

          <div className="flex lg:hidden items-center gap-2.5">
            <button
              onClick={() => scrollSlider("left")}
              aria-label="Scroll left"
              className="flex h-10 w-10 items-center justify-center rounded-full clay-pill text-[#262b29] hover:scale-105 transition cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              onClick={() => scrollSlider("right")}
              aria-label="Scroll right"
              className="flex h-10 w-10 items-center justify-center rounded-full clay-pill text-[#262b29] hover:scale-105 transition cursor-pointer"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div
          ref={sliderRef}
          className="flex gap-5 overflow-x-auto no-scrollbar py-6 px-4 -mx-4 snap-x snap-mandatory scroll-px-4 lg:mx-0 lg:px-0 lg:py-3 lg:grid lg:grid-cols-5 lg:gap-4 lg:overflow-visible"
        >
          {CATEGORIES.map((cat, idx) => {
            const Icon = cat.icon;
            return (
              <motion.div
                key={cat.id}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.06 }}
                onClick={() =>
                  handleBookNow(cat.id === "all" ? undefined : cat.id)
                }
                className={`group min-w-[260px] sm:min-w-[270px] lg:min-w-0 snap-start rounded-3xl ${cat.tone} p-5 xl:p-6 flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 cursor-pointer`}
              >
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
                        cat.darkText
                          ? "bg-white/60 text-[#262b29]"
                          : "bg-white/20 text-[#f7f5f0]"
                      }`}
                    >
                      <Icon className="h-6 w-6" />
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                        cat.darkText
                          ? "bg-white/55 text-[#3d4340]"
                          : "bg-black/15 text-[#f7f5f0]"
                      }`}
                    >
                      {cat.tag}
                    </span>
                  </div>
                  <h3 className="text-xl font-extrabold">{cat.title}</h3>
                  <p
                    className={`mt-2 text-sm ${
                      cat.darkText ? "text-[#4c534f]" : "text-[#e9e7e1]"
                    }`}
                  >
                    {cat.subtitle}
                  </p>
                </div>

                <div className="mt-6 flex items-center gap-2 text-sm font-bold">
                  <span>Book {cat.title}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Bottom Tactile Stats Bar */}
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-3xl clay-card p-6">
          <div className="flex items-center gap-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl clay-sage">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xl font-extrabold text-[#262b29]">
                6+ Categories
              </p>
              <p className="text-xs text-[#555b57]">
                Personal & commercial fleet
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl clay-slate">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xl font-extrabold text-[#262b29]">
                10+ Vehicle Types
              </p>
              <p className="text-xs text-[#555b57]">
                Video-KYC verified partners
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl clay-pale-sage">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xl font-extrabold text-[#262b29]">
                24/7 Availability
              </p>
              <p className="text-xs text-[#555b57]">
                Live GPS matching & support
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-[#c3c0b7] bg-[#dfddd6] py-10 px-4">
        <div className="mx-auto max-w-6xl flex flex-col sm:flex-row items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2">
              <Car className="h-5 w-5 text-[#5c7c6d]" />
              <span className="font-extrabold text-[#262b29] text-lg">
                Movexa
              </span>
            </div>
            <p className="text-xs text-[#555b57] mt-1">
              Smart Multi-Partner Vehicle Booking Platform. Built for speed,
              safety, and transparency.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="https://github.com"
              target="_blank"
              rel="noreferrer"
              aria-label="GitHub"
              className="rounded-full p-2.5 clay-pill text-[#3d4340] hover:scale-105 transition"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.68 0-1.25.45-2.28 1.19-3.08-.12-.29-.52-1.46.11-3.04 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.58.23 2.75.11 3.04.74.8 1.19 1.83 1.19 3.08 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.07.78 2.15 0 1.55-.01 2.8-.01 3.18 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
              </svg>
            </a>
            <a
              href="https://x.com"
              target="_blank"
              rel="noreferrer"
              aria-label="X"
              className="rounded-full p-2.5 clay-pill text-[#3d4340] hover:scale-105 transition"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </a>
            <a
              href="https://linkedin.com"
              target="_blank"
              rel="noreferrer"
              aria-label="LinkedIn"
              className="rounded-full p-2.5 clay-pill text-[#3d4340] hover:scale-105 transition"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
              </svg>
            </a>
          </div>

          <p className="text-xs text-[#555b57]">
            © {new Date().getFullYear()} Movexa. All rights reserved.
          </p>
        </div>
      </footer>

      <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
