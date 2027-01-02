import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeftRight,
  Box,
  Calendar,
  ChevronDown,
  Coins,
  FileText,
  Filter,
  Layers,
  Search,
  TrendingUp,
  Truck,
  X,
} from 'lucide-react';
import { getStockSummary, getStockMovements } from '../api/stock';
import './Stock.css';

const MOVEMENT_FILTER_OPTIONS = [
  { value: 'ALL', label: 'All Movements' },
  { value: 'PURCHASE', label: 'Purchases Only' },
  { value: 'SALE', label: 'Sales Only' },
];

const DATE_FILTER_OPTIONS = [
  'All Time',
  'Today',
  'This Week',
  'This Month',
  'Last Month',
  'This Quarter',
  'This Year',
  'Custom Range',
];

function useDebounce(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

const toLocalIsoDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const buildDateRangeParams = (dateFilter, customStart, customEnd) => {
  const now = new Date();

  if (dateFilter === 'Today') {
    const today = toLocalIsoDate(now);
    return { start_date: today, end_date: today };
  }
  if (dateFilter === 'This Week') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    return { start_date: toLocalIsoDate(start), end_date: toLocalIsoDate(end) };
  }
  if (dateFilter === 'This Month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return { start_date: toLocalIsoDate(start), end_date: toLocalIsoDate(end) };
  }
  if (dateFilter === 'Last Month') {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return { start_date: toLocalIsoDate(start), end_date: toLocalIsoDate(end) };
  }
  if (dateFilter === 'This Quarter') {
    const quarter = Math.floor(now.getMonth() / 3);
    const start = new Date(now.getFullYear(), quarter * 3, 1);
    const end = new Date(now.getFullYear(), quarter * 3 + 3, 0);
    return { start_date: toLocalIsoDate(start), end_date: toLocalIsoDate(end) };
  }
  if (dateFilter === 'This Year') {
    const start = new Date(now.getFullYear(), 0, 1);
    const end = new Date(now.getFullYear(), 11, 31);
    return { start_date: toLocalIsoDate(start), end_date: toLocalIsoDate(end) };
  }
  if (dateFilter === 'Custom Range') {
    const range = {};
    if (customStart) range.start_date = customStart;
    if (customEnd) range.end_date = customEnd;
    return range;
  }
  return {};
};

const formatCurrency = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);

const formatMetricTons = (value) =>
  `${(Number(value) || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  })} MT`;

const formatMovementDate = (dateStr) => {
  if (!dateStr) return '—';
  const parts = String(dateStr).split('-');
  if (parts.length === 3) {
    const [y, m, d] = parts;
    const parsed = new Date(Number(y), Number(m) - 1, Number(d));
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    }
  }
  return new Date(dateStr).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

function StockCardWave({ id, color }) {
  return (
    <svg className="stock-stat-wave" viewBox="0 0 140 44" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M0,44 C28,43 44,33 68,34 C90,35 106,21 124,22 C132,22 137,16 140,14 L140,44 Z"
        fill={`url(#${id})`}
      />
      <path
        d="M0,44 C28,43 44,33 68,34 C90,35 106,21 124,22 C132,22 137,16 140,14"
        fill="none"
        stroke={color}
        strokeOpacity="0.38"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function StockPage() {
  const navigate = useNavigate();

  const [movements, setMovements] = useState([]);
  const [summary, setSummary] = useState(null);
  const [count, setCount] = useState(0);

  const [loading, setLoading] = useState(true);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryTick, setRetryTick] = useState(0);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('All Time');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [showFilterPanel, setShowFilterPanel] = useState(false);

  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search, 350);

  const handleRetry = useCallback(() => {
    setRetryTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const dateRange = buildDateRangeParams(dateFilter, customStart, customEnd);

    const movementParams = { page, ...dateRange };
    if (debouncedSearch) movementParams.search = debouncedSearch;
    if (typeFilter !== 'ALL') movementParams.type = typeFilter;

    const summaryParams = {};
    if (dateRange.end_date) summaryParams.as_of_date = dateRange.end_date;

    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          setLoading(true);
          setSummaryLoading(true);
          setError(null);
        }

        return Promise.all([
          getStockMovements(movementParams),
          getStockSummary(summaryParams)
            .then((res) => ({ ok: true, data: res.data }))
            .catch(() => ({ ok: false, data: null })),
        ]);
      })
      .then(([movRes, sumRes]) => {
        if (cancelled) return;
        const movData = movRes.data;
        const rows = Array.isArray(movData) ? movData : (movData?.results || []);
        setMovements(rows);
        setCount(Array.isArray(movData) ? movData.length : (movData?.count ?? rows.length));
        if (sumRes.ok) {
          setSummary(sumRes.data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Failed to load stock movements.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          setSummaryLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, typeFilter, dateFilter, customStart, customEnd, page, retryTick]);

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleTypeChange = (e) => {
    setTypeFilter(e.target.value);
    setPage(1);
  };

  const handleDateFilterChange = (e) => {
    const next = e.target.value;
    setDateFilter(next);
    if (next === 'Custom Range') {
      setShowFilterPanel(true);
    }
    setPage(1);
  };

  const handleClearFilters = () => {
    setSearch('');
    setTypeFilter('ALL');
    setDateFilter('All Time');
    setCustomStart('');
    setCustomEnd('');
    setShowFilterPanel(false);
    setPage(1);
  };

  const currentStock = Number(summary?.current_stock || 0);
  const isShortage = currentStock < 0;
  const totalPages = Math.max(1, Math.ceil(count / 50));

  const selectedMovementLabel =
    MOVEMENT_FILTER_OPTIONS.find((opt) => opt.value === typeFilter)?.label || 'All Movements';

  const hasPanelFilterActive = Boolean(
    typeFilter !== 'ALL' || dateFilter !== 'All Time' || customStart || customEnd
  );

  return (
    <div className="page-content stock-page">
      {/* Page Heading (no subtitle) */}
      <div className="stock-header-row">
        <Layers size={22} className="stock-heading-icon" aria-hidden="true" />
        <h1 className="stock-title">Stock</h1>
      </div>

      {isShortage && (
        <div className="alert alert-danger stock-shortage-alert" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <AlertTriangle size={20} />
          <div>
            <strong>Warning: Negative Stock</strong> - You have recorded more sales than purchases.
          </div>
        </div>
      )}

      {/* Five Stock Summary Cards */}
      <section className="stock-summary-grid" aria-label="Stock summary metrics">
        {/* 1. Total Purchased */}
        <div className="stock-stat-card">
          <div className="stock-stat-icon stock-stat-icon--teal" aria-hidden="true">
            <Layers size={18} strokeWidth={1.9} />
          </div>
          <div className="stock-stat-body">
            <div className="stock-stat-label">Total Purchased</div>
            <div className={`stock-stat-value${summaryLoading && !summary ? ' stock-stat-value--loading' : ''}`}>
              {formatMetricTons(summary?.total_purchased)}
            </div>
          </div>
          <StockCardWave id="stock-wave-purchased" color="#3DD1B4" />
        </div>

        {/* 2. Total Sold */}
        <div className="stock-stat-card">
          <div className="stock-stat-icon stock-stat-icon--blue" aria-hidden="true">
            <Truck size={18} strokeWidth={1.9} />
          </div>
          <div className="stock-stat-body">
            <div className="stock-stat-label">Total Sold</div>
            <div className={`stock-stat-value${summaryLoading && !summary ? ' stock-stat-value--loading' : ''}`}>
              {formatMetricTons(summary?.total_sold)}
            </div>
          </div>
          <StockCardWave id="stock-wave-sold" color="#5D9BF6" />
        </div>

        {/* 3. Current Stock (full-width emphasized card) */}
        <div className={`stock-stat-card stock-stat-card--hero${isShortage ? ' stock-stat-card--shortage' : ''}`}>
          <div
            className={`stock-stat-icon stock-stat-icon--hero ${isShortage ? 'stock-stat-icon--danger' : 'stock-stat-icon--teal'}`}
            aria-hidden="true"
          >
            <Box size={21} strokeWidth={1.9} />
          </div>
          <div className="stock-stat-body">
            <div className="stock-stat-label">Current Stock</div>
            <div
              className={`stock-stat-value${isShortage ? ' stock-stat-value--shortage' : ''}${summaryLoading && !summary ? ' stock-stat-value--loading' : ''}`}
            >
              {formatMetricTons(summary?.current_stock)}
            </div>
          </div>
        </div>

        {/* 4. Purchase Value */}
        <div className="stock-stat-card">
          <div className="stock-stat-icon stock-stat-icon--teal" aria-hidden="true">
            <Coins size={18} strokeWidth={1.9} />
          </div>
          <div className="stock-stat-body">
            <div className="stock-stat-label">Purchase Value</div>
            <div className={`stock-stat-value${summaryLoading && !summary ? ' stock-stat-value--loading' : ''}`}>
              {formatCurrency(summary?.purchase_value)}
            </div>
          </div>
          <StockCardWave id="stock-wave-purchase-value" color="#3DD1B4" />
        </div>

        {/* 5. Sales Value */}
        <div className="stock-stat-card">
          <div className="stock-stat-icon stock-stat-icon--blue" aria-hidden="true">
            <TrendingUp size={18} strokeWidth={1.9} />
          </div>
          <div className="stock-stat-body">
            <div className="stock-stat-label">Sales Value</div>
            <div className={`stock-stat-value${summaryLoading && !summary ? ' stock-stat-value--loading' : ''}`}>
              {formatCurrency(summary?.sales_value)}
            </div>
          </div>
          <StockCardWave id="stock-wave-sales-value" color="#5D9BF6" />
        </div>
      </section>

      {/* Stock Movement Section Heading */}
      <div className="stock-section-heading">
        <ArrowLeftRight size={19} className="stock-section-icon" aria-hidden="true" />
        <h2 className="stock-section-title">Stock Movement</h2>
      </div>

      {/* Search Input + Square Icon-Only Filter Button */}
      <div className="stock-search-row">
        <div className="stock-search-wrap">
          <span className="stock-search-icon" aria-hidden="true">
            <Search size={16} />
          </span>
          <input
            id="stock-search"
            className="stock-search-input"
            type="text"
            placeholder="Search by party, order no., truck..."
            value={search}
            onChange={handleSearchChange}
          />
        </div>

        <button
          type="button"
          id="stock-filter-toggle"
          className={`stock-filter-btn${showFilterPanel ? ' is-open' : ''}`}
          onClick={() => setShowFilterPanel((prev) => !prev)}
          aria-label="Toggle filters"
          aria-expanded={showFilterPanel}
          aria-controls="stock-filter-panel"
        >
          <Filter size={18} strokeWidth={1.9} />
          {hasPanelFilterActive && <span className="stock-filter-dot" aria-hidden="true" />}
        </button>
      </div>

      {/* Two Dropdown Filters Row: All Movements & All Time */}
      <div className="stock-filters-row">
        <label className="stock-filter-picker" title="Filter by movement type">
          <Layers size={16} className="stock-filter-icon" aria-hidden="true" />
          <span className="stock-filter-label">{selectedMovementLabel}</span>
          <ChevronDown size={15} className="stock-filter-chevron" aria-hidden="true" />
          <select
            id="stock-type-filter"
            aria-label="Filter by movement type"
            className="stock-filter-select"
            value={typeFilter}
            onChange={handleTypeChange}
          >
            {MOVEMENT_FILTER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="stock-filter-picker" title="Filter by date range">
          <Calendar size={16} className="stock-filter-icon" aria-hidden="true" />
          <span className="stock-filter-label">{dateFilter}</span>
          <ChevronDown size={15} className="stock-filter-chevron" aria-hidden="true" />
          <select
            id="stock-date-filter"
            aria-label="Filter by date range"
            className="stock-filter-select"
            value={dateFilter}
            onChange={handleDateFilterChange}
          >
            {DATE_FILTER_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Expandable Filter Panel */}
      {showFilterPanel && (
        <div id="stock-filter-panel" className="stock-filter-panel">
          <div className="stock-date-range-grid">
            <div className="stock-panel-field">
              <label className="stock-panel-label" htmlFor="stock-date-from">
                Date From
              </label>
              <input
                id="stock-date-from"
                type="date"
                className="stock-panel-date"
                value={customStart}
                onChange={(e) => {
                  setCustomStart(e.target.value);
                  setDateFilter('Custom Range');
                  setPage(1);
                }}
              />
            </div>

            <div className="stock-panel-field">
              <label className="stock-panel-label" htmlFor="stock-date-to">
                Date To
              </label>
              <input
                id="stock-date-to"
                type="date"
                className="stock-panel-date"
                value={customEnd}
                onChange={(e) => {
                  setCustomEnd(e.target.value);
                  setDateFilter('Custom Range');
                  setPage(1);
                }}
              />
            </div>
          </div>

          <div className="stock-panel-actions">
            <button
              type="button"
              id="stock-clear-filters"
              className="stock-clear-btn"
              onClick={handleClearFilters}
            >
              <X size={14} />
              <span>Clear Filters</span>
            </button>
          </div>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="alert alert-error stock-error-box">
          <span>{error}</span>
          <button type="button" className="stock-clear-btn" onClick={handleRetry}>
            Retry
          </button>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="stock-loading">
          <div className="spinner stock-loading-spinner" />
          Loading stock movements…
        </div>
      )}

      {/* Minimal Empty State (only icon + heading) */}
      {!loading && !error && movements.length === 0 && (
        <div className="stock-empty">
          <div className="stock-empty-icon-box" aria-hidden="true">
            <Box size={28} strokeWidth={1.7} />
          </div>
          <h3 className="stock-empty-title">No Stock Movements Yet</h3>
        </div>
      )}

      {/* Populated Movements */}
      {!loading && !error && movements.length > 0 && (
        <>
          <div className="stock-desktop-table-wrap">
            <table className="stock-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Supplier / Customer</th>
                  <th>Order No.</th>
                  <th>Truck No.</th>
                  <th className="stock-th-right">Quantity</th>
                  <th className="stock-th-right">Running Balance</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((m) => {
                  const isPurchase = m.type === 'PURCHASE';
                  const qty = Number(m.quantity);
                  const displayQty = `${qty > 0 ? '+' : ''}${qty.toLocaleString('en-IN')} MT`;

                  return (
                    <tr
                      key={`${m.type}-${m.id}`}
                      onClick={() => navigate(`/${isPurchase ? 'purchases' : 'sales'}/${m.id}`)}
                      style={{ opacity: m.is_active === false ? 0.6 : 1 }}
                    >
                      <td style={{ whiteSpace: 'nowrap' }}>{formatMovementDate(m.date)}</td>
                      <td>
                        <span
                          className={`stock-type-badge ${
                            isPurchase ? 'stock-type-badge--purchase' : 'stock-type-badge--sale'
                          }`}
                        >
                          {m.type}
                        </span>
                      </td>
                      <td style={{ fontWeight: 500 }}>{m.party_name || '—'}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{m.order_no || '—'}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{m.truck_no || '—'}</td>
                      <td className={`stock-td-right ${isPurchase ? 'stock-qty--in' : 'stock-qty--out'}`}>
                        {displayQty}
                      </td>
                      <td className="stock-td-right" style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                        {formatMetricTons(m.balance)}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="stock-view-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/${isPurchase ? 'purchases' : 'sales'}/${m.id}`);
                          }}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="stock-mobile-list">
            {movements.map((m) => {
              const isPurchase = m.type === 'PURCHASE';
              const qty = Number(m.quantity);
              const displayQty = `${qty > 0 ? '+' : ''}${qty.toLocaleString('en-IN')} MT`;

              return (
                <div
                  key={`${m.type}-${m.id}`}
                  className="stock-card"
                  onClick={() => navigate(`/${isPurchase ? 'purchases' : 'sales'}/${m.id}`)}
                  style={{ opacity: m.is_active === false ? 0.6 : 1 }}
                >
                  <div className="stock-card-top">
                    <span
                      className={`stock-type-badge ${
                        isPurchase ? 'stock-type-badge--purchase' : 'stock-type-badge--sale'
                      }`}
                    >
                      {m.type}
                    </span>
                    <span className={isPurchase ? 'stock-qty--in' : 'stock-qty--out'}>
                      {displayQty}
                    </span>
                  </div>

                  <div className="stock-card-party-row">
                    <div className="stock-card-party">{m.party_name || '—'}</div>
                    <div className="stock-card-date">{formatMovementDate(m.date)}</div>
                  </div>

                  <div className="stock-card-meta">
                    <span>
                      Balance: <strong>{formatMetricTons(m.balance)}</strong>
                    </span>
                    {m.order_no && (
                      <span className="stock-card-meta-item">
                        <FileText size={13} />
                        <span>{m.order_no}</span>
                      </span>
                    )}
                    {m.truck_no && (
                      <span className="stock-card-meta-item">
                        <Truck size={13} />
                        <span>{m.truck_no}</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="stock-pagination">
              <span className="stock-page-info">
                Page {page} of {totalPages}
              </span>
              <div className="stock-page-controls">
                <button
                  type="button"
                  className="stock-page-btn"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="stock-page-btn"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
