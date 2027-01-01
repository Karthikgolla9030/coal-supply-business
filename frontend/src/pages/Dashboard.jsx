import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  ChevronDown,
  ShoppingCart,
  Tag,
  Wallet,
  FileText,
  Users,
} from 'lucide-react';
import { getBusinessDashboard } from '../api/dashboard';
import coalHeroImg from '../assets/coal-hero.jpg';
import './Dashboard.css';

const PERIOD_OPTIONS = [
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

const buildDateParams = (dateRange, customStart, customEnd) => {
  const now = new Date();

  if (dateRange === 'Today') {
    const today = toLocalIsoDate(now);
    return { start_date: today, end_date: today };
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

function SalesBagIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 5h6l-1 3H10L9 5z" />
      <path d="M10 8c-3.2 2-4.5 5.4-4.5 8.5 0 1.9 1.6 3.5 3.5 3.5h6c1.9 0 3.5-1.6 3.5-3.5C18.5 13.4 17.2 10 14 8" />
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

function ProfitBarsIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="6" y1="19" x2="6" y2="14" />
      <line x1="12" y1="19" x2="12" y2="9" />
      <line x1="18" y1="19" x2="18" y2="5" />
    </svg>
  );
}

function StockCubeIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2l8.5 4.9v10.2L12 22l-8.5-4.9V6.9z" />
      <path d="M12 22V12" />
      <path d="M12 12L3.5 6.9" />
      <path d="M20.5 6.9L12 12" />
    </svg>
  );
}

function CardWave({ id, color }) {
  return (
    <svg className="dash-stat-wave" viewBox="0 0 140 44" preserveAspectRatio="none" aria-hidden="true">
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

const SUMMARY_CARDS = [
  {
    key: 'sales',
    label: 'Total Sales',
    field: 'sales_value',
    accentClass: 'dash-stat-icon--sales',
    waveColor: '#3DD1B4',
    icon: <SalesBagIcon />,
  },
  {
    key: 'purchase',
    label: 'Total Purchase',
    field: 'purchase_cost',
    accentClass: 'dash-stat-icon--purchase',
    waveColor: '#5D9BF6',
    icon: <ShoppingCart size={18} strokeWidth={1.9} />,
  },
  {
    key: 'expense',
    label: 'Total Expense',
    field: 'operating_expenses',
    accentClass: 'dash-stat-icon--expense',
    waveColor: '#D7A348',
    icon: <CoinsStackIcon />,
  },
  {
    key: 'profit',
    label: 'Net Profit',
    field: 'net_profit',
    accentClass: 'dash-stat-icon--profit',
    waveColor: '#9A7AF4',
    icon: <ProfitBarsIcon size={18} />,
  },
];

const TRANSACTION_ACTIONS = [
  {
    label: 'Add Purchase',
    path: '/purchases/new',
    variant: 'dash-action-btn--light',
    icon: <ShoppingCart size={20} strokeWidth={1.8} />,
  },
  {
    label: 'Add Sale',
    path: '/sales/new',
    variant: 'dash-action-btn--dark',
    icon: <Tag size={20} strokeWidth={1.8} />,
  },
  {
    label: 'Add Expense',
    path: '/expenses/new',
    variant: 'dash-action-btn--light',
    icon: <Wallet size={20} strokeWidth={1.8} />,
  },
];

const QUICK_ACCESS_ITEMS = [
  {
    label: 'Invoices',
    path: '/invoices',
    icon: <FileText size={22} strokeWidth={1.8} />,
  },
  {
    label: 'Stock',
    path: '/stock',
    icon: <StockCubeIcon />,
  },
  {
    label: 'Parties',
    path: '/customers',
    icon: <Users size={22} strokeWidth={1.8} />,
  },
  {
    label: 'Reports',
    path: '/reports',
    icon: <ProfitBarsIcon size={22} />,
  },
];

export default function Dashboard() {
  const navigate = useNavigate();

  const [dateRange, setDateRange] = useState('This Month');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryTick, setRetryTick] = useState(0);

  const handleRetry = useCallback(() => {
    setRetryTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    const params = buildDateParams(dateRange, customStart, customEnd);
    if (params === null) {
      return undefined;
    }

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
        if (!cancelled) setError('Unable to load business summary. Please try again.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [dateRange, customStart, customEnd, retryTick]);

  const isCustomIncomplete = dateRange === 'Custom Range' && (!customStart || !customEnd);
  const isFetching = loading && !isCustomIncomplete;

  const financials = data?.financials || {};

  return (
    <div className="page-content dash-page">
      <div className="dash-top-row">
        <h1 className="dash-title">Dashboard</h1>

        <div className="dash-period-picker">
          <Calendar size={16} className="dash-period-cal-icon" aria-hidden="true" />
          <span className="dash-period-label">{dateRange}</span>
          <ChevronDown size={15} className="dash-period-chevron" aria-hidden="true" />
          <select
            className="dash-period-select"
            aria-label="Filter dashboard period"
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
          >
            {PERIOD_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      {dateRange === 'Custom Range' && (
        <div className="dash-custom-range">
          <input
            type="date"
            aria-label="Start date"
            className="form-input dash-custom-date"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
          />
          <span className="dash-custom-sep">to</span>
          <input
            type="date"
            aria-label="End date"
            className="form-input dash-custom-date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
          />
        </div>
      )}

      {error && (
        <div className="alert alert-error dash-alert" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleRetry}>
            Retry
          </button>
        </div>
      )}

      <section className="dash-summary-grid" aria-label="Financial Summary">
        {SUMMARY_CARDS.map((card) => {
          const isInitialLoading = isFetching && !data;
          const displayValue = isInitialLoading ? '—' : formatCurrency(financials[card.field]);

          return (
            <article key={card.key} className="dash-stat-card">
              <div className={`dash-stat-icon ${card.accentClass}`} aria-hidden="true">
                {card.icon}
              </div>
              <div className="dash-stat-body">
                <div className="dash-stat-label">{card.label}</div>
                <div className={`dash-stat-value${isFetching ? ' dash-stat-value--loading' : ''}`}>
                  {displayValue}
                </div>
              </div>
              <CardWave id={`dash-wave-${card.key}`} color={card.waveColor} />
            </article>
          );
        })}
      </section>

      <section className="dash-hero-card" aria-label="Coal Supply Operations">
        <div className="dash-hero-media">
          <img
            src={coalHeroImg}
            alt="Coal stockpile and coal transport truck"
            className="dash-hero-img"
          />
        </div>

        <div className="dash-actions-grid">
          {TRANSACTION_ACTIONS.map((action) => (
            <button
              key={action.label}
              type="button"
              className={`dash-action-btn ${action.variant}`}
              onClick={() => navigate(action.path)}
            >
              {action.icon}
              <span>{action.label}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="dash-quick-section" aria-label="Quick Access">
        <div className="dash-quick-header">
          <h2 className="dash-quick-title">Quick Access</h2>
          <div className="dash-quick-divider" aria-hidden="true" />
        </div>

        <div className="dash-quick-grid">
          {QUICK_ACCESS_ITEMS.map((item) => (
            <button
              key={item.label}
              type="button"
              className="dash-quick-card"
              onClick={() => navigate(item.path)}
            >
              <span className="dash-quick-icon" aria-hidden="true">
                {item.icon}
              </span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
