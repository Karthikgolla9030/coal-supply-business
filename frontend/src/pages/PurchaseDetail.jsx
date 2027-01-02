import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  getPurchase,
  createPurchase,
  updatePurchase,
  archivePurchase,
} from '../api/purchases';
import { getSuppliers, createSupplier } from '../api/suppliers';
import {
  Save,
  Edit2,
  Plus,
  X,
  ShoppingCart,
  Calendar,
  User,
  ChevronDown,
  FileText,
  Hash,
  Truck,
  Layers,
  IndianRupee,
  Percent,
  Tag,
  Phone,
  MapPin,
} from 'lucide-react';
import { INDIAN_STATES } from '../utils/states';
import { usePageHeaderConfig } from '../context/NavigationContext';
import './PurchaseForm.css';

const toLocalIsoDate = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const createEmptyPurchase = () => ({
  purchase_date: toLocalIsoDate(),
  supplier: '',
  purchase_order_no: '',
  serial_no: '',
  truck_no: '',
  quantity_tons: '',
  rate_per_ton: '',
  gst_rate: '',
  notes: '',
});

const formatCurrency = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount || 0);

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

function extractErrors(data) {
  if (!data || typeof data !== 'object') return {};
  const errors = {};
  for (const [key, val] of Object.entries(data)) {
    errors[key] = Array.isArray(val) ? val[0] : val;
  }
  return errors;
}

function PurchaseIconField({ label, id, required, icon, error, children }) {
  return (
    <div className="pform-field">
      <label className="pform-label" htmlFor={id}>
        {label}
        {required && <span className="required">*</span>}
      </label>
      <div className="pform-input-wrap">
        <span className="pform-input-icon" aria-hidden="true">
          {icon}
        </span>
        {children}
      </div>
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}

function AddSupplierModal({ isOpen, onClose, onCreated }) {
  const [form, setForm] = useState({ name: '', phone: '', state: '', gstin: '' });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState(null);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    setLoading(true);
    setErrors({});
    setAlert(null);
    createSupplier(form)
      .then((res) => {
        onCreated(res.data);
        onClose();
        setForm({ name: '', phone: '', state: '', gstin: '' });
      })
      .catch((err) => {
        const errorData = err.response?.data;
        if (errorData?.detail) setAlert({ type: 'error', message: errorData.detail });
        else if (errorData) setErrors(extractErrors(errorData));
        else setAlert({ type: 'error', message: 'Failed to create supplier.' });
      })
      .finally(() => setLoading(false));
  };

  return (
    <div className="pform-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="add-supplier-modal-title">
      <div className="pform-modal-card">
        <div className="pform-modal-header">
          <h2 id="add-supplier-modal-title" className="pform-modal-title">
            <Truck size={17} className="pform-section-icon" aria-hidden="true" />
            <span>Add New Supplier</span>
          </h2>
          <button type="button" className="pform-modal-close" aria-label="Close modal" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {alert && <div className={`alert alert-${alert.type}`}>{alert.message}</div>}

        <form onSubmit={handleSubmit} className="pform-section">
          <PurchaseIconField
            label="Supplier Name"
            id="sup_name"
            required
            icon={<User size={16} />}
            error={errors.name}
          >
            <input
              type="text"
              id="sup_name"
              name="name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. ABC Coal Traders"
              required
              className={`pform-input${errors.name ? ' error' : ''}`}
            />
          </PurchaseIconField>

          <PurchaseIconField
            label="Phone Number"
            id="sup_phone"
            icon={<Phone size={16} />}
            error={errors.phone}
          >
            <input
              type="tel"
              inputMode="tel"
              id="sup_phone"
              name="phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="e.g. 9876543210"
              className={`pform-input${errors.phone ? ' error' : ''}`}
            />
          </PurchaseIconField>

          <PurchaseIconField
            label="GSTIN (Optional)"
            id="sup_gstin"
            icon={<FileText size={16} />}
            error={errors.gstin}
          >
            <input
              type="text"
              id="sup_gstin"
              name="gstin"
              value={form.gstin}
              onChange={(e) => setForm({ ...form, gstin: e.target.value })}
              placeholder="e.g. 29AAAAA0000A1Z5"
              maxLength={15}
              className={`pform-input${errors.gstin ? ' error' : ''}`}
            />
          </PurchaseIconField>

          <div className="pform-field">
            <label className="pform-label" htmlFor="sup_state">State</label>
            <div className="pform-input-wrap">
              <span className="pform-input-icon" aria-hidden="true">
                <MapPin size={16} />
              </span>
              <select
                name="state"
                id="sup_state"
                className={`pform-select${!form.state ? ' pform-select--placeholder' : ''}`}
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
              >
                <option value="">Select State</option>
                {INDIAN_STATES.map((s) => (
                  <option key={s.name} value={s.name}>{s.name}</option>
                ))}
              </select>
              <span className="pform-select-chevron" aria-hidden="true">
                <ChevronDown size={16} />
              </span>
            </div>
          </div>

          <div className="pform-actions" style={{ marginTop: '6px' }}>
            <button type="button" className="pform-btn-cancel" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="pform-btn-save" disabled={loading}>
              {loading ? <><span className="spinner" /> Saving…</> : <><Save size={16} /> Save Supplier</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function PurchaseDetailPage() {
  const { id } = useParams();
  const isNew = id === 'new';
  const navigate = useNavigate();

  const [editing, setEditing] = useState(isNew);
  const [purchase, setPurchase] = useState(null);
  const [form, setForm] = useState(createEmptyPurchase);
  const [initialForm, setInitialForm] = useState(createEmptyPurchase);

  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState(null);

  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);

  useEffect(() => {
    let cancelled = false;

    getSuppliers({ is_active: 'true', limit: 100 })
      .then((res) => {
        if (!cancelled) setSuppliers(res.data.results || res.data || []);
      })
      .catch(console.error);

    if (isNew) {
      Promise.resolve().then(() => {
        if (!cancelled) {
          const empty = createEmptyPurchase();
          setEditing(true);
          setPurchase(null);
          setForm(empty);
          setInitialForm(empty);
          setLoading(false);
        }
      });
      return () => {
        cancelled = true;
      };
    }

    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          setEditing(false);
          setLoading(true);
        }
        return getPurchase(id);
      })
      .then((res) => {
        if (cancelled) return;
        setPurchase(res.data);
        const mapped = {
          ...res.data,
          quantity_tons: res.data.quantity_tons || '',
          rate_per_ton: res.data.rate_per_ton || '',
          gst_rate: res.data.gst_rate || '',
        };
        setForm(mapped);
        setInitialForm(mapped);
      })
      .catch(() => {
        if (!cancelled) {
          setAlert({ type: 'error', message: 'Failed to load purchase details.' });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, isNew]);

  const computed = useMemo(() => {
    if (form.quantity_tons === '' || form.rate_per_ton === '') {
      return { purchase_amount: null, gst_amount: null, total_amount: null };
    }

    const qty = parseFloat(form.quantity_tons) || 0;
    const rate = parseFloat(form.rate_per_ton) || 0;
    const gstRate = parseFloat(form.gst_rate) || 0;

    const pAmt = qty * rate;
    const gAmt = pAmt * (gstRate / 100);
    const tAmt = pAmt + gAmt;

    return {
      purchase_amount: pAmt,
      gst_amount: gAmt,
      total_amount: tAmt,
    };
  }, [form.quantity_tons, form.rate_per_ton, form.gst_rate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const handleCancel = () => {
    if (isNew) {
      navigate('/purchases');
    } else {
      setForm(initialForm);
      setEditing(false);
      setErrors({});
      setAlert(null);
    }
  };

  const headerTitle = isNew
    ? 'Add Purchase'
    : editing
      ? `Edit Purchase ${purchase?.purchase_order_no || `#${purchase?.id || id}`}`
      : purchase
        ? `Purchase ${purchase?.purchase_order_no || `#${purchase?.id || id}`}`
        : 'Purchase Details';

  const isDirty = editing && JSON.stringify(form) !== JSON.stringify(initialForm);
  const { clearDirtyNow } = usePageHeaderConfig({
    title: headerTitle,
    fallback: '/purchases',
    hasUnsavedChanges: isDirty,
    onBeforeBack: !isNew && editing ? handleCancel : null,
  });

  const handleSave = (e) => {
    e.preventDefault();
    setErrors({});
    setAlert(null);

    const payload = { ...form };

    if (!payload.supplier) {
      setErrors((prev) => ({ ...prev, supplier: 'Supplier is required.' }));
      setAlert({ type: 'error', message: 'Please select a supplier.' });
      return;
    }

    if (payload.quantity_tons === '' || payload.quantity_tons === null || Number(payload.quantity_tons) <= 0) {
      setErrors((prev) => ({ ...prev, quantity_tons: 'Quantity must be greater than 0.' }));
      setAlert({ type: 'error', message: 'Please enter a valid coal quantity in tons.' });
      return;
    }

    if (payload.rate_per_ton === '' || payload.rate_per_ton === null || Number(payload.rate_per_ton) < 0) {
      setErrors((prev) => ({ ...prev, rate_per_ton: 'Rate must be 0 or greater.' }));
      setAlert({ type: 'error', message: 'Please enter a valid rate per ton.' });
      return;
    }

    if (payload.gst_rate === '' || payload.gst_rate === null || payload.gst_rate === undefined) {
      payload.gst_rate = '0.00';
    }

    setSaving(true);

    const request = isNew ? createPurchase(payload) : updatePurchase(id, payload);

    request
      .then((res) => {
        setPurchase(res.data);
        const mapped = {
          ...res.data,
          quantity_tons: res.data.quantity_tons || '',
          rate_per_ton: res.data.rate_per_ton || '',
          gst_rate: res.data.gst_rate || '',
        };
        setForm(mapped);
        setInitialForm(mapped);
        setEditing(false);
        if (isNew) {
          clearDirtyNow();
          navigate(`/purchases/${res.data.id}`, { replace: true });
        } else {
          setAlert({ type: 'success', message: 'Purchase updated successfully.' });
        }
      })
      .catch((err) => {
        const errorData = err.response?.data;
        if (errorData?.detail) {
          setAlert({ type: 'error', message: errorData.detail });
        } else if (errorData && typeof errorData === 'object') {
          const errs = extractErrors(errorData);
          setErrors(errs);
          const firstErrorMessage = Object.values(errs)[0];
          setAlert({ type: 'error', message: firstErrorMessage || 'Failed to save purchase. Please check the form errors.' });
        } else {
          setAlert({ type: 'error', message: 'An unexpected error occurred.' });
        }
      })
      .finally(() => setSaving(false));
  };

  const handleArchive = () => {
    setSaving(true);
    archivePurchase(id)
      .then(() => {
        clearDirtyNow();
        navigate('/purchases');
      })
      .catch(() => {
        setAlert({ type: 'error', message: 'Failed to archive.' });
        setSaving(false);
      });
  };

  if (loading) {
    return (
      <div className="page-content loading-state">
        <div className="spinner" style={{ margin: '0 auto var(--space-3)' }} />
        Loading…
      </div>
    );
  }

  return (
    <div className="page-content pform-page">
      {!isNew && !editing && (
        <div className="pform-header">
          {purchase?.purchase_date ? (
            <p className="pform-subtitle">Recorded on {formatDateLabel(purchase.purchase_date)}</p>
          ) : (
            <span />
          )}

          {purchase?.is_active && (
            <button type="button" className="pform-edit-btn" onClick={() => setEditing(true)}>
              <Edit2 size={14} />
              <span>Edit</span>
            </button>
          )}
        </div>
      )}

      {alert && (
        <div className={`alert alert-${alert.type}`} role="alert" style={{ marginBottom: '16px' }}>
          {alert.message}
        </div>
      )}

      {!isNew && purchase && !purchase.is_active && (
        <div className="alert alert-warning" style={{ marginBottom: '16px' }}>
          This purchase is archived and cannot be edited.
        </div>
      )}

      {editing ? (
        <form onSubmit={handleSave}>
          <div className="pform-card">
            <div className="pform-sections">
              {/* A. Purchase Details */}
              <div className="pform-section">
                <div className="pform-section-header">
                  <ShoppingCart size={18} className="pform-section-icon" aria-hidden="true" />
                  <span>Purchase Details</span>
                </div>

                <PurchaseIconField
                  label="Purchase Date"
                  id="purchase_date"
                  required
                  icon={<Calendar size={16} />}
                  error={errors.purchase_date}
                >
                  <input
                    type="date"
                    id="purchase_date"
                    name="purchase_date"
                    value={form.purchase_date}
                    onChange={handleChange}
                    required
                    className={`pform-input pform-date-input${errors.purchase_date ? ' error' : ''}`}
                  />
                </PurchaseIconField>

                <div className="pform-field">
                  <label className="pform-label" htmlFor="supplier">
                    Supplier <span className="required">*</span>
                  </label>
                  <div className="pform-supplier-row">
                    <div className="pform-supplier-select-col">
                      <div className="pform-input-wrap">
                        <span className="pform-input-icon" aria-hidden="true">
                          <User size={16} />
                        </span>
                        <select
                          name="supplier"
                          id="supplier"
                          className={`pform-select${!form.supplier ? ' pform-select--placeholder' : ''}${errors.supplier ? ' error' : ''}`}
                          value={form.supplier}
                          onChange={handleChange}
                          required
                        >
                          <option value="">Select Supplier</option>
                          {suppliers.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                        <span className="pform-select-chevron" aria-hidden="true">
                          <ChevronDown size={16} />
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="pform-supplier-add-btn"
                      onClick={() => setShowSupplierModal(true)}
                      title="Add New Supplier"
                      aria-label="Add New Supplier"
                    >
                      <Plus size={18} />
                    </button>
                  </div>
                  {errors.supplier && <p className="form-error">{errors.supplier}</p>}
                </div>

                <div className="pform-row-2">
                  <PurchaseIconField
                    label="Purchase Order No."
                    id="purchase_order_no"
                    icon={<FileText size={16} />}
                    error={errors.purchase_order_no}
                  >
                    <input
                      type="text"
                      id="purchase_order_no"
                      name="purchase_order_no"
                      value={form.purchase_order_no}
                      onChange={handleChange}
                      placeholder="e.g. PO-1025"
                      className={`pform-input${errors.purchase_order_no ? ' error' : ''}`}
                    />
                  </PurchaseIconField>

                  <PurchaseIconField
                    label="Serial No."
                    id="serial_no"
                    icon={<Hash size={16} />}
                    error={errors.serial_no}
                  >
                    <input
                      type="text"
                      id="serial_no"
                      name="serial_no"
                      value={form.serial_no}
                      onChange={handleChange}
                      placeholder="e.g. SN-001"
                      className={`pform-input${errors.serial_no ? ' error' : ''}`}
                    />
                  </PurchaseIconField>
                </div>
              </div>

              {/* B. Delivery Details */}
              <div className="pform-section">
                <div className="pform-section-header">
                  <Truck size={18} className="pform-section-icon" aria-hidden="true" />
                  <span>Delivery Details</span>
                </div>

                <PurchaseIconField
                  label="Truck No."
                  id="truck_no"
                  icon={<Truck size={16} />}
                  error={errors.truck_no}
                >
                  <input
                    type="text"
                    id="truck_no"
                    name="truck_no"
                    value={form.truck_no}
                    onChange={handleChange}
                    placeholder="e.g. AP 40 XY 1234"
                    className={`pform-input${errors.truck_no ? ' error' : ''}`}
                  />
                </PurchaseIconField>

                <PurchaseIconField
                  label="Coal Quantity (Tons)"
                  id="quantity_tons"
                  required
                  icon={<Layers size={16} />}
                  error={errors.quantity_tons}
                >
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.001"
                    min="0.001"
                    id="quantity_tons"
                    name="quantity_tons"
                    value={form.quantity_tons}
                    onChange={handleChange}
                    placeholder="Enter quantity in tons"
                    required
                    className={`pform-input${errors.quantity_tons ? ' error' : ''}`}
                  />
                </PurchaseIconField>
              </div>

              {/* C. Pricing */}
              <div className="pform-section">
                <div className="pform-section-header">
                  <Tag size={18} className="pform-section-icon" aria-hidden="true" />
                  <span>Pricing</span>
                </div>

                <PurchaseIconField
                  label="Rate per Ton"
                  id="rate_per_ton"
                  required
                  icon={<IndianRupee size={16} />}
                  error={errors.rate_per_ton}
                >
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    id="rate_per_ton"
                    name="rate_per_ton"
                    value={form.rate_per_ton}
                    onChange={handleChange}
                    placeholder="Enter rate per ton"
                    required
                    className={`pform-input${errors.rate_per_ton ? ' error' : ''}`}
                  />
                </PurchaseIconField>

                <div className="pform-row-2">
                  <PurchaseIconField
                    label="GST Rate (%)"
                    id="gst_rate"
                    icon={<Percent size={16} />}
                    error={errors.gst_rate}
                  >
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      id="gst_rate"
                      name="gst_rate"
                      value={form.gst_rate}
                      onChange={handleChange}
                      placeholder="Enter GST rate"
                      className={`pform-input${errors.gst_rate ? ' error' : ''}`}
                    />
                  </PurchaseIconField>

                  <div className="pform-field">
                    <label className="pform-label">GST Amount</label>
                    <div className="pform-input-wrap">
                      <span className="pform-input-icon" aria-hidden="true">
                        <IndianRupee size={16} />
                      </span>
                      <div
                        id="computed_gst_amount"
                        className={`pform-computed-box${computed.gst_amount === null ? ' pform-computed-box--empty' : ''}`}
                      >
                        {computed.gst_amount === null ? 'Calculated amount' : formatCurrency(computed.gst_amount)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pform-row-2">
                  <div className="pform-field">
                    <label className="pform-label">Purchase Amount</label>
                    <div className="pform-input-wrap">
                      <span className="pform-input-icon" aria-hidden="true">
                        <IndianRupee size={16} />
                      </span>
                      <div
                        id="computed_purchase_amount"
                        className={`pform-computed-box${computed.purchase_amount === null ? ' pform-computed-box--empty' : ''}`}
                      >
                        {computed.purchase_amount === null ? 'Calculated amount' : formatCurrency(computed.purchase_amount)}
                      </div>
                    </div>
                  </div>

                  <div className="pform-field">
                    <label className="pform-label">Total Amount</label>
                    <div className="pform-input-wrap">
                      <span className="pform-input-icon" aria-hidden="true">
                        <IndianRupee size={16} />
                      </span>
                      <div
                        id="computed_total_amount"
                        className={`pform-computed-box${
                          computed.total_amount === null
                            ? ' pform-computed-box--empty'
                            : ' pform-computed-box--total'
                        }`}
                      >
                        {computed.total_amount === null ? 'Calculated amount' : formatCurrency(computed.total_amount)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* D. Additional Information */}
              <div className="pform-section">
                <div className="pform-section-header">
                  <FileText size={18} className="pform-section-icon" aria-hidden="true" />
                  <span>Additional Information</span>
                </div>

                <div className="pform-field">
                  <label className="pform-label" htmlFor="notes">Notes</label>
                  <div className="pform-input-wrap">
                    <span className="pform-input-icon pform-input-icon--top" aria-hidden="true">
                      <FileText size={16} />
                    </span>
                    <textarea
                      id="notes"
                      name="notes"
                      value={form.notes}
                      onChange={handleChange}
                      placeholder="Additional notes (optional)"
                      className={`pform-textarea${errors.notes ? ' error' : ''}`}
                    />
                  </div>
                  {errors.notes && <p className="form-error">{errors.notes}</p>}
                </div>
              </div>
            </div>
          </div>

          <div className="pform-actions">
            <button type="button" className="pform-btn-cancel" onClick={handleCancel}>
              Cancel
            </button>
            <button type="submit" className="pform-btn-save" disabled={saving} id="save-purchase-btn">
              {saving ? (
                <><span className="spinner" /> Saving…</>
              ) : (
                <><Save size={16} /> Save Purchase</>
              )}
            </button>
          </div>
        </form>
      ) : purchase ? (
        <div className="pform-card">
          <div className="pform-sections">
            <div className="pform-section">
              <div className="pform-section-header">
                <ShoppingCart size={18} className="pform-section-icon" aria-hidden="true" />
                <span>Purchase Details</span>
              </div>
              <div className="pform-detail-list">
                <div className="pform-detail-row">
                  <span className="pform-detail-label">Supplier</span>
                  <span className="pform-detail-value">{purchase.supplier_name}</span>
                </div>
                <div className="pform-detail-row">
                  <span className="pform-detail-label">Purchase Date</span>
                  <span className="pform-detail-value">{formatDateLabel(purchase.purchase_date)}</span>
                </div>
                <div className="pform-detail-row">
                  <span className="pform-detail-label">Purchase Order No.</span>
                  <span className="pform-detail-value">{purchase.purchase_order_no || '—'}</span>
                </div>
                <div className="pform-detail-row">
                  <span className="pform-detail-label">Serial No.</span>
                  <span className="pform-detail-value">{purchase.serial_no || '—'}</span>
                </div>
              </div>
            </div>

            <div className="pform-section">
              <div className="pform-section-header">
                <Truck size={18} className="pform-section-icon" aria-hidden="true" />
                <span>Delivery Details</span>
              </div>
              <div className="pform-detail-list">
                <div className="pform-detail-row">
                  <span className="pform-detail-label">Truck No.</span>
                  <span className="pform-detail-value">{purchase.truck_no || '—'}</span>
                </div>
                <div className="pform-detail-row">
                  <span className="pform-detail-label">Quantity</span>
                  <span className="pform-detail-value">{Number(purchase.quantity_tons).toLocaleString('en-IN')} MT</span>
                </div>
              </div>
            </div>

            <div className="pform-section">
              <div className="pform-section-header">
                <Tag size={18} className="pform-section-icon" aria-hidden="true" />
                <span>Pricing</span>
              </div>
              <div className="pform-detail-list">
                <div className="pform-detail-row">
                  <span className="pform-detail-label">Rate per Ton</span>
                  <span className="pform-detail-value">{formatCurrency(purchase.rate_per_ton)} / MT</span>
                </div>
                <div className="pform-detail-row">
                  <span className="pform-detail-label">Purchase Value</span>
                  <span className="pform-detail-value">{formatCurrency(purchase.purchase_amount)}</span>
                </div>
                <div className="pform-detail-row">
                  <span className="pform-detail-label">GST ({Number(purchase.gst_rate)}%)</span>
                  <span className="pform-detail-value">{formatCurrency(purchase.gst_amount)}</span>
                </div>
                <div className="pform-detail-row">
                  <span className="pform-detail-label">Total Amount</span>
                  <span className="pform-detail-value pform-detail-value--accent">
                    {formatCurrency(purchase.total_amount)}
                  </span>
                </div>
              </div>
            </div>

            {purchase.notes && (
              <div className="pform-section">
                <div className="pform-section-header">
                  <FileText size={18} className="pform-section-icon" aria-hidden="true" />
                  <span>Notes</span>
                </div>
                <p className="pform-notes-text">{purchase.notes}</p>
              </div>
            )}

            {purchase.is_active && (
              <div className="pform-archive-bar">
                {confirmArchive ? (
                  <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>
                      Are you sure you want to delete/archive this purchase?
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
                    Archive Purchase
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      ) : null}

      <AddSupplierModal
        isOpen={showSupplierModal}
        onClose={() => setShowSupplierModal(false)}
        onCreated={(newSupplier) => {
          setSuppliers((prev) => [...prev, newSupplier]);
          setForm((prev) => ({ ...prev, supplier: newSupplier.id }));
        }}
      />
    </div>
  );
}
