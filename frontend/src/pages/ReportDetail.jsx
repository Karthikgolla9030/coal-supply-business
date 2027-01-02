import { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Calculator,
  Calendar,
  Layers,
  Percent,
  Receipt,
  ShoppingCart,
  Tag,
  TrendingUp,
  Truck,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { getBusinessReport, downloadBusinessReport } from '../api/reports';
import { getCustomers } from '../api/customers';
import { getSuppliers } from '../api/suppliers';
import { getStockSummary } from '../api/stock';
import { getExpenseSummary } from '../api/expenses';
import { ledgerApi } from '../api/ledger';
import {
  buildPeriodParams,
  formatInrCurrency,
  formatPeriodSubtitle,
} from '../components/reports/reportDates';
import {
  ReportExportActions,
  ReportFilters,
  ReportPageHeader,
  ReportRecords,
  ReportSummary,
} from '../components/reports/ReportShared';

const REPORT_TYPES = {
  purchase: {
    title: 'Purchase Report',
    icon: ShoppingCart,
  },
  sales: {
    title: 'Sales Report',
    icon: Tag,
  },
  stock: {
    title: 'Stock Report',
    icon: Box,
  },
  expense: {
    title: 'Expense Report',
    icon: Receipt,
  },
  customer: {
    title: 'Customer Report',
    icon: Users,
  },
  supplier: {
    title: 'Supplier Report',
    icon: Truck,
  },
};

const COUNT_FIELDS = new Set([
  'NUMBER OF SALES',
  'NUMBER OF PURCHASES',
]);

const TONNAGE_FIELDS = new Set([
  'Tons',
  'TOTAL TONS',
]);

const CURRENCY_FIELDS = new Set([
  'Rate',
  'Purchase Value',
  'Sale Value',
  'GST',
  'Total',
  'Amount',
  'TOTAL SALES',
  'TOTAL PURCHASES',
  'AVERAGE RATE',
]);

const COLUMN_LABELS = {
  CUSTOMER: 'Customer',
  SUPPLIER: 'Supplier',
  'TOTAL SALES': 'Total Sales',
  'TOTAL PURCHASES': 'Total Purchases',
  'TOTAL TONS': 'Total Tons',
  'AVERAGE RATE': 'Average Rate',
  'NUMBER OF SALES': 'No. of Sales',
  'NUMBER OF PURCHASES': 'No. of Purchases',
};

const formatSummaryMetricValue = (rawVal, fallback = '₹0') => {
  if (rawVal === undefined || rawVal === null || rawVal === '') return fallback;
  if (typeof rawVal === 'number') return formatInrCurrency(rawVal);
  if (typeof rawVal === 'string' && /^[0-9.]+$/.test(rawVal)) {
    return formatInrCurrency(rawVal);
  }
  return String(rawVal);
};

const normalizeList = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.results)) return payload.results;
  return [];
};

const toNumber = (val) => {
  const num = Number(val);
  return Number.isFinite(num) ? num : 0;
};

export default function ReportDetail() {
  const { type } = useParams();
  return <ReportDetailView key={type} type={type} />;
}

function ReportDetailView({ type }) {
  const navigate = useNavigate();
  const reportConfig = REPORT_TYPES[type];
  const reportTitle = reportConfig?.title;

  const [dateRange, setDateRange] = useState('This Month');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [partyId, setPartyId] = useState('');
  const [movementType, setMovementType] = useState('');
  const [expenseCategory, setExpenseCategory] = useState('');
  const [search, setSearch] = useState('');
  const [sortCol, setSortCol] = useState(null);
  const [sortDesc, setSortDesc] = useState(false);

  const [data, setData] = useState(null);
  const [parties, setParties] = useState([]);
  const [extraData, setExtraData] = useState({});
  const [loading, setLoading] = useState(true);
  const [exportingFormat, setExportingFormat] = useState(null);
  const [error, setError] = useState(null);

  // Fetch customer / supplier directory or secondary summary metrics
  useEffect(() => {
    let cancelled = false;

    if (type === 'purchase' || type === 'supplier') {
      getSuppliers({ no_page: true })
        .then((res) => {
          if (!cancelled) setParties(normalizeList(res.data));
        })
        .catch(() => {
          if (!cancelled) setParties([]);
        });
    } else if (type === 'sales' || type === 'customer') {
      getCustomers({ no_page: true })
        .then((res) => {
          if (!cancelled) setParties(normalizeList(res.data));
        })
        .catch(() => {
          if (!cancelled) setParties([]);
        });
    }

    if (type === 'stock') {
      getStockSummary()
        .then((res) => {
          if (!cancelled) setExtraData({ stockSummary: res.data });
        })
        .catch(() => {
          if (!cancelled) setExtraData({});
        });
    } else if (type === 'expense') {
      getExpenseSummary()
        .then((res) => {
          if (!cancelled) setExtraData({ expenseSummary: res.data });
        })
        .catch(() => {
          if (!cancelled) setExtraData({});
        });
    } else if (type === 'supplier') {
      ledgerApi.getLedgerDashboard()
        .then((res) => {
          if (!cancelled) setExtraData({ ledgerDash: res.data });
        })
        .catch(() => {
          if (!cancelled) setExtraData({});
        });
    }

    return () => {
      cancelled = true;
    };
  }, [type]);

  const fetchReport = useCallback(() => {
    if (!reportTitle) return undefined;
    const dateParams = buildPeriodParams(dateRange, customStart, customEnd);
    if (dateParams === null) return undefined;

    let cancelled = false;
    const params = { type: reportTitle, ...dateParams };
    if (partyId && (type === 'purchase' || type === 'sales')) {
      params.party_id = partyId;
    }

    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          setLoading(true);
          setError(null);
        }
        return getBusinessReport(params);
      })
      .then((res) => {
        if (!cancelled) {
          setData(res.data);
          setSortCol(null);
          setSortDesc(false);
        }
      })
      .catch(() => {
        if (!cancelled) setError('Unable to load report. Please try again.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reportTitle, type, dateRange, customStart, customEnd, partyId]);

  useEffect(() => {
    return fetchReport();
  }, [fetchReport]);

  const handleExport = async (format) => {
    if (!reportTitle || exportingFormat) return;
    setExportingFormat(format);
    setError(null);

    try {
      const dateParams = buildPeriodParams(dateRange, customStart, customEnd) || {};
      const params = { type: reportTitle, format, ...dateParams };
      if (partyId && (type === 'purchase' || type === 'sales')) {
        params.party_id = partyId;
      }

      const res = await downloadBusinessReport(params);
      const contentDisposition = res.headers?.['content-disposition'];
      let filename = `${reportTitle.replace(/\s+/g, '_')}.${format}`;
      if (contentDisposition) {
        const match = contentDisposition.match(/filename="(.+)"/);
        if (match && match.length === 2) filename = match[1];
      }

      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch {
      setError(`Failed to export ${format.toUpperCase()} report. Please try again.`);
    } finally {
      setExportingFormat(null);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleSort = (key) => {
    if (sortCol === key) {
      setSortDesc((prev) => !prev);
    } else {
      setSortCol(key);
      setSortDesc(false);
    }
  };

  const selectedPartyObj = useMemo(
    () => parties.find((p) => String(p.id) === String(partyId)) || null,
    [parties, partyId]
  );

  const secondaryFilter = useMemo(() => {
    if (type === 'purchase' || type === 'supplier') {
      return {
        id: 'rpt-party-filter',
        ariaLabel: 'Select supplier',
        value: partyId,
        onChange: setPartyId,
        options: [
          { value: '', label: 'All Suppliers' },
          ...parties.map((p) => ({ value: String(p.id), label: p.name })),
        ],
      };
    }

    if (type === 'sales' || type === 'customer') {
      return {
        id: 'rpt-party-filter',
        ariaLabel: 'Select customer',
        value: partyId,
        onChange: setPartyId,
        options: [
          { value: '', label: 'All Customers' },
          ...parties.map((p) => ({ value: String(p.id), label: p.name })),
        ],
      };
    }

    if (type === 'stock') {
      return {
        id: 'rpt-movement-filter',
        ariaLabel: 'Select movement type',
        value: movementType,
        onChange: setMovementType,
        options: [
          { value: '', label: 'All Movements' },
          { value: 'Purchase', label: 'Purchases Only' },
          { value: 'Sale', label: 'Sales Only' },
        ],
      };
    }

    if (type === 'expense') {
      const breakdownCats = Object.keys(extraData.expenseSummary?.category_breakdown || {});
      const rowCats = (data?.rows || []).map((r) => r.Category).filter(Boolean);
      const uniqueCats = Array.from(new Set([...breakdownCats, ...rowCats]));
      return {
        id: 'rpt-category-filter',
        ariaLabel: 'Select expense category',
        value: expenseCategory,
        onChange: setExpenseCategory,
        options: [
          { value: '', label: 'All Categories' },
          ...uniqueCats.map((cat) => ({ value: cat, label: cat })),
        ],
      };
    }

    return null;
  }, [type, partyId, parties, movementType, expenseCategory, extraData.expenseSummary, data]);

  const baseRows = useMemo(() => {
    const rawRows = data?.rows || [];
    if (type === 'stock' && movementType) {
      return rawRows.filter((row) => row.Type === movementType);
    }
    if (type === 'expense' && expenseCategory) {
      return rawRows.filter((row) => row.Category === expenseCategory);
    }
    if (type === 'customer' && selectedPartyObj) {
      return rawRows.filter((row) => row.CUSTOMER === selectedPartyObj.name);
    }
    if (type === 'supplier' && selectedPartyObj) {
      return rawRows.filter((row) => row.SUPPLIER === selectedPartyObj.name);
    }
    return rawRows;
  }, [data, type, movementType, expenseCategory, selectedPartyObj]);

  const processedRows = useMemo(() => {
    let filtered = baseRows;
    if (search) {
      const lower = search.toLowerCase();
      filtered = filtered.filter((row) =>
        Object.entries(row)
          .filter(([k]) => !k.startsWith('_'))
          .some(([, val]) => String(val).toLowerCase().includes(lower))
      );
    }

    if (sortCol) {
      filtered = [...filtered].sort((a, b) => {
        let valA = a[sortCol];
        let valB = b[sortCol];

        const strA = String(valA ?? '');
        const strB = String(valB ?? '');
        const isIsoDate = /^\d{4}-\d{2}-\d{2}/.test(strA) && /^\d{4}-\d{2}-\d{2}/.test(strB);

        if (!isIsoDate) {
          const numA = parseFloat(strA.replace(/[^0-9.-]+/g, ''));
          const numB = parseFloat(strB.replace(/[^0-9.-]+/g, ''));
          if (!Number.isNaN(numA) && !Number.isNaN(numB) && strA.includes(String(numA))) {
            valA = numA;
            valB = numB;
          }
        }

        if (valA < valB) return sortDesc ? 1 : -1;
        if (valA > valB) return sortDesc ? -1 : 1;
        return 0;
      });
    }

    return filtered;
  }, [baseRows, search, sortCol, sortDesc]);

  const summaryMetrics = useMemo(() => {
    if (!data) return [];
    const s = data.summary || {};

    if (type === 'sales') {
      return [
        { label: 'Total Sales', value: String(s['Total Sales'] ?? 0), icon: Layers, accent: 'teal' },
        { label: 'Total Tons Sold', value: s['Total Tons Sold'] || '0.000 MT', icon: Truck, accent: 'blue' },
        { label: 'Total Sales Value', value: formatSummaryMetricValue(s['Total Sales Value']), icon: Tag, accent: 'amber' },
        { label: 'Total GST', value: formatSummaryMetricValue(s['Total GST']), icon: Percent, accent: 'purple' },
        { label: 'Total Including GST', value: formatSummaryMetricValue(s['Total Including GST']), icon: Calculator, accent: 'blue' },
        { label: 'Average Selling Rate', value: s['Average Selling Rate'] || '₹0.00', icon: TrendingUp, accent: 'teal' },
      ];
    }

    if (type === 'purchase') {
      return [
        { label: 'Total Purchases', value: String(s['Total Purchases'] ?? 0), icon: Layers, accent: 'teal' },
        { label: 'Total Tons Purchased', value: s['Total Tons Purchased'] || '0.000 MT', icon: Truck, accent: 'blue' },
        { label: 'Total Purchase Value', value: formatSummaryMetricValue(s['Total Purchase Value']), icon: ShoppingCart, accent: 'amber' },
        { label: 'Total GST', value: formatSummaryMetricValue(s['Total GST']), icon: Percent, accent: 'purple' },
        { label: 'Total Including GST', value: formatSummaryMetricValue(s['Total Including GST']), icon: Calculator, accent: 'blue' },
        { label: 'Average Purchase Rate', value: s['Average Purchase Rate'] || '₹0.00', icon: TrendingUp, accent: 'teal' },
      ];
    }

    if (type === 'stock') {
      const stockExtra = extraData.stockSummary;
      const metrics = [
        { label: 'Total Purchased', value: s['Total Purchased'] || '0.000 MT', icon: Layers, accent: 'teal' },
        { label: 'Total Sold', value: s['Total Sold'] || '0.000 MT', icon: Truck, accent: 'blue' },
        { label: 'Current Stock', value: s['Current Stock'] || '0.000 MT', icon: Box, accent: 'teal' },
      ];
      if (stockExtra) {
        metrics.push(
          { label: 'Purchase Value', value: formatInrCurrency(stockExtra.purchase_value), icon: ShoppingCart, accent: 'amber' },
          { label: 'Sales Value', value: formatInrCurrency(stockExtra.sales_value), icon: Tag, accent: 'blue' }
        );
      }
      return metrics;
    }

    if (type === 'expense') {
      const expExtra = extraData.expenseSummary;
      const catBreakdown = expExtra?.category_breakdown || {};
      const topCat = Object.keys(catBreakdown)[0] || (baseRows[0]?.Category || '—');
      const filteredTotal = expenseCategory
        ? baseRows.reduce((sum, r) => sum + toNumber(r.Amount), 0)
        : s['Total Expenses'];

      return [
        { label: 'Total Expenses', value: formatSummaryMetricValue(filteredTotal), icon: Receipt, accent: 'teal' },
        { label: 'This Month', value: formatInrCurrency(expExtra?.this_month ?? 0), icon: Calendar, accent: 'blue' },
        { label: 'Top Category', value: topCat, icon: Tag, accent: 'amber' },
        { label: 'Average Expense', value: formatSummaryMetricValue(s['Average Expense']), icon: Calculator, accent: 'purple' },
        { label: 'Largest Expense', value: formatSummaryMetricValue(s['Largest Expense']), icon: TrendingUp, accent: 'teal' },
      ];
    }

    if (type === 'customer') {
      const scopedParties = selectedPartyObj ? [selectedPartyObj] : parties;
      const activeCount = scopedParties.filter((p) => p.is_active !== false).length;
      const totalSalesVal = baseRows.reduce((sum, r) => sum + toNumber(r['TOTAL SALES']), 0);
      const totalTonsVal = baseRows.reduce((sum, r) => sum + toNumber(r['TOTAL TONS']), 0);
      const totalOrdersCount = baseRows.reduce((sum, r) => sum + toNumber(r['NUMBER OF SALES']), 0);
      const outstandingVal = scopedParties.reduce(
        (sum, p) => sum + toNumber(p.financial_summary?.outstanding),
        0
      );

      return [
        { label: 'Total Customers', value: String(scopedParties.length), icon: Users, accent: 'teal' },
        { label: 'Active Customers', value: String(activeCount), icon: UserCheck, accent: 'blue' },
        { label: 'Total Sales', value: formatInrCurrency(totalSalesVal), icon: Tag, accent: 'amber' },
        { label: 'Outstanding Amount', value: formatInrCurrency(outstandingVal), icon: Wallet, accent: 'purple' },
        { label: 'Total Tons Sold', value: `${totalTonsVal.toFixed(3)} MT`, icon: Truck, accent: 'blue' },
        { label: 'Total Orders', value: String(totalOrdersCount), icon: Layers, accent: 'teal' },
      ];
    }

    if (type === 'supplier') {
      const scopedParties = selectedPartyObj ? [selectedPartyObj] : parties;
      const activeCount = scopedParties.filter((p) => p.is_active !== false).length;
      const totalPurchaseVal = baseRows.reduce((sum, r) => sum + toNumber(r['TOTAL PURCHASES']), 0);
      const totalTonsVal = baseRows.reduce((sum, r) => sum + toNumber(r['TOTAL TONS']), 0);
      const totalOrdersCount = baseRows.reduce((sum, r) => sum + toNumber(r['NUMBER OF PURCHASES']), 0);

      const metrics = [
        { label: 'Total Suppliers', value: String(scopedParties.length), icon: Truck, accent: 'teal' },
        { label: 'Active Suppliers', value: String(activeCount), icon: UserCheck, accent: 'blue' },
        { label: 'Total Purchases', value: formatInrCurrency(totalPurchaseVal), icon: ShoppingCart, accent: 'amber' },
        { label: 'Total Tons Purchased', value: `${totalTonsVal.toFixed(3)} MT`, icon: Layers, accent: 'blue' },
        { label: 'Total Orders', value: String(totalOrdersCount), icon: Calculator, accent: 'teal' },
      ];
      if (!selectedPartyObj && extraData.ledgerDash) {
        metrics.splice(3, 0, {
          label: 'Outstanding Amount',
          value: formatInrCurrency(extraData.ledgerDash.to_pay ?? 0),
          icon: Wallet,
          accent: 'purple',
        });
      }
      return metrics;
    }

    return Object.entries(s).map(([key, val]) => ({
      label: key,
      value: formatSummaryMetricValue(val),
      icon: Layers,
      accent: 'teal',
    }));
  }, [data, type, extraData, parties, selectedPartyObj, baseRows, expenseCategory]);

  const tableColumns = useMemo(() => {
    const sampleRow = baseRows[0] || processedRows[0];
    if (!sampleRow) return [];
    return Object.keys(sampleRow)
      .filter((key) => !key.startsWith('_'))
      .map((key) => ({
        key,
        label: COLUMN_LABELS[key] || key,
        numeric: CURRENCY_FIELDS.has(key) || TONNAGE_FIELDS.has(key) || COUNT_FIELDS.has(key),
      }));
  }, [baseRows, processedRows]);

  const formatCell = useCallback((colKey, rawVal) => {
    if (COUNT_FIELDS.has(colKey)) {
      return { text: String(rawVal ?? 0), isNumeric: true };
    }
    if (TONNAGE_FIELDS.has(colKey)) {
      const num = Number(rawVal);
      return {
        text: Number.isFinite(num) ? `${num.toFixed(3)} MT` : String(rawVal ?? '—'),
        isNumeric: true,
      };
    }
    if (CURRENCY_FIELDS.has(colKey)) {
      return { text: formatInrCurrency(rawVal), isNumeric: true };
    }
    if (typeof rawVal === 'number') {
      return { text: String(rawVal), isNumeric: true };
    }
    return { text: String(rawVal ?? '—'), isNumeric: false };
  }, []);

  if (!reportTitle) {
    return (
      <div className="rpt-page">
        <ReportPageHeader
          title="Report Not Found"
          periodText="Invalid report selection"
          onBack={() => navigate('/reports')}
        />
      </div>
    );
  }

  const periodSubtitle = formatPeriodSubtitle(
    dateRange,
    customStart,
    customEnd,
    data?.period
  );

  return (
    <div className="rpt-page">
      <ReportPageHeader
        title={reportTitle}
        periodText={periodSubtitle}
        icon={reportConfig.icon}
        onBack={() => navigate('/reports')}
      />

      <ReportFilters
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        customStart={customStart}
        onCustomStartChange={setCustomStart}
        customEnd={customEnd}
        onCustomEndChange={setCustomEnd}
        secondaryFilter={secondaryFilter}
      />

      <ReportExportActions
        onExportPdf={() => handleExport('pdf')}
        onExportCsv={() => handleExport('csv')}
        onPrint={handlePrint}
        disablePdf={!data || baseRows.length === 0}
        disableCsv={!data || baseRows.length === 0}
        disablePrint={!data}
        exportingPdf={exportingFormat === 'pdf'}
        exportingCsv={exportingFormat === 'csv'}
      />

      {error && (
        <div className="alert alert-error no-print" role="alert">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="rpt-loading no-print">
          <div className="spinner" />
          <span>Loading {reportTitle}…</span>
        </div>
      ) : data && (
        <>
          <ReportSummary metrics={summaryMetrics} />

          <ReportRecords
            columns={tableColumns}
            rows={processedRows}
            search={search}
            onSearchChange={setSearch}
            sortCol={sortCol}
            sortDesc={sortDesc}
            onSort={handleSort}
            formatCell={formatCell}
            hasAnyRows={baseRows.length > 0}
          />
        </>
      )}
    </div>
  );
}
