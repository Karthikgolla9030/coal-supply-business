import { useState, useEffect } from 'react';
import { ChevronDown, Save, User } from 'lucide-react';
import { INDIAN_STATES, getStateCode } from '../../utils/states';
import { createCustomer } from '../../api/customers';
import { verifyGSTIN } from '../../api/gst';
import { EMPTY_CUSTOMER_FORM } from './customerFormDefaults';
import '../../pages/CustomerForm.css';

function extractErrors(data) {
  if (!data || typeof data !== 'object') return {};
  const errs = {};
  for (const [k, v] of Object.entries(data)) {
    errs[k] = Array.isArray(v) ? v[0] : v;
  }
  return errs;
}

function FormFieldGroup({ label, id, required, error, children }) {
  return (
    <div className="cform-field">
      <label className="cform-label" htmlFor={id}>
        {label}
        {required && <span className="required"> *</span>}
      </label>
      <div className="cform-input-wrap">
        {children}
      </div>
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}

/**
 * Reusable Customer creation form shared across the Customers section and Money & Ledger Add Entry.
 */
export default function CustomerCreateForm({
  onCreated,
  onCancel,
  onDirtyChange,
  onSavingChange,
  formId = 'customer-create-form',
  embedded = false,
  hideActions = false,
}) {
  const [form, setForm] = useState(EMPTY_CUSTOMER_FORM);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState(null);

  const [verifyingGst, setVerifyingGst] = useState(false);
  const [gstVerifyMsg, setGstVerifyMsg] = useState(null);

  const isDirty = JSON.stringify(form) !== JSON.stringify(EMPTY_CUSTOMER_FORM);

  useEffect(() => {
    if (onDirtyChange) {
      onDirtyChange(isDirty);
    }
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    if (onSavingChange) {
      onSavingChange(saving);
    }
  }, [saving, onSavingChange]);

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

    if (!payload.name.trim()) {
      setErrors({ name: 'Customer name is required.' });
      setAlert({ type: 'error', message: 'Please fix the errors below.' });
      return;
    }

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
      if (onDirtyChange) onDirtyChange(false);
      if (onCreated) onCreated(res.data);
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

  const formContent = (
    <>
      {alert && (
        <div className={`alert alert-${alert.type}`} role="alert" style={embedded ? { marginBottom: '14px' } : undefined}>
          {alert.message}
        </div>
      )}

      <form id={formId} onSubmit={handleSubmit} noValidate>
        <div className="cform-card" style={embedded ? { marginBottom: 0 } : undefined}>
          <div className="cform-card-header">
            <User size={18} className="cform-card-header-icon" aria-hidden="true" />
            <span>Customer Details</span>
          </div>

          <div className="cform-fields">
            <FormFieldGroup
              label="Customer Name"
              id="customer_name"
              required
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
            </FormFieldGroup>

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
              <FormFieldGroup
                label="Aadhaar Number"
                id="customer_aadhaar"
                required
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
              </FormFieldGroup>
            )}

            <FormFieldGroup
              label="Phone"
              id="customer_phone"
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
            </FormFieldGroup>

            <div className="cform-field">
              <label className="cform-label" htmlFor="customer_state">
                State
              </label>
              <div className="cform-input-wrap">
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

            <FormFieldGroup
              label="State Code"
              id="customer_state_code"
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
            </FormFieldGroup>

            <div className="cform-field">
              <label className="cform-label" htmlFor="customer_address">
                Address
              </label>
              <div className="cform-input-wrap">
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

        {!hideActions && (
          <div className="cform-actions">
            <button
              type="button"
              className="cform-btn-cancel"
              onClick={onCancel}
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
        )}
      </form>
    </>
  );

  if (embedded) {
    return formContent;
  }

  return (
    <div className="page-content cform-page">
      {formContent}
    </div>
  );
}
