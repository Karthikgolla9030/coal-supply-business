import { useState, useEffect, useCallback } from 'react';
import {
  AlertCircle,
  Calendar,
  Download,
  FileText,
  Filter,
  RefreshCw,
  Users,
} from 'lucide-react';
import { ledgerApi } from '../../api/ledger';
import * as customersApi from '../../api/customers';
import { LedgerEmptyState, LedgerFilterDropdown } from './LedgerShared';

const REPORT_TYPES = [
  'Financial Summary',
  'Money to Receive',
  'Money to Pay',
  'Payment History',
  'Customer Ledger',
  'Transaction History',
];

const DATE_RANGES = [
  'All Time',
  'Today',
  'This Week',
  'This Month',
  'Last Month',
  'This Financial Year',
  'Custom Range',
];

const PAYMENT_METHOD_OPTIONS = [
  { value: '', label: 'All Methods' },
  { value: 'Cash', label: 'Cash' },
  { value: 'UPI', label: 'UPI' },
  { value: 'Bank Transfer', label: 'Bank Transfer' },
  { value: 'Cheque', label: 'Cheque' },
];

const toLocalIsoDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatMoney = (val) => {
  const num = parseFloat(val);
  if (Number.isNaN(num)) return '₹0.00';
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

export default function ReportsDashboard({ refreshKey = 0 }) {
  const [reportType, setReportType] = useState('Financial Summary');
  const [dateRange, setDateRange] = useState('This Month');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const [customers, setCustomers] = useState([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [summary, setSummary] = useState({});
  const [rows, setRows] = useState([]);

  useEffect(() => {
    customersApi
      .getCustomers()
      .then((res) => {
        const data = res.data || {};
        setCustomers(data.results || data || []);
      })
      .catch((err) => console.error('Failed to fetch customers', err));
  }, []);

  const calculateDateBounds = useCallback(() => {
    const today = new Date();
    let start = null;
    let end = null;

    if (dateRange === 'Today') {
      start = today;
      end = today;
    } else if (dateRange === 'This Week') {
      start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay());
      end = today;
    } else if (dateRange === 'This Month') {
      start = new Date(today.getFullYear(), today.getMonth(), 1);
      end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    } else if (dateRange === 'Last Month') {
      start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      end = new Date(today.getFullYear(), today.getMonth(), 0);
    } else if (dateRange === 'This Financial Year') {
      const year = today.getMonth() >= 3 ? today.getFullYear() : today.getFullYear() - 1;
      start = new Date(year, 3, 1);
      end = new Date(year + 1, 2, 31);
    } else if (dateRange === 'Custom Range') {
      return {
        start_date: customStart || null,
        end_date: customEnd || null,
      };
    }

    return {
      start_date: start ? toLocalIsoDate(start) : null,
      end_date: end ? toLocalIsoDate(end) : null,
    };
  }, [dateRange, customStart, customEnd]);

  const getFilters = useCallback(() => {
    const { start_date, end_date } = calculateDateBounds();
    return {
      report_type: reportType,
      start_date,
      end_date,
      party_id: selectedCustomerId || null,
      payment_method: paymentMethod || null,
    };
  }, [calculateDateBounds, reportType, selectedCustomerId, paymentMethod]);

  const fetchReport = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await ledgerApi.getReports(getFilters());
      const raw = res.data || {};
      const payload = raw.results?.summary ? raw.results : raw;
      setSummary(payload.summary || {});
      if (Array.isArray(payload.rows)) {
        setRows(payload.rows);
      } else if (Array.isArray(payload.rows?.results)) {
        setRows(payload.rows.results);
      } else {
        setRows([]);
      }
    } catch (err) {
      setError(err.message || 'Failed to generate report.');
    } finally {
      setLoading(false);
    }
  }, [getFilters]);

  useEffect(() => {
    fetchReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  const handleExport = async (format) => {
    try {
      setError(null);
      const activeFilters = getFilters();
      let res;
      if (format === 'pdf') res = await ledgerApi.exportReportPdf(activeFilters);
      else if (format === 'excel') res = await ledgerApi.exportReportExcel(activeFilters);
      else res = await ledgerApi.exportReportCsv(activeFilters);

      const blobData = res.data instanceof Blob ? res.data : new Blob([res.data ?? res]);
      const url = window.URL.createObjectURL(blobData);
      const link = document.createElement('a');
      link.href = url;

      const ext = format === 'excel' ? 'xlsx' : format;
      const { start_date, end_date } = calculateDateBounds();
      const dateLabel = start_date && end_date ? `${start_date}_to_${end_date}` : 'All_Time';
      link.setAttribute('download', `${reportType.replace(/ /g, '_')}_${dateLabel}.${ext}`);

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch {
      setError(`Failed to export ${format.toUpperCase()}. Please try again.`);
    }
  };

  const partyOptions = [
    { value: '', label: 'All Parties' },
    ...customers.map((c) => ({ value: String(c.id), label: c.name })),
  ];

  const selectedPartyLabel =
    partyOptions.find((p) => p.value === String(selectedCustomerId))?.label || 'All Parties';
  const selectedMethodLabel =
    PAYMENT_METHOD_OPTIONS.find((m) => m.value === paymentMethod)?.label || 'All Methods';

  const summaryRows = [
    { label: 'Money to Receive', value: formatMoney(summary.to_receive), tone: '' },
    { label: 'Money to Pay', value: formatMoney(summary.to_pay), tone: '' },
    { label: 'Payments Received', value: formatMoney(summary.received), tone: 'teal' },
    { label: 'Payments Made', value: formatMoney(summary.paid), tone: '' },
    {
      label: 'Still to Receive',
      value: formatMoney(summary.current_outstanding_receive),
      tone: 'amber',
    },
    {
      label: 'Still to Pay',
      value: formatMoney(summary.current_outstanding_pay),
      tone: 'danger',
    },
  ];

  const canExport = !loading && (rows.length > 0 || reportType === 'Financial Summary');

  return (
    <div className="ml-section-stack">
      {/* Compact Configuration Section */}
      <div className="ml-filter-box">
        <div className="ml-report-controls">
          <div className="ml-report-top-row">
            <LedgerFilterDropdown
              id="ml-report-type"
              ariaLabel="Report type"
              icon={FileText}
              displayLabel={reportType}
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              options={REPORT_TYPES.map((rt) => ({ value: rt, label: rt }))}
            />

            <LedgerFilterDropdown
              id="ml-report-date-range"
              ariaLabel="Report date period"
              icon={Calendar}
              displayLabel={dateRange}
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              options={DATE_RANGES.map((dr) => ({ value: dr, label: dr }))}
            />

            <LedgerFilterDropdown
              id="ml-report-party"
              ariaLabel="Filter by party"
              icon={Users}
              displayLabel={selectedPartyLabel}
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              options={partyOptions}
            />
          </div>

          {reportType === 'Payment History' && (
            <div style={{ maxWidth: '240px' }}>
              <LedgerFilterDropdown
                id="ml-report-method"
                ariaLabel="Filter by payment method"
                icon={Filter}
                displayLabel={selectedMethodLabel}
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                options={PAYMENT_METHOD_OPTIONS}
              />
            </div>
          )}

          {dateRange === 'Custom Range' && (
            <div className="ml-custom-date-grid">
              <input
                type="date"
                className="ml-date-input"
                aria-label="Report start date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
              />
              <input
                type="date"
                className="ml-date-input"
                aria-label="Report end date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
              />
            </div>
          )}

          <div className="ml-report-actions-row">
            <button
              type="button"
              id="ml-report-generate"
              className="ml-generate-btn"
              onClick={fetchReport}
              disabled={loading}
            >
              {loading && <RefreshCw size={15} className="spin" />}
              <span>{loading ? 'Generating…' : 'Generate'}</span>
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger ml-alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Structured Report Summary Results */}
      <section className="ml-card" aria-labelledby="ml-report-summary-heading">
        <div className="ml-card-header" style={{ flexWrap: 'wrap' }}>
          <div className="ml-card-title-group">
            <FileText size={18} className="ml-card-title-icon" aria-hidden="true" />
            <h2 id="ml-report-summary-heading" className="ml-card-title">
              {reportType}
            </h2>
          </div>

          <div className="ml-export-group">
            <button
              type="button"
              className="ml-export-btn"
              onClick={() => handleExport('csv')}
              disabled={!canExport}
            >
              CSV
            </button>
            <button
              type="button"
              className="ml-export-btn"
              onClick={() => handleExport('excel')}
              disabled={!canExport}
            >
              Excel
            </button>
            <button
              type="button"
              id="ml-report-export-pdf"
              className="ml-export-btn ml-export-btn--primary"
              onClick={() => handleExport('pdf')}
              disabled={!canExport}
            >
              <Download size={14} />
              <span>PDF</span>
            </button>
          </div>
        </div>

        <div className="ml-report-rows">
          {summaryRows.map((row) => (
            <div key={row.label} className="ml-report-row">
              <span className="ml-report-row-label">{row.label}</span>
              <span
                className={`ml-report-row-val${
                  row.tone ? ` ml-report-row-val--${row.tone}` : ''
                }`}
              >
                {row.value}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Itemized Report Records when applicable */}
      {reportType !== 'Financial Summary' && (
        loading ? (
          <div className="ml-loading">
            <div className="spinner ml-loading-spinner" />
            Loading report records…
          </div>
        ) : rows.length === 0 ? (
          <LedgerEmptyState icon={FileText} title="No Report Records Found" />
        ) : (
          <div className="ml-card ml-table-wrap" style={{ display: 'block' }}>
            <table className="ml-table">
              <thead>
                <tr>
                  {Object.keys(rows[0]).map((key) => (
                    <th key={key}>{key}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, idx) => (
                  <tr key={idx} style={{ cursor: 'default' }}>
                    {Object.entries(row).map(([key, val], colIdx) => {
                      const isMoney =
                        !Number.isNaN(parseFloat(val)) &&
                        typeof val !== 'boolean' &&
                        key !== 'Date' &&
                        key !== 'Reference' &&
                        key !== 'Status' &&
                        key !== 'Invoice / Reference';
                      return (
                        <td
                          key={colIdx}
                          className={isMoney ? 'ml-td-right' : ''}
                          style={{ fontWeight: isMoney ? 600 : 400 }}
                        >
                          {isMoney ? formatMoney(val) : val}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </div>
  );
}
