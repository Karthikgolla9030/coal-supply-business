import { useState, useEffect, useMemo, useRef } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  FileText,
  Filter,
  FilterX,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import FilterToggleButton from '../components/FilterToggleButton';
import { ledgerApi } from '../api/ledger';
import AddEntryModal from '../components/ledger/AddEntryModal';
import RecordPaymentModal from '../components/ledger/RecordPaymentModal';
import EntryDetailsModal from '../components/ledger/EntryDetailsModal';
import LedgerDashboard from '../components/ledger/LedgerDashboard';
import TransactionHistoryList from '../components/ledger/TransactionHistoryList';
import ReportsDashboard from '../components/ledger/ReportsDashboard';
import {
  LedgerEmptyState,
  LedgerFilterDropdown,
  LedgerStatusBadge,
} from '../components/ledger/LedgerShared';
import './Ledger.css';

const TABS_CONFIG = [
  { id: 'Overview', icon: LayoutGrid, label: 'Overview' },
  { id: 'Transactions', icon: List, label: 'Transactions' },
  { id: 'To Receive', icon: ArrowDownLeft, label: 'To Receive' },
  { id: 'To Pay', icon: ArrowUpRight, label: 'To Pay' },
  { id: 'Paid', icon: CheckCircle2, label: 'Paid' },
  { id: 'Reports', icon: FileText, label: 'Reports' },
];

const OUTSTANDING_STATUS_OPTIONS = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'PARTIALLY_PAID', label: 'Partially Paid' },
];

const PAID_DATE_OPTIONS = [
  { value: 'ALL_TIME', label: 'All Dates' },
  { value: 'TODAY', label: 'Today' },
  { value: 'THIS_WEEK', label: 'This Week' },
  { value: 'THIS_MONTH', label: 'This Month' },
  { value: 'LAST_MONTH', label: 'Last Month' },
];

const PAID_TYPE_OPTIONS = [
  { value: 'ALL', label: 'All Types' },
  { value: 'RECEIVABLE', label: 'Received' },
  { value: 'PAYABLE', label: 'Paid' },
];

const formatCurrency = (amount) =>
  `₹${(Number(amount) || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const getEntryDateString = (entry) =>
  entry.entry_date || entry.date || entry.created_at?.split('T')[0] || '';

export default function Ledger() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const [activeTab, setActiveTab] = useState('Overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [outstandingStatusFilter, setOutstandingStatusFilter] = useState('ALL');
  const [paidDateFilter, setPaidDateFilter] = useState('ALL_TIME');
  const [paidPartyFilter, setPaidPartyFilter] = useState('');
  const [paidTypeFilter, setPaidTypeFilter] = useState('ALL');
  const [showTabFilters, setShowTabFilters] = useState(false);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedEntryDetails, setSelectedEntryDetails] = useState(null);
  const [paymentEntry, setPaymentEntry] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);
  const tabListRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          setLoading(true);
          setError(null);
        }
        return ledgerApi.getLedgerEntries();
      })
      .then((res) => {
        if (cancelled) return;
        const data = res.data || {};
        if (data.results) {
          setEntries(data.results);
        } else if (Array.isArray(data)) {
          setEntries(data);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Failed to load ledger entries.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  useEffect(() => {
    const activeBtn = tabListRef.current?.querySelector('.ml-tab-btn.is-active');
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeTab]);

  const paidParties = useMemo(() => {
    const names = new Set();
    entries.forEach((e) => {
      if (e.status === 'PAID') {
        const name = e.party_name || e.customer_name;
        if (name) names.add(name);
      }
    });
    return [{ value: '', label: 'All Parties' }, ...Array.from(names).sort().map((n) => ({ value: n, label: n }))];
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const monthStartStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
    const toIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    return entries.filter((entry) => {
      if (activeTab === 'To Receive') {
        if (entry.transaction_type !== 'RECEIVABLE' || entry.status === 'PAID' || entry.status === 'VOIDED') {
          return false;
        }
        if (outstandingStatusFilter !== 'ALL' && entry.status !== outstandingStatusFilter) {
          return false;
        }
      } else if (activeTab === 'To Pay') {
        if (entry.transaction_type !== 'PAYABLE' || entry.status === 'PAID' || entry.status === 'VOIDED') {
          return false;
        }
        if (outstandingStatusFilter !== 'ALL' && entry.status !== outstandingStatusFilter) {
          return false;
        }
      } else if (activeTab === 'Paid') {
        if (entry.status !== 'PAID') return false;
        if (paidTypeFilter !== 'ALL' && entry.transaction_type !== paidTypeFilter) return false;
        const partyName = entry.party_name || entry.customer_name || '';
        if (paidPartyFilter && partyName !== paidPartyFilter) return false;

        if (paidDateFilter !== 'ALL_TIME') {
          const dStr = getEntryDateString(entry);
          if (!dStr) return false;
          if (paidDateFilter === 'TODAY' && dStr !== todayStr) return false;
          if (paidDateFilter === 'THIS_WEEK' && dStr < toIso(weekStart)) return false;
          if (paidDateFilter === 'THIS_MONTH' && dStr < monthStartStr) return false;
          if (
            paidDateFilter === 'LAST_MONTH' &&
            (dStr < toIso(prevMonthStart) || dStr > toIso(prevMonthEnd))
          ) {
            return false;
          }
        }
      }

      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const partyName = (entry.party_name || entry.customer_name || '').toLowerCase();
        const ref = (entry.reference || entry.sale_order_no || entry.purchase_order_no || '').toLowerCase();
        if (!partyName.includes(q) && !ref.includes(q)) return false;
      }

      return true;
    });
  }, [entries, activeTab, searchQuery, outstandingStatusFilter, paidDateFilter, paidPartyFilter, paidTypeFilter]);

  const handleAddSuccess = () => {
    setReloadTick((t) => t + 1);
    setRefreshKey((k) => k + 1);
  };

  const handlePaymentSuccess = async () => {
    setPaymentEntry(null);
    setRefreshKey((k) => k + 1);
    try {
      setLoading(true);
      const res = await ledgerApi.getLedgerEntries();
      const data = res.data || {};
      const newEntries = data.results || (Array.isArray(data) ? data : []);
      setEntries(newEntries);

      if (selectedEntryDetails) {
        const updatedEntry = newEntries.find((e) => e.id === selectedEntryDetails.id);
        if (updatedEntry) {
          setSelectedEntryDetails(updatedEntry);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleTabSelect = (tabId) => {
    setActiveTab(tabId);
    setSearchQuery('');
    setOutstandingStatusFilter('ALL');
    setShowTabFilters(false);
  };

  const handleClearTabFilters = () => {
    if (activeTab === 'Paid') {
      setPaidDateFilter('ALL_TIME');
      setPaidPartyFilter('');
      setPaidTypeFilter('ALL');
    } else {
      setOutstandingStatusFilter('ALL');
    }
  };

  const emptyConfig =
    activeTab === 'To Receive'
      ? { icon: ArrowDownLeft, title: 'No Outstanding Receivables' }
      : activeTab === 'To Pay'
        ? { icon: ArrowUpRight, title: 'No Outstanding Payments' }
        : { icon: CheckCircle2, title: 'No Completed Payments Yet' };

  const selectedOutstandingStatusLabel =
    OUTSTANDING_STATUS_OPTIONS.find((o) => o.value === outstandingStatusFilter)?.label || 'All Statuses';
  const selectedPaidDateLabel =
    PAID_DATE_OPTIONS.find((o) => o.value === paidDateFilter)?.label || 'All Dates';
  const selectedPaidTypeLabel =
    PAID_TYPE_OPTIONS.find((o) => o.value === paidTypeFilter)?.label || 'All Types';

  const hasTabPanelFilters =
    activeTab === 'Paid'
      ? Boolean(paidDateFilter !== 'ALL_TIME' || paidPartyFilter || paidTypeFilter !== 'ALL')
      : outstandingStatusFilter !== 'ALL';

  return (
    <div className="page-content ml-page">
      {/* Persistent Money & Ledger Add Action */}
      <div className="ml-header-row">
        <button
          type="button"
          id="ml-add-entry-btn"
          className="ml-add-btn"
          onClick={() => setIsAddModalOpen(true)}
        >
          <Plus size={17} strokeWidth={2.2} />
          <span>Add Entry</span>
        </button>
      </div>

      {error && (
        <div className="alert alert-danger ml-alert">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button
            type="button"
            className="ml-clear-btn"
            style={{ marginLeft: 'auto' }}
            onClick={() => setReloadTick((t) => t + 1)}
          >
            <RefreshCw size={14} />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Unified 6-Tab Scrollable Navigation */}
      <nav className="ml-tabs-scroll" aria-label="Money & Ledger sections">
        <div className="ml-tabs-inner" role="tablist" ref={tabListRef}>
          {TABS_CONFIG.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-tab={tab.id}
                className={`ml-tab-btn${isActive ? ' is-active' : ''}`}
                onClick={() => handleTabSelect(tab.id)}
              >
                <Icon size={15} className="ml-tab-icon" strokeWidth={1.9} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Tab Contents */}
      {activeTab === 'Overview' ? (
        <LedgerDashboard
          refreshKey={refreshKey}
          onViewAll={() => handleTabSelect('Transactions')}
        />
      ) : activeTab === 'Transactions' ? (
        <TransactionHistoryList refreshKey={refreshKey} />
      ) : activeTab === 'Reports' ? (
        <ReportsDashboard refreshKey={refreshKey} />
      ) : (
        <div className="ml-section-stack">
          <div className="ml-section-head">
            <h2 className="ml-section-title">{activeTab}</h2>
            {!loading && (
              <span className="ml-section-count">
                {filteredEntries.length} {filteredEntries.length === 1 ? 'record' : 'records'}
              </span>
            )}
          </div>

          <div className="std-search-row ml-search-row">
            <div className="ml-search-wrap">
              <span className="ml-search-icon" aria-hidden="true">
                <Search size={16} />
              </span>
              <input
                id="ml-tab-search"
                type="text"
                className="ml-search-input"
                placeholder={
                  activeTab === 'To Receive'
                    ? 'Search customer or reference...'
                    : 'Search party or reference...'
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <FilterToggleButton
              id="ml-tab-filter-toggle"
              isOpen={showTabFilters}
              hasActiveFilter={hasTabPanelFilters}
              ariaLabel="Toggle ledger filters"
              ariaControls="ml-tab-filter-panel"
              onClick={() => setShowTabFilters((open) => !open)}
            />
          </div>

          {showTabFilters && (
            <div className="std-filter-panel ml-filter-panel" id="ml-tab-filter-panel">
              {activeTab === 'Paid' ? (
                <div className="ml-filters-grid">
                  <LedgerFilterDropdown
                    id="ml-paid-date-filter"
                    ariaLabel="Filter completed payments by date"
                    icon={Calendar}
                    displayLabel={selectedPaidDateLabel}
                    value={paidDateFilter}
                    onChange={(e) => setPaidDateFilter(e.target.value)}
                    options={PAID_DATE_OPTIONS}
                  />
                  <LedgerFilterDropdown
                    id="ml-paid-party-filter"
                    ariaLabel="Filter completed payments by party"
                    icon={Users}
                    displayLabel={paidPartyFilter || 'All Parties'}
                    value={paidPartyFilter}
                    onChange={(e) => setPaidPartyFilter(e.target.value)}
                    options={paidParties}
                  />
                  <LedgerFilterDropdown
                    id="ml-paid-type-filter"
                    ariaLabel="Filter completed payments by type"
                    icon={Filter}
                    displayLabel={selectedPaidTypeLabel}
                    value={paidTypeFilter}
                    onChange={(e) => setPaidTypeFilter(e.target.value)}
                    options={PAID_TYPE_OPTIONS}
                  />
                </div>
              ) : (
                <div className="ml-filters-grid ml-filters-grid--single">
                  <LedgerFilterDropdown
                    id="ml-outstanding-status-filter"
                    ariaLabel="Filter by payment status"
                    icon={Filter}
                    displayLabel={selectedOutstandingStatusLabel}
                    value={outstandingStatusFilter}
                    onChange={(e) => setOutstandingStatusFilter(e.target.value)}
                    options={OUTSTANDING_STATUS_OPTIONS}
                  />
                </div>
              )}

              <div className="std-filter-footer">
                <button
                  type="button"
                  id="ml-tab-clear-filters"
                  className="std-clear-btn"
                  onClick={handleClearTabFilters}
                  disabled={!hasTabPanelFilters}
                >
                  <FilterX size={14} />
                  <span>Clear Filters</span>
                </button>
              </div>
            </div>
          )}

          {loading ? (
            <div className="ml-loading">
              <div className="spinner ml-loading-spinner" />
              Loading ledger entries…
            </div>
          ) : filteredEntries.length === 0 ? (
            <LedgerEmptyState icon={emptyConfig.icon} title={emptyConfig.title} />
          ) : (
            <>
              {/* Desktop Table */}
              <div className="ml-card ml-table-wrap">
                <table className="ml-table">
                  <thead>
                    {activeTab === 'Paid' ? (
                      <tr>
                        <th>Date</th>
                        <th>Type</th>
                        <th>Customer / Party</th>
                        <th>Reference</th>
                        <th className="ml-th-right">Amount</th>
                        <th className="ml-th-center">Status</th>
                      </tr>
                    ) : (
                      <tr>
                        <th>{activeTab === 'To Receive' ? 'Customer' : 'Party'}</th>
                        <th>Date</th>
                        <th>Reference</th>
                        <th className="ml-th-right">Total</th>
                        <th className="ml-th-right">
                          {activeTab === 'To Receive' ? 'Received' : 'Paid'}
                        </th>
                        <th className="ml-th-right">Remaining</th>
                        <th className="ml-th-center">Status</th>
                      </tr>
                    )}
                  </thead>
                  <tbody>
                    {filteredEntries.map((entry) => {
                      const origAmt = parseFloat(entry.amount) || 0;
                      const remAmt = parseFloat(entry.remaining_amount ?? 0);
                      const paidAmt = parseFloat(entry.paid_amount ?? (origAmt - remAmt));
                      const partyName = entry.party_name || entry.customer_name || 'Unknown Party';
                      const refText =
                        entry.reference || entry.sale_order_no || entry.purchase_order_no || '—';
                      const dateText = getEntryDateString(entry) || '—';

                      if (activeTab === 'Paid') {
                        const isReceived = entry.transaction_type === 'RECEIVABLE';
                        return (
                          <tr key={entry.id} onClick={() => setSelectedEntryDetails(entry)}>
                            <td style={{ whiteSpace: 'nowrap' }}>{dateText}</td>
                            <td>{isReceived ? 'Received' : 'Paid'}</td>
                            <td style={{ fontWeight: 500 }}>{partyName}</td>
                            <td style={{ color: '#93a3ab' }}>{refText}</td>
                            <td className="ml-td-right">
                              <span
                                className={`ml-amt-val ${
                                  isReceived ? 'ml-amt-val--positive' : ''
                                }`}
                              >
                                {formatCurrency(origAmt)}
                              </span>
                            </td>
                            <td className="ml-td-center">
                              <LedgerStatusBadge status={entry.status} />
                            </td>
                          </tr>
                        );
                      }

                      return (
                        <tr key={entry.id} onClick={() => setSelectedEntryDetails(entry)}>
                          <td style={{ fontWeight: 500 }}>{partyName}</td>
                          <td style={{ whiteSpace: 'nowrap', color: '#93a3ab' }}>{dateText}</td>
                          <td style={{ color: '#93a3ab' }}>{refText}</td>
                          <td className="ml-td-right">{formatCurrency(origAmt)}</td>
                          <td className="ml-td-right">
                            <span className="ml-amt-val ml-amt-val--positive">
                              {formatCurrency(paidAmt)}
                            </span>
                          </td>
                          <td className="ml-td-right">
                            <span className="ml-amt-val ml-amt-val--warning">
                              {formatCurrency(remAmt)}
                            </span>
                          </td>
                          <td className="ml-td-center">
                            <LedgerStatusBadge status={entry.status} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Record Cards */}
              <div className="ml-mobile-records">
                {filteredEntries.map((entry) => {
                  const origAmt = parseFloat(entry.amount) || 0;
                  const remAmt = parseFloat(entry.remaining_amount ?? 0);
                  const paidAmt = parseFloat(entry.paid_amount ?? (origAmt - remAmt));
                  const partyName = entry.party_name || entry.customer_name || 'Unknown Party';
                  const refText =
                    entry.reference || entry.sale_order_no || entry.purchase_order_no || '—';
                  const dateText = getEntryDateString(entry) || '—';

                  if (activeTab === 'Paid') {
                    const isReceived = entry.transaction_type === 'RECEIVABLE';
                    return (
                      <div
                        key={entry.id}
                        className="ml-record-card"
                        onClick={() => setSelectedEntryDetails(entry)}
                      >
                        <div className="ml-record-top">
                          <div className="ml-record-party">{partyName}</div>
                          <LedgerStatusBadge status={entry.status} />
                        </div>
                        <div className="ml-record-sub">
                          <span>
                            {isReceived ? 'Received' : 'Paid'} • {dateText}
                          </span>
                          <span>Ref: {refText}</span>
                        </div>
                        <div className="ml-record-amounts ml-record-amounts--two">
                          <div className="ml-amt-col">
                            <span className="ml-amt-label">Payment Amount</span>
                            <span
                              className={`ml-amt-val ${
                                isReceived ? 'ml-amt-val--positive' : ''
                              }`}
                            >
                              {formatCurrency(origAmt)}
                            </span>
                          </div>
                          {entry.payment_method && (
                            <div className="ml-amt-col">
                              <span className="ml-amt-label">Method</span>
                              <span className="ml-amt-val">
                                {String(entry.payment_method).replace(/_/g, ' ')}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={entry.id}
                      className="ml-record-card"
                      onClick={() => setSelectedEntryDetails(entry)}
                    >
                      <div className="ml-record-top">
                        <div className="ml-record-party">{partyName}</div>
                        <LedgerStatusBadge status={entry.status} />
                      </div>
                      <div className="ml-record-sub">
                        <span>Ref: {refText}</span>
                        <span>{dateText}</span>
                      </div>
                      <div className="ml-record-amounts">
                        <div className="ml-amt-col">
                          <span className="ml-amt-label">Total</span>
                          <span className="ml-amt-val">{formatCurrency(origAmt)}</span>
                        </div>
                        <div className="ml-amt-col">
                          <span className="ml-amt-label">
                            {activeTab === 'To Receive' ? 'Received' : 'Paid'}
                          </span>
                          <span className="ml-amt-val ml-amt-val--positive">
                            {formatCurrency(paidAmt)}
                          </span>
                        </div>
                        <div className="ml-amt-col">
                          <span className="ml-amt-label">Remaining</span>
                          <span className="ml-amt-val ml-amt-val--warning">
                            {formatCurrency(remAmt)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* Preserved Modals */}
      <AddEntryModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={handleAddSuccess}
      />

      <EntryDetailsModal
        isOpen={!!selectedEntryDetails}
        onClose={() => setSelectedEntryDetails(null)}
        ledgerEntry={selectedEntryDetails}
        onRecordPaymentClick={(entry) => setPaymentEntry(entry)}
        onUpdate={handlePaymentSuccess}
      />

      <RecordPaymentModal
        isOpen={!!paymentEntry}
        onClose={() => setPaymentEntry(null)}
        ledgerEntry={paymentEntry}
        onSuccess={handlePaymentSuccess}
      />
    </div>
  );
}
