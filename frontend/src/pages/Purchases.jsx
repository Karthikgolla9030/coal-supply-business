import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getPurchases, getPurchaseSummary } from '../api/purchases';
import { getSuppliers } from '../api/suppliers';
import {
  Search,
  ShoppingCart,
  Plus,
  Truck,
  Calendar,
  ChevronDown,
  Layers,
  Tag,
  FileText,
  FilterX,
} from 'lucide-react';
import FilterToggleButton from '../components/FilterToggleButton';
import './Purchases.css';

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
    return { purchase_date__gte: today, purchase_date__lte: today };
  }
  if (dateFilter === 'This Week') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    return { purchase_date__gte: toLocalIsoDate(start), purchase_date__lte: toLocalIsoDate(end) };
  }
  if (dateFilter === 'This Month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return { purchase_date__gte: toLocalIsoDate(start), purchase_date__lte: toLocalIsoDate(end) };
  }
  if (dateFilter === 'Last Month') {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return { purchase_date__gte: toLocalIsoDate(start), purchase_date__lte: toLocalIsoDate(end) };
  }
  if (dateFilter === 'This Quarter') {
    const quarter = Math.floor(now.getMonth() / 3);
    const start = new Date(now.getFullYear(), quarter * 3, 1);
    const end = new Date(now.getFullYear(), quarter * 3 + 3, 0);
    return { purchase_date__gte: toLocalIsoDate(start), purchase_date__lte: toLocalIsoDate(end) };
  }
  if (dateFilter === 'This Year') {
    const start = new Date(now.getFullYear(), 0, 1);
    const end = new Date(now.getFullYear(), 11, 31);
    return { purchase_date__gte: toLocalIsoDate(start), purchase_date__lte: toLocalIsoDate(end) };
  }
  if (dateFilter === 'Custom Range') {
    if (!customStart || !customEnd) return null;
    return { purchase_date__gte: customStart, purchase_date__lte: customEnd };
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

const formatDateLabel = (dateStr) => {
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

function PurchaseCardWave({ id, color }) {
  return (
    <svg className="purch-stat-wave" viewBox="0 0 140 44" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.2" />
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
        strokeOpacity="0.36"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function PurchasesPage() {
  const navigate = useNavigate();

  const [purchases, setPurchases] = useState([]);
  const [summary, setSummary] = useState(null);
  const [count, setCount] = useState(0);

  const [loading, setLoading] = useState(true);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryTick, setRetryTick] = useState(0);

  const [search, setSearch] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('All Time');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const [page, setPage] = useState(1);
  const [suppliers, setSuppliers] = useState([]);

  const debouncedSearch = useDebounce(search, 350);

  const handleRetry = useCallback(() => {
    setRetryTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    getSuppliers({ is_active: 'true' })
      .then((res) => setSuppliers(res.data.results || res.data || []))
      .catch(console.error);
  }, []);

  useEffect(() => {
    const dateParams = buildDateRangeParams(dateFilter, customStart, customEnd);
    if (dateParams === null) {
      return undefined;
    }

    let cancelled = false;
    const baseParams = { ...dateParams };
    if (debouncedSearch) baseParams.search = debouncedSearch;
    if (supplierFilter) baseParams.supplier = supplierFilter;

    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          setLoading(true);
          setSummaryLoading(true);
          setError(null);
        }

        return Promise.all([
          getPurchases({ ...baseParams, page }),
          getPurchaseSummary(baseParams)
            .then((res) => ({ ok: true, data: res.data }))
            .catch(() => ({ ok: false, data: null })),
        ]);
      })
      .then(([listRes, summaryRes]) => {
        if (cancelled) return;
        const listData = listRes.data;
        const rows = Array.isArray(listData) ? listData : (listData?.results || []);
        setPurchases(rows);
        setCount(Array.isArray(listData) ? listData.length : (listData?.count ?? rows.length));
        if (summaryRes.ok) {
          setSummary(summaryRes.data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Failed to load purchases.');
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
  }, [debouncedSearch, supplierFilter, dateFilter, customStart, customEnd, page, retryTick]);

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleSupplierChange = (e) => {
    setSupplierFilter(e.target.value);
    setPage(1);
  };

  const handleDateFilterChange = (e) => {
    setDateFilter(e.target.value);
    setPage(1);
  };

  const handleClearFilters = () => {
    setSupplierFilter('');
    setDateFilter('All Time');
    setCustomStart('');
    setCustomEnd('');
    setPage(1);
  };

  const selectedSupplierName =
    suppliers.find((s) => String(s.id) === String(supplierFilter))?.name || 'All Suppliers';

  const hasPanelFilter = Boolean(
    supplierFilter || dateFilter !== 'All Time' || customStart || customEnd
  );
  const hasActiveFilter = Boolean(debouncedSearch || hasPanelFilter);
  const totalPages = Math.max(1, Math.ceil(count / 25));

  const summaryCards = [
    {
      key: 'count',
      label: 'Total Purchases',
      value: Number(summary?.total_purchases || 0).toLocaleString('en-IN'),
      iconClass: 'purch-stat-icon--teal',
      waveColor: '#3DD1B4',
      icon: <ShoppingCart size={18} strokeWidth={1.9} />,
    },
    {
      key: 'tons',
      label: 'Total Coal Purchased',
      value: `${Number(summary?.total_tons || 0).toLocaleString('en-IN')} MT`,
      iconClass: 'purch-stat-icon--blue',
      waveColor: '#5D9BF6',
      icon: <Layers size={18} strokeWidth={1.9} />,
    },
    {
      key: 'value',
      label: 'Total Purchase Value',
      value: formatCurrency(summary?.total_purchase_value),
      iconClass: 'purch-stat-icon--amber',
      waveColor: '#D7A348',
      icon: <Tag size={18} strokeWidth={1.9} />,
    },
    {
      key: 'gst',
      label: 'Total GST',
      value: formatCurrency(summary?.total_gst),
      iconClass: 'purch-stat-icon--purple',
      waveColor: '#9A7AF4',
      icon: <FileText size={18} strokeWidth={1.9} />,
    },
  ];

  return (
    <div className="page-content purch-page">
      <div className="purch-header-row">
        <button
          type="button"
          className="purch-add-btn"
          id="add-purchase-btn"
          onClick={() => navigate('/purchases/new')}
        >
          <Plus size={16} strokeWidth={2.2} />
          <span>Add Purchase</span>
        </button>
      </div>

      <section className="purch-summary-grid" aria-label="Purchase summary metrics">
        {summaryCards.map((card) => (
          <div key={card.key} className="purch-stat-card">
            <div className={`purch-stat-icon ${card.iconClass}`} aria-hidden="true">
              {card.icon}
            </div>
            <div className="purch-stat-body">
              <div className="purch-stat-label">{card.label}</div>
              <div className={`purch-stat-value${summaryLoading && !summary ? ' purch-stat-value--loading' : ''}`}>
                {card.value}
              </div>
            </div>
            <PurchaseCardWave id={`purch-wave-${card.key}`} color={card.waveColor} />
          </div>
        ))}
      </section>

      <div className="std-search-row">
        <div className="purch-search-wrap">
          <span className="purch-search-icon" aria-hidden="true">
            <Search size={16} />
          </span>
          <input
            id="purchase-search"
            className="purch-search-input"
            type="text"
            placeholder="Search by supplier, order no, truck..."
            value={search}
            onChange={handleSearchChange}
          />
        </div>

        <FilterToggleButton
          id="purchase-filter-toggle"
          isOpen={showFilters}
          hasActiveFilter={hasPanelFilter}
          ariaLabel="Filter purchases"
          ariaControls="purchase-filter-panel"
          onClick={() => setShowFilters((open) => !open)}
        />
      </div>

      {showFilters && (
        <div className="std-filter-panel" id="purchase-filter-panel">
          <div className={`purch-filters-row${suppliers.length <= 1 ? ' purch-filters-row--single' : ''}`}>
            {suppliers.length > 1 && (
              <label className="purch-filter-picker" title="Filter by supplier">
                <Truck size={16} className="purch-filter-icon" aria-hidden="true" />
                <span className="purch-filter-label">{selectedSupplierName}</span>
                <ChevronDown size={15} className="purch-filter-chevron" aria-hidden="true" />
                <select
                  id="purchase-supplier-filter"
                  aria-label="Filter by supplier"
                  value={supplierFilter}
                  onChange={handleSupplierChange}
                  className="purch-filter-select"
                >
                  <option value="">All Suppliers</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="purch-filter-picker" title="Filter by date range">
              <Calendar size={16} className="purch-filter-icon" aria-hidden="true" />
              <span className="purch-filter-label">{dateFilter}</span>
              <ChevronDown size={15} className="purch-filter-chevron" aria-hidden="true" />
              <select
                id="purchase-date-filter"
                aria-label="Filter by date range"
                value={dateFilter}
                onChange={handleDateFilterChange}
                className="purch-filter-select"
              >
                {DATE_FILTER_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {dateFilter === 'Custom Range' && (
            <div className="purch-custom-range">
              <input
                type="date"
                aria-label="Start date"
                className="form-input purch-custom-date"
                value={customStart}
                onChange={(e) => {
                  setCustomStart(e.target.value);
                  setPage(1);
                }}
              />
              <span className="purch-custom-sep">to</span>
              <input
                type="date"
                aria-label="End date"
                className="form-input purch-custom-date"
                value={customEnd}
                onChange={(e) => {
                  setCustomEnd(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          )}

          <div className="std-filter-footer">
            <button
              type="button"
              id="purchase-clear-filters"
              className="std-clear-btn"
              onClick={handleClearFilters}
              disabled={!hasPanelFilter}
            >
              <FilterX size={14} />
              <span>Clear Filters</span>
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{error}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleRetry}>
            Retry
          </button>
        </div>
      )}

      {loading && (
        <div className="loading-state">
          <div className="spinner" style={{ margin: '0 auto var(--space-3)' }} />
          Loading purchases…
        </div>
      )}

      {!loading && !error && purchases.length === 0 && (
        <div className="purch-empty">
          <div className="purch-empty-icon-box" aria-hidden="true">
            <ShoppingCart size={30} strokeWidth={1.75} />
          </div>
          <p className="purch-empty-title">
            {hasActiveFilter ? 'No Purchases Found' : 'No Purchases Recorded'}
          </p>
        </div>
      )}

      {!loading && !error && purchases.length > 0 && (
        <>
          <div className="desktop-only purch-table-card">
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Supplier</th>
                    <th>Order No.</th>
                    <th>Truck No.</th>
                    <th style={{ textAlign: 'right' }}>Quantity</th>
                    <th style={{ textAlign: 'right' }}>Rate / Ton</th>
                    <th style={{ textAlign: 'right' }}>Total</th>
                    <th style={{ textAlign: 'center' }}>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {purchases.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => navigate(`/purchases/${p.id}`)}
                      style={{ opacity: p.is_active ? 1 : 0.6 }}
                    >
                      <td>{formatDateLabel(p.purchase_date)}</td>
                      <td style={{ fontWeight: 500 }}>{p.supplier_name}</td>
                      <td>{p.purchase_order_no || <span style={{ color: 'var(--color-text-faint)' }}>—</span>}</td>
                      <td>{p.truck_no || <span style={{ color: 'var(--color-text-faint)' }}>—</span>}</td>
                      <td style={{ textAlign: 'right', fontWeight: 500 }}>
                        {Number(p.quantity_tons).toLocaleString('en-IN')} MT
                      </td>
                      <td style={{ textAlign: 'right', color: 'var(--color-text-muted)' }}>
                        {formatCurrency(p.rate_per_ton)}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        {formatCurrency(p.total_amount)}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className={`purch-status-pill ${!p.is_active ? 'purch-status-pill--voided' : 'purch-status-pill--recorded'}`}>
                          {!p.is_active ? 'VOIDED' : 'RECORDED'}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/purchases/${p.id}`);
                          }}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mobile-card-list purch-records-list">
            {purchases.map((p) => (
              <div
                key={p.id}
                className={`purch-record-card${!p.is_active ? ' is-voided' : ''}`}
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/purchases/${p.id}`)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(`/purchases/${p.id}`);
                  }
                }}
              >
                <div className="purch-record-top">
                  <h2 className="purch-record-supplier">{p.supplier_name}</h2>
                  <span className={`purch-status-pill ${!p.is_active ? 'purch-status-pill--voided' : 'purch-status-pill--recorded'}`}>
                    {!p.is_active ? 'VOIDED' : 'RECORDED'}
                  </span>
                </div>

                <div className="purch-record-mid">
                  <span className="purch-record-date">
                    <Calendar size={13} aria-hidden="true" />
                    <span>{formatDateLabel(p.purchase_date)}</span>
                  </span>
                  <span className="purch-record-total">{formatCurrency(p.total_amount)}</span>
                </div>

                <div className="purch-record-meta">
                  <span className="purch-record-qty">
                    {Number(p.quantity_tons).toLocaleString('en-IN')} MT
                  </span>
                  <span>@ {formatCurrency(p.rate_per_ton)}/MT</span>
                  {p.purchase_order_no && (
                    <span className="purch-record-chip">PO: {p.purchase_order_no}</span>
                  )}
                  {p.truck_no && (
                    <span className="purch-record-chip">
                      <Truck size={11} aria-hidden="true" />
                      {p.truck_no}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="pagination">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                ← Prev
              </button>
              <span className="pagination-info">Page {page} of {totalPages}</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
