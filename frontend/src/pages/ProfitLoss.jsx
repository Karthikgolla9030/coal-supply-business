import { useState, useEffect } from 'react';
import {
  AlertCircle,
  BarChart2,
  Calendar,
  ChevronDown,
  ChevronUp,
  DollarSign,
  Download,
  Info,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { getBusinessDashboard } from '../api/dashboard';
import { downloadBusinessReport } from '../api/reports';
import './ProfitLoss.css';

const DATE_RANGE_OPTIONS = [
  'All Time',
  'Today',
  'This Week',
  'This Month',
  'Last Month',
  'This Quarter',
  'This Year',
  'Custom Range',
];

const toLocalIsoDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const buildDateRangeParams = (dateRange, customStart, customEnd) => {
  const now = new Date();

  if (dateRange === 'Today') {
    const d = toLocalIsoDate(now);
    return { start_date: d, end_date: d };
  }
  if (dateRange === 'This Week') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    return { start_date: toLocalIsoDate(start), end_date: toLocalIsoDate(end) };
  }
  if (dateRange === 'This Month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return { start_date: toLocalIsoDate(start), end_date: toLocalIsoDate(end) };
  }
  if (dateRange === 'Last Month') {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return { start_date: toLocalIsoDate(start), end_date: toLocalIsoDate(end) };
  }
  if (dateRange === 'This Quarter') {
    const quarter = Math.floor(now.getMonth() / 3);
    const start = new Date(now.getFullYear(), quarter * 3, 1);
    const end = new Date(now.getFullYear(), quarter * 3 + 3, 0);
    return { start_date: toLocalIsoDate(start), end_date: toLocalIsoDate(end) };
  }
  if (dateRange === 'This Year') {
    const start = new Date(now.getFullYear(), 0, 1);
    const end = new Date(now.getFullYear(), 11, 31);
    return { start_date: toLocalIsoDate(start), end_date: toLocalIsoDate(end) };
  }
  if (dateRange === 'Custom Range') {
    if (!customStart || !customEnd) return null;
    return { start_date: customStart, end_date: customEnd };
  }
  return {};
};

const formatCurrency = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount || 0);

export default function ProfitLoss() {
  const [dateRange, setDateRange] = useState('This Month');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState(null);
  const [showExplanation, setShowExplanation] = useState(false);

  useEffect(() => {
    const params = buildDateRangeParams(dateRange, customStart, customEnd);
    if (params === null) return undefined;

    let cancelled = false;

    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          setLoading(true);
          setError(null);
        }
        return getBusinessDashboard(params);
      })
      .then((res) => {
        if (!cancelled) setData(res.data);
      })
      .catch(() => {
        if (!cancelled) setError('Unable to load profit & loss summary. Please try again.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [dateRange, customStart, customEnd]);

  const handleDownloadPdf = async () => {
    if (downloading) return;
    setDownloading(true);
    setError(null);

    try {
      const dateParams = buildDateRangeParams(dateRange, customStart, customEnd) || {};
      const res = await downloadBusinessReport({
        type: 'Profit & Loss',
        format: 'pdf',
        ...dateParams,
      });

      const contentDisposition = res.headers?.['content-disposition'];
      let filename = 'Profit_Loss.pdf';
      if (contentDisposition) {
        const match = contentDisposition.match(/filename="(.+)"/);
        if (match && match.length === 2) {
          filename = match[1];
        }
      }

      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch {
      setError('Failed to download Profit & Loss PDF. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  const salesValue = data ? Number(data.financials?.sales_value || 0) : 0;
  const soldQty = data ? Number(data.quantities?.sold || 0) : 0;
  const avgPurchaseRate = data ? Number(data.rates?.avg_purchase_rate || 0) : 0;

  const hasNoSales = !loading && data && salesValue === 0 && soldQty === 0;
  const missingPurchaseData = !loading && data && salesValue > 0 && avgPurchaseRate === 0;

  const netProfit = data ? Number(data.financials?.net_profit || 0) : 0;
  const isLoss = netProfit < 0;
  const expenseEntries = Object.entries(data?.summaries?.expense_breakdown || {});

  return (
    <div className="page-content pl-page">
      {/* Page Heading (no subtitle) */}
      <div className="pl-header-row">
        <div className="pl-heading-icon-box" aria-hidden="true">
          <BarChart2 size={19} strokeWidth={2} />
        </div>
        <h1 className="pl-title">Profit & Loss</h1>
      </div>

      {/* Period Selector & Download PDF Row */}
      <div className="pl-controls-row">
        <label className="pl-period-picker" title="Select time period">
          <Calendar size={17} className="pl-period-icon" aria-hidden="true" />
          <span className="pl-period-label">{dateRange}</span>
          <ChevronDown size={16} className="pl-period-chevron" aria-hidden="true" />
          <select
            id="pl-period-select"
            aria-label="Select time period"
            className="pl-period-select"
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
          >
            {DATE_RANGE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          id="pl-download-pdf"
          className="pl-download-btn"
          onClick={handleDownloadPdf}
          disabled={downloading}
        >
          <Download size={16} strokeWidth={2} />
          <span>{downloading ? 'Downloading…' : 'Download PDF'}</span>
        </button>
      </div>

      {/* Custom Date Range Inputs */}
      {dateRange === 'Custom Range' && (
        <div className="pl-custom-dates">
          <div className="pl-date-field">
            <label className="pl-date-label" htmlFor="pl-date-from">From</label>
            <input
              id="pl-date-from"
              type="date"
              className="pl-date-input"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
            />
          </div>
          <div className="pl-date-field">
            <label className="pl-date-label" htmlFor="pl-date-to">To</label>
            <input
              id="pl-date-to"
              type="date"
              className="pl-date-input"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
            />
          </div>
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <div className="alert alert-error pl-alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Loading */}
      {loading ? (
        <div className="pl-loading">
          <div className="spinner" />
          <span>Loading financial data…</span>
        </div>
      ) : hasNoSales ? (
        /* Minimal Empty State directly on page background */
        <div className="pl-empty">
          <DollarSign className="pl-empty-icon" size={50} strokeWidth={2.2} aria-hidden="true" />
          <h2 className="pl-empty-title">No Sales Recorded</h2>
        </div>
      ) : data && (
        /* Populated Profit & Loss Data */
        <div className="pl-content">
          {/* 1. Top Summary Cards */}
          <div className="pl-summary-grid">
            <div className="pl-card">
              <div className="pl-card-head">
                <TrendingUp size={17} color="#3dd1b4" />
                <span className="pl-card-label">Sales Revenue</span>
              </div>
              <div className="pl-metric-value">
                {formatCurrency(data.financials.sales_value)}
              </div>
              <div className="pl-metric-sub">
                {soldQty.toLocaleString('en-IN')} MT coal sold
              </div>
            </div>

            <div className="pl-card">
              <div className="pl-card-head">
                <TrendingDown size={17} color="#d7a348" />
                <span className="pl-card-label">Coal Cost</span>
              </div>
              {missingPurchaseData ? (
                <div className="pl-metric-value pl-metric-value--warn">Data Unavailable</div>
              ) : (
                <>
                  <div className="pl-metric-value">
                    {formatCurrency(data.financials.estimated_cogs)}
                  </div>
                  <div className="pl-metric-sub">Estimated purchase value</div>
                </>
              )}
            </div>

            <div className="pl-card">
              <div className="pl-card-head">
                <DollarSign size={17} color="#f87171" />
                <span className="pl-card-label">Other Expenses</span>
              </div>
              <div className="pl-metric-value">
                {formatCurrency(data.financials.operating_expenses)}
              </div>
              <div className="pl-metric-sub">Operational costs this period</div>
            </div>

            <div className="pl-card">
              <div className="pl-card-head">
                {isLoss ? (
                  <TrendingDown size={17} color="#f87171" />
                ) : (
                  <TrendingUp size={17} color="#3dd1b4" />
                )}
                <span className="pl-card-label">
                  {isLoss ? 'Estimated Loss' : 'Estimated Profit'}
                </span>
              </div>
              {missingPurchaseData ? (
                <div className="pl-metric-value pl-metric-value--warn">Data Unavailable</div>
              ) : (
                <>
                  <div
                    className={`pl-metric-value ${
                      isLoss ? 'pl-metric-value--loss' : 'pl-metric-value--profit'
                    }`}
                  >
                    {isLoss ? `- ${formatCurrency(Math.abs(netProfit))}` : formatCurrency(netProfit)}
                  </div>
                  <div
                    className={`pl-metric-sub ${
                      isLoss ? 'pl-metric-sub--loss' : 'pl-metric-sub--profit'
                    }`}
                  >
                    Approximate net earnings
                  </div>
                </>
              )}
            </div>
          </div>

          {/* 2. Profit Calculation & Summaries */}
          <div className="pl-details-grid">
            <div className="pl-card">
              <div className="pl-card-head">
                <TrendingUp size={17} color="#3dd1b4" />
                <span className="pl-card-label">Profit Calculation</span>
              </div>

              {missingPurchaseData ? (
                <div className="alert alert-warning">
                  <div>
                    <div style={{ fontWeight: 600, marginBottom: '0.25rem' }}>ESTIMATED COAL COST</div>
                    <div>Purchase cost information is not available for all sold coal.</div>
                    <div style={{ marginTop: '0.75rem', fontWeight: 600 }}>Profit estimate unavailable</div>
                  </div>
                </div>
              ) : (
                <div className="pl-flow-list">
                  <div className="pl-flow-row">
                    <span>Revenue from Sales</span>
                    <span className="pl-flow-val">{formatCurrency(data.financials.sales_value)}</span>
                  </div>

                  <div className="pl-flow-row">
                    <span>Estimated Coal Cost</span>
                    <span className="pl-flow-val">− {formatCurrency(data.financials.estimated_cogs)}</span>
                  </div>

                  <div className="pl-flow-row pl-flow-row--divider">
                    <span>Gross Profit</span>
                    <span className="pl-flow-val">{formatCurrency(data.financials.gross_profit)}</span>
                  </div>

                  <div className="pl-flow-row">
                    <span>Operating Expenses</span>
                    <span className="pl-flow-val">− {formatCurrency(data.financials.operating_expenses)}</span>
                  </div>

                  <div className="pl-flow-row pl-flow-row--net">
                    <span className={isLoss ? 'pl-card-label--danger' : 'pl-card-label--teal'}>
                      {isLoss ? 'ESTIMATED LOSS' : 'NET PROFIT'}
                    </span>
                    <span className={isLoss ? 'pl-metric-value--loss' : 'pl-metric-value--profit'}>
                      {isLoss ? `- ${formatCurrency(Math.abs(netProfit))}` : formatCurrency(netProfit)}
                    </span>
                  </div>

                  <div className="pl-margin-pill">
                    <span className="pl-margin-label">PROFIT MARGIN</span>
                    <span className="pl-margin-value">{data.financials.net_margin}%</span>
                  </div>
                </div>
              )}
            </div>

            <div className="pl-details-col">
              <div className="pl-card">
                <div className="pl-card-head">
                  <Info size={17} color="#3dd1b4" />
                  <span className="pl-card-label">Period at a Glance</span>
                </div>
                <div className="pl-glance-list">
                  <div>
                    You sold <strong>{soldQty.toLocaleString('en-IN')} MT</strong> of coal.
                  </div>
                  <div>
                    Sales brought in <strong>{formatCurrency(data.financials.sales_value)}</strong>.
                  </div>
                  {!missingPurchaseData && (
                    <div>
                      The estimated coal cost was{' '}
                      <strong>{formatCurrency(data.financials.estimated_cogs)}</strong>.
                    </div>
                  )}
                  <div>
                    You spent <strong>{formatCurrency(data.financials.operating_expenses)}</strong> on
                    business expenses.
                  </div>
                  {!missingPurchaseData && (
                    <div
                      style={{ marginTop: 4, fontWeight: 600 }}
                      className={isLoss ? 'pl-metric-value--loss' : 'pl-metric-value--profit'}
                    >
                      You {isLoss ? 'made an estimated loss of' : 'earned an estimated profit of'}{' '}
                      {formatCurrency(Math.abs(netProfit))}.
                    </div>
                  )}
                </div>
              </div>

              <div className="pl-card">
                <div className="pl-card-head">
                  <DollarSign size={17} color="#d7a348" />
                  <span className="pl-card-label">Expense Breakdown</span>
                </div>

                {expenseEntries.length === 0 ? (
                  <div className="pl-metric-sub">
                    No business expenses recorded for this period.
                  </div>
                ) : (
                  <div className="pl-flow-list">
                    {expenseEntries.map(([category, amount]) => (
                      <div key={category} className="pl-flow-row">
                        <span>{category}</span>
                        <span className="pl-flow-val">{formatCurrency(amount)}</span>
                      </div>
                    ))}
                    <div className="pl-flow-row pl-flow-row--divider">
                      <span>Total</span>
                      <span className="pl-flow-val">
                        {formatCurrency(data.financials.operating_expenses)}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="pl-card">
                <div className="pl-card-head">
                  <BarChart2 size={17} color="#3dd1b4" />
                  <span className="pl-card-label">Coal Movement</span>
                </div>
                <div className="pl-flow-list">
                  <div className="pl-flow-row">
                    <span>Purchased</span>
                    <span className="pl-flow-val">
                      {Number(data.quantities.purchased).toLocaleString('en-IN')} MT
                    </span>
                  </div>
                  <div className="pl-flow-row">
                    <span>Sold</span>
                    <span className="pl-flow-val">{soldQty.toLocaleString('en-IN')} MT</span>
                  </div>
                  <div className="pl-flow-row pl-flow-row--divider">
                    <span>Current stock</span>
                    <span className="pl-card-label--teal" style={{ fontWeight: 700 }}>
                      {Number(data.quantities.current_stock).toLocaleString('en-IN')} MT
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 3. Explanation Accordion */}
          {!missingPurchaseData && (
            <div className="pl-card pl-card--accordion">
              <button
                type="button"
                className="pl-accordion-btn"
                onClick={() => setShowExplanation((prev) => !prev)}
                aria-expanded={showExplanation}
              >
                <span className="pl-accordion-title">
                  <Info size={17} />
                  <span>How was this calculated?</span>
                </span>
                {showExplanation ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </button>

              {showExplanation && (
                <div className="pl-accordion-body">
                  <div className="pl-flow-list">
                    <div className="pl-flow-row">
                      <span>Sales</span>
                      <span className="pl-flow-val">{formatCurrency(data.financials.sales_value)}</span>
                    </div>
                    <div className="pl-flow-row">
                      <span>Estimated coal cost</span>
                      <span className="pl-flow-val">{formatCurrency(data.financials.estimated_cogs)}</span>
                    </div>
                    <div className="pl-flow-row pl-flow-row--divider">
                      <span>Profit before expenses</span>
                      <span className="pl-flow-val">{formatCurrency(data.financials.gross_profit)}</span>
                    </div>
                    <div className="pl-flow-row">
                      <span>Business expenses</span>
                      <span className="pl-flow-val">{formatCurrency(data.financials.operating_expenses)}</span>
                    </div>
                    <div className="pl-flow-row pl-flow-row--net">
                      <span>Estimated profit</span>
                      <span className={isLoss ? 'pl-metric-value--loss' : 'pl-metric-value--profit'}>
                        {isLoss ? `- ${formatCurrency(Math.abs(netProfit))}` : formatCurrency(netProfit)}
                      </span>
                    </div>
                  </div>

                  <div className="pl-accordion-note">
                    Coal cost is estimated from recorded purchase data and the costing method used
                    by the application. This is a business estimate, not a formal audited accounting
                    statement.
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
