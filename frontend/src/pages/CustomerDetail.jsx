import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import FormField from '../components/FormField';
import StatusBadge from '../components/StatusBadge';
import { INDIAN_STATES, getStateCode } from '../utils/states';
import {
  getCustomer,
  createCustomer,
  updateCustomer,
  deactivateCustomer,
  reactivateCustomer,
  getCustomerSaleSummary,
} from '../api/customers';
import { getSales } from '../api/sales';
import { verifyGSTIN } from '../api/gst';
import { getInvoices } from '../api/invoices';
import {
  FileText,
  ArrowLeft,
  Save,
  Edit2,
  CheckCircle,
  AlertCircle,
  User,
  CreditCard,
  Phone,
  MapPin,
  Code,
  ChevronDown,
  ChevronRight,
  Truck,
  Layers,
  Wallet,
  IndianRupee,
  ShoppingCart,
  ExternalLink,
  Hourglass,
  Calendar,
} from 'lucide-react';
import RecordPaymentModal from '../components/ledger/RecordPaymentModal';
import EntryDetailsModal from '../components/ledger/EntryDetailsModal';
import { ledgerApi } from '../api/ledger';
import './CustomerForm.css';
import './CustomerDetail.css';

const EMPTY_FORM = {
  name: '',
  party_type: 'CUSTOMER',
  address: '',
  gst_registered: false,
  gstin: '',
  gst_verified: false,
  gst_status: '',
  gst_legal_name: '',
  gst_trade_name: '',
  aadhaar_no: '',
  state: '',
  state_code: '',
  phone: '',
};

const formatINR = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount || 0);

const formatShortDate = (dateStr) => {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
  });
};

const formatLongDate = (dateStr) => {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

function extractErrors(data) {
  if (!data || typeof data !== 'object') return {};
  const errors = {};
  for (const [key, val] of Object.entries(data)) {
    errors[key] = Array.isArray(val) ? val[0] : val;
  }
  return errors;
}

function BarsChartIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="6" y1="19" x2="6" y2="14" />
      <line x1="12" y1="19" x2="12" y2="9" />
      <line x1="18" y1="19" x2="18" y2="5" />
    </svg>
  );
}

// ── Customer Invoice History ──────────────────────────────────
function CustomerInvoiceHistory({ customerId }) {
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(0);
  const pageSize = 20;

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          setLoading(true);
          setError('');
        }
        return getInvoices({ customer: customerId, page });
      })
      .then((res) => {
        if (cancelled) return;
        const results = res.data?.results || (Array.isArray(res.data) ? res.data : []);
        setInvoices(results);
        setCount(res.data?.count ?? results.length);
      })
      .catch(() => {
        if (!cancelled) setError('Failed to load invoices.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [customerId, page]);

  if (loading && invoices.length === 0) {
    return (
      <div className="loading-state">
        <span className="spinner" /> Loading history...
      </div>
    );
  }
  if (error) return <div className="alert alert-error">{error}</div>;

  return (
    <div className="cd-card">
      <div className="cd-card-header">
        <div className="cd-card-title-group">
          <FileText size={18} className="cd-card-title-icon" aria-hidden="true" />
          <span>Invoice History</span>
        </div>
        <button
          type="button"
          className="cd-link-btn"
          onClick={() => navigate(`/invoices?customer=${customerId}`)}
        >
          <span>View in Invoices</span>
          <ExternalLink size={13} aria-hidden="true" />
        </button>
      </div>

      {invoices.length === 0 ? (
        <div className="cd-empty-card" style={{ border: 'none', minHeight: '180px' }}>
          <div className="cd-empty-icon-box" aria-hidden="true">
            <FileText size={28} strokeWidth={1.7} />
          </div>
          <p className="cd-empty-title">No Invoices Found</p>
        </div>
      ) : (
        <>
          <div className="cd-table-wrap">
            <table className="cd-table">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Date</th>
                  <th>Type</th>
                  <th className="cd-col-desktop" style={{ textAlign: 'right' }}>Total</th>
                  <th aria-label="Open" />
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.id} onClick={() => navigate(`/invoices/${inv.id}`)}>
                    <td>
                      <Link
                        to={`/invoices/${inv.id}`}
                        className="cd-inv-ref"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {inv.invoice_number}
                      </Link>
                    </td>
                    <td>{formatShortDate(inv.invoice_date)}</td>
                    <td>{inv.transaction_type}</td>
                    <td className="cd-col-desktop" style={{ textAlign: 'right' }}>
                      {formatINR(inv.total_amount)}
                    </td>
                    <td className="cd-inv-chevron">
                      <ChevronRight size={16} aria-hidden="true" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {count > pageSize && (
            <div className="pagination" style={{ justifyContent: 'space-between', marginTop: '14px' }}>
              <span className="pagination-info">
                Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, count)} of {count}
              </span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Prev
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={page * pageSize >= count}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── Customer Sale History ──────────────────────────────────────
function CustomerSaleHistory({ customerId }) {
  const navigate = useNavigate();
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          setLoading(true);
          setError(null);
        }
        return Promise.all([
          getSales({ customer: customerId }),
          getCustomerSaleSummary(customerId).catch(() => ({ data: null })),
        ]);
      })
      .then(([salesRes, sumRes]) => {
        if (cancelled) return;
        setSales(salesRes.data?.results || (Array.isArray(salesRes.data) ? salesRes.data : []));
        if (sumRes?.data) setSummary(sumRes.data);
      })
      .catch(() => {
        if (!cancelled) setError('Failed to load sales history.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [customerId]);

  return (
    <div>
      <div className="cd-card">
        <div className="cd-card-header" style={{ borderBottom: 'none', paddingBottom: 0, marginBottom: '14px' }}>
          <div className="cd-card-title-group">
            <span className="cd-card-title-icon">
              <BarsChartIcon size={18} />
            </span>
            <span>Sales Summary</span>
          </div>
          <button
            type="button"
            className="cd-link-btn"
            onClick={() => navigate(`/sales?customer=${customerId}`)}
          >
            <span>View in Sales</span>
            <ExternalLink size={13} aria-hidden="true" />
          </button>
        </div>

        <div className="cd-metrics-grid" style={{ marginBottom: 0 }}>
          <div className="cd-metric-card">
            <div className="cd-metric-icon cd-metric-icon--teal" aria-hidden="true">
              <ShoppingCart size={17} />
            </div>
            <div className="cd-metric-body">
              <div className="cd-metric-label">Total Sales</div>
              <div className="cd-metric-value">{summary?.total_sales || 0}</div>
            </div>
          </div>

          <div className="cd-metric-card">
            <div className="cd-metric-icon cd-metric-icon--amber" aria-hidden="true">
              <Layers size={17} />
            </div>
            <div className="cd-metric-body">
              <div className="cd-metric-label">Total Tons Sold</div>
              <div className="cd-metric-value">{Number(summary?.total_tons || 0).toFixed(2)} MT</div>
            </div>
          </div>

          <div className="cd-metric-card">
            <div className="cd-metric-icon cd-metric-icon--amber" aria-hidden="true">
              <IndianRupee size={17} />
            </div>
            <div className="cd-metric-body">
              <div className="cd-metric-label">Total Sale Value</div>
              <div className="cd-metric-value">{formatINR(summary?.total_sale_value)}</div>
            </div>
          </div>

          <div className="cd-metric-card">
            <div className="cd-metric-icon cd-metric-icon--blue" aria-hidden="true">
              <FileText size={17} />
            </div>
            <div className="cd-metric-body">
              <div className="cd-metric-label">Total Incl. GST</div>
              <div className="cd-metric-value cd-metric-value--teal">
                {formatINR(summary?.total_including_gst)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="loading-state">
          <span className="spinner" /> Loading sales...
        </div>
      ) : error ? (
        <div className="alert alert-error">{error}</div>
      ) : sales.length === 0 ? (
        <div className="cd-empty-card">
          <div className="cd-empty-icon-box" aria-hidden="true">
            <FileText size={28} strokeWidth={1.7} />
          </div>
          <p className="cd-empty-title">No Sales Recorded</p>
        </div>
      ) : (
        <div className="cd-card">
          <div className="cd-table-wrap">
            <table className="cd-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Order / Sale No.</th>
                  <th className="cd-col-desktop">Truck No.</th>
                  <th style={{ textAlign: 'right' }}>Tons</th>
                  <th style={{ textAlign: 'right' }}>Total</th>
                  <th aria-label="Open" />
                </tr>
              </thead>
              <tbody>
                {sales.map((s) => (
                  <tr
                    key={s.id}
                    onClick={() => navigate(`/sales/${s.id}`)}
                    style={{ opacity: s.is_active ? 1 : 0.6 }}
                  >
                    <td>{formatShortDate(s.sale_date)}</td>
                    <td>{s.sale_order_no || '—'}</td>
                    <td className="cd-col-desktop">{s.truck_no || '—'}</td>
                    <td style={{ textAlign: 'right' }}>{Number(s.quantity_tons).toLocaleString()} MT</td>
                    <td style={{ textAlign: 'right' }}>{formatINR(s.total_amount)}</td>
                    <td className="cd-inv-chevron">
                      <ChevronRight size={16} aria-hidden="true" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Customer Ledger History ────────────────────────────────────
function CustomerLedgerHistory({ customer, onRefresh }) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [transactionType, setTransactionType] = useState('RECEIVABLE');
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [selectedLedgerEntry, setSelectedLedgerEntry] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);

  const reloadEntries = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          setLoading(true);
          setError('');
        }
        return ledgerApi.getLedgerEntries({
          customer: customer.id,
          transaction_type: transactionType,
        });
      })
      .then((res) => {
        if (cancelled) return;
        setEntries(res.data?.results || (Array.isArray(res.data) ? res.data : []));
      })
      .catch(() => {
        if (!cancelled) setError('Failed to load ledger entries.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [customer.id, transactionType, reloadTick]);

  const totalOrders = entries.length;
  const totalTrucks = entries.filter((e) => e.truck_no).length;
  const totalTons = entries.reduce((acc, curr) => acc + (parseFloat(curr.tons) || 0), 0);
  const totalAmount = entries.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
  const totalReceived = entries.reduce((acc, curr) => acc + (parseFloat(curr.paid_amount) || 0), 0);
  const stillToReceive = entries.reduce(
    (acc, curr) => acc + (parseFloat(curr.remaining_amount) || 0),
    0
  );

  const getEntryStatusMeta = (entryStatus) => {
    const normalized = String(entryStatus || '').toUpperCase();
    if (normalized === 'PAID') return { label: 'Paid', cls: 'cd-tx-status--paid' };
    if (normalized === 'PARTIALLY_PAID') return { label: 'Partially Paid', cls: 'cd-tx-status--partial' };
    if (normalized === 'VOIDED') return { label: 'Voided', cls: 'cd-tx-status--voided' };
    return { label: normalized.replace(/_/g, ' ') || 'Unpaid', cls: 'cd-tx-status--unpaid' };
  };

  return (
    <div>
      <div className="cd-ledger-toggle" role="tablist" aria-label="Ledger direction">
        <button
          type="button"
          role="tab"
          aria-selected={transactionType === 'RECEIVABLE'}
          className={`cd-ledger-pill${transactionType === 'RECEIVABLE' ? ' active' : ''}`}
          onClick={() => setTransactionType('RECEIVABLE')}
        >
          To Receive
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={transactionType === 'PAYABLE'}
          className={`cd-ledger-pill${transactionType === 'PAYABLE' ? ' active' : ''}`}
          onClick={() => setTransactionType('PAYABLE')}
        >
          To Pay
        </button>
      </div>

      <div className="cd-metrics-grid cd-metrics-grid--4up">
        <div className="cd-metric-card">
          <div className="cd-metric-icon cd-metric-icon--teal" aria-hidden="true">
            <Truck size={17} />
          </div>
          <div className="cd-metric-body">
            <div className="cd-metric-label">Orders / Trucks</div>
            <div className="cd-metric-value">
              {totalOrders} / {totalTrucks}
            </div>
          </div>
        </div>

        <div className="cd-metric-card">
          <div className="cd-metric-icon cd-metric-icon--teal" aria-hidden="true">
            <Layers size={17} />
          </div>
          <div className="cd-metric-body">
            <div className="cd-metric-label">Total Tons</div>
            <div className="cd-metric-value">{totalTons.toFixed(2)} MTS</div>
          </div>
        </div>

        <div className="cd-metric-card">
          <div className="cd-metric-icon cd-metric-icon--teal" aria-hidden="true">
            <Wallet size={17} />
          </div>
          <div className="cd-metric-body">
            <div className="cd-metric-label">Total Amount</div>
            <div className="cd-metric-value">{formatINR(totalAmount)}</div>
          </div>
        </div>

        <div className="cd-metric-card">
          <div className="cd-metric-icon cd-metric-icon--green" aria-hidden="true">
            <IndianRupee size={17} />
          </div>
          <div className="cd-metric-body">
            <div className="cd-metric-label">
              {transactionType === 'RECEIVABLE' ? 'Total Received' : 'Total Paid'}
            </div>
            <div className="cd-metric-value cd-metric-value--green">
              {formatINR(totalReceived)}
            </div>
          </div>
        </div>
      </div>

      <div
        className={`cd-remaining-banner${stillToReceive <= 0 ? ' cd-remaining-banner--clear' : ''}`}
      >
        <div
          className={`cd-metric-icon ${stillToReceive > 0 ? 'cd-metric-icon--danger' : 'cd-metric-icon--teal'}`}
          aria-hidden="true"
        >
          <Hourglass size={17} />
        </div>
        <div className="cd-metric-body">
          <div className="cd-metric-label">Remaining</div>
          <div
            className={`cd-metric-value${stillToReceive > 0 ? ' cd-metric-value--danger' : ''}`}
          >
            {formatINR(stillToReceive)}
          </div>
        </div>
      </div>

      {stillToReceive > 0 && (
        <button
          type="button"
          className="cd-record-cta"
          onClick={() => {
            const oldestUnpaid = entries.find((e) => e.status !== 'PAID' && e.status !== 'VOIDED') ||
              entries.find((e) => e.status !== 'PAID');
            if (oldestUnpaid) {
              setSelectedLedgerEntry(oldestUnpaid);
              setIsPaymentModalOpen(true);
            }
          }}
        >
          <CreditCard size={17} aria-hidden="true" />
          <span>Record Payment for Oldest Unpaid</span>
        </button>
      )}

      {loading ? (
        <div className="loading-state">
          <span className="spinner" /> Loading entries...
        </div>
      ) : error ? (
        <div className="alert alert-error">{error}</div>
      ) : entries.length === 0 ? (
        <div className="cd-empty-card">
          <div className="cd-empty-icon-box" aria-hidden="true">
            <FileText size={28} strokeWidth={1.7} />
          </div>
          <p className="cd-empty-title">No Ledger Entries</p>
        </div>
      ) : (
        <div className="cd-tx-list">
          {entries.map((entry) => {
            const statusMeta = getEntryStatusMeta(entry.status);
            const remainingAmt = parseFloat(entry.remaining_amount) || 0;

            return (
              <div
                key={entry.id}
                className="cd-tx-card"
                role="button"
                tabIndex={0}
                onClick={() => {
                  setSelectedLedgerEntry(entry);
                  setIsDetailsModalOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedLedgerEntry(entry);
                    setIsDetailsModalOpen(true);
                  }
                }}
              >
                <div className="cd-tx-top">
                  <span className="cd-tx-ref">
                    {entry.sale_order_no ||
                      entry.purchase_order_no ||
                      entry.reference ||
                      `Ref #${entry.id}`}
                  </span>
                  <span className={`cd-tx-status ${statusMeta.cls}`}>{statusMeta.label}</span>
                </div>

                <div className="cd-tx-meta">
                  <span className="cd-tx-date">
                    <Calendar size={13} aria-hidden="true" />
                    <span>{formatLongDate(entry.entry_date || entry.created_at)}</span>
                  </span>
                  {entry.truck_no && (
                    <span className="cd-tx-truck">
                      <Truck size={12} aria-hidden="true" />
                      <span>Truck: {entry.truck_no}</span>
                    </span>
                  )}
                </div>

                <div className="cd-tx-amounts">
                  <div className="cd-tx-amt-col">
                    <span className="cd-tx-amt-label">Amount</span>
                    <span className="cd-tx-amt-val">{formatINR(entry.amount)}</span>
                  </div>
                  <div className="cd-tx-amt-col cd-tx-amt-col--right">
                    <span className="cd-tx-amt-label">Remaining</span>
                    <span
                      className={`cd-tx-amt-val ${
                        remainingAmt > 0 ? 'cd-tx-amt-val--danger' : 'cd-tx-amt-val--green'
                      }`}
                    >
                      {formatINR(entry.remaining_amount)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedLedgerEntry && (
        <RecordPaymentModal
          isOpen={isPaymentModalOpen}
          onClose={() => {
            setIsPaymentModalOpen(false);
            setSelectedLedgerEntry(null);
          }}
          ledgerEntry={selectedLedgerEntry}
          onSuccess={() => {
            setIsPaymentModalOpen(false);
            setSelectedLedgerEntry(null);
            onRefresh();
            reloadEntries();
          }}
        />
      )}

      {selectedLedgerEntry && (
        <EntryDetailsModal
          isOpen={isDetailsModalOpen}
          onClose={() => {
            setIsDetailsModalOpen(false);
            setSelectedLedgerEntry(null);
            onRefresh();
            reloadEntries();
          }}
          ledgerEntry={selectedLedgerEntry}
          onRecordPaymentClick={() => {
            setIsDetailsModalOpen(false);
            setIsPaymentModalOpen(true);
          }}
          onUpdate={() => {
            onRefresh();
            reloadEntries();
          }}
        />
      )}
    </div>
  );
}

// ── Customer Overview Summary ──────────────────────────────────
function CustomerOverviewSummary({ customer }) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) setLoading(true);
        return ledgerApi.getLedgerEntries({ customer: customer.id });
      })
      .then((res) => {
        if (!cancelled) {
          setEntries(res.data?.results || (Array.isArray(res.data) ? res.data : []));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [customer.id]);

  if (loading) {
    return (
      <div className="loading-state">
        <span className="spinner" /> Loading summary...
      </div>
    );
  }

  const totalOrders = entries.length;
  const totalTrucks = entries.filter((e) => e.truck_no).length;
  const totalTons = entries.reduce((acc, curr) => acc + (parseFloat(curr.tons) || 0), 0);

  const toReceive = entries.filter((e) => e.transaction_type === 'RECEIVABLE');
  const totalInvoiced = toReceive.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
  const stillToReceive = toReceive.reduce(
    (acc, curr) => acc + (parseFloat(curr.remaining_amount) || 0),
    0
  );

  const recentActivity = [...entries]
    .sort((a, b) => new Date(b.entry_date || b.created_at) - new Date(a.entry_date || a.created_at))
    .slice(0, 5);

  return (
    <>
      <div className="cd-metrics-grid cd-metrics-grid--4up">
        <div className="cd-metric-card">
          <div className="cd-metric-icon cd-metric-icon--teal" aria-hidden="true">
            <Truck size={17} />
          </div>
          <div className="cd-metric-body">
            <div className="cd-metric-label">Orders / Trucks</div>
            <div className="cd-metric-value">
              {totalOrders} / {totalTrucks}
            </div>
          </div>
        </div>

        <div className="cd-metric-card">
          <div className="cd-metric-icon cd-metric-icon--teal" aria-hidden="true">
            <Layers size={17} />
          </div>
          <div className="cd-metric-body">
            <div className="cd-metric-label">Total Tons</div>
            <div className="cd-metric-value">{totalTons.toFixed(2)} MTS</div>
          </div>
        </div>

        <div className="cd-metric-card">
          <div className="cd-metric-icon cd-metric-icon--amber" aria-hidden="true">
            <Wallet size={17} />
          </div>
          <div className="cd-metric-body">
            <div className="cd-metric-label">Total Amount</div>
            <div className="cd-metric-value">{formatINR(totalInvoiced)}</div>
          </div>
        </div>

        <div className="cd-metric-card">
          <div
            className={`cd-metric-icon ${stillToReceive > 0 ? 'cd-metric-icon--danger' : 'cd-metric-icon--teal'}`}
            aria-hidden="true"
          >
            <IndianRupee size={17} />
          </div>
          <div className="cd-metric-body">
            <div className="cd-metric-label">Remaining</div>
            <div
              className={`cd-metric-value${stillToReceive > 0 ? ' cd-metric-value--danger' : ''}`}
            >
              {formatINR(stillToReceive)}
            </div>
          </div>
        </div>
      </div>

      {recentActivity.length > 0 && (
        <div className="cd-card">
          <div className="cd-card-header">
            <div className="cd-card-title-group">
              <FileText size={17} className="cd-card-title-icon" aria-hidden="true" />
              <span>Recent Activity</span>
            </div>
          </div>
          <div className="cd-activity-list">
            {recentActivity.map((entry) => (
              <div key={entry.id} className="cd-activity-row">
                <div className="cd-activity-main">
                  <div className="cd-activity-title">
                    {entry.transaction_type === 'RECEIVABLE' ? 'To Receive' : 'To Pay'} —{' '}
                    {entry.sale_order_no || entry.purchase_order_no || entry.reference || 'Entry'}
                  </div>
                  <div className="cd-activity-sub">
                    {entry.truck_no
                      ? `Truck ${entry.truck_no}`
                      : entry.tons
                        ? `${entry.tons} MTS`
                        : 'Entry'}
                  </div>
                </div>
                <div className="cd-activity-right">
                  <div
                    className={`cd-activity-amt${
                      entry.transaction_type === 'RECEIVABLE' ? ' cd-activity-amt--green' : ''
                    }`}
                  >
                    {formatINR(entry.amount)}
                  </div>
                  <div className="cd-activity-date">
                    {formatLongDate(entry.entry_date || entry.created_at)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function IconField({ label, id, required, icon, error, children }) {
  return (
    <div className="cform-field">
      <label className="cform-label" htmlFor={id}>
        {label}
        {required && <span className="required"> *</span>}
      </label>
      <div className="cform-input-wrap">
        <span className="cform-input-icon" aria-hidden="true">
          {icon}
        </span>
        {children}
      </div>
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}

// ── New Customer form ─────────────────────────────────────────
function CustomerForm() {
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState(null);

  const [verifyingGst, setVerifyingGst] = useState(false);
  const [gstVerifyMsg, setGstVerifyMsg] = useState(null);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    let val = type === 'checkbox' ? checked : value;
    if (name === 'gst_registered') val = value === 'true';

    if (name === 'state') {
      const code = getStateCode(val);
      setForm((p) => ({ ...p, state: val, state_code: code }));
    } else if (name === 'gst_registered') {
      setForm((p) => ({
        ...p,
        gst_registered: val,
        gstin: val ? p.gstin : '',
        aadhaar_no: !val ? p.aadhaar_no : '',
      }));
    } else if (name === 'gstin') {
      setForm((p) => ({
        ...p,
        gstin: val,
        gst_verified: false,
        gst_status: '',
        gst_legal_name: '',
        gst_trade_name: '',
      }));
      setGstVerifyMsg(null);
    } else {
      setForm((p) => ({ ...p, [name]: val }));
    }
    if (errors[name]) setErrors((p) => ({ ...p, [name]: undefined }));
  };

  const handleVerifyGSTIN = async () => {
    const cleanGstin = (form.gstin || '').trim().toUpperCase();
    if (!cleanGstin) {
      setGstVerifyMsg({ type: 'error', text: 'Please enter a GSTIN first.' });
      return;
    }
    if (cleanGstin.length !== 15) {
      setGstVerifyMsg({ type: 'error', text: 'GSTIN must be exactly 15 characters.' });
      return;
    }

    setVerifyingGst(true);
    setGstVerifyMsg(null);
    try {
      const res = await verifyGSTIN(cleanGstin);
      const data = res.data;
      if (data.success && data.data) {
        const result = data.data;
        const newName = result.trade_name || result.legal_name || form.name;
        const newAddress = result.address || form.address;
        const newState = result.state || form.state;

        let newStateCode = form.state_code;
        if (result.state) {
          newStateCode = getStateCode(result.state) || form.state_code;
        }

        setForm((p) => ({
          ...p,
          gstin: cleanGstin,
          gst_verified: true,
          gst_status: result.status || '',
          gst_legal_name: result.legal_name || '',
          gst_trade_name: result.trade_name || '',
          name: newName,
          address: newAddress,
          state: newState,
          state_code: newStateCode,
        }));

        setGstVerifyMsg({
          type: 'success',
          text: `✓ GSTIN Verified${result.status ? ` (Status: ${result.status})` : ''}`,
        });
      } else {
        setGstVerifyMsg({ type: 'error', text: `❌ ${data.error || 'Failed to verify GSTIN.'}` });
      }
    } catch {
      setGstVerifyMsg({
        type: 'error',
        text: '⚠️ GST verification service is temporarily unavailable. Please try again.',
      });
    } finally {
      setVerifyingGst(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({});
    setAlert(null);

    const payload = { ...form };

    if (!payload.gst_registered) {
      const cleanedAadhaar = (payload.aadhaar_no || '').replace(/\s/g, '');
      if (!/^\d{12}$/.test(cleanedAadhaar)) {
        setErrors({ aadhaar_no: 'Aadhaar Number must be exactly 12 digits' });
        setAlert({ type: 'error', message: 'Please fix the errors below.' });
        return;
      }
      payload.aadhaar_no = cleanedAadhaar;
      payload.gstin = '';
    } else {
      payload.aadhaar_no = '';
    }

    setSaving(true);
    try {
      const res = await createCustomer(payload);
      navigate(`/customers/${res.data.id}`);
    } catch (err) {
      const data = err.response?.data;
      if (err.response?.status === 400 && data) {
        setErrors(extractErrors(data));
        setAlert({ type: 'error', message: 'Please fix the errors below.' });
      } else {
        setAlert({ type: 'error', message: data?.detail || 'Failed to save. Please try again.' });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-content cform-page">
      <div className="cform-header">
        <button
          type="button"
          className="cform-back-btn"
          aria-label="Back to customers"
          onClick={() => navigate('/customers')}
        >
          <ArrowLeft size={18} />
        </button>
        <h1 className="cform-title">Add Customer</h1>
      </div>

      {alert && (
        <div className={`alert alert-${alert.type}`} role="alert">
          {alert.message}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="cform-card">
          <div className="cform-card-header">
            <User size={18} className="cform-card-header-icon" aria-hidden="true" />
            <span>Customer Details</span>
          </div>

          <div className="cform-fields">
            <IconField
              label="Customer Name"
              id="customer_name"
              required
              icon={<User size={16} />}
              error={errors.name}
            >
              <input
                type="text"
                id="customer_name"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="e.g. Sri Hanuman Bricks"
                required
                className={`cform-input${errors.name ? ' error' : ''}`}
              />
            </IconField>

            <div className="cform-field">
              <span className="cform-label">
                GST Registration<span className="required"> *</span>
              </span>
              <div className="cform-radio-group" role="radiogroup" aria-label="GST Registration">
                <label className={`cform-radio-label${form.gst_registered === true ? ' is-selected' : ''}`}>
                  <input
                    type="radio"
                    name="gst_registered"
                    value="true"
                    className="cform-radio-input"
                    checked={form.gst_registered === true}
                    onChange={handleChange}
                  />
                  <span>GST Registered</span>
                </label>
                <label className={`cform-radio-label${form.gst_registered === false ? ' is-selected' : ''}`}>
                  <input
                    type="radio"
                    name="gst_registered"
                    value="false"
                    className="cform-radio-input"
                    checked={form.gst_registered === false}
                    onChange={handleChange}
                  />
                  <span>Unregistered</span>
                </label>
              </div>
            </div>

            {form.gst_registered ? (
              <div className="cform-field">
                <label className="cform-label" htmlFor="customer_gstin">
                  GSTIN<span className="required"> *</span>
                </label>
                <div className="cform-gstin-row">
                  <div className="cform-gstin-input-col">
                    <div className="cform-input-wrap">
                      <span className="cform-input-icon" aria-hidden="true">
                        <CreditCard size={16} />
                      </span>
                      <input
                        type="text"
                        id="customer_gstin"
                        name="gstin"
                        value={form.gstin}
                        onChange={handleChange}
                        placeholder="e.g. 29ABCDE1234F1Z5"
                        maxLength={15}
                        className={`cform-input${errors.gstin ? ' error' : ''}`}
                      />
                    </div>
                    {errors.gstin && <p className="form-error">{errors.gstin}</p>}
                    {gstVerifyMsg && (
                      <p className={`cform-verify-msg cform-verify-msg--${gstVerifyMsg.type}`}>
                        {gstVerifyMsg.text}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    className="cform-verify-btn"
                    onClick={handleVerifyGSTIN}
                    disabled={verifyingGst}
                  >
                    {verifyingGst ? 'Verifying...' : 'Verify GSTIN'}
                  </button>
                </div>
              </div>
            ) : (
              <IconField
                label="Aadhaar Number"
                id="customer_aadhaar"
                required
                icon={<CreditCard size={16} />}
                error={errors.aadhaar_no}
              >
                <input
                  type="text"
                  inputMode="numeric"
                  id="customer_aadhaar"
                  name="aadhaar_no"
                  value={form.aadhaar_no}
                  onChange={handleChange}
                  placeholder="e.g. 1234 5678 9012"
                  maxLength={14}
                  required
                  className={`cform-input${errors.aadhaar_no ? ' error' : ''}`}
                />
              </IconField>
            )}

            <IconField
              label="Phone"
              id="customer_phone"
              icon={<Phone size={16} />}
              error={errors.phone}
            >
              <input
                type="tel"
                inputMode="tel"
                id="customer_phone"
                name="phone"
                value={form.phone}
                onChange={handleChange}
                placeholder="e.g. 9876543210"
                className={`cform-input${errors.phone ? ' error' : ''}`}
              />
            </IconField>

            <div className="cform-field">
              <label className="cform-label" htmlFor="customer_state">
                State
              </label>
              <div className="cform-input-wrap">
                <span className="cform-input-icon" aria-hidden="true">
                  <MapPin size={16} />
                </span>
                <select
                  id="customer_state"
                  name="state"
                  value={form.state}
                  onChange={handleChange}
                  className={`cform-select${!form.state ? ' cform-select--placeholder' : ''}${errors.state ? ' error' : ''}`}
                >
                  <option value="">Select State</option>
                  {INDIAN_STATES.map((s) => (
                    <option key={s.code} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <span className="cform-select-chevron" aria-hidden="true">
                  <ChevronDown size={16} />
                </span>
              </div>
              {errors.state && <p className="form-error">{errors.state}</p>}
            </div>

            <IconField
              label="State Code"
              id="customer_state_code"
              icon={<Code size={16} />}
              error={errors.state_code}
            >
              <input
                type="text"
                id="customer_state_code"
                name="state_code"
                value={form.state_code}
                readOnly
                className="cform-input"
              />
            </IconField>

            <div className="cform-field">
              <label className="cform-label" htmlFor="customer_address">
                Address
              </label>
              <div className="cform-input-wrap">
                <span className="cform-input-icon cform-input-icon--top" aria-hidden="true">
                  <MapPin size={16} />
                </span>
                <textarea
                  id="customer_address"
                  name="address"
                  value={form.address}
                  onChange={handleChange}
                  placeholder="Full billing address"
                  className={`cform-textarea${errors.address ? ' error' : ''}`}
                />
              </div>
              {errors.address && <p className="form-error">{errors.address}</p>}
            </div>
          </div>
        </div>

        <div className="cform-actions">
          <button
            type="button"
            className="cform-btn-cancel"
            onClick={() => navigate('/customers')}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="cform-btn-save"
            disabled={saving}
            id="save-customer-btn"
          >
            {saving ? (
              <><span className="spinner" /> Saving…</>
            ) : (
              <><Save size={16} /> Save Customer</>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

// ── Customer Detail / Edit ─────────────────────────────────────
function CustomerDetail({ id }) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview');
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [alert, setAlert] = useState(null);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const [verifyingGst, setVerifyingGst] = useState(false);
  const [gstVerifyMsg, setGstVerifyMsg] = useState(null);

  const refreshCustomer = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) setLoading(true);
        return getCustomer(id);
      })
      .then((res) => {
        if (cancelled) return;
        setCustomer(res.data);
        setForm({
          name: res.data.name ?? '',
          party_type: res.data.party_type ?? 'CUSTOMER',
          address: res.data.address ?? '',
          gst_registered: res.data.gst_registered ?? false,
          gstin: res.data.gstin ?? '',
          gst_verified: res.data.gst_verified ?? false,
          gst_status: res.data.gst_status ?? '',
          gst_legal_name: res.data.gst_legal_name ?? '',
          gst_trade_name: res.data.gst_trade_name ?? '',
          aadhaar_no: res.data.aadhaar_no ?? '',
          state: res.data.state ?? '',
          state_code: res.data.state_code ?? '',
          phone: res.data.phone ?? '',
        });
      })
      .catch(() => {
        if (!cancelled) setAlert({ type: 'error', message: 'Customer not found.' });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, reloadTick]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    let val = type === 'checkbox' ? checked : value;
    if (name === 'gst_registered') val = value === 'true';

    if (name === 'state') {
      const code = getStateCode(val);
      setForm((p) => ({ ...p, state: val, state_code: code }));
    } else if (name === 'gst_registered') {
      setForm((p) => ({
        ...p,
        gst_registered: val,
        gstin: val ? p.gstin : '',
        aadhaar_no: !val ? p.aadhaar_no : '',
      }));
    } else {
      setForm((p) => ({ ...p, [name]: val }));
    }
    if (errors[name]) setErrors((p) => ({ ...p, [name]: undefined }));
    if (name === 'gstin') setGstVerifyMsg(null);
  };

  const handleVerifyGSTIN = async () => {
    const cleanGstin = (form.gstin || '').trim().toUpperCase();
    if (!cleanGstin) {
      setGstVerifyMsg({ type: 'error', text: 'Please enter a GSTIN first.' });
      return;
    }
    if (cleanGstin.length !== 15) {
      setGstVerifyMsg({ type: 'error', text: 'GSTIN must be exactly 15 characters.' });
      return;
    }

    setVerifyingGst(true);
    setGstVerifyMsg(null);
    try {
      const res = await verifyGSTIN(cleanGstin);
      const data = res.data;
      if (data.success && data.data) {
        const result = data.data;
        const newName = result.trade_name || result.legal_name || form.name;
        const newAddress = result.address || form.address;
        const newState = result.state || form.state;

        let newStateCode = form.state_code;
        if (result.state) {
          newStateCode = getStateCode(result.state) || form.state_code;
        }

        setForm((p) => ({
          ...p,
          gstin: cleanGstin,
          name: newName,
          address: newAddress,
          state: newState,
          state_code: newStateCode,
        }));

        setGstVerifyMsg({
          type: 'success',
          text: `✓ GSTIN Verified${result.status ? ` (Status: ${result.status})` : ''}`,
        });
      } else {
        setGstVerifyMsg({ type: 'error', text: `❌ ${data.error || 'Failed to verify GSTIN.'}` });
      }
    } catch {
      setGstVerifyMsg({
        type: 'error',
        text: '⚠️ GST verification service is temporarily unavailable. Please try again.',
      });
    } finally {
      setVerifyingGst(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setErrors({});
    setAlert(null);

    const payload = { ...form };

    if (!payload.gst_registered) {
      const cleanedAadhaar = (payload.aadhaar_no || '').replace(/\s/g, '');
      if (!/^\d{12}$/.test(cleanedAadhaar)) {
        setErrors({ aadhaar_no: 'Aadhaar Number must be exactly 12 digits' });
        setAlert({ type: 'error', message: 'Please fix the errors below.' });
        return;
      }
      payload.aadhaar_no = cleanedAadhaar;
      payload.gstin = '';
    } else {
      payload.aadhaar_no = '';
    }

    setSaving(true);
    try {
      const res = await updateCustomer(id, payload);
      setCustomer(res.data);
      setEditing(false);
      setAlert({ type: 'success', message: 'Customer updated successfully.' });
    } catch (err) {
      const data = err.response?.data;
      if (err.response?.status === 400 && data) {
        setErrors(extractErrors(data));
        setAlert({ type: 'error', message: 'Please fix the errors below.' });
      } else {
        setAlert({ type: 'error', message: data?.detail || 'Failed to update customer.' });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async () => {
    setActionLoading(true);
    setAlert(null);
    try {
      await deactivateCustomer(id);
      setCustomer((p) => ({ ...p, is_active: false }));
      setAlert({ type: 'success', message: 'Customer deactivated.' });
    } catch (err) {
      setAlert({ type: 'error', message: err.response?.data?.detail || 'Failed to deactivate.' });
    } finally {
      setActionLoading(false);
      setConfirmDeactivate(false);
    }
  };

  const handleReactivate = async () => {
    setActionLoading(true);
    setAlert(null);
    try {
      await reactivateCustomer(id);
      setCustomer((p) => ({ ...p, is_active: true }));
      setAlert({ type: 'success', message: 'Customer reactivated.' });
    } catch (err) {
      setAlert({ type: 'error', message: err.response?.data?.detail || 'Failed to reactivate.' });
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="page-content cd-page">
        <div className="loading-state">
          <div className="spinner" style={{ margin: '0 auto var(--space-3)' }} />
          Loading…
        </div>
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="page-content cd-page">
        <div className="alert alert-error">Customer not found.</div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => navigate('/customers')}
        >
          <ArrowLeft size={16} /> Back to Customers
        </button>
      </div>
    );
  }

  const infoRows = [
    { label: 'Name', value: customer.name },
    { label: 'GST Status', value: customer.gst_registered ? 'GST Registered' : 'Unregistered' },
    { label: 'GSTIN', value: customer.gst_registered ? customer.gstin || '—' : 'Not Applicable' },
    {
      label: 'Aadhaar No.',
      value: customer.gst_registered
        ? 'Not Applicable'
        : customer.aadhaar_no
          ? `XXXX XXXX ${customer.aadhaar_no.slice(-4)}`
          : 'Not provided',
    },
    {
      label: 'Phone',
      value: customer.phone ? (
        <a href={`tel:${customer.phone}`} className="cd-info-phone-link">
          {customer.phone}
        </a>
      ) : (
        '—'
      ),
    },
    { label: 'State', value: customer.state || '—' },
    {
      label: 'Address',
      value: customer.address ? (
        <span className="cd-info-value--address">
          <MapPin size={14} className="cd-info-addr-icon" aria-hidden="true" />
          <span>{customer.address}</span>
        </span>
      ) : (
        '—'
      ),
    },
  ];

  return (
    <div className="page-content cd-page">
      {/* Common Header across all 4 tabs: ONLY Back + Customer Name + Customer Since + Edit */}
      <div className="cd-header">
        <div className="cd-header-left">
          <button
            type="button"
            className="cd-back-btn"
            aria-label="Back to customers"
            onClick={() => navigate('/customers')}
          >
            <ArrowLeft size={18} />
          </button>
          <div className="cd-title-block">
            <h1 className="cd-name">{customer.name}</h1>
            <p className="cd-since">Customer since {formatLongDate(customer.created_at)}</p>
          </div>
        </div>

        {!editing && (
          <button
            type="button"
            className="cd-edit-btn"
            id="edit-customer-btn"
            onClick={() => {
              setEditing(true);
              setAlert(null);
            }}
          >
            <Edit2 size={14} aria-hidden="true" />
            <span>Edit</span>
          </button>
        )}
      </div>

      {alert && (
        <div className={`alert alert-${alert.type}`} role="alert">
          {alert.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
          <span>{alert.message}</span>
        </div>
      )}

      {editing ? (
        <form onSubmit={handleSave} noValidate>
          <div className="cform-card">
            <div className="cform-card-header">
              <User size={18} className="cform-card-header-icon" aria-hidden="true" />
              <span>Edit Customer</span>
            </div>

            <div className="form-grid">
              <FormField
                label="Customer Name"
                name="name"
                id="edit_name"
                required
                value={form.name}
                onChange={handleChange}
                error={errors.name}
              />

              <div className="form-field">
                <label className="form-label" htmlFor="edit_party_type">
                  Party Type <span className="required">*</span>
                </label>
                <select
                  id="edit_party_type"
                  name="party_type"
                  value={form.party_type}
                  onChange={handleChange}
                  className={`form-control ${errors.party_type ? 'error' : ''}`}
                  required
                >
                  <option value="CUSTOMER">Customer</option>
                  <option value="SUPPLIER">Supplier</option>
                  <option value="TRANSPORTER">Transporter</option>
                  <option value="OTHER">Other</option>
                </select>
                {errors.party_type && <div className="error-msg">{errors.party_type}</div>}
              </div>

              <div className="form-field span-2">
                <span className="form-label">
                  GST Registration <span className="required">*</span>
                </span>
                <div className="cform-radio-group" role="radiogroup" aria-label="GST Registration">
                  <label className={`cform-radio-label${form.gst_registered === true ? ' is-selected' : ''}`}>
                    <input
                      type="radio"
                      name="gst_registered"
                      value="true"
                      className="cform-radio-input"
                      checked={form.gst_registered === true}
                      onChange={handleChange}
                    />
                    <span>GST Registered</span>
                  </label>
                  <label className={`cform-radio-label${form.gst_registered === false ? ' is-selected' : ''}`}>
                    <input
                      type="radio"
                      name="gst_registered"
                      value="false"
                      className="cform-radio-input"
                      checked={form.gst_registered === false}
                      onChange={handleChange}
                    />
                    <span>Unregistered</span>
                  </label>
                </div>
              </div>

              {form.gst_registered ? (
                <div className="form-field">
                  <label className="form-label" htmlFor="edit_gstin">
                    GSTIN <span className="required">*</span>
                  </label>
                  <div className="cform-gstin-row">
                    <div className="cform-gstin-input-col">
                      <input
                        type="text"
                        id="edit_gstin"
                        name="gstin"
                        value={form.gstin}
                        onChange={handleChange}
                        maxLength={15}
                        className={`form-input ${errors.gstin ? 'error' : ''}`}
                      />
                      {errors.gstin && <p className="form-error">{errors.gstin}</p>}
                      {gstVerifyMsg && (
                        <p className={`cform-verify-msg cform-verify-msg--${gstVerifyMsg.type}`}>
                          {gstVerifyMsg.text}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={handleVerifyGSTIN}
                      disabled={verifyingGst}
                      style={{ whiteSpace: 'nowrap' }}
                    >
                      {verifyingGst ? 'Verifying...' : 'Verify GSTIN'}
                    </button>
                  </div>
                </div>
              ) : (
                <FormField
                  label="Aadhaar Number"
                  name="aadhaar_no"
                  id="edit_aadhaar"
                  required
                  value={form.aadhaar_no}
                  onChange={handleChange}
                  error={errors.aadhaar_no}
                  placeholder="e.g. 1234 5678 9012"
                  maxLength={14}
                />
              )}

              <FormField
                label="Phone"
                name="phone"
                id="edit_phone"
                type="tel"
                value={form.phone}
                onChange={handleChange}
                error={errors.phone}
              />

              <div className="form-field">
                <label className="form-label" htmlFor="edit_state">
                  State
                </label>
                <select
                  id="edit_state"
                  name="state"
                  value={form.state}
                  onChange={handleChange}
                  className={`form-control ${errors.state ? 'error' : ''}`}
                >
                  <option value="">Select State</option>
                  {INDIAN_STATES.map((s) => (
                    <option key={s.code} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
                {errors.state && <div className="error-msg">{errors.state}</div>}
              </div>

              <FormField
                label="State Code"
                name="state_code"
                id="edit_state_code"
                value={form.state_code}
                readOnly
              />

              <div className="form-field span-2">
                <FormField
                  label="Address"
                  name="address"
                  id="edit_address"
                  as="textarea"
                  value={form.address}
                  onChange={handleChange}
                  error={errors.address}
                />
              </div>
            </div>
          </div>

          <div className="cform-actions">
            <button
              type="button"
              className="cform-btn-cancel"
              onClick={() => {
                setEditing(false);
                setErrors({});
                setAlert(null);
                setGstVerifyMsg(null);
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="cform-btn-save"
              disabled={saving}
              id="save-edit-customer-btn"
            >
              {saving ? (
                <><span className="spinner" /> Saving…</>
              ) : (
                <><Save size={16} /> Save Changes</>
              )}
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="cd-tabs" role="tablist" aria-label="Customer sections">
            {[
              { key: 'overview', label: 'Overview' },
              { key: 'sales', label: 'Sales' },
              { key: 'invoices', label: 'Invoices' },
              { key: 'ledger', label: 'Ledger' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.key}
                className={`cd-tab-btn${activeTab === tab.key ? ' active' : ''}`}
                onClick={() => setActiveTab(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'overview' && (
            <>
              <div className="cd-card">
                <div className="cd-card-header">
                  <div className="cd-card-title-group">
                    <User size={17} className="cd-card-title-icon" aria-hidden="true" />
                    <span>Customer Information</span>
                  </div>
                </div>
                <div className="cd-info-list">
                  {infoRows.map((row) => (
                    <div className="cd-info-row" key={row.label}>
                      <span className="cd-info-label">{row.label}</span>
                      <span className="cd-info-value">{row.value}</span>
                    </div>
                  ))}
                </div>
              </div>

              <CustomerOverviewSummary customer={customer} />

              <div className="cd-card">
                <div className="cd-card-header">
                  <div className="cd-card-title-group">
                    <span>Customer Status</span>
                  </div>
                  <StatusBadge isActive={customer.is_active} />
                </div>

                <div className="cd-status-row">
                  <span className="cd-info-label">
                    {customer.is_active ? 'Active for billing' : 'Inactive / archived'}
                  </span>

                  {customer.is_active ? (
                    confirmDeactivate ? (
                      <div className="cd-status-actions">
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          disabled={actionLoading}
                          onClick={handleDeactivate}
                          id="confirm-deactivate-btn"
                        >
                          {actionLoading ? <span className="spinner" /> : 'Yes, Deactivate'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setConfirmDeactivate(false)}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        id="deactivate-customer-btn"
                        onClick={() => setConfirmDeactivate(true)}
                      >
                        Deactivate Customer
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      className="btn btn-success btn-sm"
                      disabled={actionLoading}
                      id="reactivate-customer-btn"
                      onClick={handleReactivate}
                    >
                      {actionLoading ? <span className="spinner" /> : 'Reactivate Customer'}
                    </button>
                  )}
                </div>
              </div>
            </>
          )}

          {activeTab === 'sales' && <CustomerSaleHistory customerId={id} />}

          {activeTab === 'invoices' && <CustomerInvoiceHistory customerId={id} />}

          {activeTab === 'ledger' && (
            <CustomerLedgerHistory customer={customer} onRefresh={refreshCustomer} />
          )}
        </>
      )}
    </div>
  );
}

// ── Router entry-point ─────────────────────────────────────────
export default function CustomerDetailPage() {
  const { id } = useParams();
  if (id === 'new') return <CustomerForm />;
  return <CustomerDetail id={id} />;
}
