import { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  BarChart2,
  Check,
  ChevronDown,
  FileSpreadsheet,
  FileText,
  Printer,
  Search,
} from 'lucide-react';
import { PERIOD_OPTIONS } from './reportDates';
import './ReportShared.css';

/**
 * Shared header for every individual report screen.
 * Displays Back to Reports button, icon badge, title, and active reporting period.
 */
export function ReportPageHeader({ title, periodText, onBack, icon: Icon = BarChart2 }) {
  return (
    <div className="rpt-head-block">
      <div className="no-print">
        <button type="button" className="rpt-back-btn" onClick={onBack}>
          <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
          <span>Back to Reports</span>
        </button>
      </div>

      <div className="rpt-title-row">
        <div className="rpt-title-icon-box" aria-hidden="true">
          <Icon size={20} strokeWidth={2} />
        </div>
        <div className="rpt-title-meta">
          <h1 className="rpt-title">{title}</h1>
          <p className="rpt-period-sub no-print">{periodText}</p>
        </div>
      </div>
    </div>
  );
}

/**
 * Custom styled dropdown control with no icons inside option rows.
 * Positions cleanly inside viewport boundaries on both narrow and wide screens.
 */
export function ReportDropdown({
  value,
  options,
  onChange,
  ariaLabel,
  align = 'left',
  id,
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const normalized = options.map((opt) =>
    typeof opt === 'string' ? { value: opt, label: opt } : opt
  );
  const activeOption = normalized.find((o) => String(o.value) === String(value)) || normalized[0];

  return (
    <div className="rpt-dropdown" ref={containerRef}>
      <button
        id={id}
        type="button"
        className={`rpt-dropdown-trigger${open ? ' is-open' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="rpt-dropdown-label">{activeOption?.label || ''}</span>
        <ChevronDown
          size={15}
          className={`rpt-dropdown-chevron${open ? ' is-open' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          className={`rpt-dropdown-menu rpt-dropdown-menu--${align}`}
          role="listbox"
          aria-label={ariaLabel}
        >
          {normalized.map((opt) => {
            const isSelected = String(opt.value) === String(value);
            return (
              <button
                key={String(opt.value)}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`rpt-dropdown-option${isSelected ? ' is-selected' : ''}`}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
              >
                <span className="rpt-dropdown-option-text">{opt.label}</span>
                {isSelected && (
                  <Check size={14} strokeWidth={2.4} className="rpt-dropdown-check" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Filter bar for Period selector, optional secondary report filter, and Custom Range inputs.
 */
export function ReportFilters({
  dateRange,
  onDateRangeChange,
  customStart,
  onCustomStartChange,
  customEnd,
  onCustomEndChange,
  secondaryFilter,
}) {
  return (
    <div className="rpt-filters-wrap no-print">
      <div className={`rpt-filters-grid${secondaryFilter ? ' rpt-filters-grid--two' : ''}`}>
        <ReportDropdown
          id="rpt-period-dropdown"
          value={dateRange}
          options={PERIOD_OPTIONS}
          onChange={onDateRangeChange}
          ariaLabel="Select report period"
          align="left"
        />

        {secondaryFilter && (
          <ReportDropdown
            id={secondaryFilter.id}
            value={secondaryFilter.value}
            options={secondaryFilter.options}
            onChange={secondaryFilter.onChange}
            ariaLabel={secondaryFilter.ariaLabel}
            align="right"
          />
        )}
      </div>

      {dateRange === 'Custom Range' && (
        <div className="rpt-custom-dates">
          <div className="rpt-date-field">
            <label className="rpt-date-label" htmlFor="rpt-date-start">From</label>
            <input
              id="rpt-date-start"
              type="date"
              className="rpt-date-input"
              value={customStart}
              onChange={(e) => onCustomStartChange(e.target.value)}
            />
          </div>
          <div className="rpt-date-field">
            <label className="rpt-date-label" htmlFor="rpt-date-end">To</label>
            <input
              id="rpt-date-end"
              type="date"
              className="rpt-date-input"
              value={customEnd}
              onChange={(e) => onCustomEndChange(e.target.value)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Export action bar supporting Export PDF, optional Export CSV, and Print.
 */
export function ReportExportActions({
  onExportPdf,
  onExportCsv,
  onPrint,
  disablePdf = false,
  disableCsv = false,
  disablePrint = false,
  exportingPdf = false,
  exportingCsv = false,
}) {
  return (
    <div className="rpt-actions-row no-print">
      {onExportPdf && (
        <button
          type="button"
          className="rpt-action-btn rpt-action-btn--primary"
          onClick={onExportPdf}
          disabled={disablePdf || exportingPdf}
        >
          <FileText size={16} strokeWidth={2} aria-hidden="true" />
          <span>{exportingPdf ? 'Exporting…' : 'Export PDF'}</span>
        </button>
      )}

      {onExportCsv && (
        <button
          type="button"
          className="rpt-action-btn"
          onClick={onExportCsv}
          disabled={disableCsv || exportingCsv}
        >
          <FileSpreadsheet size={16} strokeWidth={1.9} aria-hidden="true" />
          <span>{exportingCsv ? 'Exporting…' : 'Export CSV'}</span>
        </button>
      )}

      {onPrint && (
        <button
          type="button"
          className="rpt-action-btn"
          onClick={onPrint}
          disabled={disablePrint}
        >
          <Printer size={16} strokeWidth={1.9} aria-hidden="true" />
          <span>Print</span>
        </button>
      )}
    </div>
  );
}

/**
 * Single summary metric card in the 2-column grid.
 */
export function ReportMetricCard({ label, value, icon: Icon, accent = 'teal', valueTone = 'default' }) {
  return (
    <article className="rpt-metric-card">
      <div className={`rpt-metric-icon rpt-metric-icon--${accent}`} aria-hidden="true">
        <Icon size={18} strokeWidth={1.9} />
      </div>
      <div className="rpt-metric-body">
        <div className="rpt-metric-label">{label}</div>
        <div className={`rpt-metric-value rpt-metric-value--${valueTone}`}>{value}</div>
      </div>
    </article>
  );
}

/**
 * Section wrapper for Report Summary metric cards.
 */
export function ReportSummary({ title = 'Report Summary', metrics }) {
  if (!metrics || metrics.length === 0) return null;

  return (
    <section className="rpt-summary-section" aria-label={title}>
      <div className="rpt-section-heading-row">
        <span className="rpt-section-accent-bar" aria-hidden="true" />
        <h2 className="rpt-section-heading">{title}</h2>
      </div>

      <div className="rpt-summary-grid">
        {metrics.map((metric) => (
          <ReportMetricCard
            key={metric.label}
            label={metric.label}
            value={metric.value}
            icon={metric.icon}
            accent={metric.accent}
            valueTone={metric.valueTone}
          />
        ))}
      </div>
    </section>
  );
}

/**
 * Minimal neutral empty state positioned cleanly below the Report Summary.
 */
export function ReportEmptyState({ message = 'No Data Found' }) {
  return (
    <div className="rpt-empty-state">
      <svg
        width="54"
        height="54"
        viewBox="0 0 56 56"
        fill="none"
        className="rpt-empty-svg"
        aria-hidden="true"
      >
        <rect x="13" y="8" width="26" height="34" rx="5" stroke="#5e747a" strokeWidth="2.4" />
        <line x1="19" y1="17" x2="31" y2="17" stroke="#5e747a" strokeWidth="2.4" strokeLinecap="round" />
        <line x1="19" y1="24" x2="29" y2="24" stroke="#5e747a" strokeWidth="2.4" strokeLinecap="round" />
        <line x1="19" y1="31" x2="24" y2="31" stroke="#5e747a" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="37" cy="36" r="8" fill="#080c0f" stroke="#3dd1b4" strokeWidth="2.4" />
        <line x1="42.5" y1="41.5" x2="47.5" y2="46.5" stroke="#3dd1b4" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
      <div className="rpt-empty-title">{message}</div>
    </div>
  );
}

/**
 * Report records section with in-report search and horizontally scrollable table container.
 */
export function ReportRecords({
  columns,
  rows,
  search,
  onSearchChange,
  sortCol,
  sortDesc,
  onSort,
  formatCell,
  hasAnyRows,
}) {
  return (
    <section className="rpt-records-section" aria-label="Report Records">
      {hasAnyRows && (
        <div className="rpt-search-row no-print">
          <div className="rpt-search-box">
            <Search size={16} className="rpt-search-icon" aria-hidden="true" />
            <input
              type="text"
              className="rpt-search-input"
              placeholder="Search within report…"
              aria-label="Search within report"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
            />
          </div>
        </div>
      )}

      {rows.length === 0 ? (
        <ReportEmptyState />
      ) : (
        <div className="rpt-table-card">
          <div className="rpt-table-scroll">
            <table className="rpt-table">
              <thead>
                <tr>
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      onClick={() => onSort(col.key)}
                      className={col.numeric ? 'is-num' : ''}
                    >
                      <span className="rpt-th-inner">
                        <span>{col.label}</span>
                        {sortCol === col.key && (
                          <span className="rpt-sort-ind">{sortDesc ? '↓' : '↑'}</span>
                        )}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, idx) => (
                  <tr key={idx}>
                    {columns.map((col) => {
                      const formatted = formatCell(col.key, row[col.key], row);
                      return (
                        <td key={col.key} className={formatted.isNumeric ? 'is-num' : ''}>
                          {formatted.text}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
