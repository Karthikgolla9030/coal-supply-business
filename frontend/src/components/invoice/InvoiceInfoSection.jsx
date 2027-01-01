import { FileText, Hash, Calendar } from 'lucide-react';

/**
 * InvoiceInfoSection — Invoice number, date, and transaction type.
 *
 * Props:
 *   data      { invoice_number, invoice_date, transaction_type }
 *   errors    { invoice_number?, invoice_date?, transaction_type? }
 *   onChange  (fieldName, value) => void
 */
export default function InvoiceInfoSection({ data, errors, onChange }) {
  return (
    <div className="invnew-card">
      <div className="invnew-card-header">
        <span className="invnew-card-title-group">
          <span className="invnew-card-icon"><FileText size={18} /></span>
          <span>Invoice Information</span>
        </span>
      </div>

      <div className="invnew-grid-2">
        <div className="invnew-field">
          <label className="invnew-label" htmlFor="invoice_number">
            Invoice Number<span className="required">*</span>
          </label>
          <div className="invnew-input-wrap">
            <span className="invnew-input-icon" aria-hidden="true">
              <Hash size={16} />
            </span>
            <input
              id="invoice_number"
              name="invoice_number"
              type="text"
              className={`invnew-input${errors.invoice_number ? ' error' : ''}`}
              value={data.invoice_number}
              onChange={(e) => onChange('invoice_number', e.target.value)}
              placeholder="e.g. 93, INV-93, 2026/93"
              required
            />
          </div>
          {errors.invoice_number && <p className="form-error">{errors.invoice_number}</p>}
        </div>

        <div className="invnew-field">
          <label className="invnew-label" htmlFor="invoice_date">
            Invoice Date<span className="required">*</span>
          </label>
          <div className="invnew-input-wrap">
            <span className="invnew-input-icon" aria-hidden="true">
              <Calendar size={16} />
            </span>
            <input
              id="invoice_date"
              name="invoice_date"
              type="date"
              className={`invnew-input invnew-date-input${errors.invoice_date ? ' error' : ''}`}
              value={data.invoice_date}
              onChange={(e) => onChange('invoice_date', e.target.value)}
              required
            />
          </div>
          {errors.invoice_date && <p className="form-error">{errors.invoice_date}</p>}
        </div>

        <div className="invnew-field invnew-field--full">
          <label className="invnew-label">
            Transaction Type<span className="required">*</span>
          </label>
          <div className="invnew-tx-pills">
            {['CASH', 'CREDIT'].map((type) => {
              const isSelected = data.transaction_type === type;
              return (
                <label
                  key={type}
                  className={`invnew-tx-pill${isSelected ? ' is-selected' : ''}`}
                >
                  <input
                    type="radio"
                    name="transaction_type"
                    value={type}
                    checked={isSelected}
                    onChange={() => onChange('transaction_type', type)}
                    className="invnew-tx-radio"
                  />
                  <span>{type.charAt(0) + type.slice(1).toLowerCase()}</span>
                </label>
              );
            })}
          </div>
          {errors.transaction_type && <p className="form-error">{errors.transaction_type}</p>}
        </div>
      </div>
    </div>
  );
}
