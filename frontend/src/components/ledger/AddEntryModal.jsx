import { useState, useRef } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  FileText,
  Save,
  Tag,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { ledgerApi } from '../../api/ledger';
import CustomerSelector from '../invoice/CustomerSelector';
import CustomerCreateForm from '../customers/CustomerCreateForm';
import './AddEntryModal.css';

const toLocalIsoDate = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatINR = (amount) =>
  `₹${(Number(amount) || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export default function AddEntryModal({ isOpen, onClose, onSuccess }) {
  const [viewMode, setViewMode] = useState('entry'); // 'entry' | 'create_customer'
  const [savingCustomer, setSavingCustomer] = useState(false);

  const [type, setType] = useState('RECEIVABLE');
  const [pendingSwitchType, setPendingSwitchType] = useState(null);

  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [saleOrderNo, setSaleOrderNo] = useState('');
  const [truckNo, setTruckNo] = useState('');
  const [tons, setTons] = useState('');
  const [ratePerTon, setRatePerTon] = useState('');
  const [gstRate, setGstRate] = useState('');
  const [tcsRate, setTcsRate] = useState('');

  const [payableAmount, setPayableAmount] = useState('');
  const [paidAmount, setPaidAmount] = useState('');

  const [reference, setReference] = useState('');
  const [entryDate, setEntryDate] = useState(() => toLocalIsoDate());
  const [notes, setNotes] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const bodyRef = useRef(null);

  if (!isOpen) return null;

  const resetForm = () => {
    setViewMode('entry');
    setSavingCustomer(false);
    setType('RECEIVABLE');
    setPendingSwitchType(null);
    setSelectedCustomer(null);
    setSaleOrderNo('');
    setTruckNo('');
    setTons('');
    setRatePerTon('');
    setGstRate('');
    setTcsRate('');
    setPayableAmount('');
    setPaidAmount('');
    setReference('');
    setEntryDate(toLocalIsoDate());
    setNotes('');
    setError(null);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const scrollBodyTop = () => {
    if (bodyRef.current) {
      bodyRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Calculations
  const qtyNum = parseFloat(tons) || 0;
  const rateNum = parseFloat(ratePerTon) || 0;
  const gstRateNum = parseFloat(gstRate) || 0;
  const tcsRateNum = parseFloat(tcsRate) || 0;

  const receivableHasInputs = tons !== '' && ratePerTon !== '';
  const baseAmount = type === 'RECEIVABLE' && receivableHasInputs
    ? qtyNum * rateNum
    : 0;
  const gstAmount = type === 'RECEIVABLE' ? baseAmount * (gstRateNum / 100) : 0;
  const tcsAmount = type === 'RECEIVABLE' ? baseAmount * (tcsRateNum / 100) : 0;
  const receivableTotal = baseAmount + gstAmount + tcsAmount;

  const payableNum = parseFloat(payableAmount) || 0;
  const totalAmount = type === 'RECEIVABLE' ? receivableTotal : payableNum;
  const paidNum = parseFloat(paidAmount) || 0;
  const remainingBalance = Math.max(0, totalAmount - paidNum);

  const hasModeSpecificData = () => {
    if (type === 'RECEIVABLE') {
      return Boolean(
        saleOrderNo.trim() ||
          truckNo.trim() ||
          tons !== '' ||
          ratePerTon !== '' ||
          gstRate !== '' ||
          tcsRate !== '' ||
          paidAmount !== ''
      );
    }
    return Boolean(payableAmount !== '' || paidAmount !== '');
  };

  const applyTypeSwitch = (nextType) => {
    setType(nextType);
    setPendingSwitchType(null);
    setSaleOrderNo('');
    setTruckNo('');
    setTons('');
    setRatePerTon('');
    setGstRate('');
    setTcsRate('');
    setPayableAmount('');
    setPaidAmount('');
    setError(null);
  };

  const handleRequestTypeSwitch = (nextType) => {
    if (nextType === type) return;
    if (hasModeSpecificData()) {
      setPendingSwitchType(nextType);
      return;
    }
    applyTypeSwitch(nextType);
  };

  const handleCustomerCreated = (newCustomer) => {
    setSelectedCustomer(newCustomer);
    setViewMode('entry');
    setError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!selectedCustomer) {
      setError('Please select or add a customer.');
      scrollBodyTop();
      return;
    }

    if (type === 'RECEIVABLE') {
      if (!tons || qtyNum <= 0) {
        setError('Please enter a valid coal quantity in tons.');
        scrollBodyTop();
        return;
      }
      if (ratePerTon === '' || rateNum <= 0) {
        setError('Please enter a valid rate per ton.');
        scrollBodyTop();
        return;
      }
      if (gstRateNum < 0 || tcsRateNum < 0) {
        setError('GST and TCS rates cannot be negative.');
        scrollBodyTop();
        return;
      }
      if (totalAmount <= 0) {
        setError('Total amount must be greater than 0.');
        scrollBodyTop();
        return;
      }
    } else if (!payableAmount || payableNum <= 0) {
      setError('Please enter a valid amount greater than 0.');
      scrollBodyTop();
      return;
    }

    if (paidAmount !== '' && paidNum < 0) {
      setError('Paid amount cannot be negative.');
      scrollBodyTop();
      return;
    }

    if (paidNum > totalAmount) {
      setError('Paid amount cannot exceed Total Amount.');
      scrollBodyTop();
      return;
    }

    try {
      setIsSubmitting(true);

      const payload = {
        transaction_type: type,
        customer: selectedCustomer.id,
        amount: totalAmount.toFixed(2),
        reference: reference.trim(),
        notes: notes.trim(),
      };

      if (entryDate) payload.entry_date = entryDate;
      if (paidAmount !== '' && paidNum > 0) {
        payload.initial_paid_amount = paidNum.toFixed(2);
      }

      if (type === 'RECEIVABLE') {
        payload.tons = qtyNum.toFixed(3);
        payload.rate_per_ton = rateNum.toFixed(2);
        payload.gst_rate = gstRateNum.toFixed(2);
        payload.tcs_rate = tcsRateNum.toFixed(2);
        payload.tcs_amount = tcsAmount.toFixed(2);
        if (saleOrderNo.trim()) payload.sale_order_no = saleOrderNo.trim();
        if (truckNo.trim()) payload.truck_no = truckNo.trim();
      }

      await ledgerApi.createLedgerEntry(payload);
      handleClose();
      if (onSuccess) onSuccess();
    } catch (err) {
      const data = err.response?.data;
      if (data?.detail) {
        setError(data.detail);
      } else if (data && typeof data === 'object') {
        const firstVal = Object.values(data)[0];
        setError(Array.isArray(firstVal) ? firstVal[0] : String(firstVal));
      } else {
        setError(err.message || 'Failed to save entry.');
      }
      scrollBodyTop();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="ml-entry-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting && !savingCustomer) {
          handleClose();
        }
      }}
    >
      <div
        className="ml-entry-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ml-entry-modal-title"
      >
        {/* Modal Header */}
        <div className="ml-entry-header">
          <div className="ml-entry-header-left">
            {viewMode === 'create_customer' && (
              <button
                type="button"
                id="ml-back-to-entry-btn"
                className="ml-entry-back-btn"
                aria-label="Back to Add Entry"
                onClick={() => setViewMode('entry')}
                disabled={savingCustomer}
              >
                <ArrowLeft size={17} />
              </button>
            )}
            <h2 id="ml-entry-modal-title" className="ml-entry-title">
              {viewMode === 'create_customer' ? 'Add Customer' : 'Add Entry'}
            </h2>
          </div>

          <button
            type="button"
            className="ml-entry-close-btn"
            aria-label="Close modal"
            onClick={handleClose}
            disabled={isSubmitting || savingCustomer}
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="ml-entry-body" ref={bodyRef}>
          {viewMode === 'create_customer' ? (
            <CustomerCreateForm
              embedded
              hideActions
              formId="ml-create-customer-form"
              onSavingChange={setSavingCustomer}
              onCreated={handleCustomerCreated}
              onCancel={() => setViewMode('entry')}
            />
          ) : (
            <form id="ml-add-entry-form" className="ml-entry-form" onSubmit={handleSubmit} noValidate>
              {error && (
                <div className="ml-entry-alert" role="alert">
                  <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
                  <span>{error}</span>
                </div>
              )}

              {/* Compact Entry Type Selector */}
              <div className="ml-entry-types" role="radiogroup" aria-label="Entry type">
                <button
                  type="button"
                  role="radio"
                  aria-checked={type === 'RECEIVABLE'}
                  id="ml-type-receivable"
                  className={`ml-entry-type-btn${type === 'RECEIVABLE' ? ' is-active' : ''}`}
                  onClick={() => handleRequestTypeSwitch('RECEIVABLE')}
                >
                  <span className="ml-entry-type-icon" aria-hidden="true">
                    <ArrowDownLeft size={17} />
                  </span>
                  <span className="ml-entry-type-label">Money to Receive</span>
                  <span className="ml-entry-type-dot" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={type === 'PAYABLE'}
                  id="ml-type-payable"
                  className={`ml-entry-type-btn${type === 'PAYABLE' ? ' is-active' : ''}`}
                  onClick={() => handleRequestTypeSwitch('PAYABLE')}
                >
                  <span className="ml-entry-type-icon" aria-hidden="true">
                    <ArrowUpRight size={17} />
                  </span>
                  <span className="ml-entry-type-label">Money to Pay</span>
                  <span className="ml-entry-type-dot" aria-hidden="true" />
                </button>
              </div>

              {/* Section 1: Entry Details */}
              <section className="ml-entry-section">
                <div className="ml-entry-section-head">
                  <User size={16} className="ml-entry-section-icon" aria-hidden="true" />
                  <span>Entry Details</span>
                </div>

                <CustomerSelector
                  selected={selectedCustomer}
                  onSelect={(cust) => {
                    setSelectedCustomer(cust);
                    if (error) setError(null);
                  }}
                  label="Customer"
                  required
                  loadOnFocus
                  allowEdit={false}
                  searchPlaceholder="Select or search customer..."
                  onAddClick={() => setViewMode('create_customer')}
                />

                {type === 'RECEIVABLE' ? (
                  <>
                    <div className="ml-entry-grid-2">
                      <div className="ml-entry-field">
                        <label className="ml-entry-label" htmlFor="saleOrderNo">
                          Sale Order No.
                        </label>
                        <input
                          id="saleOrderNo"
                          type="text"
                          className="ml-entry-input"
                          placeholder="e.g. SO-1001"
                          value={saleOrderNo}
                          onChange={(e) => setSaleOrderNo(e.target.value)}
                        />
                      </div>

                      <div className="ml-entry-field">
                        <label className="ml-entry-label" htmlFor="truckNo">
                          Truck No.
                        </label>
                        <input
                          id="truckNo"
                          type="text"
                          className="ml-entry-input"
                          placeholder="e.g. AP 40 XY 1234"
                          value={truckNo}
                          onChange={(e) => setTruckNo(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="ml-entry-field">
                      <label className="ml-entry-label" htmlFor="tons">
                        Coal Quantity (Tons)<span className="required">*</span>
                      </label>
                      <input
                        id="tons"
                        type="number"
                        inputMode="decimal"
                        step="0.001"
                        min="0.001"
                        className="ml-entry-input"
                        placeholder="Enter quantity in tons"
                        value={tons}
                        onChange={(e) => setTons(e.target.value)}
                        onWheel={(e) => e.target.blur()}
                        required
                      />
                    </div>
                  </>
                ) : (
                  <div className="ml-entry-field">
                    <label className="ml-entry-label" htmlFor="amount">
                      Amount (₹)<span className="required">*</span>
                    </label>
                    <input
                      id="amount"
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0.01"
                      className="ml-entry-input"
                      placeholder="Enter amount"
                      value={payableAmount}
                      onChange={(e) => setPayableAmount(e.target.value)}
                      onWheel={(e) => e.target.blur()}
                      required
                    />
                  </div>
                )}
              </section>

              {/* Section 2: Pricing (Money to Receive only) */}
              {type === 'RECEIVABLE' && (
                <section className="ml-entry-section">
                  <div className="ml-entry-section-head">
                    <Tag size={16} className="ml-entry-section-icon" aria-hidden="true" />
                    <span>Pricing</span>
                  </div>

                  <div className="ml-entry-grid-2">
                    <div className="ml-entry-field">
                      <label className="ml-entry-label" htmlFor="ratePerTon">
                        Rate per Ton (₹)<span className="required">*</span>
                      </label>
                      <input
                        id="ratePerTon"
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        min="0.01"
                        className="ml-entry-input"
                        placeholder="Enter rate per ton"
                        value={ratePerTon}
                        onChange={(e) => setRatePerTon(e.target.value)}
                        onWheel={(e) => e.target.blur()}
                        required
                      />
                    </div>

                    <div className="ml-entry-field">
                      <label className="ml-entry-label">Amount</label>
                      <div
                        id="ml_base_amount"
                        className={`ml-entry-readonly${!receivableHasInputs ? ' ml-entry-readonly--muted' : ''}`}
                      >
                        {receivableHasInputs ? formatINR(baseAmount) : '₹0.00'}
                      </div>
                    </div>
                  </div>

                  <div className="ml-entry-grid-2">
                    <div className="ml-entry-field">
                      <label className="ml-entry-label" htmlFor="gstRate">
                        GST Rate (%)
                      </label>
                      <input
                        id="gstRate"
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        min="0"
                        className="ml-entry-input"
                        placeholder="0.00"
                        value={gstRate}
                        onChange={(e) => setGstRate(e.target.value)}
                        onWheel={(e) => e.target.blur()}
                      />
                    </div>

                    <div className="ml-entry-field">
                      <label className="ml-entry-label">GST Amount</label>
                      <div
                        id="ml_gst_amount"
                        className={`ml-entry-readonly${!gstAmount ? ' ml-entry-readonly--muted' : ''}`}
                      >
                        {formatINR(gstAmount)}
                      </div>
                    </div>
                  </div>

                  <div className="ml-entry-grid-2">
                    <div className="ml-entry-field">
                      <label className="ml-entry-label" htmlFor="tcsRate">
                        TCS Rate (%)
                      </label>
                      <input
                        id="tcsRate"
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        min="0"
                        className="ml-entry-input"
                        placeholder="0.00"
                        value={tcsRate}
                        onChange={(e) => setTcsRate(e.target.value)}
                        onWheel={(e) => e.target.blur()}
                      />
                    </div>

                    <div className="ml-entry-field">
                      <label className="ml-entry-label">TCS Amount</label>
                      <div
                        id="ml_tcs_amount"
                        className={`ml-entry-readonly${!tcsAmount ? ' ml-entry-readonly--muted' : ''}`}
                      >
                        {formatINR(tcsAmount)}
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {/* Section 3: Payment / Balance */}
              <section className="ml-entry-section">
                <div className="ml-entry-section-head">
                  <Wallet size={16} className="ml-entry-section-icon" aria-hidden="true" />
                  <span>Payment / Balance</span>
                </div>

                <div className="ml-entry-field">
                  <label className="ml-entry-label">Total Amount</label>
                  <div
                    id="ml_total_amount"
                    className={`ml-entry-readonly ml-entry-readonly--total`}
                  >
                    {formatINR(totalAmount)}
                  </div>
                </div>

                <div className="ml-entry-grid-2">
                  <div className="ml-entry-field">
                    <label className="ml-entry-label" htmlFor="ml_paid_amount">
                      Paid Amount
                    </label>
                    <input
                      id="ml_paid_amount"
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      className="ml-entry-input"
                      placeholder="0.00"
                      value={paidAmount}
                      onChange={(e) => setPaidAmount(e.target.value)}
                      onWheel={(e) => e.target.blur()}
                    />
                  </div>

                  <div className="ml-entry-field">
                    <label className="ml-entry-label">Remaining Balance</label>
                    <div
                      id="ml_remaining_balance"
                      className={`ml-entry-readonly${
                        remainingBalance > 0
                          ? ' ml-entry-readonly--due'
                          : totalAmount > 0
                            ? ' ml-entry-readonly--paid'
                            : ' ml-entry-readonly--muted'
                      }`}
                    >
                      {formatINR(remainingBalance)}
                    </div>
                  </div>
                </div>
              </section>

              {/* Section 4: Additional Information */}
              <section className="ml-entry-section">
                <div className="ml-entry-section-head">
                  <FileText size={16} className="ml-entry-section-icon" aria-hidden="true" />
                  <span>Additional Information</span>
                </div>

                <div className="ml-entry-grid-2">
                  <div className="ml-entry-field">
                    <label className="ml-entry-label" htmlFor="reference">
                      Reference / Reason
                    </label>
                    <input
                      id="reference"
                      type="text"
                      className="ml-entry-input"
                      placeholder={type === 'RECEIVABLE' ? 'e.g. Coal order' : 'e.g. Invoice / refund'}
                      value={reference}
                      onChange={(e) => setReference(e.target.value)}
                    />
                  </div>

                  <div className="ml-entry-field">
                    <label className="ml-entry-label" htmlFor="entryDate">
                      Date
                    </label>
                    <input
                      id="entryDate"
                      type="date"
                      className="ml-entry-input ml-entry-date"
                      value={entryDate}
                      onChange={(e) => setEntryDate(e.target.value)}
                    />
                  </div>
                </div>

                <div className="ml-entry-field">
                  <label className="ml-entry-label" htmlFor="notes">
                    Notes <span style={{ color: '#8f9ea5', fontWeight: 400 }}>(Optional)</span>
                  </label>
                  <textarea
                    id="notes"
                    className="ml-entry-textarea"
                    placeholder="Additional notes..."
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
              </section>
            </form>
          )}
        </div>

        {/* Fixed Modal Footer */}
        <div className="ml-entry-footer">
          {viewMode === 'create_customer' ? (
            <>
              <button
                type="button"
                className="ml-entry-btn-cancel"
                id="ml-cust-cancel-btn"
                onClick={() => setViewMode('entry')}
                disabled={savingCustomer}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="ml-create-customer-form"
                className="ml-entry-btn-save"
                id="save-customer-btn"
                disabled={savingCustomer}
              >
                <Save size={16} />
                <span>{savingCustomer ? 'Saving…' : 'Save Customer'}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="ml-entry-btn-cancel"
                id="ml-entry-cancel-btn"
                onClick={handleClose}
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="ml-add-entry-form"
                className="ml-entry-btn-save"
                id="ml-entry-save-btn"
                disabled={isSubmitting}
              >
                <Save size={16} />
                <span>{isSubmitting ? 'Saving…' : 'Save Entry'}</span>
              </button>
            </>
          )}
        </div>

        {/* Type Switch Confirmation Guard */}
        {pendingSwitchType && (
          <div className="ml-entry-confirm-overlay" role="alertdialog" aria-modal="true" aria-labelledby="ml-switch-title">
            <div className="ml-entry-confirm-card">
              <h3 id="ml-switch-title" className="ml-entry-confirm-title">
                Switch Entry Type?
              </h3>
              <p className="ml-entry-confirm-text">
                Switching to {pendingSwitchType === 'PAYABLE' ? 'Money to Pay' : 'Money to Receive'} will discard entered amount and delivery fields from the current type.
              </p>
              <div className="ml-entry-confirm-actions">
                <button
                  type="button"
                  id="ml-switch-cancel-btn"
                  className="ml-entry-btn-cancel"
                  onClick={() => setPendingSwitchType(null)}
                >
                  Keep Editing
                </button>
                <button
                  type="button"
                  id="ml-switch-confirm-btn"
                  className="ml-entry-btn-save"
                  onClick={() => applyTypeSwitch(pendingSwitchType)}
                >
                  Switch Type
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
