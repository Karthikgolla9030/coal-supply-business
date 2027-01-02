import { useState, useEffect, useCallback } from 'react';
import {
  AlertCircle,
  Calendar,
  Eye,
  Filter,
  FilterX,
  List,
  RefreshCw,
  Search,
  Tag,
  Users,
  X,
} from 'lucide-react';
import FilterToggleButton from '../FilterToggleButton';
import { Link } from 'react-router-dom';
import { ledgerApi } from '../../api/ledger';
import * as customersApi from '../../api/customers';
import {
  LedgerEmptyState,
  LedgerFilterDropdown,
  LedgerPagination,
  LedgerStatusBadge,
} from './LedgerShared';

const ACTIVITY_OPTIONS = [
  { value: 'All', label: 'All Activity' },
  { value: 'Money to Receive', label: 'Invoice / Receivable' },
  { value: 'Money to Pay', label: 'Payable Entry' },
  { value: 'Money Received', label: 'Payment Received' },
  { value: 'Money Paid', label: 'Payment Made' },
];

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'PARTIALLY_PAID', label: 'Partially Paid' },
  { value: 'PAID', label: 'Paid' },
  { value: 'RECORDED', label: 'Recorded' },
  { value: 'VOIDED', label: 'Voided' },
];

const DATE_OPTIONS = [
  { value: 'ALL_TIME', label: 'All Dates' },
  { value: 'TODAY', label: 'Today' },
  { value: 'THIS_WEEK', label: 'This Week' },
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

const PAYMENT_METHOD_LABELS = {
  CASH: 'Cash',
  UPI: 'UPI',
  BANK_TRANSFER: 'Bank Transfer',
  CHEQUE: 'Cheque',
  OTHER: 'Other',
};

const formatTransactionReference = (rawReference) => {
  const raw = String(rawReference || '').trim();
  if (!raw) return '—';

  const stripped = raw
    .replace(/^(?:auto[- ]?(?:generated|created)|system[- ]?generated)\s*(?:for|from|:|-)?\s*/i, '')
    .replace(/^generated\s+(?:for|from)\s+/i, '')
    .trim();

  if (!stripped || /^(?:(?:ledger\s*)?entry(?:\s*#?\d+)?|auto[- ]?(?:generated|created))$/i.test(stripped)) {
    return '—';
  }

  return stripped;
};

const formatPaymentMethod = (method) => {
  const normalized = String(method || '').trim().toUpperCase();
  if (!normalized) return '—';
  if (PAYMENT_METHOD_LABELS[normalized]) {
    return PAYMENT_METHOD_LABELS[normalized];
  }
  return normalized
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

const getTransactionTypeLabel = (recordType, transactionType, reference) => {
  if (recordType === 'ENTRY') {
    const cleanRef = formatTransactionReference(reference);
    if (cleanRef !== '—' && cleanRef.toUpperCase().startsWith('INV')) {
      return 'Invoice Created';
    }
    return transactionType === 'PAYABLE' ? 'Payable Entry' : 'Ledger Entry';
  }
  return transactionType === 'RECEIVABLE' ? 'Payment Received' : 'Payment Made';
};

export default function TransactionHistoryList({ refreshKey = 0 }) {
  const [transactions, setTransactions] = useState([]);
  const [customers, setCustomers] = useState([]);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);

  const [filters, setFilters] = useState({
    search: '',
    type_filter: 'All',
    status_filter: '',
    payment_method: '',
    party_id: '',
    dateFilter: 'ALL_TIME',
    customStart: '',
    customEnd: '',
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showFilters, setShowFilters] = useState(false);

  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);

  useEffect(() => {
    customersApi
      .getCustomers()
      .then((res) => {
        const data = res.data || {};
        setCustomers(data.results || data || []);
      })
      .catch((err) => console.error('Failed to fetch customers', err));
  }, []);

  const fetchHistory = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const apiFilters = {
        search: filters.search,
        party_id: filters.party_id,
        status_filter: filters.status_filter,
        payment_method: filters.payment_method,
      };

      if (filters.type_filter !== 'All') {
        apiFilters.type_filter = filters.type_filter;
      }

      const now = new Date();
      if (filters.dateFilter === 'TODAY') {
        const d = toLocalIsoDate(now);
        apiFilters.start_date = d;
        apiFilters.end_date = d;
      } else if (filters.dateFilter === 'THIS_WEEK') {
        const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
        apiFilters.start_date = toLocalIsoDate(start);
        apiFilters.end_date = toLocalIsoDate(now);
      } else if (filters.dateFilter === 'THIS_MONTH') {
        const start = new Date(now.getFullYear(), now.getMonth(), 1);
        apiFilters.start_date = toLocalIsoDate(start);
        apiFilters.end_date = toLocalIsoDate(now);
      } else if (filters.dateFilter === 'LAST_MONTH') {
        const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const end = new Date(now.getFullYear(), now.getMonth(), 0);
        apiFilters.start_date = toLocalIsoDate(start);
        apiFilters.end_date = toLocalIsoDate(end);
      } else if (filters.dateFilter === 'CUSTOM' && filters.customStart && filters.customEnd) {
        apiFilters.start_date = filters.customStart;
        apiFilters.end_date = filters.customEnd;
      }

      const res = await ledgerApi.getTransactionHistory(apiFilters, page);
      const data = res.data || {};
      setTransactions(data.results || []);
      setTotalRecords(data.count || 0);
      setTotalPages(Math.ceil((data.count || 0) / 25) || 1);
    } catch {
      setError('Failed to load transaction history.');
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      fetchHistory();
    }, 280);
    return () => clearTimeout(timeoutId);
  }, [fetchHistory, refreshKey]);

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const hasPanelFilters = Boolean(
    filters.type_filter !== 'All' ||
      filters.party_id ||
      filters.status_filter ||
      filters.dateFilter !== 'ALL_TIME'
  );

  const hasActiveFilters = Boolean(filters.search || hasPanelFilters);

  const handleClearFilters = () => {
    setFilters((prev) => ({
      ...prev,
      type_filter: 'All',
      status_filter: '',
      payment_method: '',
      party_id: '',
      dateFilter: 'ALL_TIME',
      customStart: '',
      customEnd: '',
    }));
    setPage(1);
  };

  const openDetails = (txn) => {
    setSelectedTransaction(txn);
    setIsDetailsOpen(true);
  };

  const partyOptions = [
    { value: '', label: 'All Parties' },
    ...customers.map((c) => ({ value: String(c.id), label: c.name })),
  ];

  const selectedActivityLabel =
    ACTIVITY_OPTIONS.find((o) => o.value === filters.type_filter)?.label || 'All Activity';
  const selectedPartyLabel =
    partyOptions.find((o) => o.value === String(filters.party_id))?.label || 'All Parties';
  const selectedStatusLabel =
    STATUS_OPTIONS.find((o) => o.value === filters.status_filter)?.label || 'All Statuses';
  const selectedDateLabel =
    DATE_OPTIONS.find((o) => o.value === filters.dateFilter)?.label || 'All Dates';

  return (
    <div className="ml-section-stack">
      {/* Search Bar + Filter Toggle Button */}
      <div className="std-search-row ml-search-row">
        <div className="ml-search-wrap">
          <span className="ml-search-icon" aria-hidden="true">
            <Search size={16} />
          </span>
          <input
            id="ml-txn-search"
            type="text"
            className="ml-search-input"
            placeholder="Search transactions..."
            value={filters.search}
            onChange={(e) => handleFilterChange('search', e.target.value)}
          />
        </div>

        <FilterToggleButton
          id="ml-txn-filter-toggle"
          isOpen={showFilters}
          hasActiveFilter={hasPanelFilters}
          ariaLabel="Filter transactions"
          ariaControls="ml-txn-filter-panel"
          onClick={() => setShowFilters((open) => !open)}
        />
      </div>

      {/* Expandable Filter Panel (Hidden by Default) */}
      {showFilters && (
        <div className="std-filter-panel ml-filter-panel" id="ml-txn-filter-panel">
          <div className="ml-filters-grid">
            <LedgerFilterDropdown
              id="ml-txn-activity-filter"
              ariaLabel="Filter by activity type"
              icon={Filter}
              displayLabel={selectedActivityLabel}
              value={filters.type_filter}
              onChange={(e) => handleFilterChange('type_filter', e.target.value)}
              options={ACTIVITY_OPTIONS}
            />
            <LedgerFilterDropdown
              id="ml-txn-party-filter"
              ariaLabel="Filter by customer or party"
              icon={Users}
              displayLabel={selectedPartyLabel}
              value={filters.party_id}
              onChange={(e) => handleFilterChange('party_id', e.target.value)}
              options={partyOptions}
            />
            <LedgerFilterDropdown
              id="ml-txn-status-filter"
              ariaLabel="Filter by status"
              icon={Tag}
              displayLabel={selectedStatusLabel}
              value={filters.status_filter}
              onChange={(e) => handleFilterChange('status_filter', e.target.value)}
              options={STATUS_OPTIONS}
            />
            <LedgerFilterDropdown
              id="ml-txn-date-filter"
              ariaLabel="Filter by date"
              icon={Calendar}
              displayLabel={selectedDateLabel}
              value={filters.dateFilter}
              onChange={(e) => handleFilterChange('dateFilter', e.target.value)}
              options={DATE_OPTIONS}
            />
          </div>

          {filters.dateFilter === 'CUSTOM' && (
            <div className="ml-custom-date-grid">
              <input
                type="date"
                className="ml-date-input"
                aria-label="Custom start date"
                value={filters.customStart}
                onChange={(e) => handleFilterChange('customStart', e.target.value)}
              />
              <input
                type="date"
                className="ml-date-input"
                aria-label="Custom end date"
                value={filters.customEnd}
                onChange={(e) => handleFilterChange('customEnd', e.target.value)}
              />
            </div>
          )}

          <div className="std-filter-footer ml-panel-footer">
            {hasActiveFilters && (
              <span className="ml-section-count">
                {totalRecords} {totalRecords === 1 ? 'record' : 'records'}
              </span>
            )}
            <button
              type="button"
              id="ml-txn-clear-filters"
              className="std-clear-btn"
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
        <div className="alert alert-danger ml-alert">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button
            type="button"
            className="ml-clear-btn"
            style={{ marginLeft: 'auto' }}
            onClick={fetchHistory}
          >
            <RefreshCw size={14} />
            <span>Retry</span>
          </button>
        </div>
      )}

      {!loading && !error && !hasActiveFilters && transactions.length > 0 && (
        <div className="ml-section-count">
          Showing {transactions.length} of {totalRecords} transactions
        </div>
      )}

      {loading ? (
        <div className="ml-loading">
          <div className="spinner ml-loading-spinner" />
          Loading transactions…
        </div>
      ) : transactions.length === 0 ? (
        <LedgerEmptyState icon={List} title="No Transactions Found" />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="ml-card ml-table-wrap">
            <table className="ml-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Party</th>
                  <th>Type</th>
                  <th>Reference</th>
                  <th className="ml-th-right">Amount</th>
                  <th className="ml-th-center">Status</th>
                  <th className="ml-th-center">Action</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((txn, idx) => {
                  const label = getTransactionTypeLabel(
                    txn.record_type,
                    txn.unified_transaction_type,
                    txn.unified_reference
                  );
                  const isPositive = txn.unified_transaction_type === 'RECEIVABLE';
                  const isVoided = txn.unified_status === 'VOIDED';

                  return (
                    <tr
                      key={`${txn.record_type}-${txn.id}-${idx}`}
                      onClick={() => openDetails(txn)}
                    >
                      <td style={{ whiteSpace: 'nowrap' }}>{txn.unified_date}</td>
                      <td>
                        {txn.unified_party_id ? (
                          <Link
                            to={`/customers/${txn.unified_party_id}`}
                            onClick={(e) => e.stopPropagation()}
                            style={{ color: '#f1f5f6', fontWeight: 500 }}
                          >
                            {txn.unified_party_name}
                          </Link>
                        ) : (
                          <span style={{ fontWeight: 500 }}>{txn.unified_party_name}</span>
                        )}
                      </td>
                      <td>
                        <div>{label}</div>
                        {txn.unified_method && (
                          <div style={{ fontSize: 11.5, color: '#8f9ea5', marginTop: 2 }}>
                            {formatPaymentMethod(txn.unified_method)}
                          </div>
                        )}
                      </td>
                      <td>
                        {txn.unified_invoice_id ? (
                          <Link
                            to={`/invoices/${txn.unified_invoice_id}`}
                            onClick={(e) => e.stopPropagation()}
                            style={{ color: '#3dd1b4', fontWeight: 500 }}
                          >
                            Invoice {formatTransactionReference(txn.unified_reference)}
                          </Link>
                        ) : (
                          <span style={{ color: '#93a3ab' }}>
                            {formatTransactionReference(txn.unified_reference)}
                          </span>
                        )}
                      </td>
                      <td className="ml-td-right">
                        <span
                          className={`ml-amt-val ${
                            isVoided
                              ? 'ml-amt-val--voided'
                              : isPositive
                                ? 'ml-amt-val--positive'
                                : ''
                          }`}
                        >
                          {isPositive ? '+' : '−'}
                          {formatMoney(txn.unified_amount)}
                        </span>
                      </td>
                      <td className="ml-td-center">
                        <LedgerStatusBadge status={txn.unified_status} />
                      </td>
                      <td className="ml-td-center">
                        <button
                          type="button"
                          className="ml-view-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            openDetails(txn);
                          }}
                        >
                          <Eye size={14} />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="ml-mobile-records">
            {transactions.map((txn, idx) => {
              const label = getTransactionTypeLabel(
                txn.record_type,
                txn.unified_transaction_type,
                txn.unified_reference
              );
              const referenceText = formatTransactionReference(txn.unified_reference);
              const methodText = formatPaymentMethod(txn.unified_method);
              const isPositive = txn.unified_transaction_type === 'RECEIVABLE';
              const isVoided = String(txn.unified_status || '').toUpperCase() === 'VOIDED';

              return (
                <div
                  key={`${txn.record_type}-${txn.id}-${idx}`}
                  className="ml-tx-card"
                  role="button"
                  tabIndex={0}
                  onClick={() => openDetails(txn)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openDetails(txn);
                    }
                  }}
                >
                  <div className="ml-tx-top">
                    <div className="ml-tx-party">{txn.unified_party_name || '—'}</div>
                    <LedgerStatusBadge status={txn.unified_status} />
                  </div>

                  <div className="ml-tx-sub">
                    <span className="ml-tx-meta">
                      {label} • {txn.unified_date || '—'}
                    </span>
                    <span
                      className={`ml-tx-amount${
                        isVoided
                          ? ' ml-tx-amount--voided'
                          : isPositive
                            ? ' ml-tx-amount--positive'
                            : ''
                      }`}
                    >
                      {isPositive ? '+' : '−'}
                      {formatMoney(txn.unified_amount)}
                    </span>
                  </div>

                  <div className="ml-tx-divider" aria-hidden="true" />

                  <div className="ml-tx-details">
                    <div className="ml-tx-detail-col">
                      <span className="ml-tx-detail-label">Reference</span>
                      <span className="ml-tx-detail-value">{referenceText}</span>
                    </div>
                    <div className="ml-tx-detail-col">
                      <span className="ml-tx-detail-label">Method</span>
                      <span className="ml-tx-detail-value">{methodText}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <LedgerPagination
            page={page}
            totalPages={totalPages}
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
            onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
          />
        </>
      )}

      {isDetailsOpen && selectedTransaction && (
        <TransactionDetailModal
          isOpen={isDetailsOpen}
          onClose={() => setIsDetailsOpen(false)}
          transaction={selectedTransaction}
        />
      )}
    </div>
  );
}

function TransactionDetailModal({ isOpen, onClose, transaction }) {
  if (!isOpen || !transaction) return null;

  const isEntry = transaction.record_type === 'ENTRY';
  const label = isEntry
    ? transaction.unified_transaction_type === 'RECEIVABLE'
      ? 'Money to Receive'
      : 'Money to Pay'
    : transaction.unified_transaction_type === 'RECEIVABLE'
      ? 'Payment Received'
      : 'Payment Made';

  const isVoided = transaction.unified_status === 'VOIDED';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        style={{ maxWidth: 'min(480px, calc(100vw - 32px))' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 className="modal-title">Transaction Details</h2>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div>
              <div style={{ fontSize: 11.5, color: '#8f9ea5', textTransform: 'uppercase', fontWeight: 600 }}>
                Type
              </div>
              <div style={{ fontWeight: 500, marginTop: 3 }}>{label}</div>
            </div>
            <div>
              <div style={{ fontSize: 11.5, color: '#8f9ea5', textTransform: 'uppercase', fontWeight: 600 }}>
                Date
              </div>
              <div style={{ fontWeight: 500, marginTop: 3 }}>{transaction.unified_date}</div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div>
              <div style={{ fontSize: 11.5, color: '#8f9ea5', textTransform: 'uppercase', fontWeight: 600 }}>
                Party
              </div>
              <div style={{ fontWeight: 600, color: '#3dd1b4', marginTop: 3 }}>
                {transaction.unified_party_name}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11.5, color: '#8f9ea5', textTransform: 'uppercase', fontWeight: 600 }}>
                Amount
              </div>
              <div
                style={{
                  fontWeight: 700,
                  fontSize: '1.15rem',
                  marginTop: 2,
                  color: isVoided ? '#8f9ea5' : '#f1f5f6',
                  textDecoration: isVoided ? 'line-through' : 'none',
                }}
              >
                {formatMoney(transaction.unified_amount)}
              </div>
            </div>
          </div>

          <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '1rem', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <span style={{ color: '#8f9ea5' }}>Reference</span>
              <span style={{ fontWeight: 500 }}>{formatTransactionReference(transaction.unified_reference)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <span style={{ color: '#8f9ea5' }}>Status</span>
              <LedgerStatusBadge status={transaction.unified_status} />
            </div>
            {!isEntry && transaction.unified_method && (
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                <span style={{ color: '#8f9ea5' }}>Payment Method</span>
                <span style={{ fontWeight: 500 }}>
                  {formatPaymentMethod(transaction.unified_method)}
                </span>
              </div>
            )}
          </div>

          {isEntry && (
            <div
              style={{
                background: '#0b1114',
                border: '1px solid rgba(255,255,255,0.08)',
                padding: '0.85rem 1rem',
                borderRadius: 10,
                textAlign: 'center',
                fontSize: '0.825rem',
                color: '#93a3ab',
              }}
            >
              Open <strong style={{ color: '#eef3f5' }}>To Receive / To Pay</strong> or the Party Ledger for full payment history.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
