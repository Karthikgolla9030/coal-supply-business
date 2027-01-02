import { useState, useEffect, useRef } from 'react';
import FormField from '../FormField';
import { getCustomers, createCustomer, updateCustomer } from '../../api/customers';
import { INDIAN_STATES, getStateCode } from '../../utils/states';
import { Plus, X, Users } from 'lucide-react';
import { createPortal } from 'react-dom';
import '../../pages/InvoiceNew.css';

function useDebounce(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/* ── Add / Edit Party Modal ─────────────────────────────────── */
function AddPartyModal({ onClose, onCreated, initialPartyType = 'CUSTOMER', initialData = null }) {
  const isEditMode = !!initialData;
  const [form, setForm] = useState(initialData ? { ...initialData } : {
    name: '', party_type: initialPartyType, address: '', gst_registered: false, gstin: '', aadhaar_no: '', state: '', state_code: '', phone: '', email: '',
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState(null);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    let val = type === 'checkbox' ? checked : value;
    if (name === 'gst_registered') val = value === 'true';

    if (name === 'state') {
      const code = getStateCode(val);
      setForm((p) => ({ ...p, state: val, state_code: code }));
    } else if (name === 'gst_registered') {
      setForm((p) => ({ ...p, gst_registered: val, gstin: val ? p.gstin : '', aadhaar_no: val ? '' : p.aadhaar_no }));
    } else {
      setForm((p) => ({ ...p, [name]: val }));
    }
    if (errors[name]) setErrors((p) => ({ ...p, [name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({});
    setAlert(null);
    setSaving(true);
    try {
      if (isEditMode) {
        const res = await updateCustomer(initialData.id, form);
        onCreated(res.data);
      } else {
        const res = await createCustomer(form);
        onCreated(res.data);
      }
    } catch (err) {
      const data = err.response?.data;
      if (err.response?.status === 400 && data) {
        const errs = {};
        for (const [k, v] of Object.entries(data)) errs[k] = Array.isArray(v) ? v[0] : v;
        setErrors(errs);
        setAlert('Please fix the errors below.');
      } else {
        setAlert(data?.detail || 'Failed to save customer.');
      }
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <span className="modal-title">{isEditMode ? 'Edit Customer' : 'Add Customer'}</span>
          <button className="modal-close" type="button" onClick={onClose}><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} noValidate>
          <div className="modal-body">
            {alert && <div className="alert alert-error" style={{ marginBottom: 'var(--space-4)' }}>{alert}</div>}
            <div className="form-grid">
              <FormField label="Customer Name" name="name" id="new_cust_name" required
                value={form.name} onChange={handleChange} error={errors.name} placeholder="e.g. ABC Traders" />

              <div className="form-field span-2">
                <label>GST Registration <span className="required">*</span></label>
                <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 'normal' }}>
                    <input type="radio" name="gst_registered" value="true" checked={form.gst_registered === true} onChange={handleChange} />
                    GST Registered
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 'normal' }}>
                    <input type="radio" name="gst_registered" value="false" checked={form.gst_registered === false} onChange={handleChange} />
                    Unregistered
                  </label>
                </div>
              </div>

              {form.gst_registered ? (
                <FormField label="GSTIN" name="gstin" id="new_cust_gstin" required
                  value={form.gstin} onChange={handleChange} error={errors.gstin}
                  placeholder="e.g. 29ABCDE1234F1Z5" maxLength={15} />
              ) : (
                <FormField label="Aadhaar No. (Optional)" name="aadhaar_no" id="new_cust_aadhaar"
                  value={form.aadhaar_no} onChange={handleChange} error={errors.aadhaar_no}
                  placeholder="e.g. 123456789012" maxLength={12} />
              )}
              <FormField label="Phone" name="phone" id="new_cust_phone" type="tel"
                value={form.phone} onChange={handleChange} error={errors.phone}
                placeholder="e.g. 9876543210" />
              <FormField label="Email" name="email" id="new_cust_email" type="email"
                value={form.email} onChange={handleChange} error={errors.email} />
              <div className="form-field">
                <label htmlFor="new_cust_state">State</label>
                <select
                  id="new_cust_state"
                  name="state"
                  value={form.state}
                  onChange={handleChange}
                  className={`form-input ${errors.state ? 'error' : ''}`}
                >
                  <option value="">-- Select State --</option>
                  {INDIAN_STATES.map((s) => (
                    <option key={s.code} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
                {errors.state && <div className="error-msg">{errors.state}</div>}
              </div>
              <FormField label="State Code" name="state_code" id="new_cust_state_code"
                value={form.state_code} readOnly help="Derived automatically" />
              <div className="form-field span-2">
                <FormField label="Address" name="address" id="new_cust_address" as="textarea"
                  value={form.address} onChange={handleChange} error={errors.address} />
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving} id="modal-save-customer-btn">
              {saving ? <><span className="spinner" /> Saving…</> : (isEditMode ? 'Update Customer' : 'Save Customer')}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

/* ── Customer detail display ────────────────────────────────── */
function CustomerDisplay({ customer, onClear, onEdit }) {
  const fields = [
    ['GST Status', customer.gst_registered ? 'GST Registered' : 'Unregistered'],
    customer.gst_registered
      ? ['GSTIN', customer.gstin || '—']
      : ['Aadhaar No', customer.aadhaar_no || 'Not Provided'],
    ['Address',    customer.address],
    ['State',      customer.state],
    ['State Code', customer.state_code],
    ['Phone',      customer.phone],
    ['Email',      customer.email],
  ];
  return (
    <div className="invnew-selected-cust">
      <div className="invnew-selected-cust-top">
        <span className="invnew-selected-cust-name">{customer.name}</span>
        <div className="invnew-selected-cust-actions">
          {onEdit && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={onEdit}>
              Edit
            </button>
          )}
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClear}>
            Change
          </button>
        </div>
      </div>
      <div className="invnew-selected-cust-grid">
        {fields.map(([label, value]) => (value ? (
          <div key={label}>
            <div className="invnew-selected-cust-label">{label}</div>
            <div className="invnew-selected-cust-val">{value}</div>
          </div>
        ) : null))}
      </div>
    </div>
  );
}

/* ── Main CustomerSelector ──────────────────────────────────── */
export default function CustomerSelector({
  selected,
  onSelect,
  error,
  partyType,
  label,
  helperText,
  cardMode = false,
  required = false,
  loadOnFocus = false,
  onAddClick = null,
  allowEdit = true,
  searchPlaceholder = 'Search customer by name, GSTIN, or phone',
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const debouncedQuery = useDebounce(query, 350);
  const wrapperRef = useRef(null);

  useEffect(() => {
    const trimmed = debouncedQuery.trim();
    if (!trimmed && !(loadOnFocus && open)) {
      return undefined;
    }

    let cancelled = false;
    const params = { is_active: 'true' };
    if (trimmed) {
      params.search = trimmed;
    }
    if (partyType) {
      if (Array.isArray(partyType)) {
        params.party_type_in = partyType.join(',');
      } else {
        params.party_type = partyType;
      }
    }

    Promise.resolve()
      .then(() => {
        if (!cancelled) setSearching(true);
        return getCustomers(params);
      })
      .then((res) => {
        if (cancelled) return;
        setResults(res.data.results || res.data || []);
        setOpen(true);
      })
      .catch(() => {
        if (!cancelled) setResults([]);
      })
      .finally(() => {
        if (!cancelled) setSearching(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, partyType, loadOnFocus, open]);

  useEffect(() => {
    const handler = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    document.addEventListener('focusin', handler);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('focusin', handler);
    };
  }, []);

  const handleSelect = (customer) => {
    onSelect(customer);
    setQuery('');
    setResults([]);
    setOpen(false);
  };

  const handleClear = () => {
    onSelect(null);
    setQuery('');
    setResults([]);
  };

  const handleOpenAdd = () => {
    setOpen(false);
    if (onAddClick) {
      onAddClick();
    } else {
      setAddModalOpen(true);
    }
  };

  const content = (
    <div style={{ position: 'relative' }}>
      {!cardMode && (
        <>
          <label
            htmlFor={!selected ? 'customer-search-input' : undefined}
            className="invnew-label"
            style={{ display: 'block', marginBottom: helperText ? '0.25rem' : '6px' }}
          >
            {label || 'Customer'}
            {required && <span className="required"> *</span>}
          </label>
          {helperText && (
            <div style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)', marginBottom: '8px' }}>
              {helperText}
            </div>
          )}
        </>
      )}

      {selected ? (
        <CustomerDisplay
          customer={selected}
          onClear={handleClear}
          onEdit={allowEdit ? () => setEditModalOpen(true) : null}
        />
      ) : (
        <div ref={wrapperRef} style={{ position: 'relative' }}>
          <div className="invnew-cust-row">
            <div className="invnew-cust-search-col">
              <div className="invnew-input-wrap">
                <input
                  id="customer-search-input"
                  type="text"
                  className={`invnew-input${error ? ' error' : ''}`}
                  placeholder={searchPlaceholder}
                  value={query}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setQuery(nextVal);
                    if (!nextVal.trim() && !loadOnFocus) {
                      setResults([]);
                      setOpen(false);
                    }
                  }}
                  onFocus={() => {
                    if (loadOnFocus || results.length > 0) setOpen(true);
                  }}
                  autoComplete="off"
                />
              </div>

              {open && (
                <ul className="invnew-cust-dropdown">
                  {searching && <li style={{ padding: '12px', textAlign: 'center', color: '#9aa5ae' }}>Searching…</li>}
                  {!searching && results.length === 0 && (
                    <li style={{ padding: '12px', textAlign: 'center', color: '#9aa5ae', fontSize: '13px' }}>
                      No matching customers
                    </li>
                  )}
                  {results.map((r) => (
                    <li
                      key={r.id}
                      className="invnew-cust-option"
                      onClick={() => handleSelect(r)}
                    >
                      <div style={{ fontWeight: 600, color: '#f3f6f7', fontSize: '14px' }}>{r.name}</div>
                      <div style={{ fontSize: '12px', color: '#9aa5ae', marginTop: '3px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                        {r.phone && <span>{r.phone}</span>}
                        <span>{r.gst_registered ? `GSTIN: ${r.gstin}` : `Aadhaar: ${r.aadhaar_no || 'N/A'}`}</span>
                        {r.state && <span>{r.state}</span>}
                      </div>
                    </li>
                  ))}
                  {onAddClick && !searching && (
                    <li
                      className="invnew-cust-option"
                      style={{
                        borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                        color: '#46dfc2',
                        fontWeight: 600,
                        fontSize: '13px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                      onClick={handleOpenAdd}
                    >
                      <Plus size={14} />
                      <span>Add Customer</span>
                    </li>
                  )}
                </ul>
              )}
            </div>

            <button
              type="button"
              id="add-customer-shortcut-btn"
              className="invnew-add-outline-btn"
              onClick={handleOpenAdd}
            >
              <Plus size={15} />
              <span>{label === 'PARTY' ? 'Add Party' : 'Add Customer'}</span>
            </button>
          </div>

          {error && <p className="form-error" style={{ marginTop: '6px' }}>{error}</p>}
        </div>
      )}

      {addModalOpen && (
        <AddPartyModal
          initialPartyType={Array.isArray(partyType) ? partyType[0] : (partyType || 'CUSTOMER')}
          onClose={() => setAddModalOpen(false)}
          onCreated={(newCust) => {
            setAddModalOpen(false);
            handleSelect(newCust);
          }}
        />
      )}

      {editModalOpen && selected && (
        <AddPartyModal
          initialData={selected}
          onClose={() => setEditModalOpen(false)}
          onCreated={(updatedCust) => {
            setEditModalOpen(false);
            onSelect(updatedCust);
          }}
        />
      )}
    </div>
  );

  if (!cardMode) {
    return content;
  }

  return (
    <div className="invnew-card">
      <div className="invnew-card-header">
        <span className="invnew-card-title-group">
          <span className="invnew-card-icon"><Users size={18} /></span>
          <span>{label || 'Customer / Receiver'}</span>
        </span>
      </div>
      {content}
    </div>
  );
}
