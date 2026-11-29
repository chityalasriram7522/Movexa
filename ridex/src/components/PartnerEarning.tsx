"use client";

import React, { useEffect, useState } from "react";
import axios from "axios";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { TrendingUp, IndianRupee, Award, Calendar } from "lucide-react";

interface EarningsPayload {
  dailyData: { day: string; date: string; earnings: number }[];
  weeklyTotal: number;
  todayEarnings: number;
  yesterdayEarnings: number;
  deltaPercent: number;
  bestDay: { day: string; earnings: number };
  dailyAverage: number;
}

export default function PartnerEarning() {
  const [data, setData] = useState<EarningsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await axios.get("/api/partner/earnings");
        setData(res.data);
      } catch {
        setData(null);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return (
      <div className="rounded-3xl bg-zinc-900 border border-zinc-800 p-6 animate-pulse h-80" />
    );
  }

  if (!data) {
    return (
      <div className="rounded-3xl bg-zinc-900 border border-zinc-800 p-6 text-sm text-zinc-400">
        Unable to load earnings data right now.
      </div>
    );
  }

  return (
    <div className="rounded-3xl bg-zinc-900/90 border border-zinc-800 p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            7-Day Performance
          </p>
          <h3 className="text-xl font-bold text-white mt-0.5">
            Partner Earnings
          </h3>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full bg-zinc-950 border border-zinc-800 px-3.5 py-1.5 text-xs font-semibold">
          <TrendingUp
            className={`h-4 w-4 ${
              data.deltaPercent >= 0 ? "text-emerald-400" : "text-red-400"
            }`}
          />
          <span
            className={
              data.deltaPercent >= 0 ? "text-emerald-400" : "text-red-400"
            }
          >
            {data.deltaPercent >= 0 ? "+" : ""}
            {data.deltaPercent}% vs yesterday
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-4">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <IndianRupee className="h-3.5 w-3.5" />
            Weekly Total
          </div>
          <p className="text-2xl font-extrabold text-white mt-1">
            ₹{data.weeklyTotal}
          </p>
        </div>

        <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-4">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <Calendar className="h-3.5 w-3.5" />
            Today
          </div>
          <p className="text-2xl font-extrabold text-white mt-1">
            ₹{data.todayEarnings}
          </p>
        </div>

        <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-4">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <Award className="h-3.5 w-3.5" />
            Best Day ({data.bestDay?.day || "-"})
          </div>
          <p className="text-2xl font-extrabold text-white mt-1">
            ₹{data.bestDay?.earnings || 0}
          </p>
        </div>

        <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-4">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <TrendingUp className="h-3.5 w-3.5" />
            Daily Average
          </div>
          <p className="text-2xl font-extrabold text-white mt-1">
            ₹{data.dailyAverage}
          </p>
        </div>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data.dailyData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#36312b" vertical={false} />
            <XAxis
              dataKey="day"
              stroke="#b6aca0"
              fontSize={12}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              stroke="#b6aca0"
              fontSize={12}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => `₹${v}`}
            />
            <Tooltip
              cursor={{ fill: "#221f1b" }}
              contentStyle={{
                backgroundColor: "#171513",
                border: "1px solid #36312b",
                borderRadius: "12px",
                color: "#f6f1e8",
              }}
              formatter={(value: unknown) => [`₹${value}`, "Earnings"]}
            />
            <Bar dataKey="earnings" fill="#d97757" radius={[8, 8, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
