import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getExpenses, getExpenseSummary } from '../api/expenses';
import {
  Search,
  Plus,
  Filter,
  Calendar,
  Tag,
  ChevronDown,
  User,
  Hash,
} from 'lucide-react';
import './Expenses.css';

export const EXPENSE_CATEGORIES = [
  { value: 'TRANSPORT', label: 'Transport' },
  { value: 'LOADING', label: 'Loading' },
  { value: 'UNLOADING', label: 'Unloading' },
  { value: 'LABOUR', label: 'Labour' },
  { value: 'COMMISSION', label: 'Commission' },
  { value: 'WAREHOUSE', label: 'Warehouse' },
  { value: 'ELECTRICITY', label: 'Electricity' },
  { value: 'MAINTENANCE', label: 'Maintenance' },
  { value: 'REPAIRS', label: 'Repairs' },
  { value: 'OFFICE', label: 'Office' },
  { value: 'FUEL', label: 'Fuel' },
  { value: 'OTHER', label: 'Other' },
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

function ReceiptRupeeIcon({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 3v18l2.5-1.5L9 21l3-1.5L15 21l2.5-1.5L20 21V3l-2.5 1.5L15 3l-3 1.5L9 3 6.5 4.5 4 3z" />
      <path d="M9 9h6" />
      <path d="M9 12h6" />
      <path d="M12 9c1.5 0 2.5 1 2.5 2s-1 2-2.5 2H9.5l3.5 4" />
    </svg>
  );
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

function ExpenseCardWave({ id, color }) {
  return (
    <svg className="exp-stat-wave" viewBox="0 0 140 44" preserveAspectRatio="none" aria-hidden="true">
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

export default function Expenses() {
  const navigate = useNavigate();

  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState(null);
  const [count, setCount] = useState(0);

  const [loading, setLoading] = useState(true);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryTick, setRetryTick] = useState(0);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('All Time');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search, 350);

  const handleRetry = useCallback(() => {
    setRetryTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    const dateParams = buildDateRangeParams(dateFilter, customStart, customEnd);
    if (dateParams === null) {
      return undefined;
    }

    let cancelled = false;
    const baseParams = { ...dateParams };
    if (debouncedSearch) baseParams.search = debouncedSearch;
    if (categoryFilter !== 'ALL') baseParams.category = categoryFilter;

    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          setLoading(true);
          setSummaryLoading(true);
          setError(null);
        }

        return Promise.all([
          getExpenses({ ...baseParams, page }),
          getExpenseSummary(baseParams)
            .then((res) => ({ ok: true, data: res.data }))
            .catch(() => ({ ok: false, data: null })),
        ]);
      })
      .then(([listRes, summaryRes]) => {
        if (cancelled) return;
        const listData = listRes.data;
        const rows = Array.isArray(listData) ? listData : (listData?.results || []);
        setExpenses(rows);
        setCount(Array.isArray(listData) ? listData.length : (listData?.count ?? rows.length));
        if (summaryRes.ok) {
          setSummary(summaryRes.data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Failed to load expenses.');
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
  }, [debouncedSearch, categoryFilter, dateFilter, customStart, customEnd, page, retryTick]);

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleCategoryChange = (e) => {
    setCategoryFilter(e.target.value);
    setPage(1);
  };

  const handleDateFilterChange = (e) => {
    setDateFilter(e.target.value);
    setPage(1);
  };

  const handleResetFilters = () => {
    setCategoryFilter('ALL');
    setDateFilter('All Time');
    setCustomStart('');
    setCustomEnd('');
    setPage(1);
  };

  const selectedCategoryLabel =
    categoryFilter === 'ALL'
      ? 'All Categories'
      : EXPENSE_CATEGORIES.find((c) => c.value === categoryFilter)?.label || categoryFilter;

  const hasPanelFilter = categoryFilter !== 'ALL' || dateFilter !== 'All Time';
  const hasAnyFilter = Boolean(debouncedSearch || hasPanelFilter);
  const totalPages = Math.max(1, Math.ceil(count / 50));

  return (
    <div className="page-content exp-page">
      <div className="exp-header-row">
        <div className="exp-heading-group">
          <span className="exp-heading-icon">
            <ReceiptRupeeIcon size={24} />
          </span>
          <h1 className="exp-title">Expenses</h1>
        </div>

        <button
          type="button"
          className="exp-add-btn"
          id="add-expense-btn"
          onClick={() => navigate('/expenses/new')}
        >
          <Plus size={16} strokeWidth={2.2} />
          <span>Add Expense</span>
        </button>
      </div>

      <section className="exp-summary-grid" aria-label="Expense summary metrics">
        <div className="exp-stat-card">
          <div className="exp-stat-icon exp-stat-icon--teal" aria-hidden="true">
            <CoinsStackIcon />
          </div>
          <div className="exp-stat-body">
            <div className="exp-stat-label">Total Expenses</div>
            <div className={`exp-stat-value${summaryLoading && !summary ? ' exp-stat-value--loading' : ''}`}>
              {formatCurrency(summary?.total_expenses)}
            </div>
          </div>
          <ExpenseCardWave id="exp-wave-total" color="#3DD1B4" />
        </div>

        <div className="exp-stat-card">
          <div className="exp-stat-icon exp-stat-icon--blue" aria-hidden="true">
            <Calendar size={18} strokeWidth={1.9} />
          </div>
          <div className="exp-stat-body">
            <div className="exp-stat-label">This Month</div>
            <div className={`exp-stat-value${summaryLoading && !summary ? ' exp-stat-value--loading' : ''}`}>
              {formatCurrency(summary?.this_month)}
            </div>
          </div>
          <ExpenseCardWave id="exp-wave-month" color="#5D9BF6" />
        </div>
      </section>

      <div className="exp-search-row">
        <div className="exp-search-wrap">
          <span className="exp-search-icon" aria-hidden="true">
            <Search size={16} />
          </span>
          <input
            id="expense-search"
            className="exp-search-input"
            type="text"
            placeholder="Search by description, paid to, ref no..."
            value={search}
            onChange={handleSearchChange}
          />
        </div>

        <button
          type="button"
          id="expense-filter-toggle"
          className={`exp-filter-btn${showFilters ? ' is-open' : ''}`}
          aria-label="Filter expenses"
          aria-expanded={showFilters}
          onClick={() => setShowFilters((open) => !open)}
        >
          <Filter size={18} strokeWidth={1.9} />
          {hasPanelFilter && <span className="exp-filter-dot" aria-hidden="true" />}
        </button>
      </div>

      {showFilters && (
        <div className="exp-filter-panel" id="expense-filter-panel">
          <div className="exp-filter-grid">
            <label className="exp-filter-picker" title="Filter by category">
              <Tag size={15} className="exp-filter-icon" aria-hidden="true" />
              <span className="exp-filter-label">{selectedCategoryLabel}</span>
              <ChevronDown size={15} className="exp-filter-chevron" aria-hidden="true" />
              <select
                id="expense-category-filter"
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={handleCategoryChange}
                className="exp-filter-select"
              >
                <option value="ALL">All Categories</option>
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="exp-filter-picker" title="Filter by date range">
              <Calendar size={15} className="exp-filter-icon" aria-hidden="true" />
              <span className="exp-filter-label">{dateFilter}</span>
              <ChevronDown size={15} className="exp-filter-chevron" aria-hidden="true" />
              <select
                id="expense-date-filter"
                aria-label="Filter by date range"
                value={dateFilter}
                onChange={handleDateFilterChange}
                className="exp-filter-select"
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
            <div className="exp-custom-range">
              <input
                type="date"
                aria-label="Start date"
                className="form-input exp-custom-date"
                value={customStart}
                onChange={(e) => {
                  setCustomStart(e.target.value);
                  setPage(1);
                }}
              />
              <span className="exp-custom-sep">to</span>
              <input
                type="date"
                aria-label="End date"
                className="form-input exp-custom-date"
                value={customEnd}
                onChange={(e) => {
                  setCustomEnd(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          )}

          {hasPanelFilter && (
            <div className="exp-filter-reset-row">
              <button type="button" className="exp-filter-reset" onClick={handleResetFilters}>
                Reset Filters
              </button>
            </div>
          )}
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
          Loading expenses…
        </div>
      )}

      {!loading && !error && expenses.length === 0 && (
        <div className="exp-empty">
          <div className="exp-empty-icon-box" aria-hidden="true">
            <ReceiptRupeeIcon size={32} />
          </div>
          <p className="exp-empty-title">
            {hasAnyFilter ? 'No Expenses Found' : 'No Expenses Yet'}
          </p>
        </div>
      )}

      {!loading && !error && expenses.length > 0 && (
        <>
          <div className="desktop-only exp-table-card">
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Category</th>
                    <th>Description</th>
                    <th>Paid To</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                    <th>Ref No.</th>
                    <th style={{ textAlign: 'center' }}>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((exp) => (
                    <tr
                      key={exp.id}
                      onClick={() => navigate(`/expenses/${exp.id}`)}
                      style={{ opacity: exp.is_active ? 1 : 0.6 }}
                    >
                      <td>{formatDateLabel(exp.expense_date)}</td>
                      <td>
                        <span className="exp-cat-pill">{exp.category}</span>
                      </td>
                      <td style={{ fontWeight: 500, whiteSpace: 'normal', maxWidth: '280px' }}>{exp.description}</td>
                      <td>{exp.paid_to || <span style={{ color: 'var(--color-text-faint)' }}>—</span>}</td>
                      <td style={{ textAlign: 'right', fontWeight: 600, color: '#f87171' }}>
                        {formatCurrency(exp.amount)}
                      </td>
                      <td>{exp.reference_no || <span style={{ color: 'var(--color-text-faint)' }}>—</span>}</td>
                      <td style={{ textAlign: 'center' }}>
                        <span className={`exp-status-pill ${!exp.is_active ? 'exp-status-pill--voided' : 'exp-status-pill--recorded'}`}>
                          {!exp.is_active ? 'VOIDED' : 'RECORDED'}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/expenses/${exp.id}`);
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

          <div className="mobile-card-list exp-records-list">
            {expenses.map((exp) => (
              <div
                key={exp.id}
                className={`exp-record-card${!exp.is_active ? ' is-voided' : ''}`}
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/expenses/${exp.id}`)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(`/expenses/${exp.id}`);
                  }
                }}
              >
                <div className="exp-record-top">
                  <p className="exp-record-desc">{exp.description}</p>
                  <span className="exp-record-amount">{formatCurrency(exp.amount)}</span>
                </div>

                <div className="exp-record-mid">
                  <span className="exp-cat-pill">{exp.category}</span>
                  <span className="exp-record-date">
                    <Calendar size={12} aria-hidden="true" />
                    <span>{formatDateLabel(exp.expense_date)}</span>
                  </span>
                </div>

                <div className="exp-record-meta">
                  {exp.paid_to && (
                    <span className="exp-record-chip">
                      <User size={11} aria-hidden="true" />
                      {exp.paid_to}
                    </span>
                  )}
                  {exp.reference_no && (
                    <span className="exp-record-chip">
                      <Hash size={11} aria-hidden="true" />
                      {exp.reference_no}
                    </span>
                  )}
                  <span
                    className={`exp-status-pill ${!exp.is_active ? 'exp-status-pill--voided' : 'exp-status-pill--recorded'}`}
                    style={{ marginLeft: 'auto' }}
                  >
                    {!exp.is_active ? 'VOIDED' : 'RECORDED'}
                  </span>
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
