import React, { useMemo } from "react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import moment from "moment";
import { TrendingUp } from "lucide-react";

const COLORS = ["hsl(211,100%,50%)", "hsl(200,80%,40%)", "hsl(43,74%,49%)", "hsl(280,55%,55%)", "hsl(0,72%,51%)"];

export default function ProductMovementChart({ sales }) {
  const { data, topProducts } = useMemo(() => {
    const cutoff = moment().subtract(30, "days").startOf("day");
    const recent = sales.filter(s => moment(s.created_date).isSameOrAfter(cutoff));

    // Aggregate total quantity per product
    const productTotals = {};
    recent.forEach(sale => {
      (sale.items || []).forEach(item => {
        const name = item.product_name || "Unknown";
        productTotals[name] = (productTotals[name] || 0) + (item.quantity || 0);
      });
    });

    const top = Object.entries(productTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name]) => name);

    // Build 30-day series
    const days = Array.from({ length: 30 }, (_, i) => {
      const day = moment().subtract(29 - i, "days");
      const daySales = recent.filter(s => moment(s.created_date).isSame(day, "day"));
      const entry = { name: day.format("MMM D"), date: day.valueOf() };
      top.forEach(p => { entry[p] = 0; });
      daySales.forEach(sale => {
        (sale.items || []).forEach(item => {
          const name = item.product_name || "Unknown";
          if (top.includes(name)) {
            entry[name] += (item.quantity || 0);
          }
        });
      });
      return entry;
    });

    return { data: days, topProducts: top };
  }, [sales]);

  return (
    <div className="bg-card rounded-xl border p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-primary" /> High-Demand Products — Last 30 Days
        </h3>
        <span className="text-xs text-muted-foreground">Top 5 by units sold</span>
      </div>
      {topProducts.length === 0 ? (
        <div className="flex items-center justify-center h-[280px] text-muted-foreground text-sm">
          No sales data in the last 30 days
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={280}>
          <AreaChart data={data}>
            <defs>
              {COLORS.map((c, i) => (
                <linearGradient key={i} id={`grad-${i}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={c} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={c} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={3} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            {topProducts.map((p, i) => (
              <Area
                key={p}
                type="monotone"
                dataKey={p}
                stackId="1"
                stroke={COLORS[i % COLORS.length]}
                fill={`url(#grad-${i})`}
                strokeWidth={2}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}