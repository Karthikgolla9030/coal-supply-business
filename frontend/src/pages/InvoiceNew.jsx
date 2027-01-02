import { useState, useCallback, useEffect, useMemo } from 'react';
import InvoiceInfoSection from '../components/invoice/InvoiceInfoSection';
import TransportSection from '../components/invoice/TransportSection';
import CustomerSelector from '../components/invoice/CustomerSelector';
import InvoiceItemsSection, { EMPTY_ITEM } from '../components/invoice/InvoiceItemsSection';
import TaxSummary from '../components/invoice/TaxSummary';
import InvoiceSummary from '../components/invoice/InvoiceSummary';
import InvoiceSuccess from '../components/invoice/InvoiceSuccess';
import { createInvoice } from '../api/invoices';
import { getBusinessProfile } from '../api/businessProfile';
import { usePageHeaderConfig } from '../context/NavigationContext';
import { AlertCircle, CheckCircle, RotateCcw, Save } from 'lucide-react';
import './InvoiceNew.css';

const toLocalIsoDate = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

function freshForm() {
  return {
    invoice_number: '',
    invoice_date: toLocalIsoDate(),
    transaction_type: 'CASH',
    transport_name: '',
    vehicle_number: '',
    gst_rate: '',
    tcs_rate: '',
    reverse_charge: false,
  };
}

function extractErrors(data) {
  if (!data || typeof data !== 'object') return {};
  const out = {};
  for (const [k, v] of Object.entries(data)) {
    out[k] = Array.isArray(v) ? v[0] : (typeof v === 'object' ? JSON.stringify(v) : v);
  }
  return out;
}

function calcTaxable(items) {
  return items.reduce((acc, item) => {
    const q = parseFloat(item.quantity);
    const r = parseFloat(item.rate);
    if (!isNaN(q) && !isNaN(r) && q >= 0 && r >= 0) return acc + q * r;
    return acc;
  }, 0);
}

export default function InvoiceNew() {
  const [form, setForm] = useState(freshForm);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [items, setItems] = useState([{ ...EMPTY_ITEM }]);
  const [errors, setErrors] = useState({});
  const [itemErrors, setItemErrors] = useState([]);
  const [saving, setSaving] = useState(false);
  const [topAlert, setTopAlert] = useState(null);
  const [createdInvoice, setCreatedInvoice] = useState(null);
  const [businessProfile, setBusinessProfile] = useState(null);

  const isDirty = useMemo(() => {
    if (createdInvoice) return false;
    const hasItemInput =
      items.length > 1 ||
      items.some(
        (item) =>
          Boolean(item.product_name) ||
          item.hsn_code !== EMPTY_ITEM.hsn_code ||
          item.quantity !== '' ||
          item.rate !== '' ||
          item.unit !== EMPTY_ITEM.unit
      );
    return Boolean(
      form.invoice_number ||
        form.transaction_type !== 'CASH' ||
        form.transport_name ||
        form.vehicle_number ||
        form.gst_rate !== '' ||
        form.tcs_rate !== '' ||
        form.reverse_charge ||
        selectedCustomer ||
        hasItemInput
    );
  }, [createdInvoice, form, selectedCustomer, items]);

  const { clearDirtyNow } = usePageHeaderConfig({
    title: createdInvoice ? 'Invoice Created' : 'Create New Invoice',
    fallback: '/invoices',
    hasUnsavedChanges: isDirty,
  });

  useEffect(() => {
    getBusinessProfile()
      .then((res) => setBusinessProfile(res.data))
      .catch(() => {});
  }, []);

  const taxableAmount = calcTaxable(items);
  const isIntra = Boolean(
    businessProfile?.state
    && selectedCustomer?.state
    && businessProfile.state.toLowerCase() === selectedCustomer.state.toLowerCase()
  );

  const handleFormChange = useCallback((field, value) => {
    setForm((p) => ({ ...p, [field]: value }));
    if (errors[field]) setErrors((p) => ({ ...p, [field]: undefined }));
  }, [errors]);

  const handleItemChange = useCallback((idx, field, value) => {
    setItems((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: value };
      return next;
    });
    if (itemErrors[idx]?.[field]) {
      setItemErrors((prev) => {
        const next = [...prev];
        if (next[idx]) next[idx] = { ...next[idx], [field]: undefined };
        return next;
      });
    }
  }, [itemErrors]);

  const handleAddItem = useCallback(() => {
    setItems((prev) => [...prev, { ...EMPTY_ITEM }]);
    setItemErrors((prev) => [...prev, {}]);
  }, []);

  const handleRemoveItem = useCallback((idx) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
    setItemErrors((prev) => prev.filter((_, i) => i !== idx));
  }, [items.length]);

  function validateFrontend() {
    const errs = {};
    const iErrs = items.map(() => ({}));
    let valid = true;

    if (!form.invoice_number.trim()) { errs.invoice_number = 'Invoice number is required.'; valid = false; }
    if (!form.invoice_date) { errs.invoice_date = 'Invoice date is required.'; valid = false; }
    if (!form.transaction_type) { errs.transaction_type = 'Select a transaction type.'; valid = false; }
    if (!selectedCustomer) { errs.customer = 'Please select a customer.'; valid = false; }

    if (!businessProfile?.state) {
      return { valid: false, globalError: 'Your business profile is missing a State. Please update your Business Profile first.' };
    }

    if (selectedCustomer && !selectedCustomer.state) {
      errs.customer = 'The selected customer is missing a State. This is required for tax calculation.';
      valid = false;
    }

    if (selectedCustomer && !selectedCustomer.gstin && !selectedCustomer.aadhaar_no) {
      errs.customer = 'GSTIN/Aadhaar is required for this invoice. Please click "Edit" on the customer to update their details before continuing.';
      valid = false;
    }

    const taxRates = ['gst_rate', 'tcs_rate'];
    for (const key of taxRates) {
      const v = parseFloat(form[key]);
      if (isNaN(v) || v < 0) { errs[key] = 'Must be 0 or greater.'; valid = false; }
    }

    items.forEach((item, idx) => {
      if (!item.product_name.trim()) { iErrs[idx].product_name = 'Product name is required.'; valid = false; }
      const q = parseFloat(item.quantity);
      if (isNaN(q) || q <= 0) { iErrs[idx].quantity = 'Quantity must be greater than 0.'; valid = false; }
      const r = parseFloat(item.rate);
      if (isNaN(r) || r < 0) { iErrs[idx].rate = 'Rate cannot be negative.'; valid = false; }
    });

    setErrors(errs);
    setItemErrors(iErrs);
    return { valid, globalError: null, fieldErrors: Object.keys(errs) };
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTopAlert(null);

    const validation = validateFrontend();
    if (!validation.valid) {
      let msg = validation.globalError;
      if (!msg) {
        const fields = validation.fieldErrors.length > 0 ? validation.fieldErrors.join(', ') : 'highlighted fields';
        msg = `Please fix the errors in: ${fields}. Scroll down if necessary.`;
      }
      setTopAlert({ type: 'error', message: msg });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setSaving(true);

    const payload = {
      ...form,
      customer: selectedCustomer.id,
      items: items.map((item) => ({
        product_name: item.product_name.trim(),
        hsn_code: item.hsn_code.trim(),
        quantity: item.quantity,
        unit: item.unit,
        rate: item.rate,
      })),
    };

    try {
      const res = await createInvoice(payload);
      clearDirtyNow();
      setCreatedInvoice(res.data.invoice);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const data = err.response?.data;
      if (err.response?.status === 400 && data) {
        const serverErrors = extractErrors(data);
        if (Array.isArray(data.items)) {
          setItemErrors(data.items.map((ie) => ie || {}));
        }
        setErrors(serverErrors);

        let msg = serverErrors.non_field_errors || serverErrors.detail;
        if (!msg) {
          const fields = Object.keys(serverErrors).filter((k) => k !== 'non_field_errors' && k !== 'detail');
          const fieldNames = fields.length > 0 ? fields.join(', ') : 'highlighted fields';
          msg = `Please fix the errors in: ${fieldNames}. Scroll down if necessary.`;
        }

        setTopAlert({ type: 'error', message: msg });
      } else {
        setTopAlert({ type: 'error', message: data?.detail || 'Failed to save invoice. Please try again.' });
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setCreatedInvoice(null);
    setForm(freshForm());
    setSelectedCustomer(null);
    setItems([{ ...EMPTY_ITEM }]);
    setErrors({});
    setItemErrors([]);
    setTopAlert(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (createdInvoice) {
    return <InvoiceSuccess invoice={createdInvoice} onReset={handleReset} />;
  }

  return (
    <div className="page-content invnew-page">
      {topAlert && (
        <div className={`alert alert-${topAlert.type}`} role="alert" style={{ marginBottom: '16px' }}>
          {topAlert.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle size={18} />}
          <span>{topAlert.message}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <InvoiceInfoSection
          data={form}
          errors={errors}
          onChange={handleFormChange}
        />

        <TransportSection
          data={form}
          errors={errors}
          onChange={handleFormChange}
        />

        <CustomerSelector
          cardMode
          selected={selectedCustomer}
          onSelect={(cust) => {
            setSelectedCustomer(cust);
            if (errors.customer) setErrors((p) => ({ ...p, customer: undefined }));
          }}
          error={errors.customer}
        />

        <InvoiceItemsSection
          items={items}
          errors={itemErrors}
          onChange={handleItemChange}
          onAdd={handleAddItem}
          onRemove={handleRemoveItem}
        />

        <TaxSummary
          business={businessProfile}
          customer={selectedCustomer}
          taxableAmount={taxableAmount}
          data={form}
          errors={errors}
          onChange={(e) => handleFormChange(e.target.name, e.target.value)}
        />

        <InvoiceSummary
          taxableAmount={taxableAmount}
          gstRate={form.gst_rate}
          tcsRate={form.tcs_rate}
          isIntra={isIntra}
        />

        <div className="invnew-actions">
          <button
            type="button"
            className="invnew-btn-clear"
            id="clear-invoice-btn"
            onClick={handleReset}
            disabled={saving}
          >
            <RotateCcw size={16} />
            <span>Clear Form</span>
          </button>
          <button
            type="submit"
            className="invnew-btn-save"
            disabled={saving}
            id="save-invoice-btn"
          >
            {saving
              ? <><span className="spinner" /> Saving Invoice…</>
              : <><Save size={16} /> Save Invoice</>
            }
          </button>
        </div>
      </form>
    </div>
  );
}
