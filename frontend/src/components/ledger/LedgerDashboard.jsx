import { useState, useEffect, useMemo } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Calendar,
  FileText,
  History,
  RefreshCw,
  Send,
  Users,
} from 'lucide-react';
import { ledgerApi } from '../../api/ledger';
import {
  LedgerFilterDropdown,
  LedgerStatusBadge,
  LedgerSummaryCard,
} from './LedgerShared';

const PERIOD_OPTIONS = [
  { value: 'ALL_TIME', label: 'All Time' },
  { value: 'THIS_MONTH', label: 'This Month' },
  { value: 'LAST_MONTH', label: 'Last Month' },
  { value: 'CUSTOM', label: 'Custom Range' },
];

const toLocalIsoDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatMoney = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);

export default function LedgerDashboard({ refreshKey = 0, onViewAll }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dateFilter, setDateFilter] = useState('ALL_TIME');
  const [customDates, setCustomDates] = useState({ start: '', end: '' });
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    if (dateFilter === 'CUSTOM' && (!customDates.start || !customDates.end)) {
      return undefined;
    }

    let cancelled = false;
    const filters = {};
    const now = new Date();

    if (dateFilter === 'THIS_MONTH') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      filters.start_date = toLocalIsoDate(start);
      filters.end_date = toLocalIsoDate(now);
    } else if (dateFilter === 'LAST_MONTH') {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0);
      filters.start_date = toLocalIsoDate(start);
      filters.end_date = toLocalIsoDate(end);
    } else if (dateFilter === 'CUSTOM' && customDates.start && customDates.end) {
      filters.start_date = customDates.start;
      filters.end_date = customDates.end;
    }

    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          setLoading(true);
          setError(null);
        }
        return ledgerApi.getLedgerDashboard(filters);
      })
      .then((res) => {
        if (!cancelled) setData(res.data || res);
      })
      .catch(() => {
        if (!cancelled) setError('Failed to load financial overview.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [dateFilter, customDates.start, customDates.end, refreshKey, retryTick]);

  const recentActivity = useMemo(() => {
    const activities = [];
    const pmts = data?.recent_payments || [];
    const invs = data?.recent_invoices || [];

    pmts.forEach((p) => {
      activities.push({
        id: `pay-${p.id}`,
        date: p.payment_date,
        rawDate: new Date(p.payment_date),
        kind: 'payment',
        shortType: 'Payment',
        party: p.party_name,
        reference: p.reference || '—',
        amount: p.amount,
        isPositive: p.transaction_type === 'RECEIVABLE',
        status: p.status || 'RECORDED',
      });
    });

    invs.forEach((inv) => {
      activities.push({
        id: `inv-${inv.id}`,
        date: inv.invoice_date || inv.created_at?.split('T')[0],
        rawDate: new Date(inv.invoice_date || inv.created_at),
        kind: 'invoice',
        shortType: 'Invoice',
        party: inv.customer_name,
        reference: inv.invoice_number || `INV-${inv.id}`,
        amount: inv.total_amount,
        isPositive: true,
        status: inv.ledger_status || 'PENDING',
      });
    });

    activities.sort((a, b) => b.rawDate - a.rawDate);
    return activities.slice(0, 5);
  }, [data]);

  const selectedPeriodLabel =
    PERIOD_OPTIONS.find((opt) => opt.value === dateFilter)?.label || 'All Time';

  if (loading && !data) {
    return (
      <div className="ml-loading">
        <div className="spinner ml-loading-spinner" />
        Loading financial overview…
      </div>
    );
  }

  if (error) {
    return (
      <div className="alert alert-danger ml-alert">
        <AlertCircle size={18} />
        <span>{error}</span>
        <button
          type="button"
          className="ml-clear-btn"
          style={{ marginLeft: 'auto' }}
          onClick={() => setRetryTick((t) => t + 1)}
        >
          <RefreshCw size={14} />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  const {
    to_receive = 0,
    to_pay = 0,
    received = 0,
    paid = 0,
  } = data || {};

  return (
    <div className="ml-overview-stack">
      {/* Period Selector */}
      <div className="ml-period-bar">
        <LedgerFilterDropdown
          id="ml-overview-period"
          ariaLabel="Select period"
          icon={Calendar}
          displayLabel={selectedPeriodLabel}
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          options={PERIOD_OPTIONS}
          className="ml-picker--period"
        />

        {dateFilter === 'CUSTOM' && (
          <div className="ml-custom-date-grid" style={{ width: '100%' }}>
            <input
              type="date"
              className="ml-date-input"
              aria-label="Start date"
              value={customDates.start}
              onChange={(e) => setCustomDates((prev) => ({ ...prev, start: e.target.value }))}
            />
            <input
              type="date"
              className="ml-date-input"
              aria-label="End date"
              value={customDates.end}
              onChange={(e) => setCustomDates((prev) => ({ ...prev, end: e.target.value }))}
            />
          </div>
        )}
      </div>

      {/* Four Financial Summary Cards (No Financial Position section) */}
      <section className="ml-summary-grid" aria-label="Financial summary">
        <LedgerSummaryCard
          label="To Receive"
          value={formatMoney(to_receive)}
          icon={Users}
          iconTone="teal"
          waveId="ml-wave-receive"
          waveColor="#3DD1B4"
        />
        <LedgerSummaryCard
          label="To Pay"
          value={formatMoney(to_pay)}
          icon={ArrowUpRight}
          iconTone="amber"
          waveId="ml-wave-pay"
          waveColor="#D7A348"
        />
        <LedgerSummaryCard
          label="Received"
          value={formatMoney(received)}
          icon={ArrowDown}
          iconTone="green"
          waveId="ml-wave-received"
          waveColor="#2DD4A8"
        />
        <LedgerSummaryCard
          label="Paid"
          value={formatMoney(paid)}
          icon={ArrowUp}
          iconTone="blue"
          waveId="ml-wave-paid"
          waveColor="#5D9BF6"
        />
      </section>

      {/* Recent Activity */}
      <section className="ml-card" aria-labelledby="ml-recent-activity-title">
        <div className="ml-card-header">
          <div className="ml-card-title-group">
            <History size={18} className="ml-card-title-icon" aria-hidden="true" />
            <h2 id="ml-recent-activity-title" className="ml-card-title">
              Recent Activity
            </h2>
          </div>

          <button
            type="button"
            id="ml-overview-view-all"
            className="ml-view-all-btn"
            onClick={onViewAll}
          >
            <span>View All</span>
            <ArrowRight size={14} strokeWidth={2} />
          </button>
        </div>

        {recentActivity.length > 0 ? (
          <div className="ml-activity-list">
            {recentActivity.map((item) => {
              const Icon = item.kind === 'payment' ? Send : FileText;
              return (
                <div key={item.id} className="ml-activity-row">
                  <div className="ml-activity-left">
                    <div className="ml-activity-icon-box" aria-hidden="true">
                      <Icon size={17} strokeWidth={1.85} />
                    </div>
                    <div className="ml-activity-info">
                      <div className="ml-activity-ref">{item.reference}</div>
                      <div className="ml-activity-type">{item.shortType}</div>
                    </div>
                  </div>

                  <div className="ml-activity-right">
                    <span
                      className={`ml-activity-amount ${
                        item.isPositive ? 'ml-activity-amount--pos' : 'ml-activity-amount--neg'
                      }`}
                    >
                      {item.isPositive ? '+' : '−'}
                      {formatMoney(item.amount)}
                    </span>
                    <LedgerStatusBadge status={item.status} />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="ml-activity-empty">No recent activity recorded yet.</div>
        )}
      </section>
    </div>
  );
}
