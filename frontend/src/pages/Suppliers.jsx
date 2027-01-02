import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle,
  ChevronDown,
  Edit2,
  Save,
} from 'lucide-react';
import {
  PRIMARY_SUPPLIER_META,
  getPrimarySupplier,
  updatePrimarySupplier,
} from '../api/suppliers';
import { INDIAN_STATES } from '../utils/states';
import { usePageHeaderConfig } from '../context/NavigationContext';
import './Suppliers.css';

const EMPTY_DETAILS = {
  gstin: '',
  phone: '',
  state: '',
  address: '',
  notes: '',
};

function mapSupplierToForm(data) {
  return {
    gstin: data?.gstin || '',
    phone: data?.phone || '',
    state: data?.state || '',
    address: data?.address || '',
    notes: data?.notes || '',
  };
}

function extractErrors(responseData) {
  if (!responseData || typeof responseData !== 'object') return {};
  const out = {};
  for (const [key, val] of Object.entries(responseData)) {
    out[key] = Array.isArray(val) ? val[0] : val;
  }
  return out;
}

export default function SuppliersPage() {
  const [supplier, setSupplier] = useState(null);
  const [form, setForm] = useState(EMPTY_DETAILS);
  const [initialForm, setInitialForm] = useState(EMPTY_DETAILS);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    let cancelled = false;

    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          setLoading(true);
          setAlert(null);
        }
        return getPrimarySupplier();
      })
      .then((res) => {
        if (cancelled) return;
        const data = res.data;
        setSupplier(data);
        const mapped = mapSupplierToForm(data);
        setForm(mapped);
        setInitialForm(mapped);
      })
      .catch((err) => {
        if (cancelled) return;
        const detail = err.response?.data?.detail;
        if (err.response?.status === 400 && detail) {
          setAlert({ type: 'error', message: detail });
        } else {
          setAlert({ type: 'error', message: 'Failed to load supplier profile. Please try again.' });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleExitEdit = useCallback(() => {
    setForm(initialForm);
    setErrors({});
    setAlert(null);
    setEditing(false);
    return true;
  }, [initialForm]);

  const isDirty = useMemo(
    () => editing && JSON.stringify(form) !== JSON.stringify(initialForm),
    [editing, form, initialForm]
  );

  usePageHeaderConfig({
    title: editing ? 'Edit Supplier Details' : 'Suppliers',
    fallback: '/',
    hasUnsavedChanges: isDirty,
    onBeforeBack: editing ? handleExitEdit : null,
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    const nextValue = name === 'gstin' ? value.toUpperCase() : value;
    setForm((prev) => ({ ...prev, [name]: nextValue }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setErrors({});
    setAlert(null);
    setSaving(true);

    const payload = {
      gstin: form.gstin.trim().toUpperCase(),
      phone: form.phone.trim(),
      state: form.state,
      address: form.address.trim(),
      notes: form.notes.trim(),
    };

    try {
      const res = await updatePrimarySupplier(payload, supplier?.id);
      const updated = res.data;
      setSupplier(updated);
      const mapped = mapSupplierToForm(updated);
      setForm(mapped);
      setInitialForm(mapped);
      setEditing(false);
      setAlert({ type: 'success', message: 'Supplier details updated.' });
    } catch (err) {
      const errorData = err.response?.data;
      if (errorData?.detail) {
        setAlert({ type: 'error', message: errorData.detail });
      } else if (errorData && typeof errorData === 'object') {
        setErrors(extractErrors(errorData));
        setAlert({ type: 'error', message: 'Please check the highlighted fields.' });
      } else {
        setAlert({ type: 'error', message: 'Failed to save supplier details.' });
      }
    } finally {
      setSaving(false);
    }
  };

  const displayName = supplier?.name || PRIMARY_SUPPLIER_META.name;
  const hasGstin = Boolean(supplier?.gstin && supplier.gstin.trim());
  const hasPhone = Boolean(supplier?.phone && supplier.phone.trim());
  const hasState = Boolean(supplier?.state && supplier.state.trim());
  const hasAddress = Boolean(supplier?.address && supplier.address.trim());
  const hasNotes = Boolean(supplier?.notes && supplier.notes.trim());

  return (
    <div className="page-content sup-page">
      {/* Top Supplier Summary Card */}
      <section className="sup-profile-card" aria-label="Primary Supplier Summary">
        <div className="sup-profile-main">
          <div className="sup-profile-icon-box" aria-hidden="true">
            <Building2 size={22} strokeWidth={1.85} />
          </div>

          <div className="sup-profile-divider" aria-hidden="true" />

          <div className="sup-profile-text">
            <h2 className="sup-profile-name">{displayName}</h2>
            <p className="sup-profile-subtitle">
              <span className="sup-profile-code">{PRIMARY_SUPPLIER_META.shortName}</span>
              <span className="sup-profile-dot" aria-hidden="true">·</span>
              <span className="sup-profile-role">{PRIMARY_SUPPLIER_META.roleLabel}</span>
            </p>
          </div>
        </div>

        <span className="sup-status-badge" aria-label="Supplier status: Active">
          <span className="sup-status-dot" aria-hidden="true" />
          <span>Active</span>
        </span>
      </section>

      {alert && (
        <div className={`alert alert-${alert.type}`} role="alert">
          {alert.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
          <span>{alert.message}</span>
        </div>
      )}

      {/* Supplier Details Card */}
      <section className="sup-details-card" aria-label="Supplier Details">
        <div className="sup-details-header">
          <h3 className="sup-details-heading">Supplier Details</h3>

          {!editing && !loading && supplier && (
            <button
              type="button"
              id="edit-sccl-supplier-btn"
              className="sup-edit-btn"
              onClick={() => {
                setAlert(null);
                setErrors({});
                setEditing(true);
              }}
            >
              <Edit2 size={14} aria-hidden="true" />
              <span>Edit</span>
            </button>
          )}
        </div>

        {loading && !supplier ? (
          <div className="loading-state" style={{ padding: '32px 12px' }}>
            <div className="spinner" style={{ margin: '0 auto var(--space-3)' }} />
            Loading supplier details…
          </div>
        ) : editing ? (
          <form className="sup-form" onSubmit={handleSave} noValidate>
            <div className="sup-form-field">
              <label className="sup-form-label" htmlFor="sup_name_fixed">
                Supplier Name
              </label>
              <input
                id="sup_name_fixed"
                type="text"
                className="sup-input sup-input--fixed"
                value={displayName}
                readOnly
                disabled
              />
            </div>

            <div className="sup-form-field">
              <label className="sup-form-label" htmlFor="sup_gstin">
                GSTIN
              </label>
              <input
                id="sup_gstin"
                name="gstin"
                type="text"
                maxLength={15}
                value={form.gstin}
                onChange={handleChange}
                placeholder="Optional 15-character GSTIN"
                className={`sup-input${errors.gstin ? ' error' : ''}`}
              />
              {errors.gstin && <p className="form-error">{errors.gstin}</p>}
            </div>

            <div className="sup-form-field">
              <label className="sup-form-label" htmlFor="sup_phone">
                Contact Number
              </label>
              <input
                id="sup_phone"
                name="phone"
                type="tel"
                inputMode="tel"
                value={form.phone}
                onChange={handleChange}
                placeholder="Optional contact number"
                className={`sup-input${errors.phone ? ' error' : ''}`}
              />
              {errors.phone && <p className="form-error">{errors.phone}</p>}
            </div>

            <div className="sup-form-field">
              <label className="sup-form-label" htmlFor="sup_state">
                State
              </label>
              <div className="sup-select-wrap">
                <select
                  id="sup_state"
                  name="state"
                  value={form.state}
                  onChange={handleChange}
                  className={`sup-select${!form.state ? ' sup-select--placeholder' : ''}`}
                >
                  <option value="">Select State</option>
                  {INDIAN_STATES.map((s) => (
                    <option key={s.code} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <span className="sup-select-chevron" aria-hidden="true">
                  <ChevronDown size={15} />
                </span>
              </div>
              {errors.state && <p className="form-error">{errors.state}</p>}
            </div>

            <div className="sup-form-field">
              <label className="sup-form-label" htmlFor="sup_address">
                Address
              </label>
              <textarea
                id="sup_address"
                name="address"
                rows={3}
                value={form.address}
                onChange={handleChange}
                placeholder="Optional registered address"
                className="sup-textarea"
              />
              {errors.address && <p className="form-error">{errors.address}</p>}
            </div>

            <div className="sup-form-field">
              <label className="sup-form-label" htmlFor="sup_notes">
                Notes
              </label>
              <textarea
                id="sup_notes"
                name="notes"
                rows={2}
                value={form.notes}
                onChange={handleChange}
                placeholder="Optional notes"
                className="sup-textarea"
              />
              {errors.notes && <p className="form-error">{errors.notes}</p>}
            </div>

            <div className="sup-form-actions">
              <button
                type="button"
                className="sup-btn-cancel"
                onClick={handleExitEdit}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="submit"
                id="save-sccl-supplier-btn"
                className="sup-btn-save"
                disabled={saving}
              >
                {saving ? (
                  <><span className="spinner" /> Saving…</>
                ) : (
                  <><Save size={15} /> Save Details</>
                )}
              </button>
            </div>
          </form>
        ) : (
          <div className="sup-info-rows">
            {/* First row: Full-width Supplier Name */}
            <div className="sup-info-section">
              <span className="sup-field-label">Supplier Name</span>
              <div className="sup-field-value">{displayName}</div>
            </div>

            {/* Second row: GSTIN | Contact Number */}
            <div className="sup-info-two-col">
              <div className="sup-info-cell sup-info-cell--left">
                <span className="sup-field-label">GSTIN</span>
                <div className={`sup-field-value${!hasGstin ? ' sup-field-value--empty' : ''}`}>
                  {hasGstin ? supplier.gstin : 'Not provided'}
                </div>
              </div>

              <div className="sup-info-cell sup-info-cell--right">
                <span className="sup-field-label">Contact Number</span>
                {hasPhone ? (
                  <div className="sup-field-value">
                    <a href={`tel:${supplier.phone}`} className="sup-phone-link">
                      {supplier.phone}
                    </a>
                  </div>
                ) : (
                  <div className="sup-field-value sup-field-value--empty">Not provided</div>
                )}
              </div>
            </div>

            {/* Third row: State | Address */}
            <div className="sup-info-two-col">
              <div className="sup-info-cell sup-info-cell--left">
                <span className="sup-field-label">State</span>
                <div className={`sup-field-value${!hasState ? ' sup-field-value--empty' : ''}`}>
                  {hasState ? supplier.state : 'Not provided'}
                </div>
              </div>

              <div className="sup-info-cell sup-info-cell--right">
                <span className="sup-field-label">Address</span>
                <div
                  className={`sup-field-value sup-field-value--multiline${
                    !hasAddress ? ' sup-field-value--empty' : ''
                  }`}
                >
                  {hasAddress ? supplier.address : 'Not provided'}
                </div>
              </div>
            </div>

            {/* Fourth row: Notes */}
            <div className="sup-info-section sup-info-section--last">
              <span className="sup-field-label">Notes</span>
              <div
                className={`sup-field-value sup-field-value--multiline${
                  !hasNotes ? ' sup-field-value--notes-empty' : ''
                }`}
              >
                {hasNotes ? supplier.notes : 'No notes added'}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
