import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  ChevronDown,
  ChevronRight,
  Clock,
  TrendingUp,
  ShoppingCart,
  Tag,
  Wallet,
  Home,
  Plus,
  User,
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

const formatCurrency = (amount) => {
  const num = Number(amount || 0);
  const showDecimals = num === 0 || !Number.isInteger(num);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(num);
};

const formatActivityDate = (isoDate) => {
  if (!isoDate) return '';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return String(isoDate);
  return parsed.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
};

function CoinsStackIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <ellipse cx="12" cy="7" rx="6.5" ry="2.5" />
      <path d="M5.5 7v5c0 1.38 2.91 2.5 6.5 2.5s6.5-1.12 6.5-2.5V7" />
      <path d="M5.5 12v5c0 1.38 2.91 2.5 6.5 2.5s6.5-1.12 6.5-2.5v-5" />
    </svg>
  );
}

function ProfitBarsIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="6" y1="19" x2="6" y2="14" />
      <line x1="12" y1="19" x2="12" y2="10" />
      <line x1="18" y1="19" x2="18" y2="5" />
    </svg>
  );
}

function StockCubeIcon({ size = 21 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2l8.5 4.9v10.2L12 22l-8.5-4.9V6.9z" />
      <path d="M12 22V12" />
      <path d="M12 12L3.5 6.9" />
      <path d="M20.5 6.9L12 12" />
    </svg>
  );
}

function EmptyActivityIcon() {
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="8" y="6" width="28" height="32" rx="6" />
      <line x1="15" y1="15" x2="29" y2="15" />
      <line x1="15" y1="22" x2="29" y2="22" />
      <line x1="15" y1="29" x2="23" y2="29" />
    </svg>
  );
}

const SUMMARY_METRICS = [
  {
    key: 'sales',
    label: 'Sales',
    field: 'sales_value',
    accentClass: 'home-metric-icon--sales',
    icon: <TrendingUp size={17} strokeWidth={2.2} />,
  },
  {
    key: 'purchase',
    label: 'Purchase',
    field: 'purchase_cost',
    accentClass: 'home-metric-icon--purchase',
    icon: <ShoppingCart size={17} strokeWidth={2} />,
  },
  {
    key: 'expense',
    label: 'Expense',
    field: 'operating_expenses',
    accentClass: 'home-metric-icon--expense',
    icon: <CoinsStackIcon size={17} />,
  },
  {
    key: 'profit',
    label: 'Profit',
    field: 'net_profit',
    accentClass: 'home-metric-icon--profit',
    icon: <ProfitBarsIcon size={17} />,
  },
];

const ACTIVITY_META = {
  SALE: {
    title: 'Sale Entry Added',
    badgeClass: 'home-act-icon--sale',
    routePrefix: '/sales',
    icon: <Tag size={15} strokeWidth={2} />,
  },
  PURCHASE: {
    title: 'Purchase Entry Added',
    badgeClass: 'home-act-icon--purchase',
    routePrefix: '/purchases',
    icon: <ShoppingCart size={15} strokeWidth={2} />,
  },
  EXPENSE: {
    title: 'Expense Entry Added',
    badgeClass: 'home-act-icon--expense',
    routePrefix: '/expenses',
    icon: <Wallet size={15} strokeWidth={2} />,
  },
};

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
  const recentActivity = Array.isArray(data?.recent_activity) ? data.recent_activity : [];
  const isInitialLoading = isFetching && !data;

  const formattedMetrics = SUMMARY_METRICS.map((metric) => ({
    ...metric,
    displayValue: isInitialLoading ? '—' : formatCurrency(financials[metric.field]),
  }));
  const needsCompactTwoByTwo = formattedMetrics.some((m) => m.displayValue.length > 9);

  return (
    <div className="page-content home-page">
      {/* Hero Banner — original coal & yellow lorry visual preserved cleanly */}
      <section className="home-hero-card" aria-label="Coal Supply Operations">
        <img
          src={coalHeroImg}
          alt="Coal stockpile and yellow coal transport lorry"
          className="home-hero-img"
        />
      </section>

      {error && (
        <div className="alert alert-error home-alert" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleRetry}>
            Retry
          </button>
        </div>
      )}

      {/* Business Summary Card */}
      <section className="home-surface-card home-summary-card" aria-labelledby="home-summary-heading">
        <div className="home-card-header">
          <div className="home-card-title-group">
            <span className="home-title-icon" aria-hidden="true">
              <ProfitBarsIcon size={18} />
            </span>
            <h1 id="home-summary-heading" className="home-card-title">
              Business Summary
            </h1>
          </div>

          <div className="home-period-picker">
            <Calendar size={15} className="home-period-cal-icon" aria-hidden="true" />
            <span className="home-period-label">{dateRange}</span>
            <ChevronDown size={14} className="home-period-chevron" aria-hidden="true" />
            <select
              className="home-period-select"
              aria-label="Filter business summary period"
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
          <div className="home-custom-range">
            <input
              type="date"
              aria-label="Start date"
              className="form-input home-custom-date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
            />
            <span className="home-custom-sep">to</span>
            <input
              type="date"
              aria-label="End date"
              className="form-input home-custom-date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
            />
          </div>
        )}

        <div className={`home-metrics-grid${needsCompactTwoByTwo ? ' home-metrics-grid--two-col-mobile' : ''}`}>
          {formattedMetrics.map((metric) => (
            <div key={metric.key} className="home-metric-cell">
              <div className={`home-metric-icon ${metric.accentClass}`} aria-hidden="true">
                {metric.icon}
              </div>
              <div className="home-metric-label">{metric.label}</div>
              <div className={`home-metric-value${isFetching ? ' home-metric-value--loading' : ''}`}>
                {metric.displayValue}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Activity Card */}
      <section className="home-surface-card home-activity-card" aria-labelledby="home-activity-heading">
        <div className="home-card-header home-activity-header">
          <div className="home-card-title-group">
            <span className="home-title-icon" aria-hidden="true">
              <Clock size={18} strokeWidth={2} />
            </span>
            <h2 id="home-activity-heading" className="home-card-title">
              Recent Activity
            </h2>
          </div>

          <button
            type="button"
            className="home-view-all-btn"
            onClick={() => navigate('/reports')}
          >
            <span>View All</span>
            <ChevronRight size={15} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        {isFetching && !data ? (
          <div className="home-activity-empty" aria-live="polite">
            <div className="spinner" />
          </div>
        ) : recentActivity.length === 0 ? (
          <div className="home-activity-empty">
            <div className="home-empty-icon">
              <EmptyActivityIcon />
            </div>
            <div className="home-empty-text">No recent activity yet</div>
          </div>
        ) : (
          <div className="home-activity-list">
            {recentActivity.slice(0, 5).map((act, index) => {
              const meta = ACTIVITY_META[act.type] || ACTIVITY_META.EXPENSE;
              const partyDesc = act.type === 'SALE'
                ? `to ${act.party}`
                : act.type === 'PURCHASE'
                  ? `from ${act.party}`
                  : act.party;

              return (
                <button
                  key={`${act.type}-${act.id}-${index}`}
                  type="button"
                  className="home-activity-row"
                  onClick={() => navigate(`${meta.routePrefix}/${act.id}`)}
                >
                  <div className="home-activity-left">
                    <span className={`home-act-icon ${meta.badgeClass}`} aria-hidden="true">
                      {meta.icon}
                    </span>
                    <div className="home-activity-text">
                      <span className="home-activity-name">{meta.title}</span>
                      <span className="home-activity-sub">
                        {act.quantity ? `${Number(act.quantity).toLocaleString('en-IN')} MT · ` : ''}
                        {partyDesc}
                      </span>
                    </div>
                  </div>
                  <div className="home-activity-right">
                    <span className="home-activity-amount">{formatCurrency(act.amount)}</span>
                    <span className="home-activity-date">{formatActivityDate(act.date)}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Fixed Mobile Bottom Navigation */}
      <nav className="home-bottom-nav" aria-label="Bottom Navigation">
        <button
          type="button"
          className="home-nav-item home-nav-item--active"
          aria-current="page"
          onClick={() => navigate('/')}
        >
          <span className="home-nav-active-pill">
            <Home size={20} strokeWidth={2} aria-hidden="true" />
            <span>Home</span>
          </span>
        </button>

        <button
          type="button"
          className="home-nav-item"
          onClick={() => navigate('/stock')}
        >
          <StockCubeIcon size={21} />
          <span>Stock</span>
        </button>

        <button
          type="button"
          className="home-nav-item home-nav-item--center"
          aria-label="Create Invoice"
          onClick={() => navigate('/invoices/new')}
        >
          <span className="home-nav-fab" aria-hidden="true">
            <Plus size={22} strokeWidth={2.4} />
          </span>
          <span>Invoice</span>
        </button>

        <button
          type="button"
          className="home-nav-item"
          onClick={() => navigate('/reports')}
        >
          <ProfitBarsIcon size={21} />
          <span>Analytics</span>
        </button>

        <button
          type="button"
          className="home-nav-item"
          onClick={() => navigate('/business-profile')}
        >
          <User size={21} strokeWidth={1.9} aria-hidden="true" />
          <span>Profile</span>
        </button>
      </nav>
    </div>
  );
}
