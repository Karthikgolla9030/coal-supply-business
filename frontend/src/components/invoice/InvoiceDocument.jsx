import { useLayoutEffect, useRef, useState } from 'react';
import logoLeft from '../../assets/invoice-logo-left.jpg';
import logoRight from '../../assets/invoice-logo-right.jpg';
import './InvoiceDocument.css';

const SHEET_WIDTH = 740;

const getFinancialYear = (dateStr) => {
  if (!dateStr) return '';
  const parts = String(dateStr).split('-');
  if (parts.length < 2) return '';
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10);
  if (Number.isNaN(year) || Number.isNaN(month)) return '';
  if (month >= 4) {
    return `${year}-${String(year + 1).slice(2)}`;
  }
  return `${year - 1}-${String(year).slice(2)}`;
};

const getDeliveryDistrict = (address, state) => {
  if (!address) return '';
  const parts = String(address)
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length > 1) {
    if (state && parts[parts.length - 1].toLowerCase().includes(state.toLowerCase())) {
      return parts[parts.length - 2];
    }
    return parts[parts.length - 1];
  }
  return address;
};

const formatDateDMY = (dateStr) => {
  if (!dateStr) return '';
  const parts = String(dateStr).split('-');
  if (parts.length === 3) {
    return `${parts[2].slice(0, 2)}/${parts[1]}/${parts[0]}`;
  }
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

const toTitleCase = (str) => {
  if (!str) return '';
  return String(str).replace(/\b\w+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
};

const formatTcsRate = (rate) => {
  const num = parseFloat(rate);
  if (Number.isNaN(num)) return '0';
  return Number(num.toFixed(2)).toString();
};

function RadioDot({ filled }) {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 16 16"
      style={{ display: 'inline-block', verticalAlign: '-1px', marginRight: '4px' }}
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="6.5" fill="none" stroke="#000" strokeWidth="1.4" />
      {filled && <circle cx="8" cy="8" r="3.4" fill="#000" />}
    </svg>
  );
}

export default function InvoiceDocument({ invoice, copyType = 'ORIGINAL' }) {
  const stageRef = useRef(null);
  const sheetRef = useRef(null);
  const [scale, setScale] = useState(1);
  const [sheetHeight, setSheetHeight] = useState(null);

  useLayoutEffect(() => {
    const updateMetrics = () => {
      if (!stageRef.current || !sheetRef.current) return;
      const availableWidth = stageRef.current.clientWidth;
      const nextScale = Math.min(1, availableWidth / SHEET_WIDTH);
      setScale(nextScale);
      setSheetHeight(sheetRef.current.offsetHeight);
    };

    updateMetrics();
    const observer = new ResizeObserver(updateMetrics);
    if (stageRef.current) observer.observe(stageRef.current);
    if (sheetRef.current) observer.observe(sheetRef.current);
    window.addEventListener('resize', updateMetrics);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateMetrics);
    };
  }, [invoice]);

  if (!invoice) return null;

  const { business = {}, customer = {}, items = [] } = invoice;
  const financialYear = getFinancialYear(invoice.invoice_date);
  const deliveryDistrict = getDeliveryDistrict(customer?.address, customer?.state);

  const sgstAmt = parseFloat(invoice.sgst_amount) || 0;
  const cgstAmt = parseFloat(invoice.cgst_amount) || 0;
  const igstAmt = parseFloat(invoice.igst_amount) || 0;

  const scaledWidth = Math.round(SHEET_WIDTH * scale);
  const scaledHeight = sheetHeight ? Math.ceil(sheetHeight * scale) : undefined;

  return (
    <div className="invoice-pdf-stage" ref={stageRef}>
      <div
        className="invoice-pdf-scale-box"
        style={{
          width: `${scaledWidth}px`,
          height: scaledHeight ? `${scaledHeight}px` : 'auto',
        }}
      >
        <div
          ref={sheetRef}
          className="invoice-pdf-sheet"
          style={{
            transform: `scale(${scale})`,
          }}
        >
          {/* TABLE 1: Header with GSTIN, Cell No, Logos, and Business Details */}
          <table className="outer" style={{ borderTop: '2.1px solid #000', borderBottom: 'none' }}>
            <tbody>
              <tr>
                <td colSpan={2} style={{ padding: 0, borderBottom: 'none' }}>
                  <table className="top-strip-table">
                    <tbody>
                      <tr>
                        <td className="top-strip-cell" style={{ textAlign: 'left' }}>
                          GSTIN : {business?.gstin || ''}
                        </td>
                        <td className="top-strip-cell" style={{ textAlign: 'right' }}>
                          Cell No : {business?.phone || ''}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  <table className="banner-table">
                    <tbody>
                      <tr>
                        <td style={{ border: 'none', padding: '8px', lineHeight: 1.2 }}>
                          <table style={{ width: '100%', margin: 0, border: 'none' }}>
                            <tbody>
                              <tr>
                                <td className="banner-left">
                                  <img
                                    src={logoLeft}
                                    alt="Business Logo"
                                    style={{ height: '72px', width: 'auto', display: 'inline-block' }}
                                  />
                                </td>
                                <td className="banner-center">
                                  <div className="biz-title">
                                    {(business?.business_name || '').toUpperCase()}
                                  </div>
                                  {business?.address && (
                                    <div className="biz-subline">
                                      {business.address.toUpperCase()}
                                    </div>
                                  )}
                                  {(business?.state || business?.pincode) && (
                                    <div className="biz-subline">
                                      {business?.state ? business.state.toUpperCase() : ''}
                                      {business?.state && business?.pincode ? ' - ' : ''}
                                      {business?.pincode || ''}
                                    </div>
                                  )}
                                  <div className="biz-subline">DEALERS IN : COAL SUPPLIERS</div>
                                </td>
                                <td className="banner-right">
                                  <img
                                    src={logoRight}
                                    alt="Emblem"
                                    style={{ width: '66px', height: '90px', display: 'inline-block' }}
                                  />
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </td>
              </tr>
            </tbody>
          </table>

          {/* TABLE 2: Copy Type & Title */}
          <table className="outer">
            <tbody>
              <tr className="type-bar">
                <td style={{ width: '15%', borderRight: '1.4px solid #000' }}>
                  ({copyType})
                </td>
                <td style={{ width: '85%' }}>
                  TAX INVOICE : {(invoice.transaction_type || '').toUpperCase()}
                </td>
              </tr>
            </tbody>
          </table>

          {/* TABLE 2B: Bill To, Invoice Meta, and GST/Truck Row */}
          <table className="outer" style={{ borderTop: 'none', borderBottom: 'none' }}>
            <tbody>
              <tr>
                <td
                  className="billto-cell"
                  style={{ width: '58%', borderRight: '1.4px solid #000', borderTop: 'none' }}
                >
                  <span className="billto-label">BILL TO :</span>
                  <div className="billto-body">
                    {(customer?.name || '').toUpperCase()}
                    <br />
                    {customer?.address || ''}
                    <br />
                    {(customer?.state || '').toUpperCase()}
                    {customer?.state_code ? ` - ${customer.state_code}` : ''}
                  </div>
                </td>
                <td style={{ padding: 0, width: '42%', verticalAlign: 'top', borderTop: 'none' }}>
                  <table className="meta-table">
                    <tbody>
                      <tr>
                        <td className="meta-label" style={{ borderRight: '1.4px solid #000' }}>
                          DATE :
                        </td>
                        <td className="meta-value">{formatDateDMY(invoice.invoice_date)}</td>
                      </tr>
                      <tr>
                        <td className="meta-label" style={{ borderRight: '1.4px solid #000' }}>
                          INVOICE NO :
                        </td>
                        <td className="meta-value">
                          {invoice.invoice_number}
                          <br />
                          <span className="meta-sub">{financialYear}</span>
                        </td>
                      </tr>
                      <tr>
                        <td className="meta-label" style={{ borderRight: '1.4px solid #000' }}>
                          DELIVERED AT :
                        </td>
                        <td className="meta-value">
                          {deliveryDistrict.toUpperCase()}
                          <br />
                          <span className="meta-sub2">{(customer?.state || '').toUpperCase()}</span>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </td>
              </tr>
              <tr className="gst-truck">
                <td
                  style={{
                    width: '58%',
                    borderRight: '1.4px solid #000',
                    borderTop: '1.4px solid #000',
                    borderBottom: 'none',
                  }}
                >
                  {customer?.gst_registered && customer?.gstin ? (
                    <>
                      <span className="lbl">GSTin / Aadhar No:</span>
                      <span className="val">{customer.gstin}</span>
                    </>
                  ) : customer?.aadhaar_no ? (
                    <>
                      <span className="lbl">Aadhar No:</span>
                      <span className="val">{customer.aadhaar_no}</span>
                    </>
                  ) : (
                    <>
                      <span className="lbl">GSTin / Aadhar No:</span>
                      <span className="val">&nbsp;</span>
                    </>
                  )}
                </td>
                <td
                  style={{
                    width: '42%',
                    borderTop: '1.4px solid #000',
                    borderBottom: 'none',
                  }}
                >
                  <span className="lbl">TRUCK NO:</span>
                  <span className="val">{(invoice.vehicle_number || '').toUpperCase()}</span>
                </td>
              </tr>
            </tbody>
          </table>

          {/* TABLE 3: Items */}
          <table className="outer items" style={{ borderBottom: 'none' }}>
            <thead>
              <tr>
                <th className="col-sno">S.No</th>
                <th className="col-desc" style={{ textAlign: 'center' }}>
                  DESCRIPTION
                </th>
                <th className="col-hsn">HSN CODE</th>
                <th className="col-qty">QTY</th>
                <th className="col-rate">RATE</th>
                <th className="col-amt">AMOUNT</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, idx) => {
                const isLastThick = idx === items.length - 1 && items.length >= 3;
                const cellStyle = isLastThick ? { borderBottom: 'none' } : undefined;
                const unitUpper = (item.unit || '').toUpperCase();
                return (
                  <tr key={item.id || idx}>
                    <td className="col-sno" style={cellStyle}>
                      {idx + 1}
                    </td>
                    <td className="col-desc" style={cellStyle}>
                      {(item.product_name || '').toUpperCase()}
                    </td>
                    <td className="col-hsn" style={cellStyle}>
                      {item.hsn_code || '\u00A0'}
                    </td>
                    <td className="col-qty" style={cellStyle}>
                      {item.quantity}
                      <br />
                      <span style={{ fontSize: '10px', fontStyle: 'italic' }}>
                        {unitUpper}S
                      </span>
                    </td>
                    <td className="col-rate" style={cellStyle}>
                      {item.rate}
                      <br />
                      <span style={{ fontSize: '10px', fontStyle: 'italic' }}>
                        (Per {unitUpper}S)
                      </span>
                    </td>
                    <td className="col-amt" style={cellStyle}>
                      {item.amount}
                    </td>
                  </tr>
                );
              })}
              {items.length < 3 && (
                <tr>
                  <td colSpan={6} style={{ height: '15px', borderBottom: 'none' }}>
                    &nbsp;
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          {/* TABLE 4: State-type + Taxable Total */}
          <table className="outer" style={{ borderTop: 'none' }}>
            <tbody>
              <tr className="state-total">
                <td
                  className="state-cell"
                  style={{
                    width: '58%',
                    borderRight: '1.4px solid #000',
                    borderTop: '1.4px solid #000',
                    textAlign: 'left',
                  }}
                >
                  <RadioDot filled={igstAmt <= 0} />
                  In The State
                  <span style={{ display: 'inline-block', width: '20px' }} />
                  <RadioDot filled={igstAmt > 0} />
                  Out Of State
                </td>
                <td
                  className="total-label"
                  style={{
                    width: '20%',
                    borderRight: '1.4px solid #000',
                    borderTop: '1.4px solid #000',
                  }}
                >
                  TOTAL
                </td>
                <td className="total-value" style={{ width: '22%', borderTop: '1.4px solid #000' }}>
                  {invoice.taxable_amount}
                </td>
              </tr>
            </tbody>
          </table>

          {/* TABLE 5: Tax Breakdown */}
          <table className="outer tax-table" style={{ borderTop: 'none' }}>
            <thead>
              <tr>
                <th style={{ width: '6%', borderTop: 'none' }}>S.No</th>
                <th style={{ width: '30%', borderTop: 'none' }}>TAXES</th>
                <th style={{ width: '10%', borderTop: 'none' }}>%</th>
                <th style={{ width: '27%', borderTop: 'none' }}>TAXABLE / VALUE</th>
                <th style={{ width: '27%', borderTop: 'none' }}>AMOUNT</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>1</td>
                <td className="tax-name">SGST</td>
                <td>{sgstAmt > 0 ? invoice.sgst_rate : 0}</td>
                <td>{sgstAmt > 0 ? invoice.taxable_amount : 0}</td>
                <td>{sgstAmt > 0 ? invoice.sgst_amount : 0}</td>
              </tr>
              <tr>
                <td>2</td>
                <td className="tax-name">CGST</td>
                <td>{cgstAmt > 0 ? invoice.cgst_rate : 0}</td>
                <td>{cgstAmt > 0 ? invoice.taxable_amount : 0}</td>
                <td>{cgstAmt > 0 ? invoice.cgst_amount : 0}</td>
              </tr>
              <tr>
                <td>3</td>
                <td className="tax-name">IGST</td>
                <td>{igstAmt > 0 ? invoice.igst_rate : 0}</td>
                <td>{igstAmt > 0 ? invoice.taxable_amount : 0}</td>
                <td>{igstAmt > 0 ? invoice.igst_amount : 0}</td>
              </tr>
              <tr>
                <td>4</td>
                <td className="tax-name">GST Compensation Cess</td>
                <td>&nbsp;</td>
                <td>PER TON</td>
                <td>0.00</td>
              </tr>
            </tbody>
          </table>

          {/* TABLE 6: TCS + Words + Total After Tax */}
          <table className="outer" style={{ borderTop: 'none', borderBottom: 'none' }}>
            <tbody>
              <tr className="tcs-row">
                <td
                  style={{
                    width: '65%',
                    textAlign: 'left',
                    borderRight: '1.4px solid #000',
                    borderTop: 'none',
                    borderBottom: '1.4px solid #000',
                  }}
                >
                  <div className="tcs-inner">TCS {formatTcsRate(invoice.tcs_rate)}%</div>
                </td>
                <td
                  style={{
                    width: '35%',
                    borderTop: 'none',
                    borderBottom: '1.4px solid #000',
                    textAlign: 'center',
                  }}
                >
                  <div className="tcs-inner">{invoice.tcs_amount || '0.00'}</div>
                </td>
              </tr>
              <tr>
                <td
                  style={{
                    width: '65%',
                    borderRight: '1.4px solid #000',
                    borderTop: 'none',
                    borderBottom: 'none',
                    padding: '6px 8px',
                    verticalAlign: 'top',
                    textAlign: 'left',
                  }}
                >
                  <div className="words-label">Rupees In Words :</div>
                  <div className="words-value">{toTitleCase(invoice.amount_in_words)}</div>
                </td>
                <td
                  className="total-after-cell"
                  style={{
                    width: '35%',
                    borderTop: 'none',
                    borderBottom: 'none',
                    padding: '6px 8px',
                  }}
                >
                  <div className="total-after-label">TOTAL AFTER TAX</div>
                  <div className="total-after-value">{invoice.total_amount}</div>
                </td>
              </tr>
            </tbody>
          </table>

          {/* TABLE 7: Bank + Transporter */}
          <table className="outer" style={{ borderTop: 'none' }}>
            <tbody>
              <tr>
                <td
                  className="bank-cell"
                  style={{
                    width: '58%',
                    borderRight: '1.4px solid #000',
                    borderTop: '1.4px solid #000',
                    textAlign: 'left',
                  }}
                >
                  <div className="bank-row">
                    <span className="bank-label">BANK</span> :{' '}
                    <span className="bank-value">{(business?.bank_name || '').toUpperCase()}</span>
                  </div>
                  <div className="bank-row">
                    <span className="bank-label">BRANCH</span> :{' '}
                    <span className="bank-value">
                      {(business?.bank_branch || '').toUpperCase()}
                    </span>
                  </div>
                  <div className="bank-row">
                    <span className="bank-label">A/C No</span> :{' '}
                    <span className="bank-value">{business?.bank_account_number || ''}</span>
                  </div>
                  <div className="bank-row">
                    <span className="bank-label">IFSC Code</span> :{' '}
                    <span className="bank-value">{(business?.bank_ifsc || '').toUpperCase()}</span>
                  </div>
                </td>
                <td
                  className="transporter-cell"
                  style={{ width: '42%', borderTop: '1.4px solid #000', textAlign: 'left' }}
                >
                  <div className="transporter-label">TRANSPORTER :</div>
                  <div className="transporter-value">
                    {(invoice.transport_name || '').toUpperCase()}
                  </div>
                </td>
              </tr>
            </tbody>
          </table>

          {/* TABLE 8: Signature */}
          <table className="outer" style={{ borderTop: 'none', borderBottom: '2.1px solid #000' }}>
            <tbody>
              <tr>
                <td style={{ border: 'none' }}>
                  <div className="signature-block">
                    For {(business?.business_name || '').toUpperCase()}
                    <br />
                    <div className="sig-line">Signature</div>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
