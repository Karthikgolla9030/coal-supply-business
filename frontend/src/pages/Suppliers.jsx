import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle,
  ChevronDown,
  Copy,
  Edit2,
  FileText,
  Hash,
  Lock,
  Map as MapIcon,
  MapPin,
  Phone,
  Save,
  Truck,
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

function copyTextFallback(text) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);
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
  const [copiedField, setCopiedField] = useState(null);
  const copyTimerRef = useRef(null);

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
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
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

  const handleCopy = async (key, rawValue) => {
    const text = rawValue ? String(rawValue).trim() : '';
    if (!text) return;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        copyTextFallback(text);
      }
      setCopiedField(key);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedField(null), 1800);
    } catch {
      try {
        copyTextFallback(text);
        setCopiedField(key);
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => setCopiedField(null), 1800);
      } catch {
        setAlert({ type: 'error', message: 'Unable to copy to clipboard.' });
      }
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

  const detailRows = [
    {
      key: 'name',
      label: 'Supplier Name',
      value: displayName,
      icon: Truck,
      fixed: true,
    },
    {
      key: 'gstin',
      label: 'GSTIN',
      value: supplier?.gstin || '',
      icon: Hash,
      copyable: true,
    },
    {
      key: 'phone',
      label: 'Contact Number',
      value: supplier?.phone || '',
      icon: Phone,
      isPhone: true,
      copyable: true,
    },
    {
      key: 'state',
      label: 'State',
      value: supplier?.state || '',
      icon: MapIcon,
    },
    {
      key: 'address',
      label: 'Address',
      value: supplier?.address || '',
      icon: MapPin,
      multiline: true,
    },
    {
      key: 'notes',
      label: 'Notes',
      value: supplier?.notes || '',
      icon: FileText,
      multiline: true,
    },
  ];

  return (
    <div className="page-content sup-page">
      {/* Primary SCCL Profile Card */}
      <section className="sup-profile-card" aria-label="Primary Supplier Profile">
        <div className="sup-profile-main">
          <div className="sup-profile-icon-box" aria-hidden="true">
            <Truck size={22} strokeWidth={1.85} />
          </div>

          <div className="sup-profile-text">
            <h2 className="sup-profile-name">{displayName}</h2>
            <div className="sup-profile-badges">
              <span className="sup-code-badge">{PRIMARY_SUPPLIER_META.shortName}</span>
              <span className="sup-role-pill">{PRIMARY_SUPPLIER_META.roleLabel}</span>
            </div>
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

      {/* Supplier Business Details Card */}
      <section className="sup-details-card" aria-label="Supplier Details">
        <div className="sup-details-header">
          <div className="sup-details-heading">
            <FileText size={16} className="sup-details-heading-icon" aria-hidden="true" />
            <span>Supplier Details</span>
          </div>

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
            <div className="sup-field">
              <label className="sup-label" htmlFor="sup_name_fixed">Supplier Name</label>
              <div className="sup-input-wrap">
                <span className="sup-input-icon" aria-hidden="true">
                  <Lock size={15} />
                </span>
                <input
                  id="sup_name_fixed"
                  type="text"
                  className="sup-input sup-input--fixed"
                  value={displayName}
                  readOnly
                  disabled
                />
              </div>
            </div>

            <div className="sup-field">
              <label className="sup-label" htmlFor="sup_gstin">GSTIN</label>
              <div className="sup-input-wrap">
                <span className="sup-input-icon" aria-hidden="true">
                  <Hash size={15} />
                </span>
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
              </div>
              {errors.gstin && <p className="form-error">{errors.gstin}</p>}
            </div>

            <div className="sup-field">
              <label className="sup-label" htmlFor="sup_phone">Contact Number</label>
              <div className="sup-input-wrap">
                <span className="sup-input-icon" aria-hidden="true">
                  <Phone size={15} />
                </span>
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
              </div>
              {errors.phone && <p className="form-error">{errors.phone}</p>}
            </div>

            <div className="sup-field">
              <label className="sup-label" htmlFor="sup_state">State</label>
              <div className="sup-input-wrap">
                <span className="sup-input-icon" aria-hidden="true">
                  <MapPin size={15} />
                </span>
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

            <div className="sup-field">
              <label className="sup-label" htmlFor="sup_address">Address</label>
              <div className="sup-input-wrap">
                <span className="sup-input-icon sup-input-icon--top" aria-hidden="true">
                  <MapPin size={15} />
                </span>
                <textarea
                  id="sup_address"
                  name="address"
                  rows={3}
                  value={form.address}
                  onChange={handleChange}
                  placeholder="Optional registered address"
                  className="sup-textarea"
                />
              </div>
              {errors.address && <p className="form-error">{errors.address}</p>}
            </div>

            <div className="sup-field">
              <label className="sup-label" htmlFor="sup_notes">Notes (Optional)</label>
              <div className="sup-input-wrap">
                <span className="sup-input-icon sup-input-icon--top" aria-hidden="true">
                  <FileText size={15} />
                </span>
                <textarea
                  id="sup_notes"
                  name="notes"
                  rows={2}
                  value={form.notes}
                  onChange={handleChange}
                  placeholder="Optional notes"
                  className="sup-textarea"
                />
              </div>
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
          <div className="sup-info-list">
            {detailRows.map((row) => {
              const Icon = row.icon;
              const hasValue = Boolean(row.value && String(row.value).trim());
              const isCopied = copiedField === row.key;

              return (
                <div className="sup-info-row" key={row.key}>
                  <div className="sup-info-label-wrap">
                    <Icon size={15} className="sup-info-icon" aria-hidden="true" />
                    <span className="sup-info-label">{row.label}</span>
                  </div>

                  <div className="sup-info-value-cell">
                    {row.isPhone && hasValue ? (
                      <div className="sup-info-value">
                        <a href={`tel:${row.value}`} className="sup-phone-link">
                          {row.value}
                        </a>
                      </div>
                    ) : (
                      <div
                        className={`sup-info-value${row.multiline ? ' sup-info-value--multiline' : ''}${
                          !hasValue ? ' sup-info-value--muted' : ''
                        }`}
                      >
                        {hasValue ? row.value : '—'}
                      </div>
                    )}

                    {row.fixed && <span className="sup-fixed-tag">Fixed</span>}

                    {row.copyable && hasValue && (
                      <button
                        type="button"
                        className={`sup-copy-btn${isCopied ? ' copied' : ''}`}
                        onClick={() => handleCopy(row.key, row.value)}
                        aria-label={isCopied ? `${row.label} copied` : `Copy ${row.label}`}
                        title={isCopied ? 'Copied!' : `Copy ${row.label}`}
                      >
                        {isCopied ? <Check size={14} /> : <Copy size={14} />}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
