import { useState, useEffect, useRef } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Check,
  CheckCircle,
  ChevronDown,
  Cloud,
  Copy,
  CreditCard,
  Edit2,
  FileText,
  GitBranch,
  Hash,
  Info,
  Landmark,
  Mail,
  Map as MapIcon,
  MapPin,
  Phone,
  QrCode,
  Save,
  Store,
  X,
} from 'lucide-react';
import { getBusinessProfile, saveBusinessProfile } from '../api/businessProfile';
import { INDIAN_STATES, getStateCode } from '../utils/states';
import client from '../api/client';
import './BusinessProfile.css';

const INITIAL_FORM = {
  business_name: '',
  gstin: '',
  phone: '',
  email: '',
  address: '',
  state: '',
  state_code: '',
  pincode: '',
  bank_name: '',
  bank_branch: '',
  bank_account_number: '',
  bank_ifsc: '',
  terms_and_conditions: '',
};

function extractErrors(responseData) {
  if (!responseData || typeof responseData !== 'object') return {};
  const errors = {};
  for (const [key, val] of Object.entries(responseData)) {
    errors[key] = Array.isArray(val) ? val[0] : val;
  }
  return errors;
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

export default function BusinessProfilePage() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [savedProfile, setSavedProfile] = useState(INITIAL_FORM);
  const [isEditing, setIsEditing] = useState(false);
  const [errors, setErrors] = useState({});
  const [profileExists, setProfileExists] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const driveParam = params.get('drive');
    if (driveParam === 'connected') {
      return { type: 'success', message: 'Google Drive connected successfully!' };
    }
    if (driveParam === 'error') {
      return { type: 'error', message: 'Google Drive connection failed. Please try again.' };
    }
    return null;
  });
  const [copiedField, setCopiedField] = useState(null);
  const copyTimerRef = useRef(null);

  // Load existing profile on mount
  useEffect(() => {
    getBusinessProfile()
      .then((res) => {
        const data = res.data;
        const profileData = {
          business_name:        data.business_name        ?? '',
          gstin:                data.gstin                ?? '',
          phone:                data.phone                ?? '',
          email:                data.email                ?? '',
          address:              data.address              ?? '',
          state:                data.state                ?? '',
          state_code:           data.state_code           ?? '',
          pincode:              data.pincode              ?? '',
          bank_name:            data.bank_name            ?? '',
          bank_branch:          data.bank_branch          ?? '',
          bank_account_number:  data.bank_account_number  ?? '',
          bank_ifsc:            data.bank_ifsc            ?? '',
          terms_and_conditions: data.terms_and_conditions ?? '',
        };
        setForm(profileData);
        setSavedProfile(profileData);
        setProfileExists(true);
      })
      .catch((err) => {
        if (err.response?.status !== 404) {
          setAlert({ type: 'error', message: 'Failed to load business profile.' });
        }
      })
      .finally(() => setLoading(false));
  }, []);

  // Load Google Drive Status
  const [driveConnected, setDriveConnected] = useState(false);
  const [checkingDrive, setCheckingDrive] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('drive') === 'connected' || params.get('drive') === 'error') {
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    client.get('/google-drive/status/')
      .then((res) => setDriveConnected(res.data.connected))
      .catch((err) => console.error('Drive status check failed', err))
      .finally(() => setCheckingDrive(false));

    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopy = async (fieldKey, rawValue) => {
    const value = rawValue ? String(rawValue).trim() : '';
    if (!value) return;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        copyTextFallback(value);
      }
      setCopiedField(fieldKey);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedField(null), 1800);
    } catch {
      try {
        copyTextFallback(value);
        setCopiedField(fieldKey);
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => setCopiedField(null), 1800);
      } catch {
        setAlert({ type: 'error', message: 'Unable to copy to clipboard.' });
      }
    }
  };

  const handleGoogleDriveConnect = () => {
    client.get('/google-drive/oauth/start/')
      .then((res) => { window.location.href = res.data.url; })
      .catch(() => setAlert({ type: 'error', message: 'Failed to start Google Drive connection.' }));
  };

  const handleChange = (e) => {
    let { name, value } = e.target;

    if (name === 'pincode') {
      value = value.replace(/\D/g, '');
      if (value.length > 6) value = value.slice(0, 6);
    }

    if (name === 'state') {
      const code = getStateCode(value);
      setForm((prev) => ({ ...prev, state: value, state_code: code }));
    } else {
      setForm((prev) => ({ ...prev, [name]: value }));
    }

    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleCancel = () => {
    setForm(savedProfile);
    setErrors({});
    setAlert(null);
    setIsEditing(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({});
    setAlert(null);
    setSaving(true);

    try {
      await saveBusinessProfile(form, profileExists);
      setSavedProfile(form);
      setProfileExists(true);
      setIsEditing(false);
      setAlert({ type: 'success', message: 'Business profile updated successfully.' });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const data = err.response?.data;
      if (err.response?.status === 400 && data) {
        setErrors(extractErrors(data));
        setAlert({ type: 'error', message: 'Please fix the errors below.' });
      } else {
        setAlert({ type: 'error', message: data?.detail || 'Unable to save business details. Please try again.' });
      }
    } finally {
      setSaving(false);
    }
  };

  const stateDisplay = savedProfile.state
    ? `${savedProfile.state}${savedProfile.state_code ? ` (${savedProfile.state_code})` : ''}`
    : '';

  const businessRows = [
    { key: 'gstin', label: 'GSTIN', value: savedProfile.gstin, icon: Hash, copyable: true },
    { key: 'phone', label: 'Phone', value: savedProfile.phone, icon: Phone, copyable: true },
    { key: 'email', label: 'Business Email', value: savedProfile.email, icon: Mail, copyable: true },
    { key: 'address', label: 'Address', value: savedProfile.address, icon: MapPin, copyable: true, multiline: true },
    { key: 'state', label: 'State', value: stateDisplay, icon: MapIcon, copyable: false },
  ];

  const bankRows = [
    { key: 'bank_name', label: 'Bank Name', value: savedProfile.bank_name, icon: CreditCard, copyable: true },
    { key: 'bank_branch', label: 'Branch', value: savedProfile.bank_branch, icon: GitBranch, copyable: true },
    { key: 'bank_account_number', label: 'Account Number', value: savedProfile.bank_account_number, icon: CreditCard, copyable: true },
    { key: 'bank_ifsc', label: 'IFSC Code', value: savedProfile.bank_ifsc, icon: QrCode, copyable: true },
  ];

  if (loading) {
    return (
      <div className="bp-page">
        <div className="bp-loading">
          <div className="spinner bp-loading-spinner" />
          Loading business profile…
        </div>
      </div>
    );
  }

  return (
    <div className="bp-page">
      <div className="bp-header-row">
        <div className="bp-heading-group">
          {isEditing ? (
            <button
              type="button"
              className="bp-back-btn"
              onClick={handleCancel}
              aria-label="Back to Business Profile"
            >
              <ArrowLeft size={18} />
            </button>
          ) : (
            <Building2 className="bp-title-icon" size={22} />
          )}
          <h1 className="bp-title">
            {isEditing
              ? (profileExists ? 'Edit Business Profile' : 'Set Up Business Profile')
              : 'Business Profile'}
          </h1>
        </div>

        {!isEditing && (
          <button
            type="button"
            className="bp-edit-btn"
            onClick={() => {
              setAlert(null);
              setIsEditing(true);
            }}
          >
            <Edit2 size={15} />
            <span>Edit</span>
          </button>
        )}
      </div>

      {alert && (
        <div className={`alert alert-${alert.type} bp-alert`}>
          {alert.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
          <span>{alert.message}</span>
        </div>
      )}

      <div className="bp-sections">
        {!isEditing ? (
          <>
            {/* 1. Business Information Card */}
            <section className="bp-card" aria-labelledby="bp-business-info-heading">
              <div className="bp-card-header">
                <Info className="bp-card-header-icon" size={18} />
                <h2 id="bp-business-info-heading" className="bp-card-title">
                  Business Information
                </h2>
              </div>

              <div className="bp-card-body">
                <div className="bp-identity-row">
                  <div className="bp-store-badge" aria-hidden="true">
                    <Store size={19} />
                  </div>
                  <div className="bp-business-name">
                    {savedProfile.business_name || 'Business Name Not Set'}
                  </div>
                </div>

                <div className="bp-info-list">
                  {businessRows.map((row) => {
                    const Icon = row.icon;
                    const hasValue = Boolean(row.value && String(row.value).trim());
                    const isCopied = copiedField === row.key;

                    return (
                      <div
                        key={row.key}
                        className={`bp-info-row${!row.copyable ? ' bp-info-row--no-copy' : ''}`}
                      >
                        <div className="bp-info-label-wrap">
                          <Icon className="bp-info-icon" size={15} />
                          <span className="bp-info-label">{row.label}</span>
                        </div>

                        <div
                          className={`bp-info-value${row.multiline ? ' bp-info-value--multiline' : ''}${!hasValue ? ' bp-info-value--muted' : ''}`}
                        >
                          {hasValue ? row.value : '—'}
                        </div>

                        {row.copyable && (
                          hasValue ? (
                            <button
                              type="button"
                              className={`bp-copy-btn${isCopied ? ' copied' : ''}`}
                              onClick={() => handleCopy(row.key, row.value)}
                              aria-label={isCopied ? `${row.label} copied` : `Copy ${row.label}`}
                              title={isCopied ? 'Copied!' : `Copy ${row.label}`}
                            >
                              {isCopied ? <Check size={14} /> : <Copy size={14} />}
                            </button>
                          ) : (
                            <span aria-hidden="true" />
                          )
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* 2. Bank Details Card */}
            <section className="bp-card" aria-labelledby="bp-bank-details-heading">
              <div className="bp-card-header">
                <Landmark className="bp-card-header-icon" size={18} />
                <h2 id="bp-bank-details-heading" className="bp-card-title">
                  Bank Details
                </h2>
              </div>

              <div className="bp-card-body">
                <div className="bp-info-list">
                  {bankRows.map((row) => {
                    const Icon = row.icon;
                    const hasValue = Boolean(row.value && String(row.value).trim());
                    const isCopied = copiedField === row.key;

                    return (
                      <div key={row.key} className="bp-info-row">
                        <div className="bp-info-label-wrap">
                          <Icon className="bp-info-icon" size={15} />
                          <span className="bp-info-label">{row.label}</span>
                        </div>

                        <div className={`bp-info-value${!hasValue ? ' bp-info-value--muted' : ''}`}>
                          {hasValue ? row.value : '—'}
                        </div>

                        {hasValue ? (
                          <button
                            type="button"
                            className={`bp-copy-btn${isCopied ? ' copied' : ''}`}
                            onClick={() => handleCopy(row.key, row.value)}
                            aria-label={isCopied ? `${row.label} copied` : `Copy ${row.label}`}
                            title={isCopied ? 'Copied!' : `Copy ${row.label}`}
                          >
                            {isCopied ? <Check size={14} /> : <Copy size={14} />}
                          </button>
                        ) : (
                          <span aria-hidden="true" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="bp-sections">
            {/* Edit: Business Information */}
            <section className="bp-card">
              <div className="bp-card-header">
                <Info className="bp-card-header-icon" size={18} />
                <h2 className="bp-card-title">Business Information</h2>
              </div>

              <div className="bp-card-body bp-card-body--edit">
                <div className="bp-form-grid">
                  <div className="bp-field">
                    <label className="bp-label" htmlFor="business_name">
                      Business Name <span className="bp-required">*</span>
                    </label>
                    <div className="bp-input-wrap">
                      <Store className="bp-input-icon" size={15} />
                      <input
                        id="business_name"
                        name="business_name"
                        type="text"
                        value={form.business_name}
                        onChange={handleChange}
                        placeholder="e.g. Sunrise Coal Traders"
                        className={`bp-input${errors.business_name ? ' bp-input--error' : ''}`}
                        required
                      />
                    </div>
                    {errors.business_name && <p className="bp-field-error">{errors.business_name}</p>}
                  </div>

                  <div className="bp-field">
                    <label className="bp-label" htmlFor="gstin">GSTIN</label>
                    <div className="bp-input-wrap">
                      <Hash className="bp-input-icon" size={15} />
                      <input
                        id="gstin"
                        name="gstin"
                        type="text"
                        value={form.gstin}
                        onChange={handleChange}
                        placeholder="e.g. 29ABCDE1234F1Z5"
                        maxLength={15}
                        className={`bp-input${errors.gstin ? ' bp-input--error' : ''}`}
                      />
                    </div>
                    {errors.gstin
                      ? <p className="bp-field-error">{errors.gstin}</p>
                      : <p className="bp-field-help">15-character GST Identification Number</p>}
                  </div>

                  <div className="bp-field">
                    <label className="bp-label" htmlFor="phone">Phone</label>
                    <div className="bp-input-wrap">
                      <Phone className="bp-input-icon" size={15} />
                      <input
                        id="phone"
                        name="phone"
                        type="tel"
                        value={form.phone}
                        onChange={handleChange}
                        placeholder="e.g. 9876543210"
                        className={`bp-input${errors.phone ? ' bp-input--error' : ''}`}
                      />
                    </div>
                    {errors.phone && <p className="bp-field-error">{errors.phone}</p>}
                  </div>

                  <div className="bp-field">
                    <label className="bp-label" htmlFor="email">Business Email</label>
                    <div className="bp-input-wrap">
                      <Mail className="bp-input-icon" size={15} />
                      <input
                        id="email"
                        name="email"
                        type="email"
                        value={form.email}
                        onChange={handleChange}
                        placeholder="e.g. info@yourbusiness.com"
                        className={`bp-input${errors.email ? ' bp-input--error' : ''}`}
                      />
                    </div>
                    {errors.email
                      ? <p className="bp-field-error">{errors.email}</p>
                      : <p className="bp-field-help">Optional contact email for invoices</p>}
                  </div>

                  <div className="bp-field bp-field--full">
                    <label className="bp-label" htmlFor="address">Address</label>
                    <div className="bp-input-wrap">
                      <MapPin className="bp-input-icon bp-input-icon--top" size={15} />
                      <textarea
                        id="address"
                        name="address"
                        rows={4}
                        value={form.address}
                        onChange={handleChange}
                        placeholder="Full business address"
                        className={`bp-textarea${errors.address ? ' bp-textarea--error' : ''}`}
                      />
                    </div>
                    {errors.address && <p className="bp-field-error">{errors.address}</p>}
                  </div>

                  <div className="bp-field">
                    <label className="bp-label" htmlFor="state">State</label>
                    <div className="bp-input-wrap">
                      <MapIcon className="bp-input-icon" size={15} />
                      <select
                        id="state"
                        name="state"
                        value={form.state}
                        onChange={handleChange}
                        className={`bp-input bp-select${errors.state ? ' bp-input--error' : ''}`}
                      >
                        <option value="">-- Select State --</option>
                        {INDIAN_STATES.map((s) => (
                          <option key={s.code} value={s.name}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="bp-select-chevron" size={16} />
                    </div>
                    {errors.state && <p className="bp-field-error">{errors.state}</p>}
                  </div>

                  <div className="bp-field">
                    <label className="bp-label" htmlFor="state_code">State Code</label>
                    <div className="bp-input-wrap">
                      <Hash className="bp-input-icon" size={15} />
                      <input
                        id="state_code"
                        name="state_code"
                        type="text"
                        value={form.state_code}
                        readOnly
                        className="bp-input"
                      />
                    </div>
                    <p className="bp-field-help">Derived automatically</p>
                  </div>

                  <div className="bp-field">
                    <label className="bp-label" htmlFor="pincode">Pincode</label>
                    <div className="bp-input-wrap">
                      <MapPin className="bp-input-icon" size={15} />
                      <input
                        id="pincode"
                        name="pincode"
                        type="text"
                        inputMode="numeric"
                        value={form.pincode}
                        onChange={handleChange}
                        placeholder="e.g. 520012"
                        maxLength={6}
                        className={`bp-input${errors.pincode ? ' bp-input--error' : ''}`}
                      />
                    </div>
                    {errors.pincode && <p className="bp-field-error">{errors.pincode}</p>}
                  </div>
                </div>
              </div>
            </section>

            {/* Edit: Bank Details */}
            <section className="bp-card">
              <div className="bp-card-header">
                <Landmark className="bp-card-header-icon" size={18} />
                <h2 className="bp-card-title">Bank Details</h2>
              </div>

              <div className="bp-card-body bp-card-body--edit">
                <div className="bp-form-grid">
                  <div className="bp-field">
                    <label className="bp-label" htmlFor="bank_name">Bank Name</label>
                    <div className="bp-input-wrap">
                      <CreditCard className="bp-input-icon" size={15} />
                      <input
                        id="bank_name"
                        name="bank_name"
                        type="text"
                        value={form.bank_name}
                        onChange={handleChange}
                        placeholder="e.g. State Bank of India"
                        className={`bp-input${errors.bank_name ? ' bp-input--error' : ''}`}
                      />
                    </div>
                    {errors.bank_name && <p className="bp-field-error">{errors.bank_name}</p>}
                  </div>

                  <div className="bp-field">
                    <label className="bp-label" htmlFor="bank_branch">Branch</label>
                    <div className="bp-input-wrap">
                      <GitBranch className="bp-input-icon" size={15} />
                      <input
                        id="bank_branch"
                        name="bank_branch"
                        type="text"
                        value={form.bank_branch}
                        onChange={handleChange}
                        placeholder="e.g. MG Road, Bangalore"
                        className={`bp-input${errors.bank_branch ? ' bp-input--error' : ''}`}
                      />
                    </div>
                    {errors.bank_branch && <p className="bp-field-error">{errors.bank_branch}</p>}
                  </div>

                  <div className="bp-field">
                    <label className="bp-label" htmlFor="bank_account_number">Account Number</label>
                    <div className="bp-input-wrap">
                      <CreditCard className="bp-input-icon" size={15} />
                      <input
                        id="bank_account_number"
                        name="bank_account_number"
                        type="text"
                        inputMode="numeric"
                        value={form.bank_account_number}
                        onChange={handleChange}
                        placeholder="e.g. 12345678901"
                        className={`bp-input${errors.bank_account_number ? ' bp-input--error' : ''}`}
                      />
                    </div>
                    {errors.bank_account_number && (
                      <p className="bp-field-error">{errors.bank_account_number}</p>
                    )}
                  </div>

                  <div className="bp-field">
                    <label className="bp-label" htmlFor="bank_ifsc">IFSC Code</label>
                    <div className="bp-input-wrap">
                      <QrCode className="bp-input-icon" size={15} />
                      <input
                        id="bank_ifsc"
                        name="bank_ifsc"
                        type="text"
                        value={form.bank_ifsc}
                        onChange={handleChange}
                        placeholder="e.g. SBIN0001234"
                        maxLength={11}
                        className={`bp-input${errors.bank_ifsc ? ' bp-input--error' : ''}`}
                      />
                    </div>
                    {errors.bank_ifsc
                      ? <p className="bp-field-error">{errors.bank_ifsc}</p>
                      : <p className="bp-field-help">11-character IFSC code</p>}
                  </div>
                </div>
              </div>
            </section>

            {/* Edit: Invoice Settings */}
            <section className="bp-card">
              <div className="bp-card-header">
                <FileText className="bp-card-header-icon" size={18} />
                <h2 className="bp-card-title">Invoice Settings</h2>
              </div>

              <div className="bp-card-body bp-card-body--edit">
                <div className="bp-field">
                  <label className="bp-label" htmlFor="terms_and_conditions">Terms & Conditions</label>
                  <div className="bp-input-wrap">
                    <FileText className="bp-input-icon bp-input-icon--top" size={15} />
                    <textarea
                      id="terms_and_conditions"
                      name="terms_and_conditions"
                      value={form.terms_and_conditions}
                      onChange={handleChange}
                      placeholder="Enter the terms and conditions that appear on your invoices…"
                      className={`bp-textarea bp-textarea--terms${errors.terms_and_conditions ? ' bp-textarea--error' : ''}`}
                    />
                  </div>
                  {errors.terms_and_conditions && (
                    <p className="bp-field-error">{errors.terms_and_conditions}</p>
                  )}
                </div>
              </div>
            </section>

            <div className="bp-form-actions">
              <button
                type="button"
                className="bp-btn-cancel"
                onClick={handleCancel}
                disabled={saving}
              >
                <X size={16} />
                <span>Cancel</span>
              </button>
              <button
                type="submit"
                className="bp-btn-save"
                disabled={saving}
              >
                {saving ? (
                  <>
                    <span className="spinner" />
                    <span>Saving…</span>
                  </>
                ) : (
                  <>
                    <Save size={16} />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* 3. Google Drive Integration Card (always visible) */}
        <section className="bp-card" aria-labelledby="bp-drive-heading">
          <div className="bp-card-header">
            <Cloud className="bp-card-header-icon" size={19} />
            <h2 id="bp-drive-heading" className="bp-card-title">
              Google Drive Integration
            </h2>
          </div>

          <div className="bp-card-body bp-card-body--drive">
            {checkingDrive ? (
              <div className="bp-drive-checking">
                <span className="spinner" />
                <span>Checking Drive status...</span>
              </div>
            ) : driveConnected ? (
              <div className="bp-drive-row bp-drive-row--connected">
                <div className="bp-drive-status">
                  <div className="bp-drive-icon-box bp-drive-icon-box--connected" aria-hidden="true">
                    <CheckCircle size={20} />
                  </div>
                  <div className="bp-drive-text-group">
                    <span className="bp-drive-title bp-drive-title--connected">
                      Connected & Active
                    </span>
                    <span className="bp-drive-sub">
                      Auto-saving invoices to Coal Invoices folder
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleGoogleDriveConnect}
                  className="bp-drive-switch-btn"
                >
                  <Cloud size={15} />
                  <span>Connect a Different Account</span>
                </button>
              </div>
            ) : (
              <div className="bp-drive-row">
                <div className="bp-drive-status">
                  <div className="bp-drive-icon-box" aria-hidden="true">
                    <Cloud size={20} />
                  </div>
                  <span className="bp-drive-title">Connect Google Drive</span>
                </div>

                <button
                  type="button"
                  onClick={handleGoogleDriveConnect}
                  className="bp-drive-connect-btn"
                >
                  <Cloud size={16} />
                  <span>Connect Google Drive</span>
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
