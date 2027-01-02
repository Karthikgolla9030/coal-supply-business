export const PERIOD_OPTIONS = [
  'All Time',
  'Today',
  'This Week',
  'This Month',
  'Last Month',
  'This Quarter',
  'This Year',
  'Custom Range',
];

export const toLocalIsoDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const buildPeriodParams = (dateRange, customStart, customEnd) => {
  const now = new Date();

  if (dateRange === 'Today') {
    const d = toLocalIsoDate(now);
    return { start_date: d, end_date: d };
  }
  if (dateRange === 'This Week') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    return { start_date: toLocalIsoDate(start), end_date: toLocalIsoDate(end) };
  }
  if (dateRange === 'This Month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return { start_date: toLocalIsoDate(start), end_date: toLocalIsoDate(end) };
  }
  if (dateRange === 'Last Month') {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return { start_date: toLocalIsoDate(start), end_date: toLocalIsoDate(end) };
  }
  if (dateRange === 'This Quarter') {
    const quarter = Math.floor(now.getMonth() / 3);
    const start = new Date(now.getFullYear(), quarter * 3, 1);
    const end = new Date(now.getFullYear(), quarter * 3 + 3, 0);
    return { start_date: toLocalIsoDate(start), end_date: toLocalIsoDate(end) };
  }
  if (dateRange === 'This Year') {
    const start = new Date(now.getFullYear(), 0, 1);
    const end = new Date(now.getFullYear(), 11, 31);
    return { start_date: toLocalIsoDate(start), end_date: toLocalIsoDate(end) };
  }
  if (dateRange === 'Custom Range') {
    if (!customStart || !customEnd) return null;
    return { start_date: customStart, end_date: customEnd };
  }
  return {};
};

const formatDisplayDate = (isoString) => {
  if (!isoString) return '';
  const parts = String(isoString).split('-');
  if (parts.length !== 3) return isoString;
  const parsed = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(parsed.getTime())) return isoString;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const formatPeriodSubtitle = (dateRange, customStart, customEnd, backendPeriod) => {
  if (backendPeriod && backendPeriod !== 'All Time' && backendPeriod.includes(' to ')) {
    const [start, end] = backendPeriod.split(' to ');
    return `Period: ${formatDisplayDate(start)} – ${formatDisplayDate(end)}`;
  }
  const params = buildPeriodParams(dateRange, customStart, customEnd);
  if (params && params.start_date && params.end_date) {
    return `Period: ${formatDisplayDate(params.start_date)} – ${formatDisplayDate(params.end_date)}`;
  }
  if (dateRange === 'Custom Range') {
    return 'Period: Select start and end dates';
  }
  return `Period: ${backendPeriod || dateRange}`;
};

export const formatInrCurrency = (amount) => {
  const num = Number(amount || 0);
  const showDecimals = !Number.isInteger(num);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(num);
};
