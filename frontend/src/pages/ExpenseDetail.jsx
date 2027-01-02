import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getExpense, createExpense, updateExpense, archiveExpense } from '../api/expenses';
import { getCustomers } from '../api/customers';
import { getSuppliers } from '../api/suppliers';
import { getPurchases } from '../api/purchases';
import { getSales } from '../api/sales';
import { EXPENSE_CATEGORIES } from './Expenses';
import StatusBadge from '../components/StatusBadge';
import {
  Trash2,
  Save,
  ExternalLink,
  Calendar,
  Tag,
  ChevronDown,
  FileText,
  IndianRupee,
  User,
  Hash,
  Link2,
} from 'lucide-react';
import { usePageHeaderConfig } from '../context/NavigationContext';
import './ExpenseForm.css';

const toLocalIsoDate = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

function ReceiptRupeeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 3v18l2.5-1.5L9 21l3-1.5L15 21l2.5-1.5L20 21V3l-2.5 1.5L15 3l-3 1.5L9 3 6.5 4.5 4 3z" />
      <path d="M9 9h6" />
      <path d="M9 12h6" />
      <path d="M12 9c1.5 0 2.5 1 2.5 2s-1 2-2.5 2H9.5l3.5 4" />
    </svg>
  );
}

export default function ExpenseDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = id === 'new';

  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState(null);
  const [confirmArchive, setConfirmArchive] = useState(false);

  const [expense, setExpense] = useState(null);

  // Form states
  const [date, setDate] = useState(() => toLocalIsoDate());
  const [category, setCategory] = useState('OTHER');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paidTo, setPaidTo] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [notes, setNotes] = useState('');

  // Relations
  const [supplierId, setSupplierId] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [purchaseId, setPurchaseId] = useState('');
  const [saleId, setSaleId] = useState('');

  // Dropdown options
  const [suppliers, setSuppliers] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [sales, setSales] = useState([]);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      getSuppliers({ no_page: true }),
      getCustomers({ no_page: true }),
      getPurchases({ no_page: true }),
      getSales({ no_page: true }),
    ])
      .then(([supRes, custRes, purRes, salRes]) => {
        if (cancelled) return;
        setSuppliers(supRes.data.results || supRes.data || []);
        setCustomers(custRes.data.results || custRes.data || []);
        setPurchases(purRes.data.results || purRes.data || []);
        setSales(salRes.data.results || salRes.data || []);
      })
      .catch(console.error);

    if (isNew) {
      Promise.resolve().then(() => {
        if (!cancelled) {
          setExpense(null);
          setDate(toLocalIsoDate());
          setCategory('OTHER');
          setDescription('');
          setAmount('');
          setPaidTo('');
          setReferenceNo('');
          setNotes('');
          setSupplierId('');
          setCustomerId('');
          setPurchaseId('');
          setSaleId('');
          setAlert(null);
          setConfirmArchive(false);
          setLoading(false);
        }
      });
      return () => {
        cancelled = true;
      };
    }

    Promise.resolve()
      .then(() => {
        if (!cancelled) setLoading(true);
        return getExpense(id);
      })
      .then((res) => {
        if (cancelled) return;
        const data = res.data;
        setExpense(data);
        setDate(data.expense_date);
        setCategory(data.category);
        setDescription(data.description);
        setAmount(data.amount);
        setPaidTo(data.paid_to || '');
        setReferenceNo(data.reference_no || '');
        setNotes(data.notes || '');
        setSupplierId(data.supplier || '');
        setCustomerId(data.customer || '');
        setPurchaseId(data.purchase || '');
        setSaleId(data.sale || '');
      })
      .catch(() => {
        if (!cancelled) setAlert({ type: 'error', message: 'Failed to load expense.' });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, isNew]);

  const isDirty = useMemo(() => {
    if (loading) return false;
    if (isNew) {
      return Boolean(
        category !== 'OTHER' ||
          description ||
          amount !== '' ||
          paidTo ||
          referenceNo ||
          notes ||
          supplierId ||
          customerId ||
          purchaseId ||
          saleId
      );
    }
    if (!expense) return false;
    return (
      String(date || '') !== String(expense.expense_date || '') ||
      String(category || '') !== String(expense.category || '') ||
      String(description || '') !== String(expense.description || '') ||
      String(amount ?? '') !== String(expense.amount ?? '') ||
      String(paidTo || '') !== String(expense.paid_to || '') ||
      String(referenceNo || '') !== String(expense.reference_no || '') ||
      String(notes || '') !== String(expense.notes || '') ||
      String(supplierId || '') !== String(expense.supplier || '') ||
      String(customerId || '') !== String(expense.customer || '') ||
      String(purchaseId || '') !== String(expense.purchase || '') ||
      String(saleId || '') !== String(expense.sale || '')
    );
  }, [loading, isNew, expense, date, category, description, amount, paidTo, referenceNo, notes, supplierId, customerId, purchaseId, saleId]);

  const { clearDirtyNow } = usePageHeaderConfig({
    title: isNew ? 'Add Expense' : 'Expense Details',
    fallback: '/expenses',
    hasUnsavedChanges: isDirty,
  });

  const handleSave = async (e) => {
    e.preventDefault();
    if (!date || !category || !description || !amount) {
      setAlert({ type: 'error', message: 'Date, Category, Description, and Amount are required.' });
      return;
    }

    setSaving(true);
    setAlert(null);

    const payload = {
      expense_date: date,
      category,
      description,
      amount,
      paid_to: paidTo,
      reference_no: referenceNo,
      notes,
      supplier: supplierId || null,
      customer: customerId || null,
      purchase: purchaseId || null,
      sale: saleId || null,
    };

    try {
      if (isNew) {
        const res = await createExpense(payload);
        clearDirtyNow();
        navigate(`/expenses/${res.data.id}`, { replace: true });
      } else {
        const res = await updateExpense(id, payload);
        setExpense(res.data);
        setAlert({ type: 'success', message: 'Expense updated successfully.' });
      }
    } catch (err) {
      setAlert({
        type: 'error',
        message: err.response?.data?.detail || 'Failed to save expense.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    setSaving(true);
    try {
      await archiveExpense(id);
      clearDirtyNow();
      navigate('/expenses');
    } catch {
      setAlert({ type: 'error', message: 'Failed to archive expense.' });
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="page-content loading-state">
        <div className="spinner" style={{ margin: '0 auto var(--space-3)' }} />
        Loading expense…
      </div>
    );
  }

  return (
    <div className="page-content eform-page">
      {!isNew && expense && (
        <div className="eform-header">
          <StatusBadge isActive={expense.is_active} activeText="RECORDED" inactiveText="ARCHIVED" />
        </div>
      )}

      {alert && (
        <div className={`alert alert-${alert.type}`} role="alert" style={{ marginBottom: '16px' }}>
          {alert.message}
        </div>
      )}

      <form onSubmit={handleSave}>
        {/* Expense Details Card */}
        <div className="eform-card">
          <div className="eform-card-header">
            <span className="eform-card-icon">
              <ReceiptRupeeIcon />
            </span>
            <span>Expense Details</span>
          </div>

          <div className="eform-fields">
            <div className="eform-row-2 eform-row-2--collapse-374">
              <div className="eform-field">
                <label className="eform-label" htmlFor="expense_date">
                  Expense Date <span className="required">*</span>
                </label>
                <div className="eform-input-wrap">
                  <span className="eform-input-icon" aria-hidden="true">
                    <Calendar size={16} />
                  </span>
                  <input
                    id="expense_date"
                    type="date"
                    className="eform-input eform-date-input"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="eform-field">
                <label className="eform-label" htmlFor="expense_category">
                  Category <span className="required">*</span>
                </label>
                <div className="eform-input-wrap">
                  <span className="eform-input-icon" aria-hidden="true">
                    <Tag size={16} />
                  </span>
                  <select
                    id="expense_category"
                    className="eform-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    required
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <span className="eform-select-chevron" aria-hidden="true">
                    <ChevronDown size={15} />
                  </span>
                </div>
              </div>
            </div>

            <div className="eform-field">
              <label className="eform-label" htmlFor="expense_description">
                Description <span className="required">*</span>
              </label>
              <div className="eform-input-wrap">
                <span className="eform-input-icon" aria-hidden="true">
                  <FileText size={16} />
                </span>
                <input
                  id="expense_description"
                  type="text"
                  className="eform-input"
                  placeholder="e.g. Truck transportation from mine"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="eform-row-2 eform-row-2--collapse-374">
              <div className="eform-field">
                <label className="eform-label" htmlFor="expense_amount">
                  Amount (₹) <span className="required">*</span>
                </label>
                <div className="eform-input-wrap">
                  <span className="eform-input-icon" aria-hidden="true">
                    <IndianRupee size={16} />
                  </span>
                  <input
                    id="expense_amount"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    className="eform-input"
                    placeholder="Enter amount"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    onWheel={(e) => e.target.blur()}
                    required
                  />
                </div>
              </div>

              <div className="eform-field">
                <label className="eform-label" htmlFor="expense_paid_to">
                  Paid To (Optional)
                </label>
                <div className="eform-input-wrap">
                  <span className="eform-input-icon" aria-hidden="true">
                    <User size={16} />
                  </span>
                  <input
                    id="expense_paid_to"
                    type="text"
                    className="eform-input"
                    placeholder="e.g. ABC Transport"
                    value={paidTo}
                    onChange={(e) => setPaidTo(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="eform-field">
              <label className="eform-label" htmlFor="expense_reference_no">
                Reference No. (Optional)
              </label>
              <div className="eform-input-wrap">
                <span className="eform-input-icon" aria-hidden="true">
                  <Hash size={16} />
                </span>
                <input
                  id="expense_reference_no"
                  type="text"
                  className="eform-input"
                  placeholder="e.g. TR-2026-008"
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Optional Business Relationships Card */}
        <div className="eform-card">
          <div className="eform-card-header">
            <span className="eform-card-icon">
              <Link2 size={18} />
            </span>
            <span>Optional Business Relationships</span>
          </div>

          <div className="eform-fields">
            <div className="eform-row-2">
              <div className="eform-field">
                <label className="eform-label" htmlFor="rel_supplier">Related Supplier</label>
                <div className="eform-input-wrap">
                  <select
                    id="rel_supplier"
                    className="eform-select eform-select--plain"
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                  >
                    <option value="">— None —</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                  <span className="eform-select-chevron" aria-hidden="true">
                    <ChevronDown size={15} />
                  </span>
                </div>
              </div>

              <div className="eform-field">
                <label className="eform-label" htmlFor="rel_customer">Related Customer</label>
                <div className="eform-input-wrap">
                  <select
                    id="rel_customer"
                    className="eform-select eform-select--plain"
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                  >
                    <option value="">— None —</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                  <span className="eform-select-chevron" aria-hidden="true">
                    <ChevronDown size={15} />
                  </span>
                </div>
              </div>
            </div>

            <div className="eform-row-2">
              <div className="eform-field">
                <label className="eform-label" htmlFor="rel_purchase">Related Purchase</label>
                <div className="eform-input-wrap">
                  <select
                    id="rel_purchase"
                    className="eform-select eform-select--plain"
                    value={purchaseId}
                    onChange={(e) => setPurchaseId(e.target.value)}
                  >
                    <option value="">— None —</option>
                    {purchases.map((p) => (
                      <option key={p.id} value={p.id}>
                        PO-{p.id} ({p.supplier_name})
                      </option>
                    ))}
                  </select>
                  <span className="eform-select-chevron" aria-hidden="true">
                    <ChevronDown size={15} />
                  </span>
                </div>
                {purchaseId && !isNew && (
                  <button
                    type="button"
                    className="eform-link-btn"
                    onClick={() => navigate(`/purchases/${purchaseId}`)}
                  >
                    <ExternalLink size={13} />
                    <span>View Purchase</span>
                  </button>
                )}
              </div>

              <div className="eform-field">
                <label className="eform-label" htmlFor="rel_sale">Related Sale</label>
                <div className="eform-input-wrap">
                  <select
                    id="rel_sale"
                    className="eform-select eform-select--plain"
                    value={saleId}
                    onChange={(e) => setSaleId(e.target.value)}
                  >
                    <option value="">— None —</option>
                    {sales.map((s) => (
                      <option key={s.id} value={s.id}>
                        SO-{s.id} ({s.customer_name})
                      </option>
                    ))}
                  </select>
                  <span className="eform-select-chevron" aria-hidden="true">
                    <ChevronDown size={15} />
                  </span>
                </div>
                {saleId && !isNew && (
                  <button
                    type="button"
                    className="eform-link-btn"
                    onClick={() => navigate(`/sales/${saleId}`)}
                  >
                    <ExternalLink size={13} />
                    <span>View Sale</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Notes Card */}
        <div className="eform-card">
          <div className="eform-card-header">
            <span className="eform-card-icon">
              <FileText size={18} />
            </span>
            <span>Notes</span>
          </div>

          <textarea
            id="expense_notes"
            className="eform-textarea"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Any additional notes..."
          />
        </div>

        <div className="eform-actions">
          <button
            type="button"
            className="eform-btn-cancel"
            onClick={() => navigate('/expenses')}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="eform-btn-save"
            disabled={saving}
            id="save-expense-btn"
          >
            {saving ? (
              <><span className="spinner" /> Saving…</>
            ) : (
              <><Save size={16} /> Save Expense</>
            )}
          </button>
        </div>

        {!isNew && expense?.is_active && (
          <div className="eform-archive-section">
            {confirmArchive ? (
              <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>
                  Are you sure you want to archive this expense?
                </span>
                <button type="button" className="btn btn-danger btn-sm" disabled={saving} onClick={handleArchive}>
                  {saving ? <span className="spinner" /> : 'Yes, Archive'}
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmArchive(false)}>
                  Cancel
                </button>
              </div>
            ) : (
              <button type="button" className="btn btn-danger btn-sm" onClick={() => setConfirmArchive(true)}>
                <Trash2 size={15} /> Archive Expense
              </button>
            )}
          </div>
        )}
      </form>
    </div>
  );
}
