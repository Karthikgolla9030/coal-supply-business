import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  BarChart2,
  ChevronDown,
  ChevronUp,
  DollarSign,
  Info,
  Layers,
  Percent,
  Receipt,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { getBusinessDashboard } from '../api/dashboard';
import { downloadBusinessReport } from '../api/reports';
import {
  buildPeriodParams,
  formatInrCurrency,
  formatPeriodSubtitle,
} from '../components/reports/reportDates';
import {
  ReportEmptyState,
  ReportExportActions,
  ReportFilters,
  ReportPageHeader,
  ReportSummary,
} from '../components/reports/ReportShared';
import './ProfitLoss.css';

export default function ProfitLoss() {
  const navigate = useNavigate();

  const [dateRange, setDateRange] = useState('This Month');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState(null);
  const [showExplanation, setShowExplanation] = useState(false);

  useEffect(() => {
    const params = buildPeriodParams(dateRange, customStart, customEnd);
    if (params === null) return undefined;

    let cancelled = false;

    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          setLoading(true);
          setError(null);
        }
        return getBusinessDashboard(params);
      })
      .then((res) => {
        if (!cancelled) setData(res.data);
      })
      .catch(() => {
        if (!cancelled) setError('Unable to load profit & loss summary. Please try again.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [dateRange, customStart, customEnd]);

  const handleDownloadPdf = async () => {
    if (downloading) return;
    setDownloading(true);
    setError(null);

    try {
      const dateParams = buildPeriodParams(dateRange, customStart, customEnd) || {};
      const res = await downloadBusinessReport({
        type: 'Profit & Loss',
        format: 'pdf',
        ...dateParams,
      });

      const contentDisposition = res.headers?.['content-disposition'];
      let filename = 'Profit_Loss.pdf';
      if (contentDisposition) {
        const match = contentDisposition.match(/filename="(.+)"/);
        if (match && match.length === 2) {
          filename = match[1];
        }
      }

      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch {
      setError('Failed to download Profit & Loss PDF. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const salesValue = data ? Number(data.financials?.sales_value || 0) : 0;
  const soldQty = data ? Number(data.quantities?.sold || 0) : 0;
  const avgPurchaseRate = data ? Number(data.rates?.avg_purchase_rate || 0) : 0;

  const hasNoSales = !loading && data && salesValue === 0 && soldQty === 0;
  const missingPurchaseData = !loading && data && salesValue > 0 && avgPurchaseRate === 0;

  const netProfit = data ? Number(data.financials?.net_profit || 0) : 0;
  const isLoss = netProfit < 0;
  const expenseEntries = Object.entries(data?.summaries?.expense_breakdown || {});

  const periodSubtitle = formatPeriodSubtitle(dateRange, customStart, customEnd);

  const summaryMetrics = useMemo(() => {
    if (!data) return [];
    const grossProfit = Number(data.financials?.gross_profit || 0);
    return [
      {
        label: 'Sales Revenue',
        value: formatInrCurrency(data.financials?.sales_value),
        icon: TrendingUp,
        accent: 'teal',
      },
      {
        label: 'Coal Cost',
        value: missingPurchaseData
          ? 'Data Unavailable'
          : formatInrCurrency(data.financials?.estimated_cogs),
        icon: ShoppingCart,
        accent: 'amber',
        valueTone: missingPurchaseData ? 'amber' : 'default',
      },
      {
        label: 'Other Expenses',
        value: formatInrCurrency(data.financials?.operating_expenses),
        icon: Receipt,
        accent: 'red',
      },
      {
        label: isLoss ? 'Estimated Loss' : 'Estimated Profit',
        value: missingPurchaseData
          ? 'Data Unavailable'
          : isLoss
            ? `- ${formatInrCurrency(Math.abs(netProfit))}`
            : formatInrCurrency(netProfit),
        icon: isLoss ? TrendingDown : DollarSign,
        accent: isLoss ? 'red' : 'teal',
        valueTone: missingPurchaseData ? 'amber' : isLoss ? 'red' : 'teal',
      },
      {
        label: 'Gross Profit',
        value: missingPurchaseData
          ? 'Data Unavailable'
          : formatInrCurrency(grossProfit),
        icon: Layers,
        accent: 'blue',
        valueTone: missingPurchaseData ? 'amber' : 'default',
      },
      {
        label: 'Profit Margin',
        value: missingPurchaseData ? '—' : `${data.financials?.net_margin ?? 0}%`,
        icon: Percent,
        accent: 'purple',
      },
    ];
  }, [data, missingPurchaseData, isLoss, netProfit]);

  return (
    <div className="rpt-page">
      <ReportPageHeader
        title="Profit & Loss"
        periodText={periodSubtitle}
        icon={TrendingUp}
        onBack={() => navigate('/reports')}
      />

      <ReportFilters
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        customStart={customStart}
        onCustomStartChange={setCustomStart}
        customEnd={customEnd}
        onCustomEndChange={setCustomEnd}
      />

      <ReportExportActions
        onExportPdf={handleDownloadPdf}
        onPrint={handlePrint}
        disablePdf={!data}
        disablePrint={!data}
        exportingPdf={downloading}
      />

      {error && (
        <div className="alert alert-error no-print" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {loading && !data ? (
        <div className="rpt-loading no-print">
          <div className="spinner" />
          <span>Loading Profit & Loss…</span>
        </div>
      ) : data && (
        <>
          <ReportSummary metrics={summaryMetrics} />

          {hasNoSales ? (
            <ReportEmptyState />
          ) : (
            <div className="pl-content">
              <div className="pl-details-grid">
                <div className="pl-card">
                  <div className="pl-card-head">
                    <TrendingUp size={17} color="#3dd1b4" />
                    <span className="pl-card-label">Profit Calculation</span>
                  </div>

                  {missingPurchaseData ? (
                    <div className="alert alert-warning">
                      <div>
                        <div style={{ fontWeight: 600, marginBottom: '0.25rem' }}>ESTIMATED COAL COST</div>
                        <div>Purchase cost information is not available for all sold coal.</div>
                        <div style={{ marginTop: '0.75rem', fontWeight: 600 }}>Profit estimate unavailable</div>
                      </div>
                    </div>
                  ) : (
                    <div className="pl-flow-list">
                      <div className="pl-flow-row">
                        <span>Revenue from Sales</span>
                        <span className="pl-flow-val">{formatInrCurrency(data.financials.sales_value)}</span>
                      </div>

                      <div className="pl-flow-row">
                        <span>Estimated Coal Cost</span>
                        <span className="pl-flow-val">− {formatInrCurrency(data.financials.estimated_cogs)}</span>
                      </div>

                      <div className="pl-flow-row pl-flow-row--divider">
                        <span>Gross Profit</span>
                        <span className="pl-flow-val">{formatInrCurrency(data.financials.gross_profit)}</span>
                      </div>

                      <div className="pl-flow-row">
                        <span>Operating Expenses</span>
                        <span className="pl-flow-val">− {formatInrCurrency(data.financials.operating_expenses)}</span>
                      </div>

                      <div className="pl-flow-row pl-flow-row--net">
                        <span className={isLoss ? 'pl-card-label--danger' : 'pl-card-label--teal'}>
                          {isLoss ? 'ESTIMATED LOSS' : 'NET PROFIT'}
                        </span>
                        <span className={isLoss ? 'pl-metric-value--loss' : 'pl-metric-value--profit'}>
                          {isLoss ? `- ${formatInrCurrency(Math.abs(netProfit))}` : formatInrCurrency(netProfit)}
                        </span>
                      </div>

                      <div className="pl-margin-pill">
                        <span className="pl-margin-label">PROFIT MARGIN</span>
                        <span className="pl-margin-value">{data.financials.net_margin}%</span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="pl-details-col">
                  <div className="pl-card">
                    <div className="pl-card-head">
                      <Info size={17} color="#3dd1b4" />
                      <span className="pl-card-label">Period at a Glance</span>
                    </div>
                    <div className="pl-glance-list">
                      <div>
                        You sold <strong>{soldQty.toLocaleString('en-IN')} MT</strong> of coal.
                      </div>
                      <div>
                        Sales brought in <strong>{formatInrCurrency(data.financials.sales_value)}</strong>.
                      </div>
                      {!missingPurchaseData && (
                        <div>
                          The estimated coal cost was{' '}
                          <strong>{formatInrCurrency(data.financials.estimated_cogs)}</strong>.
                        </div>
                      )}
                      <div>
                        You spent <strong>{formatInrCurrency(data.financials.operating_expenses)}</strong> on
                        business expenses.
                      </div>
                      {!missingPurchaseData && (
                        <div
                          style={{ marginTop: 4, fontWeight: 600 }}
                          className={isLoss ? 'pl-metric-value--loss' : 'pl-metric-value--profit'}
                        >
                          You {isLoss ? 'made an estimated loss of' : 'earned an estimated profit of'}{' '}
                          {formatInrCurrency(Math.abs(netProfit))}.
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pl-card">
                    <div className="pl-card-head">
                      <DollarSign size={17} color="#eab958" />
                      <span className="pl-card-label">Expense Breakdown</span>
                    </div>

                    {expenseEntries.length === 0 ? (
                      <div className="pl-metric-sub">
                        No business expenses recorded for this period.
                      </div>
                    ) : (
                      <div className="pl-flow-list">
                        {expenseEntries.map(([category, amount]) => (
                          <div key={category} className="pl-flow-row">
                            <span>{category}</span>
                            <span className="pl-flow-val">{formatInrCurrency(amount)}</span>
                          </div>
                        ))}
                        <div className="pl-flow-row pl-flow-row--divider">
                          <span>Total</span>
                          <span className="pl-flow-val">
                            {formatInrCurrency(data.financials.operating_expenses)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pl-card">
                    <div className="pl-card-head">
                      <BarChart2 size={17} color="#3dd1b4" />
                      <span className="pl-card-label">Coal Movement</span>
                    </div>
                    <div className="pl-flow-list">
                      <div className="pl-flow-row">
                        <span>Purchased</span>
                        <span className="pl-flow-val">
                          {Number(data.quantities.purchased).toLocaleString('en-IN')} MT
                        </span>
                      </div>
                      <div className="pl-flow-row">
                        <span>Sold</span>
                        <span className="pl-flow-val">{soldQty.toLocaleString('en-IN')} MT</span>
                      </div>
                      <div className="pl-flow-row pl-flow-row--divider">
                        <span>Current stock</span>
                        <span className="pl-card-label--teal" style={{ fontWeight: 700 }}>
                          {Number(data.quantities.current_stock).toLocaleString('en-IN')} MT
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {!missingPurchaseData && (
                <div className="pl-card pl-card--accordion">
                  <button
                    type="button"
                    className="pl-accordion-btn"
                    onClick={() => setShowExplanation((prev) => !prev)}
                    aria-expanded={showExplanation}
                  >
                    <span className="pl-accordion-title">
                      <Info size={17} />
                      <span>How was this calculated?</span>
                    </span>
                    {showExplanation ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </button>

                  {showExplanation && (
                    <div className="pl-accordion-body">
                      <div className="pl-flow-list">
                        <div className="pl-flow-row">
                          <span>Sales</span>
                          <span className="pl-flow-val">{formatInrCurrency(data.financials.sales_value)}</span>
                        </div>
                        <div className="pl-flow-row">
                          <span>Estimated coal cost</span>
                          <span className="pl-flow-val">{formatInrCurrency(data.financials.estimated_cogs)}</span>
                        </div>
                        <div className="pl-flow-row pl-flow-row--divider">
                          <span>Profit before expenses</span>
                          <span className="pl-flow-val">{formatInrCurrency(data.financials.gross_profit)}</span>
                        </div>
                        <div className="pl-flow-row">
                          <span>Business expenses</span>
                          <span className="pl-flow-val">{formatInrCurrency(data.financials.operating_expenses)}</span>
                        </div>
                        <div className="pl-flow-row pl-flow-row--net">
                          <span>Estimated profit</span>
                          <span className={isLoss ? 'pl-metric-value--loss' : 'pl-metric-value--profit'}>
                            {isLoss ? `- ${formatInrCurrency(Math.abs(netProfit))}` : formatInrCurrency(netProfit)}
                          </span>
                        </div>
                      </div>

                      <div className="pl-accordion-note">
                        Coal cost is estimated from recorded purchase data and the costing method used
                        by the application. This is a business estimate, not a formal audited accounting
                        statement.
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
