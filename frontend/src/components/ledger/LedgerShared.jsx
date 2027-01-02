import { ChevronDown } from 'lucide-react';

const STATUS_CONFIG = {
  PENDING: { className: 'ml-badge--pending', label: 'Pending' },
  PARTIALLY_PAID: { className: 'ml-badge--partial', label: 'Partially Paid' },
  PAID: { className: 'ml-badge--paid', label: 'Paid' },
  RECORDED: { className: 'ml-badge--recorded', label: 'Recorded' },
  VOIDED: { className: 'ml-badge--voided', label: 'Voided' },
};

export function LedgerStatusBadge({ status }) {
  const key = String(status || 'PENDING').toUpperCase();
  const cfg = STATUS_CONFIG[key] || {
    className: 'ml-badge--voided',
    label: key.replace(/_/g, ' '),
  };
  return <span className={`ml-badge ${cfg.className}`}>{cfg.label}</span>;
}

export function LedgerEmptyState({ icon: Icon, title }) {
  return (
    <div className="ml-empty">
      {Icon && <Icon className="ml-empty-icon" size={44} strokeWidth={1.8} aria-hidden="true" />}
      <h3 className="ml-empty-title">{title}</h3>
    </div>
  );
}

export function LedgerSummaryCard({
  label,
  value,
  icon: Icon,
  iconTone = 'teal',
  waveId,
  waveColor,
}) {
  return (
    <div className="ml-stat-card">
      <div className={`ml-stat-icon ml-stat-icon--${iconTone}`} aria-hidden="true">
        <Icon size={18} strokeWidth={1.9} />
      </div>
      <div className="ml-stat-body">
        <div className="ml-stat-label">{label}</div>
        <div className="ml-stat-value">{value}</div>
      </div>
      <svg className="ml-stat-wave" viewBox="0 0 140 44" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={waveId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={waveColor} stopOpacity="0.24" />
            <stop offset="100%" stopColor={waveColor} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0,44 C28,43 44,33 68,34 C90,35 106,21 124,22 C132,22 137,16 140,14 L140,44 Z"
          fill={`url(#${waveId})`}
        />
        <path
          d="M0,44 C28,43 44,33 68,34 C90,35 106,21 124,22 C132,22 137,16 140,14"
          fill="none"
          stroke={waveColor}
          strokeOpacity="0.4"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

export function LedgerFilterDropdown({
  id,
  ariaLabel,
  icon: Icon,
  displayLabel,
  value,
  onChange,
  options,
  className = '',
}) {
  return (
    <label className={`ml-picker${className ? ` ${className}` : ''}`} title={ariaLabel}>
      {Icon && <Icon size={16} className="ml-picker-icon" aria-hidden="true" />}
      <span className="ml-picker-label">{displayLabel}</span>
      <ChevronDown size={15} className="ml-picker-chevron" aria-hidden="true" />
      <select
        id={id}
        aria-label={ariaLabel}
        className="ml-picker-select"
        value={value}
        onChange={onChange}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function LedgerPagination({ page, totalPages, onPrev, onNext }) {
  if (totalPages <= 1) return null;
  return (
    <div className="ml-pagination">
      <span className="ml-page-info">
        Page {page} of {totalPages}
      </span>
      <div className="ml-page-controls">
        <button type="button" className="ml-page-btn" disabled={page <= 1} onClick={onPrev}>
          Previous
        </button>
        <button type="button" className="ml-page-btn" disabled={page >= totalPages} onClick={onNext}>
          Next
        </button>
      </div>
    </div>
  );
}
