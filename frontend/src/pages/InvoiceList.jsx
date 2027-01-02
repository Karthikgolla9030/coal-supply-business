import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { getInvoices, downloadInvoicePdf } from '../api/invoices';
import { getCustomers } from '../api/customers';
import {
  Search,
  Plus,
  FilterX,
  Download,
  Eye,
  FileText,
  Users,
  Calendar,
  Layers,
  ChevronDown,
  User,
  Truck,
} from 'lucide-react';
import FilterToggleButton from '../components/FilterToggleButton';
import './InvoiceList.css';

const DATE_PRESETS = [
  'All Dates',
  'Today',
  'This Week',
  'This Month',
  'Last Month',
  'This Quarter',
  'This Year',
];

const toLocalIsoDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const presetToDates = (preset) => {
  const now = new Date();
  if (preset === 'Today') {
    const d = toLocalIsoDate(now);
    return { date_from: d, date_to: d };
  }
  if (preset === 'This Week') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    return { date_from: toLocalIsoDate(start), date_to: toLocalIsoDate(end) };
  }
  if (preset === 'This Month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return { date_from: toLocalIsoDate(start), date_to: toLocalIsoDate(end) };
  }
  if (preset === 'Last Month') {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return { date_from: toLocalIsoDate(start), date_to: toLocalIsoDate(end) };
  }
  if (preset === 'This Quarter') {
    const quarter = Math.floor(now.getMonth() / 3);
    const start = new Date(now.getFullYear(), quarter * 3, 1);
    const end = new Date(now.getFullYear(), quarter * 3 + 3, 0);
    return { date_from: toLocalIsoDate(start), date_to: toLocalIsoDate(end) };
  }
  if (preset === 'This Year') {
    const start = new Date(now.getFullYear(), 0, 1);
    const end = new Date(now.getFullYear(), 11, 31);
    return { date_from: toLocalIsoDate(start), date_to: toLocalIsoDate(end) };
  }
  return { date_from: '', date_to: '' };
};

const inferDateLabel = (dateFrom, dateTo) => {
  if (!dateFrom && !dateTo) return 'All Dates';
  for (const preset of DATE_PRESETS.slice(1)) {
    const { date_from, date_to } = presetToDates(preset);
    if (date_from === dateFrom && date_to === dateTo) return preset;
  }
  return 'Custom';
};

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

export default function InvoiceList() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [invoices, setInvoices] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [count, setCount] = useState(0);
  const [downloadingId, setDownloadingId] = useState(null);
  const [showFilterPanel, setShowFilterPanel] = useState(false);

  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');

  useEffect(() => {
    getCustomers()
      .then((res) => setCustomers(res.data.results || res.data || []))
      .catch((err) => console.error('Failed to load customers for filter', err));
  }, []);

  useEffect(() => {
    let cancelled = false;
    const fetchInvoices = async () => {
      setLoading(true);
      setError('');
      try {
        const params = Object.fromEntries(searchParams.entries());
        const response = await getInvoices(params);
        if (cancelled) return;
        const rows = response.data.results || response.data || [];
        setInvoices(rows);
        setCount(response.data.count ?? (Array.isArray(response.data) ? response.data.length : rows.length));
      } catch {
        if (!cancelled) {
          setError('Unable to load invoices. Please try again.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchInvoices();
    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  const updateFilter = useCallback((key, value) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) {
        next.set(key, value);
      } else {
        next.delete(key);
      }
      if (key !== 'page') {
        next.delete('page');
      }
      return next;
    });
  }, [setSearchParams]);

  const currentSearchParam = searchParams.get('search') || '';
  useEffect(() => {
    if (searchInput === currentSearchParam) return undefined;
    const timer = setTimeout(() => {
      updateFilter('search', searchInput);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput, currentSearchParam, updateFilter]);

  const handleDatePresetChange = (preset) => {
    if (preset === 'Custom') {
      setShowFilterPanel(true);
      return;
    }
    const { date_from, date_to } = presetToDates(preset);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (date_from) next.set('date_from', date_from);
      else next.delete('date_from');
      if (date_to) next.set('date_to', date_to);
      else next.delete('date_to');
      next.delete('page');
      return next;
    });
  };

  const handleClearFilters = () => {
    setSearchParams((prev) => {
      const next = new URLSearchParams();
      const search = prev.get('search');
      if (search) next.set('search', search);
      return next;
    });
  };

  const handlePageChange = (newPage) => {
    updateFilter('page', newPage.toString());
  };

  const handleDownloadPdf = async (id, invoiceNumber) => {
    setDownloadingId(id);
    setError('');
    try {
      const response = await downloadInvoicePdf(id);
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const a = document.createElement('a');
      a.href = url;

      let filename = `Invoice-${invoiceNumber}.pdf`;
      const disposition = response.headers['content-disposition'];
      if (disposition && disposition.indexOf('filename=') !== -1) {
        const matches = /filename="([^"]+)"/.exec(disposition);
        if (matches != null && matches[1]) {
          filename = matches[1];
        }
      }

      a.setAttribute('download', filename);
      document.body.appendChild(a);
      a.click();
      a.parentNode.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch {
      setError('Unable to generate the invoice PDF. Please try again.');
    } finally {
      setDownloadingId(null);
    }
  };

  const currentPage = parseInt(searchParams.get('page'), 10) || 1;
  const pageSize = 20;
  const totalPages = Math.max(1, Math.ceil(count / pageSize));

  const selectedCustomerId = searchParams.get('customer') || '';
  const selectedCustomerName =
    customers.find((c) => String(c.id) === String(selectedCustomerId))?.name || 'All Customers';

  const dateFrom = searchParams.get('date_from') || '';
  const dateTo = searchParams.get('date_to') || '';
  const selectedDateLabel = inferDateLabel(dateFrom, dateTo);

  const selectedType = searchParams.get('transaction_type') || '';
  const selectedTypeLabel = selectedType === 'CASH'
    ? 'Cash'
    : selectedType === 'CREDIT'
      ? 'Credit'
      : 'All Types';

  const formatAmount = (amount) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount || 0);

  const hasPanelFilters = Boolean(selectedCustomerId || dateFrom || dateTo || selectedType);
  const hasFilters = Boolean(hasPanelFilters || currentSearchParam);

  return (
    <div className="page-content invlist-page">
      {/* Top Action Row */}
      <div className="invlist-header-row">
        <button
          type="button"
          className="invlist-new-btn"
          id="new-invoice-btn"
          onClick={() => navigate('/invoices/new')}
        >
          <Plus size={16} strokeWidth={2.2} />
          <span>New Invoice</span>
        </button>
      </div>

      {/* Search + Square Icon-Only Filter Button */}
      <div className="std-search-row">
        <div className="invlist-search-wrap">
          <span className="invlist-search-icon" aria-hidden="true">
            <Search size={16} />
          </span>
          <input
            id="invoice-search"
            className="invlist-search-input"
            type="text"
            placeholder="Search invoice no., customer..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>

        <FilterToggleButton
          id="invoice-filter-toggle"
          isOpen={showFilterPanel}
          hasActiveFilter={hasPanelFilters}
          ariaLabel="Filter invoices"
          ariaControls="invoice-filter-panel"
          onClick={() => setShowFilterPanel((open) => !open)}
        />
      </div>

      {/* Expandable Filter Panel (Hidden by Default) */}
      {showFilterPanel && (
        <div className="std-filter-panel" id="invoice-filter-panel">
          <div className="invlist-panel-grid">
            <div className="invlist-panel-field">
              <label className="invlist-panel-label" htmlFor="invoice-customer-filter">Customer</label>
              <label className="invlist-filter-picker" title="Filter by customer">
                <Users size={15} className="invlist-filter-icon" aria-hidden="true" />
                <span className="invlist-filter-label">{selectedCustomerName}</span>
                <ChevronDown size={14} className="invlist-filter-chevron" aria-hidden="true" />
                <select
                  id="invoice-customer-filter"
                  aria-label="Filter by customer"
                  value={selectedCustomerId}
                  onChange={(e) => updateFilter('customer', e.target.value)}
                  className="invlist-filter-select"
                >
                  <option value="">All Customers</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="invlist-panel-field">
              <label className="invlist-panel-label" htmlFor="invoice-type-filter">Transaction Type</label>
              <label className="invlist-filter-picker" title="Filter by transaction type">
                <Layers size={15} className="invlist-filter-icon" aria-hidden="true" />
                <span className="invlist-filter-label">{selectedTypeLabel}</span>
                <ChevronDown size={14} className="invlist-filter-chevron" aria-hidden="true" />
                <select
                  id="invoice-type-filter"
                  aria-label="Filter by transaction type"
                  value={selectedType}
                  onChange={(e) => updateFilter('transaction_type', e.target.value)}
                  className="invlist-filter-select"
                >
                  <option value="">All Types</option>
                  <option value="CASH">Cash</option>
                  <option value="CREDIT">Credit</option>
                </select>
              </label>
            </div>
          </div>

          <div className="invlist-panel-dates">
            <div className="invlist-panel-field">
              <label className="invlist-panel-label" htmlFor="invoice-date-from">Date From</label>
              <input
                id="invoice-date-from"
                type="date"
                className="invlist-panel-date"
                value={dateFrom}
                onChange={(e) => updateFilter('date_from', e.target.value)}
              />
            </div>

            <div className="invlist-panel-field">
              <label className="invlist-panel-label" htmlFor="invoice-date-to">Date To</label>
              <input
                id="invoice-date-to"
                type="date"
                className="invlist-panel-date"
                value={dateTo}
                onChange={(e) => updateFilter('date_to', e.target.value)}
              />
            </div>
          </div>

          <div className="invlist-panel-footer">
            <label className="invlist-filter-picker invlist-filter-picker--preset" title="Quick date period">
              <Calendar size={15} className="invlist-filter-icon" aria-hidden="true" />
              <span className="invlist-filter-label">{selectedDateLabel}</span>
              <ChevronDown size={14} className="invlist-filter-chevron" aria-hidden="true" />
              <select
                id="invoice-date-filter"
                aria-label="Quick date period"
                value={selectedDateLabel}
                onChange={(e) => handleDatePresetChange(e.target.value)}
                className="invlist-filter-select"
              >
                {DATE_PRESETS.map((preset) => (
                  <option key={preset} value={preset}>
                    {preset}
                  </option>
                ))}
                {selectedDateLabel === 'Custom' && <option value="Custom">Custom</option>}
              </select>
            </label>

            <button
              type="button"
              className="std-clear-btn"
              id="invoice-clear-filters"
              onClick={handleClearFilters}
              disabled={!hasPanelFilters}
            >
              <FilterX size={14} />
              <span>Clear Filters</span>
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: '14px' }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="loading-state">
          <div className="spinner" style={{ margin: '0 auto var(--space-4)' }} />
          Loading invoices…
        </div>
      ) : invoices.length === 0 ? (
        <div className="invlist-empty">
          <div className="invlist-empty-icon-box" aria-hidden="true">
            <FileText size={30} strokeWidth={1.75} />
          </div>
          <p className="invlist-empty-title">
            {hasFilters ? 'No Invoices Found' : 'No Invoices Yet'}
          </p>
          {hasFilters && (
            <button type="button" className="invlist-clear-btn" onClick={handleClearFilters}>
              <FilterX size={14} />
              <span>Clear Filters</span>
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="invlist-cards">
            {invoices.map((inv) => {
              const isCredit = inv.transaction_type === 'CREDIT';
              const typeLabel = isCredit ? 'Credit' : 'Cash';
              return (
                <div
                  key={inv.id}
                  className="invlist-card"
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate(`/invoices/${inv.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate(`/invoices/${inv.id}`);
                    }
                  }}
                >
                  <div className="invlist-card-top">
                    <span className="invlist-inv-no">{inv.invoice_number}</span>
                    <span className={`invlist-type-badge ${isCredit ? 'invlist-type-badge--credit' : 'invlist-type-badge--cash'}`}>
                      {typeLabel}
                    </span>
                  </div>

                  <div className="invlist-card-main">
                    <div className="invlist-cust-icon-box" aria-hidden="true">
                      <User size={18} />
                    </div>

                    <div className="invlist-card-body">
                      <div className="invlist-name-amount-row">
                        <h2 className="invlist-cust-name">{inv.customer?.name || 'Unknown Customer'}</h2>
                        <span className="invlist-amount">{formatAmount(inv.total_amount)}</span>
                      </div>

                      <div className="invlist-meta-row">
                        <span className="invlist-meta-item">
                          <Calendar size={13} aria-hidden="true" />
                          <span>{formatDateLabel(inv.invoice_date)}</span>
                        </span>
                        {inv.vehicle_number && (
                          <>
                            <span className="invlist-meta-sep" aria-hidden="true">|</span>
                            <span className="invlist-meta-item">
                              <Truck size={13} aria-hidden="true" />
                              <span>{inv.vehicle_number}</span>
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="invlist-card-actions" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="invlist-btn-view"
                      onClick={() => navigate(`/invoices/${inv.id}`)}
                    >
                      <Eye size={15} />
                      <span>View</span>
                    </button>
                    <button
                      type="button"
                      className="invlist-btn-pdf"
                      disabled={downloadingId === inv.id}
                      onClick={() => handleDownloadPdf(inv.id, inv.invoice_number)}
                    >
                      <Download size={15} />
                      <span>{downloadingId === inv.id ? 'Generating…' : 'PDF'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="invlist-pagination">
            <span className="invlist-pagination-info">
              Showing {(currentPage - 1) * pageSize + 1} – {Math.min(currentPage * pageSize, count)} of {count}
            </span>

            <div className="invlist-pagination-controls">
              <button
                type="button"
                className="invlist-page-btn"
                disabled={currentPage === 1}
                onClick={() => handlePageChange(currentPage - 1)}
              >
                Previous
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => {
                if (
                  pageNum === 1
                  || pageNum === totalPages
                  || (pageNum >= currentPage - 1 && pageNum <= currentPage + 1)
                ) {
                  return (
                    <button
                      key={pageNum}
                      type="button"
                      className={`invlist-page-num${pageNum === currentPage ? ' is-active' : ''}`}
                      onClick={() => handlePageChange(pageNum)}
                    >
                      {pageNum}
                    </button>
                  );
                }
                if (pageNum === currentPage - 2 || pageNum === currentPage + 2) {
                  return <span key={pageNum} className="invlist-page-ellipsis">...</span>;
                }
                return null;
              })}

              <button
                type="button"
                className="invlist-page-btn"
                disabled={currentPage === totalPages}
                onClick={() => handlePageChange(currentPage + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
