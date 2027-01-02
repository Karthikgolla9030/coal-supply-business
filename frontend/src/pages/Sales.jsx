import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getSales, getSaleSummary } from '../api/sales';
import { getCustomers } from '../api/customers';
import {
  Search,
  Plus,
  ShoppingCart,
  Layers,
  Tag,
  FileText,
  IndianRupee,
  Users,
  Calendar,
  ChevronDown,
  Truck,
  FilterX,
} from 'lucide-react';
import FilterToggleButton from '../components/FilterToggleButton';
import './Sales.css';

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
    return { sale_date__gte: today, sale_date__lte: today };
  }
  if (dateFilter === 'This Week') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    return { sale_date__gte: toLocalIsoDate(start), sale_date__lte: toLocalIsoDate(end) };
  }
  if (dateFilter === 'This Month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return { sale_date__gte: toLocalIsoDate(start), sale_date__lte: toLocalIsoDate(end) };
  }
  if (dateFilter === 'Last Month') {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return { sale_date__gte: toLocalIsoDate(start), sale_date__lte: toLocalIsoDate(end) };
  }
  if (dateFilter === 'This Quarter') {
    const quarter = Math.floor(now.getMonth() / 3);
    const start = new Date(now.getFullYear(), quarter * 3, 1);
    const end = new Date(now.getFullYear(), quarter * 3 + 3, 0);
    return { sale_date__gte: toLocalIsoDate(start), sale_date__lte: toLocalIsoDate(end) };
  }
  if (dateFilter === 'This Year') {
    const start = new Date(now.getFullYear(), 0, 1);
    const end = new Date(now.getFullYear(), 11, 31);
    return { sale_date__gte: toLocalIsoDate(start), sale_date__lte: toLocalIsoDate(end) };
  }
  if (dateFilter === 'Custom Range') {
    if (!customStart || !customEnd) return null;
    return { sale_date__gte: customStart, sale_date__lte: customEnd };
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

function SaleCardWave({ id, color }) {
  return (
    <svg className="sales-stat-wave" viewBox="0 0 140 44" preserveAspectRatio="none" aria-hidden="true">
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

const getStatusBadgeMeta = (sale) => {
  if (!sale.is_active) {
    return { label: 'VOIDED', className: 'sales-status-pill--voided' };
  }
  if (sale.receivable_status === 'PAID') {
    return { label: 'PAID', className: 'sales-status-pill--paid' };
  }
  if (sale.receivable_status === 'PARTIALLY_PAID') {
    return { label: 'PARTIALLY PAID', className: 'sales-status-pill--partial' };
  }
  if (sale.receivable_status) {
    return { label: sale.receivable_status.replace('_', ' '), className: 'sales-status-pill--pending' };
  }
  return { label: 'RECORDED', className: 'sales-status-pill--paid' };
};

export default function SalesPage() {
  const navigate = useNavigate();

  const [sales, setSales] = useState([]);
  const [summary, setSummary] = useState(null);
  const [count, setCount] = useState(0);

  const [loading, setLoading] = useState(true);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryTick, setRetryTick] = useState(0);

  const [search, setSearch] = useState('');
  const [customerFilter, setCustomerFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('All Time');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const [page, setPage] = useState(1);
  const [customers, setCustomers] = useState([]);

  const debouncedSearch = useDebounce(search, 350);

  const handleRetry = useCallback(() => {
    setRetryTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    getCustomers({ is_active: 'true' })
      .then((res) => setCustomers(res.data.results || res.data || []))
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
    if (customerFilter) baseParams.customer = customerFilter;

    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          setLoading(true);
          setSummaryLoading(true);
          setError(null);
        }

        return Promise.all([
          getSales({ ...baseParams, page }),
          getSaleSummary(baseParams)
            .then((res) => ({ ok: true, data: res.data }))
            .catch(() => ({ ok: false, data: null })),
        ]);
      })
      .then(([listRes, summaryRes]) => {
        if (cancelled) return;
        const listData = listRes.data;
        const rows = Array.isArray(listData) ? listData : (listData?.results || []);
        setSales(rows);
        setCount(Array.isArray(listData) ? listData.length : (listData?.count ?? rows.length));
        if (summaryRes.ok) {
          setSummary(summaryRes.data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Failed to load sales.');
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
  }, [debouncedSearch, customerFilter, dateFilter, customStart, customEnd, page, retryTick]);

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleCustomerChange = (e) => {
    setCustomerFilter(e.target.value);
    setPage(1);
  };

  const handleDateFilterChange = (e) => {
    setDateFilter(e.target.value);
    setPage(1);
  };

  const handleClearFilters = () => {
    setCustomerFilter('');
    setDateFilter('All Time');
    setCustomStart('');
    setCustomEnd('');
    setPage(1);
  };

  const selectedCustomerName =
    customers.find((c) => String(c.id) === String(customerFilter))?.name || 'All Customers';

  const hasPanelFilter = Boolean(
    customerFilter || dateFilter !== 'All Time' || customStart || customEnd
  );
  const hasActiveFilter = Boolean(debouncedSearch || hasPanelFilter);
  const totalPages = Math.max(1, Math.ceil(count / 25));

  const summaryCards = [
    {
      key: 'count',
      label: 'Total Sales',
      value: Number(summary?.total_sales || 0).toLocaleString('en-IN'),
      iconClass: 'sales-stat-icon--teal',
      waveColor: '#3DD1B4',
      icon: <ShoppingCart size={18} strokeWidth={1.9} />,
    },
    {
      key: 'tons',
      label: 'Total Coal Sold',
      value: `${Number(summary?.total_tons || 0).toLocaleString('en-IN')} MT`,
      iconClass: 'sales-stat-icon--blue',
      waveColor: '#5D9BF6',
      icon: <Layers size={18} strokeWidth={1.9} />,
    },
    {
      key: 'value',
      label: 'Total Sales Value',
      value: formatCurrency(summary?.total_sale_value),
      iconClass: 'sales-stat-icon--amber',
      waveColor: '#D7A348',
      icon: <Tag size={18} strokeWidth={1.9} />,
    },
    {
      key: 'gst',
      label: 'Total GST',
      value: formatCurrency(summary?.total_gst),
      iconClass: 'sales-stat-icon--purple',
      waveColor: '#9A7AF4',
      icon: <FileText size={18} strokeWidth={1.9} />,
    },
    {
      key: 'total',
      label: 'Total Including GST',
      value: formatCurrency(summary?.total_including_gst),
      iconClass: 'sales-stat-icon--emerald',
      waveColor: '#3DD1B4',
      icon: <IndianRupee size={18} strokeWidth={1.9} />,
      spanFullOnMobile: true,
    },
  ];

  return (
    <div className="page-content sales-page">
      <div className="sales-header-row">
        <button
          type="button"
          className="sales-add-btn"
          id="add-sale-btn"
          onClick={() => navigate('/sales/new')}
        >
          <Plus size={16} strokeWidth={2.2} />
          <span>Add Sale</span>
        </button>
      </div>

      <section className="sales-summary-grid" aria-label="Sales summary metrics">
        {summaryCards.map((card) => (
          <div
            key={card.key}
            className={`sales-stat-card${card.spanFullOnMobile ? ' sales-stat-card--span' : ''}`}
          >
            <div className={`sales-stat-icon ${card.iconClass}`} aria-hidden="true">
              {card.icon}
            </div>
            <div className="sales-stat-body">
              <div className="sales-stat-label">{card.label}</div>
              <div className={`sales-stat-value${summaryLoading && !summary ? ' sales-stat-value--loading' : ''}`}>
                {card.value}
              </div>
            </div>
            <SaleCardWave id={`sales-wave-${card.key}`} color={card.waveColor} />
          </div>
        ))}
      </section>

      <div className="std-search-row">
        <div className="sales-search-wrap">
          <span className="sales-search-icon" aria-hidden="true">
            <Search size={16} />
          </span>
          <input
            id="sale-search"
            className="sales-search-input"
            type="text"
            placeholder="Search by customer, order no, truck..."
            value={search}
            onChange={handleSearchChange}
          />
        </div>

        <FilterToggleButton
          id="sale-filter-toggle"
          isOpen={showFilters}
          hasActiveFilter={hasPanelFilter}
          ariaLabel="Filter sales"
          ariaControls="sale-filter-panel"
          onClick={() => setShowFilters((open) => !open)}
        />
      </div>

      {showFilters && (
        <div className="std-filter-panel" id="sale-filter-panel">
          <div className="sales-filters-row">
            <label className="sales-filter-picker" title="Filter by customer">
              <Users size={16} className="sales-filter-icon" aria-hidden="true" />
              <span className="sales-filter-label">{selectedCustomerName}</span>
              <ChevronDown size={15} className="sales-filter-chevron" aria-hidden="true" />
              <select
                id="sale-customer-filter"
                aria-label="Filter by customer"
                value={customerFilter}
                onChange={handleCustomerChange}
                className="sales-filter-select"
              >
                <option value="">All Customers</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="sales-filter-picker" title="Filter by date range">
              <Calendar size={16} className="sales-filter-icon" aria-hidden="true" />
              <span className="sales-filter-label">{dateFilter}</span>
              <ChevronDown size={15} className="sales-filter-chevron" aria-hidden="true" />
              <select
                id="sale-date-filter"
                aria-label="Filter by date range"
                value={dateFilter}
                onChange={handleDateFilterChange}
                className="sales-filter-select"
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
            <div className="sales-custom-range">
              <input
                type="date"
                aria-label="Start date"
                className="form-input sales-custom-date"
                value={customStart}
                onChange={(e) => {
                  setCustomStart(e.target.value);
                  setPage(1);
                }}
              />
              <span className="sales-custom-sep">to</span>
              <input
                type="date"
                aria-label="End date"
                className="form-input sales-custom-date"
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
              id="sale-clear-filters"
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
          Loading sales…
        </div>
      )}

      {!loading && !error && sales.length === 0 && (
        <div className="sales-empty">
          <div className="sales-empty-icon-box" aria-hidden="true">
            <FileText size={30} strokeWidth={1.75} />
          </div>
          <p className="sales-empty-title">
            {hasActiveFilter ? 'No Sales Found' : 'No Sales Recorded'}
          </p>
        </div>
      )}

      {!loading && !error && sales.length > 0 && (
        <>
          <div className="desktop-only sales-table-card">
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Customer</th>
                    <th>Order No.</th>
                    <th>Truck No.</th>
                    <th style={{ textAlign: 'right' }}>Quantity</th>
                    <th style={{ textAlign: 'right' }}>Rate / Ton</th>
                    <th style={{ textAlign: 'right' }}>Sale Value</th>
                    <th style={{ textAlign: 'right' }}>GST</th>
                    <th style={{ textAlign: 'right' }}>Total</th>
                    <th style={{ textAlign: 'center' }}>Payment</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {sales.map((s) => {
                    const badge = getStatusBadgeMeta(s);
                    return (
                      <tr
                        key={s.id}
                        onClick={() => navigate(`/sales/${s.id}`)}
                        style={{ opacity: s.is_active ? 1 : 0.6 }}
                      >
                        <td>{formatDateLabel(s.sale_date)}</td>
                        <td style={{ fontWeight: 500 }}>{s.customer_name}</td>
                        <td>{s.sale_order_no || <span style={{ color: 'var(--color-text-faint)' }}>—</span>}</td>
                        <td>{s.truck_no || <span style={{ color: 'var(--color-text-faint)' }}>—</span>}</td>
                        <td style={{ textAlign: 'right', fontWeight: 500 }}>
                          {Number(s.quantity_tons).toLocaleString('en-IN')} MT
                        </td>
                        <td style={{ textAlign: 'right', color: 'var(--color-text-muted)' }}>
                          {formatCurrency(s.rate_per_ton)}
                        </td>
                        <td style={{ textAlign: 'right' }}>{formatCurrency(s.sale_amount)}</td>
                        <td style={{ textAlign: 'right' }}>{formatCurrency(s.gst_amount)}</td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>
                          {formatCurrency(s.total_amount)}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span className={`sales-status-pill ${badge.className}`}>
                            {badge.label}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/sales/${s.id}`);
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
          </div>

          <div className="mobile-card-list sales-records-list">
            {sales.map((s) => {
              const badge = getStatusBadgeMeta(s);
              return (
                <div
                  key={s.id}
                  className={`sales-record-card${!s.is_active ? ' is-voided' : ''}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate(`/sales/${s.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate(`/sales/${s.id}`);
                    }
                  }}
                >
                  <div className="sales-record-top">
                    <h2 className="sales-record-customer">{s.customer_name}</h2>
                    <span className={`sales-status-pill ${badge.className}`}>
                      {badge.label}
                    </span>
                  </div>

                  <div className="sales-record-mid">
                    <span className="sales-record-date">
                      <Calendar size={13} aria-hidden="true" />
                      <span>{formatDateLabel(s.sale_date)}</span>
                    </span>
                    <span className="sales-record-total">{formatCurrency(s.total_amount)}</span>
                  </div>

                  <div className="sales-record-meta">
                    <span className="sales-record-qty">
                      {Number(s.quantity_tons).toLocaleString('en-IN')} MT
                    </span>
                    <span>@ {formatCurrency(s.rate_per_ton)}/MT</span>
                    {s.sale_order_no && (
                      <span className="sales-record-chip">SO: {s.sale_order_no}</span>
                    )}
                    {s.truck_no && (
                      <span className="sales-record-chip">
                        <Truck size={11} aria-hidden="true" />
                        {s.truck_no}
                      </span>
                    )}
                    {s.payment_type && (
                      <span className="sales-record-chip">{s.payment_type}</span>
                    )}
                  </div>
                </div>
              );
            })}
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
