import { Calculator } from 'lucide-react';

function fmtINR(amount) {
  if (amount === null || amount === undefined || isNaN(amount)) return '—';
  return '₹ ' + Number(amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function calcTax(base, rateStr) {
  const r = parseFloat(rateStr);
  if (isNaN(r) || r < 0) return 0;
  return (base * r) / 100;
}

export default function InvoiceSummary({ taxableAmount, gstRate, tcsRate, isIntra }) {
  const base = isNaN(taxableAmount) ? 0 : taxableAmount;
  const rate = parseFloat(gstRate) || 0;

  const cgst = isIntra ? calcTax(base, rate / 2) : 0;
  const sgst = isIntra ? calcTax(base, rate / 2) : 0;
  const igst = !isIntra ? calcTax(base, rate) : 0;
  const tcs = calcTax(base, tcsRate);
  const total = base + cgst + sgst + igst + tcs;

  const rows = [
    { label: 'Taxable Amount', value: base, show: true },
    { label: `CGST (${rate / 2}%)`, value: cgst, show: isIntra },
    { label: `SGST (${rate / 2}%)`, value: sgst, show: isIntra },
    { label: `IGST (${rate}%)`, value: igst, show: !isIntra },
    { label: `TCS (${tcsRate || 0}%)`, value: tcs, show: true },
  ];

  return (
    <div className="invnew-card" id="invoice-summary-card">
      <div className="invnew-card-header">
        <span className="invnew-card-title-group">
          <span className="invnew-card-icon"><Calculator size={18} /></span>
          <span>Invoice Summary</span>
        </span>
      </div>

      <div className="invnew-summary-list">
        {rows.filter((r) => r.show).map(({ label, value }) => (
          <div key={label} className="invnew-summary-row">
            <span className="invnew-summary-label">{label}</span>
            <span className="invnew-summary-val">{fmtINR(value)}</span>
          </div>
        ))}

        <div className="invnew-summary-divider" />

        <div className="invnew-summary-total-row">
          <span className="invnew-summary-total-label">Total Amount</span>
          <span className="invnew-summary-total-val" id="invoice-summary-total">{fmtINR(total)}</span>
        </div>
      </div>
    </div>
  );
}
