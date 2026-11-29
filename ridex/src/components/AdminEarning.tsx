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
    <div className="rounded-3xl clay-card p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#666c68]">
            10% Platform Fee (Last 7 Days)
          </p>
          <h3 className="text-xl font-extrabold text-[#262b29] mt-0.5">
            Platform Earnings
          </h3>
        </div>
        <div className="rounded-2xl clay-well px-4 py-2 text-right">
          <p className="text-[11px] font-semibold text-[#555b57]">7-Day Revenue</p>
          <p className="text-xl font-extrabold text-[#262b29]">₹{totalCommission}</p>
        </div>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#c3c0b7" vertical={false} />
            <XAxis
              dataKey="day"
              stroke="#555b57"
              fontSize={12}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              stroke="#555b57"
              fontSize={12}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => `₹${v}`}
            />
            <Tooltip
              cursor={{ fill: "#dfddd6" }}
              contentStyle={{
                backgroundColor: "#eceae3",
                border: "1px solid #c3c0b7",
                borderRadius: "14px",
                color: "#262b29",
              }}
              formatter={(value: unknown) => [`₹${value}`, "Commission"]}
            />
            <Bar dataKey="commission" fill="#70848d" radius={[8, 8, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
