import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { CreditCard, AlertCircle, ArrowRight } from "lucide-react";
import moment from "moment";

export default function CreditSalesWidget({ sales = [] }) {
  const creditSales = useMemo(() => sales.filter(s => s.payment_status === "credit"), [sales]);

  const totalOutstanding = creditSales.reduce((s, sale) => s + (sale.grand_total || 0), 0);

  // Group by customer
  const byCustomer = useMemo(() => {
    const map = {};
    creditSales.forEach(s => {
      const key = s.customer_id || "walk-in";
      const name = s.customer_name || "Walk-in Customer";
      if (!map[key]) map[key] = { name, total: 0, count: 0, lastSale: null };
      map[key].total += s.grand_total || 0;
      map[key].count += 1;
      if (!map[key].lastSale || moment(s.created_date).isAfter(moment(map[key].lastSale))) {
        map[key].lastSale = s.created_date;
      }
    });
    return Object.values(map).sort((a, b) => b.total - a.total);
  }, [creditSales]);

  if (creditSales.length === 0) {
    return (
      <div className="bg-card rounded-xl border p-5">
        <div className="flex items-center gap-2 mb-3">
          <CreditCard className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold">Credit Sales</h3>
        </div>
        <p className="text-sm text-muted-foreground py-6 text-center">No outstanding credit sales</p>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-xl border">
      <div className="flex items-center justify-between p-5 pb-3">
        <div className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-amber-500" />
          <h3 className="text-sm font-semibold">Credit Sales — Outstanding</h3>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted-foreground">Total Outstanding</p>
          <p className="text-lg font-bold text-amber-600">KSh {totalOutstanding.toLocaleString()}</p>
        </div>
      </div>
      <div className="px-5 pb-5 space-y-2">
        {byCustomer.slice(0, 5).map((c, i) => (
          <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-amber-50/50 border border-amber-100 text-sm">
            <div>
              <p className="font-medium">{c.name}</p>
              <p className="text-xs text-muted-foreground">{c.count} sale{c.count > 1 ? "s" : ""} · last {moment(c.lastSale).fromNow()}</p>
            </div>
            <span className="font-semibold text-amber-700">KSh {c.total.toLocaleString()}</span>
          </div>
        ))}
        {byCustomer.length > 5 && (
          <Link to="/sales" className="text-xs text-primary font-medium flex items-center gap-1 pt-1">
            View all {byCustomer.length} customers <ArrowRight className="w-3 h-3" />
          </Link>
        )}
      </div>
    </div>
  );
}