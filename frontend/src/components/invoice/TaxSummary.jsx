import { MapPin, ChevronDown, Percent } from 'lucide-react';

function fmtINR(amount) {
  if (amount === null || amount === undefined || isNaN(amount)) return '—';
  return '₹' + Number(amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function CoinsStackIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <ellipse cx="12" cy="7" rx="6.5" ry="2.5" />
      <path d="M5.5 7v5c0 1.38 2.91 2.5 6.5 2.5s6.5-1.12 6.5-2.5V7" />
      <path d="M5.5 12v5c0 1.38 2.91 2.5 6.5 2.5s6.5-1.12 6.5-2.5v-5" />
    </svg>
  );
}

export default function TaxSummary({ business, customer, taxableAmount, data, errors, onChange }) {
  const gstRate = parseFloat(data.gst_rate) || 0;
  const tcsRate = parseFloat(data.tcs_rate) || 0;

  const bState = business?.state?.trim() || null;
  const cState = customer?.state?.trim() || null;

  const isComplete = Boolean(bState && cState);
  const isIntra = Boolean(bState && cState && bState.toLowerCase() === cState.toLowerCase());

  const gstAmt = (taxableAmount * gstRate) / 100;
  const cgstAmt = isIntra ? gstAmt / 2 : 0;
  const sgstAmt = isIntra ? gstAmt / 2 : 0;
  const igstAmt = !isIntra ? gstAmt : 0;
  const tcsAmt = (taxableAmount * tcsRate) / 100;

  return (
    <div className="invnew-card">
      <div className="invnew-card-header">
        <span className="invnew-card-title-group">
          <span className="invnew-card-icon"><CoinsStackIcon /></span>
          <span>Tax Summary</span>
        </span>
      </div>

      {!business?.state && (
        <div className="alert alert-error" style={{ marginBottom: '12px' }}>
          Business state is required to determine GST. Please update your Business Profile.
        </div>
      )}
      {customer && !customer.state && (
        <div className="alert alert-error" style={{ marginBottom: '12px' }}>
          Customer state is required to determine GST. Please update the customer.
        </div>
      )}

      <div className="invnew-stack">
        <div className="invnew-grid-2">
          <div className="invnew-field">
            <label className="invnew-label">Seller State</label>
            <div className="invnew-input-wrap">
              <span className="invnew-input-icon" aria-hidden="true">
                <MapPin size={15} />
              </span>
              <div className={`invnew-static-box${!bState ? ' invnew-static-box--missing' : ''}`}>
                <span className="invnew-static-text">
                  {bState ? `${bState}${business?.state_code ? ` (${business.state_code})` : ''}` : 'Missing'}
                </span>
              </div>
              <span className="invnew-select-chevron" aria-hidden="true">
                <ChevronDown size={15} />
              </span>
            </div>
          </div>

          <div className="invnew-field">
            <label className="invnew-label">Customer State</label>
            <div className="invnew-input-wrap">
              <span className="invnew-input-icon" aria-hidden="true">
                <MapPin size={15} />
              </span>
              <div
                className={`invnew-static-box${
                  !customer
                    ? ' invnew-static-box--placeholder'
                    : !cState
                      ? ' invnew-static-box--missing'
                      : ''
                }`}
              >
                <span className="invnew-static-text">
                  {!customer
                    ? 'Select customer...'
                    : cState
                      ? `${cState}${customer?.state_code ? ` (${customer.state_code})` : ''}`
                      : 'Missing'}
                </span>
              </div>
              <span className="invnew-select-chevron" aria-hidden="true">
                <ChevronDown size={15} />
              </span>
            </div>
          </div>
        </div>

        <div className="invnew-grid-2--rates">
          <div className="invnew-field">
            <label className="invnew-label" htmlFor="gst_rate">
              GST Rate (%)
            </label>
            <div className="invnew-input-wrap">
              <span className="invnew-input-icon" aria-hidden="true">
                <Percent size={15} />
              </span>
              <input
                type="number"
                inputMode="decimal"
                id="gst_rate"
                name="gst_rate"
                placeholder="Rate"
                value={data.gst_rate}
                onChange={onChange}
                onWheel={(e) => e.target.blur()}
                className={`invnew-input invnew-input--with-suffix${errors.gst_rate ? ' error' : ''}`}
                min="0"
                max="100"
                step="0.01"
              />
              <span className="invnew-input-suffix" aria-hidden="true">%</span>
            </div>
            {errors.gst_rate && <p className="form-error">{errors.gst_rate}</p>}
          </div>

          <div className="invnew-field">
            <label className="invnew-label" htmlFor="tcs_rate">
              TCS Rate (%)
            </label>
            <div className="invnew-input-wrap">
              <span className="invnew-input-icon" aria-hidden="true">
                <Percent size={15} />
              </span>
              <input
                type="number"
                inputMode="decimal"
                id="tcs_rate"
                name="tcs_rate"
                placeholder="Rate"
                value={data.tcs_rate}
                onChange={onChange}
                onWheel={(e) => e.target.blur()}
                className={`invnew-input invnew-input--with-suffix${errors.tcs_rate ? ' error' : ''}`}
                min="0"
                max="100"
                step="0.01"
              />
              <span className="invnew-input-suffix" aria-hidden="true">%</span>
            </div>
            {errors.tcs_rate && <p className="form-error">{errors.tcs_rate}</p>}
          </div>
        </div>
      </div>

      {(isComplete || gstRate > 0 || tcsRate > 0) && (
        <div className="invnew-tax-preview">
          {isIntra ? (
            <>
              <div className="invnew-tax-chip">
                <span className="invnew-tax-chip-label">CGST ({gstRate / 2}%)</span>
                <span className="invnew-tax-chip-val">{fmtINR(cgstAmt)}</span>
              </div>
              <div className="invnew-tax-chip">
                <span className="invnew-tax-chip-label">SGST ({gstRate / 2}%)</span>
                <span className="invnew-tax-chip-val">{fmtINR(sgstAmt)}</span>
              </div>
            </>
          ) : (
            <div className="invnew-tax-chip">
              <span className="invnew-tax-chip-label">IGST ({gstRate}%)</span>
              <span className="invnew-tax-chip-val">{isComplete ? fmtINR(igstAmt) : '—'}</span>
            </div>
          )}
          <div className="invnew-tax-chip">
            <span className="invnew-tax-chip-label">TCS ({tcsRate}%)</span>
            <span className="invnew-tax-chip-val">{tcsRate > 0 ? fmtINR(tcsAmt) : '—'}</span>
          </div>
        </div>
      )}
    </div>
  );
}
