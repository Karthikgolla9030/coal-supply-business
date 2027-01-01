import { Box, Hash, Layers, ChevronDown, IndianRupee, Plus, X, ShoppingBag } from 'lucide-react';

const UNIT_OPTIONS = ['MT', 'KG', 'TON', 'QTL', 'NOS'];

const EMPTY_ITEM = {
  product_name: '',
  hsn_code: '',
  quantity: '',
  unit: 'MT',
  rate: '',
};

/**
 * Format numeric item amount (without duplicate ₹ symbol since input has ₹ icon).
 */
function displayAmountValue(qty, rate) {
  const q = parseFloat(qty);
  const r = parseFloat(rate);
  if (!isNaN(q) && !isNaN(r) && q >= 0 && r >= 0) {
    return (q * r).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  return '0.00';
}

export default function InvoiceItemsSection({ items, errors, onChange, onAdd, onRemove }) {
  const getItemError = (index, field) => {
    if (Array.isArray(errors) && errors[index]) return errors[index][field];
    return null;
  };

  return (
    <div className="invnew-card">
      <div className="invnew-card-header">
        <span className="invnew-card-title-group">
          <span className="invnew-card-icon"><Box size={18} /></span>
          <span>Product Details</span>
        </span>
        <button
          type="button"
          className="invnew-add-outline-btn invnew-add-outline-btn--sm"
          id="add-item-btn"
          onClick={onAdd}
        >
          <Plus size={14} />
          <span>Add Item</span>
        </button>
      </div>

      {typeof errors === 'string' && (
        <div className="alert alert-error" style={{ marginBottom: '12px' }}>{errors}</div>
      )}

      <div className="invnew-items-list">
        {items.map((item, idx) => (
          <div key={idx} className="invnew-item-card">
            <div className="invnew-item-top">
              <span className="invnew-item-num">Item #{idx + 1}</span>
              {items.length > 1 && (
                <button
                  type="button"
                  id={`remove-item-${idx}`}
                  className="invnew-item-remove-btn"
                  onClick={() => onRemove(idx)}
                  title="Remove item"
                >
                  <X size={13} />
                  <span>Remove</span>
                </button>
              )}
            </div>

            <div className="invnew-item-row-main">
              <div className="invnew-field invnew-field--product">
                <label className="invnew-label" htmlFor={`item_${idx}_product`}>
                  Product Name<span className="required">*</span>
                </label>
                <div className="invnew-input-wrap">
                  <span className="invnew-input-icon" aria-hidden="true">
                    <Box size={15} />
                  </span>
                  <input
                    id={`item_${idx}_product`}
                    type="text"
                    className={`invnew-input${getItemError(idx, 'product_name') ? ' error' : ''}`}
                    placeholder="e.g. Coal"
                    value={item.product_name}
                    onChange={(e) => onChange(idx, 'product_name', e.target.value)}
                  />
                </div>
                {getItemError(idx, 'product_name') && (
                  <p className="form-error">{getItemError(idx, 'product_name')}</p>
                )}
              </div>

              <div className="invnew-field">
                <label className="invnew-label" htmlFor={`item_${idx}_hsn`}>
                  HSN Code
                </label>
                <div className="invnew-input-wrap">
                  <span className="invnew-input-icon" aria-hidden="true">
                    <Hash size={15} />
                  </span>
                  <input
                    id={`item_${idx}_hsn`}
                    type="text"
                    className="invnew-input"
                    placeholder="2701"
                    value={item.hsn_code}
                    onChange={(e) => onChange(idx, 'hsn_code', e.target.value)}
                    maxLength={20}
                  />
                </div>
              </div>

              <div className="invnew-field">
                <label className="invnew-label" htmlFor={`item_${idx}_unit`}>
                  Unit
                </label>
                <div className="invnew-input-wrap">
                  <span className="invnew-input-icon" aria-hidden="true">
                    <Layers size={15} />
                  </span>
                  <select
                    id={`item_${idx}_unit`}
                    className="invnew-select"
                    value={item.unit}
                    onChange={(e) => onChange(idx, 'unit', e.target.value)}
                  >
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                  <span className="invnew-select-chevron" aria-hidden="true">
                    <ChevronDown size={15} />
                  </span>
                </div>
              </div>
            </div>

            <div className="invnew-item-row-pricing">
              <div className="invnew-field">
                <label className="invnew-label" htmlFor={`item_${idx}_qty`}>
                  Quantity<span className="required">*</span>
                </label>
                <div className="invnew-input-wrap">
                  <span className="invnew-input-icon" aria-hidden="true">
                    <ShoppingBag size={15} />
                  </span>
                  <input
                    id={`item_${idx}_qty`}
                    type="number"
                    inputMode="decimal"
                    className={`invnew-input${getItemError(idx, 'quantity') ? ' error' : ''}`}
                    placeholder="0.00"
                    step="0.001"
                    min="0.001"
                    value={item.quantity}
                    onChange={(e) => onChange(idx, 'quantity', e.target.value)}
                    onWheel={(e) => e.target.blur()}
                  />
                </div>
                {getItemError(idx, 'quantity') && (
                  <p className="form-error">{getItemError(idx, 'quantity')}</p>
                )}
              </div>

              <div className="invnew-field">
                <label className="invnew-label" htmlFor={`item_${idx}_rate`}>
                  Rate (₹)<span className="required">*</span>
                </label>
                <div className="invnew-input-wrap">
                  <span className="invnew-input-icon" aria-hidden="true">
                    <IndianRupee size={15} />
                  </span>
                  <input
                    id={`item_${idx}_rate`}
                    type="number"
                    inputMode="decimal"
                    className={`invnew-input${getItemError(idx, 'rate') ? ' error' : ''}`}
                    placeholder="0.00"
                    step="0.01"
                    min="0"
                    value={item.rate}
                    onChange={(e) => onChange(idx, 'rate', e.target.value)}
                    onWheel={(e) => e.target.blur()}
                  />
                </div>
                {getItemError(idx, 'rate') && (
                  <p className="form-error">{getItemError(idx, 'rate')}</p>
                )}
              </div>

              <div className="invnew-field invnew-field--estimated">
                <label className="invnew-label">Estimated Amount</label>
                <div className="invnew-input-wrap">
                  <span className="invnew-input-icon" style={{ color: '#46dfc2' }} aria-hidden="true">
                    <IndianRupee size={15} />
                  </span>
                  <div className="invnew-est-box" id={`item_${idx}_est`}>
                    {displayAmountValue(item.quantity, item.rate)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export { EMPTY_ITEM };
