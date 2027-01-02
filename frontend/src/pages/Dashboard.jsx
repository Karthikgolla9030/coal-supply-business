import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  TrendingUp,
  ShoppingCart,
  Tag,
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
  const showDecimals = !Number.isInteger(num);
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
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

function CoinsStackIcon({ size = 17 }) {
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
    <svg width="42" height="42" viewBox="0 0 44 44" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="8" y="6" width="28" height="32" rx="6" />
      <line x1="15" y1="15" x2="29" y2="15" />
      <line x1="15" y1="22" x2="29" y2="22" />
      <line x1="15" y1="29" x2="23" y2="29" />
    </svg>
  );
}

function MetricCardWave({ id, color }) {
  return (
    <svg className="home-metric-wave" viewBox="0 0 140 38" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M0,38 C32,37 52,29 76,30 C98,31 114,19 128,18 C134,17 137,13 140,11 L140,38 Z"
        fill={`url(#${id})`}
      />
      <path
        d="M0,38 C32,37 52,29 76,30 C98,31 114,19 128,18 C134,17 137,13 140,11"
        fill="none"
        stroke={color}
        strokeOpacity="0.4"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

const SUMMARY_METRICS = [
  {
    key: 'sales',
    label: 'Sales',
    field: 'sales_value',
    accentClass: 'home-metric-icon--sales',
    waveColor: '#3dd1b4',
    icon: <TrendingUp size={17} strokeWidth={2.2} />,
  },
  {
    key: 'purchase',
    label: 'Purchase',
    field: 'purchase_cost',
    accentClass: 'home-metric-icon--purchase',
    waveColor: '#5d9bf6',
    icon: <ShoppingCart size={17} strokeWidth={2} />,
  },
  {
    key: 'expense',
    label: 'Expense',
    field: 'operating_expenses',
    accentClass: 'home-metric-icon--expense',
    waveColor: '#eab958',
    icon: <CoinsStackIcon size={17} />,
  },
  {
    key: 'profit',
    label: 'Profit',
    field: 'net_profit',
    accentClass: 'home-metric-icon--profit',
    waveColor: '#9a7af4',
    icon: <ProfitBarsIcon size={17} />,
  },
];

const ACTIVITY_META = {
  SALE: {
    label: 'Sale',
    prefix: 'SAL',
    badgeClass: 'home-act-badge--sale',
    routePrefix: '/sales',
    icon: <Tag size={16} strokeWidth={1.9} />,
  },
  PURCHASE: {
    label: 'Purchase',
    prefix: 'PCH',
    badgeClass: 'home-act-badge--purchase',
    routePrefix: '/purchases',
    icon: <ShoppingCart size={16} strokeWidth={1.9} />,
  },
  EXPENSE: {
    label: 'Expense',
    prefix: 'EXP',
    badgeClass: 'home-act-badge--expense',
    routePrefix: '/expenses',
    icon: <CoinsStackIcon size={16} />,
  },
};

const formatActivityHeading = (act, meta) => {
  const ref = act.reference || (act.id != null ? `${meta.prefix}-${String(act.id).padStart(5, '0')}` : '');
  return ref ? `${meta.label} ${ref}` : `${meta.label} Entry`;
};

export default function Dashboard() {
  const navigate = useNavigate();

  const [dateRange, setDateRange] = useState('This Month');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryTick, setRetryTick] = useState(0);

  const dropdownRef = useRef(null);

  const handleRetry = useCallback(() => {
    setRetryTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    if (!dropdownOpen) return undefined;

    const handleOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [dropdownOpen]);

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

  const handleSelectPeriod = (option) => {
    setDateRange(option);
    setDropdownOpen(false);
  };

  return (
    <div className="page-content home-page">
      {/* Coal Mining Hero Banner — preserved unmodified */}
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

      {/* Business Summary Section */}
      <section className="home-surface-section" aria-labelledby="home-summary-heading">
        <div className="home-section-header">
          <div className="home-section-title-group">
            <span className="home-title-icon" aria-hidden="true">
              <ProfitBarsIcon size={18} />
            </span>
            <h1 id="home-summary-heading" className="home-section-title">
              Business Summary
            </h1>
          </div>

          {/* Custom Styled Period Dropdown (No Icons Next to Options) */}
          <div className="home-period-dropdown" ref={dropdownRef}>
            <button
              type="button"
              className={`home-period-trigger${dropdownOpen ? ' is-open' : ''}`}
              aria-haspopup="listbox"
              aria-expanded={dropdownOpen}
              aria-label="Filter business summary period"
              onClick={() => setDropdownOpen((open) => !open)}
            >
              <span className="home-period-trigger-text">{dateRange}</span>
              <ChevronDown
                size={15}
                className={`home-period-chevron${dropdownOpen ? ' is-open' : ''}`}
                aria-hidden="true"
              />
            </button>

            {dropdownOpen && (
              <div
                className="home-period-menu"
                role="listbox"
                aria-label="Period options"
              >
                {PERIOD_OPTIONS.map((option) => {
                  const selected = dateRange === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      className={`home-period-option${selected ? ' is-selected' : ''}`}
                      onClick={() => handleSelectPeriod(option)}
                    >
                      <span>{option}</span>
                      {selected && (
                        <Check size={15} strokeWidth={2.4} className="home-period-check" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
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

        {/* 2x2 Financial Summary Cards Grid */}
        <div className="home-summary-grid">
          {formattedMetrics.map((metric) => (
            <article key={metric.key} className="home-metric-card">
              <div className={`home-metric-icon ${metric.accentClass}`} aria-hidden="true">
                {metric.icon}
              </div>
              <div className="home-metric-body">
                <div className="home-metric-label">{metric.label}</div>
                <div className={`home-metric-value${isFetching ? ' home-metric-value--loading' : ''}`}>
                  {metric.displayValue}
                </div>
              </div>
              <MetricCardWave id={`home-wave-${metric.key}`} color={metric.waveColor} />
            </article>
          ))}
        </div>
      </section>

      {/* Recent Activity Section */}
      <section className="home-surface-section home-activity-section" aria-labelledby="home-activity-heading">
        <div className="home-section-header home-activity-header">
          <div className="home-section-title-group">
            <span className="home-title-icon" aria-hidden="true">
              <Clock size={18} strokeWidth={2} />
            </span>
            <h2 id="home-activity-heading" className="home-section-title">
              Recent Activity
            </h2>
          </div>

          <button
            type="button"
            className="home-view-all-btn"
            onClick={() => navigate('/reports')}
          >
            <span>View All</span>
            <ChevronRight size={15} strokeWidth={2.2} aria-hidden="true" />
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
              const secondaryText = act.quantity
                ? `${act.party} · ${Number(act.quantity).toLocaleString('en-IN')} MT`
                : act.party;

              return (
                <button
                  key={`${act.type}-${act.id}-${index}`}
                  type="button"
                  className="home-activity-row"
                  onClick={() => navigate(`${meta.routePrefix}/${act.id}`)}
                >
                  <div className="home-activity-left">
                    <span className={`home-act-badge ${meta.badgeClass}`} aria-hidden="true">
                      {meta.icon}
                    </span>
                    <div className="home-activity-text">
                      <span className="home-activity-title">
                        {formatActivityHeading(act, meta)}
                      </span>
                      <span className="home-activity-sub">{secondaryText}</span>
                    </div>
                  </div>

                  <div className="home-activity-right">
                    <span className="home-activity-amount">
                      {formatCurrency(act.amount)}
                    </span>
                    <span className="home-activity-date">
                      {formatActivityDate(act.date)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Fixed Premium Floating Bottom Navigation */}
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
            <Plus size={22} strokeWidth={2.5} />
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
