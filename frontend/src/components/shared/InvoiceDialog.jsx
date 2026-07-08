import React, { useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Printer, Download, Check } from "lucide-react";
import jsPDF from "jspdf";

export default function InvoiceDialog({ sale, open, onOpenChange }) {
  const invoiceRef = useRef(null);

  if (!sale) return null;

  const date = sale.created_date ? new Date(sale.created_date) : new Date();
  const dateStr = date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  const timeStr = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

  const handlePrint = () => {
    const content = invoiceRef.current;
    const win = window.open("", "_blank", "width=400,height=600");
    win.document.write(`
      <html><head><title>Invoice ${sale.invoice_number}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 20px; color: #222; }
        .header { text-align: center; border-bottom: 2px solid #007BFF; padding-bottom: 12px; margin-bottom: 12px; }
          .header h1 { color: #007BFF; margin: 0; font-size: 20px; }
        .header p { margin: 2px 0; font-size: 12px; color: #555; }
        .meta { display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 12px; }
        table { width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 12px; }
        th { text-align: left; border-bottom: 2px solid #ddd; padding: 6px; }
        td { border-bottom: 1px solid #eee; padding: 6px; }
        .right { text-align: right; }
        .center { text-align: center; }
        .totals { margin-top: 12px; font-size: 13px; }
        .totals .row { display: flex; justify-content: space-between; padding: 2px 0; }
        .grand { font-size: 16px; font-weight: bold; border-top: 2px solid #007BFF; padding-top: 6px; margin-top: 6px; }
        .footer { text-align: center; margin-top: 20px; font-size: 11px; color: #777; }
      </style></head><body>${content.innerHTML}</body></html>
    `);
    win.document.close();
    win.focus();
    win.print();
    setTimeout(() => win.close(), 500);
  };

  const handleDownload = () => {
    const doc = new jsPDF({ unit: "mm", format: [80, 200] });
    let y = 8;
    doc.setFontSize(14); doc.setTextColor(46, 172, 110);
    doc.text("VitaKubia PharmTrack", 40, y, { align: "center" });
    y += 5;
    doc.setFontSize(7); doc.setTextColor(100);
    doc.text("Pharmacy & Health Supplies", 40, y, { align: "center" });
    doc.text("Nairobi, Kenya | Tel: +254 700 000 000", 40, y + 4, { align: "center" });
    y += 12;

    doc.setDrawColor(46, 172, 110); doc.setLineWidth(0.5);
    doc.line(4, y, 76, y); y += 4;

    doc.setFontSize(8); doc.setTextColor(0);
    doc.text(`Invoice: ${sale.invoice_number}`, 4, y);
    doc.text(`${dateStr} ${timeStr}`, 76, y, { align: "right" });
    y += 5;
    doc.text(`Customer: ${sale.customer_name || "Walk-in"}`, 4, y);
    doc.text(`Cashier: ${sale.cashier_name || "Staff"}`, 76, y, { align: "right" });
    y += 4;
    doc.text(`Payment: ${(sale.payment_method || "cash").toUpperCase()}`, 4, y);
    y += 4;
    doc.line(4, y, 76, y); y += 4;

    doc.setFontSize(7);
    doc.text("Item", 4, y); doc.text("Qty", 52, y, { align: "center" });
    doc.text("Price", 64, y, { align: "right" }); doc.text("Total", 76, y, { align: "right" });
    y += 3;
    doc.line(4, y, 76, y); y += 4;

    (sale.items || []).forEach(item => {
      const name = item.product_name?.length > 28 ? item.product_name.substring(0, 28) + "…" : item.product_name || "—";
      doc.text(name, 4, y);
      doc.text(String(item.quantity), 52, y, { align: "center" });
      doc.text((item.unit_price || 0).toFixed(0), 64, y, { align: "right" });
      doc.text((item.total || 0).toFixed(0), 76, y, { align: "right" });
      y += 5;
      if (y > 185) { doc.addPage(); y = 8; }
    });

    y += 2; doc.line(4, y, 76, y); y += 5;
    doc.setFontSize(8);
    doc.text("Subtotal:", 55, y); doc.text(`KSh ${(sale.subtotal || 0).toFixed(0)}`, 76, y, { align: "right" }); y += 5;
    if (sale.total_tax > 0) { doc.text("Tax:", 55, y); doc.text(`KSh ${(sale.total_tax || 0).toFixed(0)}`, 76, y, { align: "right" }); y += 5; }
    doc.setFontSize(10); doc.setFont(undefined, "bold");
    doc.text("GRAND TOTAL:", 50, y); doc.text(`KSh ${(sale.grand_total || 0).toFixed(0)}`, 76, y, { align: "right" });
    y += 8;
    doc.setFontSize(7); doc.setFont(undefined, "normal"); doc.setTextColor(100);
    doc.text("Thank you for your purchase!", 40, y, { align: "center" }); y += 4;
    doc.text("Goods once sold are not returnable.", 40, y, { align: "center" }); y += 4;
    doc.text("Powered by VitaKubia PharmTrack", 40, y, { align: "center" });

    doc.save(`${sale.invoice_number}.pdf`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-emerald-600">
            <Check className="w-5 h-5" /> Sale Completed
          </DialogTitle>
        </DialogHeader>

        <div ref={invoiceRef} className="border rounded-lg p-4 bg-white text-sm">
          <div className="header text-center border-b-2 border-emerald-500 pb-3 mb-3">
            <h1 className="text-emerald-600 text-xl font-bold m-0">VitaKubia PharmTrack</h1>
            <p className="text-xs text-gray-500 m-0">Pharmacy & Health Supplies</p>
            <p className="text-xs text-gray-500 m-0">Nairobi, Kenya | +254 700 000 000</p>
          </div>

          <div className="meta flex justify-between text-xs mb-3">
            <div>
              <p className="m-0"><strong>Invoice:</strong> {sale.invoice_number}</p>
              <p className="m-0"><strong>Customer:</strong> {sale.customer_name || "Walk-in"}</p>
            </div>
            <div className="text-right">
              <p className="m-0"><strong>Date:</strong> {dateStr}</p>
              <p className="m-0"><strong>Time:</strong> {timeStr}</p>
            </div>
          </div>

          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b-2 border-gray-300">
                <th className="text-left p-1.5">Product</th>
                <th className="center text-center p-1.5">Qty</th>
                <th className="right text-right p-1.5">Price</th>
                <th className="right text-right p-1.5">Total</th>
              </tr>
            </thead>
            <tbody>
              {(sale.items || []).map((item, i) => (
                <tr key={i} className="border-b border-gray-100">
                  <td className="p-1.5">{item.product_name}</td>
                  <td className="center text-center p-1.5">{item.quantity}</td>
                  <td className="right text-right p-1.5">KSh {(item.unit_price || 0).toLocaleString()}</td>
                  <td className="right text-right p-1.5">KSh {(item.total || 0).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="totals mt-3">
            <div className="row flex justify-between text-xs py-0.5">
              <span>Subtotal</span><span>KSh {(sale.subtotal || 0).toLocaleString()}</span>
            </div>
            {sale.total_tax > 0 && (
              <div className="row flex justify-between text-xs py-0.5">
                <span>Tax</span><span>KSh {(sale.total_tax || 0).toLocaleString()}</span>
              </div>
            )}
            <div className="grand grand flex justify-between font-bold text-base border-t-2 border-emerald-500 pt-1.5 mt-1.5">
              <span>GRAND TOTAL</span><span>KSh {(sale.grand_total || 0).toLocaleString()}</span>
            </div>
          </div>

          <div className="footer text-center mt-4 text-xs text-gray-500">
            <p className="m-0">Thank you for your purchase!</p>
            <p className="m-0">Goods once sold are not returnable.</p>
            <p className="m-0 mt-1 text-[10px]">Powered by VitaKubia PharmTrack</p>
          </div>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" className="flex-1 gap-2" onClick={handlePrint}>
            <Printer className="w-4 h-4" /> Print
          </Button>
          <Button variant="outline" className="flex-1 gap-2" onClick={handleDownload}>
            <Download className="w-4 h-4" /> PDF
          </Button>
          <Button className="flex-1" onClick={() => onOpenChange(false)}>Done</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}