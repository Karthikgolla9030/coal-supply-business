import { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  getSale,
  createSale,
  updateSale,
  archiveSale,
} from '../api/sales';
import { getCustomers, createCustomer } from '../api/customers';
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
  CreditCard,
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
import './SaleForm.css';

const toLocalIsoDate = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const createEmptySale = () => ({
  sale_date: toLocalIsoDate(),
  customer: '',
  sale_order_no: '',
  serial_no: '',
  truck_no: '',
  payment_type: '',
  quantity_tons: '',
  rate_per_ton: '',
  gst_rate: '',
  tcs_rate: '',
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

function SaleIconField({ label, id, required, icon, error, children }) {
  return (
    <div className="sform-field">
      <label className="sform-label" htmlFor={id}>
        {label}
        {required && <span className="required">*</span>}
      </label>
      <div className="sform-input-wrap">
        <span className="sform-input-icon" aria-hidden="true">
          {icon}
        </span>
        {children}
      </div>
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}

function AddCustomerModal({ isOpen, onClose, onCreated }) {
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
    createCustomer(form)
      .then((res) => {
        onCreated(res.data);
        onClose();
        setForm({ name: '', phone: '', state: '', gstin: '' });
      })
      .catch((err) => {
        const errorData = err.response?.data;
        if (errorData?.detail) setAlert({ type: 'error', message: errorData.detail });
        else if (errorData) setErrors(extractErrors(errorData));
        else setAlert({ type: 'error', message: 'Failed to create customer.' });
      })
      .finally(() => setLoading(false));
  };

  return (
    <div className="sform-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="add-customer-modal-title">
      <div className="sform-modal-card">
        <div className="sform-modal-header">
          <h2 id="add-customer-modal-title" className="sform-modal-title">
            <User size={17} className="sform-section-icon" aria-hidden="true" />
            <span>Add New Customer</span>
          </h2>
          <button type="button" className="sform-modal-close" aria-label="Close modal" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {alert && <div className={`alert alert-${alert.type}`}>{alert.message}</div>}

        <form onSubmit={handleSubmit} className="sform-section">
          <SaleIconField
            label="Customer Name"
            id="cust_name"
            required
            icon={<User size={16} />}
            error={errors.name}
          >
            <input
              type="text"
              id="cust_name"
              name="name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Sri Hanuman Bricks"
              required
              className={`sform-input${errors.name ? ' error' : ''}`}
            />
          </SaleIconField>

          <SaleIconField
            label="Phone Number"
            id="cust_phone"
            icon={<Phone size={16} />}
            error={errors.phone}
          >
            <input
              type="tel"
              inputMode="tel"
              id="cust_phone"
              name="phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="e.g. 9876543210"
              className={`sform-input${errors.phone ? ' error' : ''}`}
            />
          </SaleIconField>

          <SaleIconField
            label="GSTIN (Optional)"
            id="cust_gstin"
            icon={<FileText size={16} />}
            error={errors.gstin}
          >
            <input
              type="text"
              id="cust_gstin"
              name="gstin"
              value={form.gstin}
              onChange={(e) => setForm({ ...form, gstin: e.target.value })}
              placeholder="e.g. 36AAAAA0000A1Z5"
              maxLength={15}
              className={`sform-input${errors.gstin ? ' error' : ''}`}
            />
          </SaleIconField>

          <div className="sform-field">
            <label className="sform-label" htmlFor="cust_state">State</label>
            <div className="sform-input-wrap">
              <span className="sform-input-icon" aria-hidden="true">
                <MapPin size={16} />
              </span>
              <select
                name="state"
                id="cust_state"
                className={`sform-select${!form.state ? ' sform-select--placeholder' : ''}`}
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
              >
                <option value="">Select State</option>
                {INDIAN_STATES.map((s) => (
                  <option key={s.name} value={s.name}>{s.name}</option>
                ))}
              </select>
              <span className="sform-select-chevron" aria-hidden="true">
                <ChevronDown size={16} />
              </span>
            </div>
          </div>

          <div className="sform-actions" style={{ marginTop: '6px' }}>
            <button type="button" className="sform-btn-cancel" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="sform-btn-save" disabled={loading}>
              {loading ? <><span className="spinner" /> Saving…</> : <><Save size={16} /> Save Customer</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function SaleDetailPage() {
  const { id } = useParams();
  const isNew = id === 'new';
  const navigate = useNavigate();

  const [editing, setEditing] = useState(isNew);
  const [sale, setSale] = useState(null);
  const [form, setForm] = useState(createEmptySale);

  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState(null);

  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);

  useEffect(() => {
    let cancelled = false;

    getCustomers({ is_active: 'true', limit: 100 })
      .then((res) => {
        if (!cancelled) setCustomers(res.data.results || res.data || []);
      })
      .catch(console.error);

    if (isNew) {
      Promise.resolve().then(() => {
        if (!cancelled) {
          setEditing(true);
          setSale(null);
          setForm(createEmptySale());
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
        return getSale(id);
      })
      .then((res) => {
        if (cancelled) return;
        setSale(res.data);
        setForm({
          ...res.data,
          quantity_tons: res.data.quantity_tons || '',
          rate_per_ton: res.data.rate_per_ton || '',
          gst_rate: res.data.gst_rate || '',
          tcs_rate: res.data.tcs_rate || '',
          payment_type: res.data.payment_type || '',
        });
      })
      .catch(() => {
        if (!cancelled) {
          setAlert({ type: 'error', message: 'Failed to load sale details.' });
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
      return { sale_amount: null, gst_amount: null, tcs_amount: null, total_amount: null };
    }

    const qty = parseFloat(form.quantity_tons) || 0;
    const rate = parseFloat(form.rate_per_ton) || 0;
    const gstRate = parseFloat(form.gst_rate) || 0;
    const tcsRate = parseFloat(form.tcs_rate) || 0;

    const sAmt = qty * rate;
    const gAmt = sAmt * (gstRate / 100);
    const tcsAmt = sAmt * (tcsRate / 100);
    const tAmt = sAmt + gAmt + tcsAmt;

    return {
      sale_amount: sAmt,
      gst_amount: gAmt,
      tcs_amount: tcsAmt,
      total_amount: tAmt,
    };
  }, [form.quantity_tons, form.rate_per_ton, form.gst_rate, form.tcs_rate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const handleCancel = useCallback(() => {
    if (isNew) {
      navigate('/sales');
    } else {
      if (sale) {
        setForm({
          ...sale,
          quantity_tons: sale.quantity_tons || '',
          rate_per_ton: sale.rate_per_ton || '',
          gst_rate: sale.gst_rate || '',
          tcs_rate: sale.tcs_rate || '',
          payment_type: sale.payment_type || '',
        });
      }
      setEditing(false);
      setErrors({});
      setAlert(null);
    }
  }, [isNew, navigate, sale]);

  const isDirty = useMemo(() => {
    if (!editing) return false;
    if (isNew) {
      return Boolean(
        form.customer ||
          form.sale_order_no ||
          form.serial_no ||
          form.truck_no ||
          form.payment_type ||
          form.quantity_tons !== '' ||
          form.rate_per_ton !== '' ||
          form.gst_rate !== '' ||
          form.tcs_rate !== '' ||
          form.notes
      );
    }
    if (!sale) return false;
    return (
      String(form.sale_date || '') !== String(sale.sale_date || '') ||
      String(form.customer || '') !== String(sale.customer || '') ||
      String(form.sale_order_no || '') !== String(sale.sale_order_no || '') ||
      String(form.serial_no || '') !== String(sale.serial_no || '') ||
      String(form.truck_no || '') !== String(sale.truck_no || '') ||
      String(form.payment_type || '') !== String(sale.payment_type || '') ||
      String(form.quantity_tons ?? '') !== String(sale.quantity_tons || '') ||
      String(form.rate_per_ton ?? '') !== String(sale.rate_per_ton || '') ||
      String(form.gst_rate ?? '') !== String(sale.gst_rate || '') ||
      String(form.tcs_rate ?? '') !== String(sale.tcs_rate || '') ||
      String(form.notes || '') !== String(sale.notes || '')
    );
  }, [editing, isNew, form, sale]);

  const pageTitle = isNew
    ? 'Add Sale'
    : editing
      ? `Edit Sale ${sale?.sale_order_no || `#${sale?.id || id}`}`
      : `Sale ${sale?.sale_order_no || `#${sale?.id || id}`}`;

  const handleExitEdit = useCallback(() => {
    if (editing && !isNew) {
      handleCancel();
      return true;
    }
    return false;
  }, [editing, isNew, handleCancel]);

  const { clearDirtyNow } = usePageHeaderConfig({
    title: pageTitle,
    fallback: '/sales',
    hasUnsavedChanges: isDirty,
    onBeforeBack: !isNew && editing ? handleExitEdit : null,
  });

  const handleSave = (e) => {
    e.preventDefault();
    setErrors({});
    setAlert(null);

    const payload = { ...form };

    if (!payload.customer) {
      setErrors((prev) => ({ ...prev, customer: 'Customer is required.' }));
      setAlert({ type: 'error', message: 'Please select a customer.' });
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
    if (payload.tcs_rate === '' || payload.tcs_rate === null || payload.tcs_rate === undefined) {
      payload.tcs_rate = '0.00';
    }

    setSaving(true);

    const request = isNew ? createSale(payload) : updateSale(id, payload);

    request
      .then((res) => {
        clearDirtyNow();
        setSale(res.data);
        setEditing(false);
        if (isNew) {
          navigate(`/sales/${res.data.id}`, { replace: true });
        } else {
          setAlert({ type: 'success', message: 'Sale updated successfully.' });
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
          setAlert({ type: 'error', message: firstErrorMessage || 'Failed to save sale. Please check the form errors.' });
        } else {
          setAlert({ type: 'error', message: 'An unexpected error occurred.' });
        }
      })
      .finally(() => setSaving(false));
  };

  const handleArchive = () => {
    setSaving(true);
    archiveSale(id)
      .then(() => {
        clearDirtyNow();
        navigate('/sales');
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
    <div className="page-content sform-page">
      {!isNew && !editing && (sale?.sale_date || sale?.is_active) && (
        <div className="sform-header">
          <div className="sform-header-left">
            {sale?.sale_date && (
              <p className="sform-subtitle">Recorded on {formatDateLabel(sale.sale_date)}</p>
            )}
          </div>

          {sale?.is_active && (
            <button type="button" className="sform-edit-btn" onClick={() => setEditing(true)}>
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

      {!isNew && sale && !sale.is_active && (
        <div className="alert alert-warning" style={{ marginBottom: '16px' }}>
          This sale is archived and cannot be edited.
        </div>
      )}

      {editing ? (
        <form onSubmit={handleSave}>
          <div className="sform-card">
            <div className="sform-sections">
              {/* A. Sale Details */}
              <div className="sform-section">
                <div className="sform-section-header">
                  <ShoppingCart size={18} className="sform-section-icon" aria-hidden="true" />
                  <span>Sale Details</span>
                </div>

                <SaleIconField
                  label="Sale Date"
                  id="sale_date"
                  required
                  icon={<Calendar size={16} />}
                  error={errors.sale_date}
                >
                  <input
                    type="date"
                    id="sale_date"
                    name="sale_date"
                    value={form.sale_date}
                    onChange={handleChange}
                    required
                    className={`sform-input sform-date-input${errors.sale_date ? ' error' : ''}`}
                  />
                </SaleIconField>

                <div className="sform-field">
                  <label className="sform-label" htmlFor="customer">
                    Customer <span className="required">*</span>
                  </label>
                  <div className="sform-customer-row">
                    <div className="sform-customer-select-col">
                      <div className="sform-input-wrap">
                        <span className="sform-input-icon" aria-hidden="true">
                          <User size={16} />
                        </span>
                        <select
                          name="customer"
                          id="customer"
                          className={`sform-select${!form.customer ? ' sform-select--placeholder' : ''}${errors.customer ? ' error' : ''}`}
                          value={form.customer}
                          onChange={handleChange}
                          required
                        >
                          <option value="">Select Customer</option>
                          {customers.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                        <span className="sform-select-chevron" aria-hidden="true">
                          <ChevronDown size={16} />
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="sform-customer-add-btn"
                      onClick={() => setShowCustomerModal(true)}
                      title="Add New Customer"
                      aria-label="Add New Customer"
                    >
                      <Plus size={18} />
                    </button>
                  </div>
                  {errors.customer && <p className="form-error">{errors.customer}</p>}
                </div>

                <div className="sform-row-2">
                  <SaleIconField
                    label="Sale Order No."
                    id="sale_order_no"
                    icon={<FileText size={16} />}
                    error={errors.sale_order_no}
                  >
                    <input
                      type="text"
                      id="sale_order_no"
                      name="sale_order_no"
                      value={form.sale_order_no}
                      onChange={handleChange}
                      placeholder="e.g. SO-1025"
                      className={`sform-input${errors.sale_order_no ? ' error' : ''}`}
                    />
                  </SaleIconField>

                  <SaleIconField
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
                      className={`sform-input${errors.serial_no ? ' error' : ''}`}
                    />
                  </SaleIconField>
                </div>

                <div className="sform-field">
                  <label className="sform-label" htmlFor="payment_type">
                    Payment Type (Optional)
                  </label>
                  <div className="sform-input-wrap">
                    <span className="sform-input-icon" aria-hidden="true">
                      <CreditCard size={16} />
                    </span>
                    <select
                      name="payment_type"
                      id="payment_type"
                      className={`sform-select${!form.payment_type ? ' sform-select--placeholder' : ''}${errors.payment_type ? ' error' : ''}`}
                      value={form.payment_type}
                      onChange={handleChange}
                    >
                      <option value="">Select Payment Type</option>
                      <option value="CREDIT">Credit (To be paid later)</option>
                      <option value="CASH">Cash (Expected immediately)</option>
                    </select>
                    <span className="sform-select-chevron" aria-hidden="true">
                      <ChevronDown size={16} />
                    </span>
                  </div>
                  {errors.payment_type && <p className="form-error">{errors.payment_type}</p>}
                </div>
              </div>

              {/* B. Delivery Details */}
              <div className="sform-section">
                <div className="sform-section-header">
                  <Truck size={18} className="sform-section-icon" aria-hidden="true" />
                  <span>Delivery Details</span>
                </div>

                <div className="sform-row-2 sform-row-delivery">
                  <SaleIconField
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
                      className={`sform-input${errors.truck_no ? ' error' : ''}`}
                    />
                  </SaleIconField>

                  <SaleIconField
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
                      className={`sform-input${errors.quantity_tons ? ' error' : ''}`}
                    />
                  </SaleIconField>
                </div>
              </div>

              {/* C. Pricing */}
              <div className="sform-section">
                <div className="sform-section-header">
                  <Tag size={18} className="sform-section-icon" aria-hidden="true" />
                  <span>Pricing</span>
                </div>

                <SaleIconField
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
                    className={`sform-input${errors.rate_per_ton ? ' error' : ''}`}
                  />
                </SaleIconField>

                <div className="sform-row-2 sform-row-2--collapse-374">
                  <div className="sform-field">
                    <label className="sform-label">Sale Amount</label>
                    <div className="sform-input-wrap">
                      <span className="sform-input-icon" aria-hidden="true">
                        <IndianRupee size={16} />
                      </span>
                      <div
                        id="computed_sale_amount"
                        className={`sform-computed-box${computed.sale_amount === null ? ' sform-computed-box--empty' : ''}`}
                      >
                        {computed.sale_amount === null ? 'Calculated amount' : formatCurrency(computed.sale_amount)}
                      </div>
                    </div>
                  </div>

                  <SaleIconField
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
                      className={`sform-input${errors.gst_rate ? ' error' : ''}`}
                    />
                  </SaleIconField>
                </div>

                <div className="sform-row-2 sform-row-2--collapse-374">
                  <div className="sform-field">
                    <label className="sform-label">GST Amount</label>
                    <div className="sform-input-wrap">
                      <span className="sform-input-icon" aria-hidden="true">
                        <IndianRupee size={16} />
                      </span>
                      <div
                        id="computed_gst_amount"
                        className={`sform-computed-box${computed.gst_amount === null ? ' sform-computed-box--empty' : ''}`}
                      >
                        {computed.gst_amount === null ? 'Calculated amount' : formatCurrency(computed.gst_amount)}
                      </div>
                    </div>
                  </div>

                  <SaleIconField
                    label="TCS Rate (%)"
                    id="tcs_rate"
                    icon={<Percent size={16} />}
                    error={errors.tcs_rate}
                  >
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      id="tcs_rate"
                      name="tcs_rate"
                      value={form.tcs_rate}
                      onChange={handleChange}
                      placeholder="Enter TCS rate"
                      className={`sform-input${errors.tcs_rate ? ' error' : ''}`}
                    />
                  </SaleIconField>
                </div>

                <div className="sform-row-2 sform-row-2--collapse-374">
                  <div className="sform-field">
                    <label className="sform-label">TCS Amount</label>
                    <div className="sform-input-wrap">
                      <span className="sform-input-icon" aria-hidden="true">
                        <IndianRupee size={16} />
                      </span>
                      <div
                        id="computed_tcs_amount"
                        className={`sform-computed-box${computed.tcs_amount === null ? ' sform-computed-box--empty' : ''}`}
                      >
                        {computed.tcs_amount === null ? 'Calculated amount' : formatCurrency(computed.tcs_amount)}
                      </div>
                    </div>
                  </div>

                  <div className="sform-field">
                    <label className="sform-label">Total Amount</label>
                    <div className="sform-input-wrap">
                      <span className="sform-input-icon" aria-hidden="true">
                        <IndianRupee size={16} />
                      </span>
                      <div
                        id="computed_total_amount"
                        className={`sform-computed-box${
                          computed.total_amount === null
                            ? ' sform-computed-box--empty'
                            : ' sform-computed-box--total'
                        }`}
                      >
                        {computed.total_amount === null ? 'Calculated amount' : formatCurrency(computed.total_amount)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* D. Additional Information */}
              <div className="sform-section">
                <div className="sform-section-header">
                  <FileText size={18} className="sform-section-icon" aria-hidden="true" />
                  <span>Additional Information</span>
                </div>

                <div className="sform-field">
                  <label className="sform-label" htmlFor="notes">Notes</label>
                  <div className="sform-input-wrap">
                    <span className="sform-input-icon sform-input-icon--top" aria-hidden="true">
                      <FileText size={16} />
                    </span>
                    <textarea
                      id="notes"
                      name="notes"
                      value={form.notes}
                      onChange={handleChange}
                      placeholder="Enter notes"
                      className={`sform-textarea${errors.notes ? ' error' : ''}`}
                    />
                  </div>
                  {errors.notes && <p className="form-error">{errors.notes}</p>}
                </div>
              </div>
            </div>
          </div>

          <div className="sform-actions">
            <button type="button" className="sform-btn-cancel" onClick={handleCancel}>
              Cancel
            </button>
            <button type="submit" className="sform-btn-save" disabled={saving} id="save-sale-btn">
              {saving ? (
                <><span className="spinner" /> Saving…</>
              ) : (
                <><Save size={16} /> Save Sale</>
              )}
            </button>
          </div>
        </form>
      ) : sale ? (
        <div className="sform-card">
          <div className="sform-sections">
            <div className="sform-section">
              <div className="sform-section-header">
                <ShoppingCart size={18} className="sform-section-icon" aria-hidden="true" />
                <span>Sale Details</span>
              </div>
              <div className="sform-detail-list">
                <div className="sform-detail-row">
                  <span className="sform-detail-label">Customer</span>
                  <span className="sform-detail-value">{sale.customer_name}</span>
                </div>
                <div className="sform-detail-row">
                  <span className="sform-detail-label">Sale Date</span>
                  <span className="sform-detail-value">{formatDateLabel(sale.sale_date)}</span>
                </div>
                <div className="sform-detail-row">
                  <span className="sform-detail-label">Sale Order No.</span>
                  <span className="sform-detail-value">{sale.sale_order_no || '—'}</span>
                </div>
                <div className="sform-detail-row">
                  <span className="sform-detail-label">Serial No.</span>
                  <span className="sform-detail-value">{sale.serial_no || '—'}</span>
                </div>
                <div className="sform-detail-row">
                  <span className="sform-detail-label">Payment Type</span>
                  <span className="sform-detail-value">{sale.payment_type || 'N/A'}</span>
                </div>
              </div>
            </div>

            <div className="sform-section">
              <div className="sform-section-header">
                <Truck size={18} className="sform-section-icon" aria-hidden="true" />
                <span>Delivery Details</span>
              </div>
              <div className="sform-detail-list">
                <div className="sform-detail-row">
                  <span className="sform-detail-label">Truck No.</span>
                  <span className="sform-detail-value">{sale.truck_no || '—'}</span>
                </div>
                <div className="sform-detail-row">
                  <span className="sform-detail-label">Quantity</span>
                  <span className="sform-detail-value">{Number(sale.quantity_tons).toLocaleString('en-IN')} MT</span>
                </div>
              </div>
            </div>

            <div className="sform-section">
              <div className="sform-section-header">
                <Tag size={18} className="sform-section-icon" aria-hidden="true" />
                <span>Pricing</span>
              </div>
              <div className="sform-detail-list">
                <div className="sform-detail-row">
                  <span className="sform-detail-label">Rate per Ton</span>
                  <span className="sform-detail-value">{formatCurrency(sale.rate_per_ton)} / MT</span>
                </div>
                <div className="sform-detail-row">
                  <span className="sform-detail-label">Sale Value</span>
                  <span className="sform-detail-value">{formatCurrency(sale.sale_amount)}</span>
                </div>
                <div className="sform-detail-row">
                  <span className="sform-detail-label">GST ({Number(sale.gst_rate)}%)</span>
                  <span className="sform-detail-value">{formatCurrency(sale.gst_amount)}</span>
                </div>
                <div className="sform-detail-row">
                  <span className="sform-detail-label">TCS ({Number(sale.tcs_rate || 0)}%)</span>
                  <span className="sform-detail-value">{formatCurrency(sale.tcs_amount || 0)}</span>
                </div>
                <div className="sform-detail-row">
                  <span className="sform-detail-label">Total Amount</span>
                  <span className="sform-detail-value sform-detail-value--accent">
                    {formatCurrency(sale.total_amount)}
                  </span>
                </div>
              </div>
            </div>

            <div className="sform-section">
              <div className="sform-section-header">
                <CreditCard size={18} className="sform-section-icon" aria-hidden="true" />
                <span>Payment Status</span>
              </div>
              <div className="sform-detail-list">
                <div className="sform-detail-row">
                  <span className="sform-detail-label">Status</span>
                  <span className="sform-detail-value">
                    {sale.receivable_status ? sale.receivable_status.replace('_', ' ') : 'PENDING'}
                  </span>
                </div>
                <div className="sform-detail-row">
                  <span className="sform-detail-label">Paid Amount</span>
                  <span className="sform-detail-value sform-detail-value--green">
                    {formatCurrency(sale.receivable_paid || 0)}
                  </span>
                </div>
                <div className="sform-detail-row">
                  <span className="sform-detail-label">Remaining Balance</span>
                  <span className="sform-detail-value sform-detail-value--danger">
                    {formatCurrency(sale.receivable_remaining ?? sale.total_amount)}
                  </span>
                </div>
                {sale.receivable_id && (
                  <div className="sform-detail-row">
                    <span className="sform-detail-label" />
                    <span className="sform-detail-value">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => navigate('/ledger?tab=receivables')}
                      >
                        View Receivable
                      </button>
                    </span>
                  </div>
                )}
              </div>
            </div>

            {sale.notes && (
              <div className="sform-section">
                <div className="sform-section-header">
                  <FileText size={18} className="sform-section-icon" aria-hidden="true" />
                  <span>Notes</span>
                </div>
                <p className="sform-notes-text">{sale.notes}</p>
              </div>
            )}

            {sale.is_active && (
              <div className="sform-void-bar">
                {confirmArchive ? (
                  <div className="sform-void-confirm">
                    <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text)' }}>
                      {parseFloat(sale.receivable_paid || 0) > 0 ? (
                        <strong>
                          This sale has financial history and cannot be permanently deleted. You can void the sale while keeping its records.
                        </strong>
                      ) : (
                        <strong>Are you sure you want to void this sale? Its records will be preserved in the history.</strong>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setConfirmArchive(false)}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={saving}
                        onClick={handleArchive}
                      >
                        {saving ? <span className="spinner" /> : 'Void Sale'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => setConfirmArchive(true)}
                  >
                    Delete Sale
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      ) : null}

      <AddCustomerModal
        isOpen={showCustomerModal}
        onClose={() => setShowCustomerModal(false)}
        onCreated={(newCustomer) => {
          setCustomers((prev) => [...prev, newCustomer]);
          setForm((prev) => ({ ...prev, customer: newCustomer.id }));
        }}
      />
    </div>
  );
}
