"use client";

import React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

interface AdminEarningProps {
  data: { day: string; date: string; commission: number }[];
  totalCommission: number;
}

export default function AdminEarning({
  data,
  totalCommission,
}: AdminEarningProps) {
  return (
    <div className="rounded-3xl bg-zinc-900 border border-zinc-800 p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            10% Platform Fee (Last 7 Days)
          </p>
          <h3 className="text-xl font-bold text-white mt-0.5">
            Platform Earnings
          </h3>
        </div>
        <div className="rounded-2xl bg-zinc-950 border border-zinc-800 px-4 py-2 text-right">
          <p className="text-[11px] text-zinc-400">7-Day Revenue</p>
          <p className="text-xl font-extrabold text-white">₹{totalCommission}</p>
        </div>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
            <XAxis
              dataKey="day"
              stroke="#a1a1aa"
              fontSize={12}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              stroke="#a1a1aa"
              fontSize={12}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => `₹${v}`}
            />
            <Tooltip
              cursor={{ fill: "#18181b" }}
              contentStyle={{
                backgroundColor: "#09090b",
                border: "1px solid #27272a",
                borderRadius: "12px",
                color: "#ffffff",
              }}
              formatter={(value: unknown) => [`₹${value}`, "Commission"]}
            />
            <Bar dataKey="commission" fill="#ffffff" radius={[8, 8, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
