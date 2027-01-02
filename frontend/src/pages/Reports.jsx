import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart2,
  Box,
  Receipt,
  ShoppingCart,
  Tag,
  TrendingUp,
  Truck,
  Users,
} from 'lucide-react';
import './Reports.css';

// Complete registry of every report route available in the application.
const REPORT_ITEMS = [
  {
    key: 'purchase',
    title: 'Purchase Report',
    path: '/reports/purchase',
    icon: ShoppingCart,
    accent: 'teal',
  },
  {
    key: 'sales',
    title: 'Sales Report',
    path: '/reports/sales',
    icon: Tag,
    accent: 'blue',
  },
  {
    key: 'stock',
    title: 'Stock Report',
    path: '/reports/stock',
    icon: Box,
    accent: 'teal',
  },
  {
    key: 'expense',
    title: 'Expense Report',
    path: '/reports/expense',
    icon: Receipt,
    accent: 'blue',
  },
  {
    key: 'customer',
    title: 'Customer Report',
    path: '/reports/customer',
    icon: Users,
    accent: 'teal',
  },
  {
    key: 'supplier',
    title: 'Supplier Report',
    path: '/reports/supplier',
    icon: Truck,
    accent: 'blue',
  },
  {
    key: 'profit-loss',
    title: 'Profit & Loss',
    path: '/profit-loss',
    icon: TrendingUp,
    accent: 'teal',
  },
];

function ReportWave({ id, accent }) {
  const strokeColor = accent === 'blue' ? '#3B82F6' : '#26C2A3';
  return (
    <svg className="rep-card-wave" viewBox="0 0 220 56" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={strokeColor} stopOpacity="0.22" />
          <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M10,56 C55,54 88,43 125,27 C155,14 185,6 220,3 L220,56 Z"
        fill={`url(#${id})`}
      />
      <path
        d="M10,56 C55,54 88,43 125,27 C155,14 185,6 220,3"
        fill="none"
        stroke={strokeColor}
        strokeOpacity="0.45"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ReportCard({ report, onOpen }) {
  const Icon = report.icon;

  return (
    <div
      className="rep-card"
      data-report-key={report.key}
      onClick={() => onOpen(report.path)}
    >
      <div className="rep-card-left">
        <div className="rep-card-icon-box" aria-hidden="true">
          <Icon size={21} strokeWidth={1.85} />
        </div>
        <h2 className="rep-card-name">{report.title}</h2>
      </div>

      <button
        type="button"
        className="rep-view-btn"
        onClick={(e) => {
          e.stopPropagation();
          onOpen(report.path);
        }}
        aria-label={`View ${report.title}`}
      >
        <span>View Report</span>
        <ArrowRight size={14} strokeWidth={2} />
      </button>

      <ReportWave id={`rep-wave-${report.key}`} accent={report.accent} />
    </div>
  );
}

export default function Reports() {
  const navigate = useNavigate();

  return (
    <div className="page-content rep-page">
      <div className="rep-header-row">
        <div className="rep-heading-icon-box" aria-hidden="true">
          <BarChart2 size={19} strokeWidth={2} />
        </div>
        <h1 className="rep-title">Reports</h1>
      </div>

      <section className="rep-grid" aria-label="Available reports">
        {REPORT_ITEMS.map((report) => (
          <ReportCard
            key={report.key}
            report={report}
            onOpen={navigate}
          />
        ))}
      </section>
    </div>
  );
}
