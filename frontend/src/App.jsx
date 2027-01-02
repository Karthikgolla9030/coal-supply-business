import { useState, useEffect } from 'react';
import {
  createBrowserRouter,
  Outlet,
  RouterProvider,
  useLocation,
} from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { NavigationProvider } from './context/NavigationContext';
import ProtectedRoute from './components/ProtectedRoute';
import Sidebar from './components/Sidebar';
import MobileHeader from './components/layout/MobileHeader';
import SectionNavigationHeader from './components/layout/SectionNavigationHeader';
import Dashboard from './pages/Dashboard';
import BusinessProfile from './pages/BusinessProfile';
import Customers from './pages/Customers';
import CustomerDetail from './pages/CustomerDetail';
import Suppliers from './pages/Suppliers';
import SupplierDetail from './pages/SupplierDetail';
import Purchases from './pages/Purchases';
import PurchaseDetail from './pages/PurchaseDetail';
import Sales from './pages/Sales';
import SaleDetail from './pages/SaleDetail';
import Stock from './pages/Stock';
import Expenses from './pages/Expenses';
import ExpenseDetail from './pages/ExpenseDetail';
import ProfitLoss from './pages/ProfitLoss';
import Reports from './pages/Reports';
import ReportDetail from './pages/ReportDetail';
import InvoiceNew from './pages/InvoiceNew';
import InvoiceDetail from './pages/InvoiceDetail';
import InvoiceList from './pages/InvoiceList';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Ledger from './pages/Ledger';

// Root provider shell inside data router so AuthProvider and NavigationProvider have router & useBlocker access
function RootShell() {
  return (
    <AuthProvider>
      <NavigationProvider>
        <Outlet />
      </NavigationProvider>
    </AuthProvider>
  );
}

// Layout wrapper for protected pages
function AppLayout({ children }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const isHome = location.pathname === '/';

  // Close mobile drawer on route navigation
  useEffect(() => {
    Promise.resolve().then(() => setMenuOpen(false));
  }, [location.pathname]);

  // Lock body scroll when drawer is open
  useEffect(() => {
    if (menuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  return (
    <div className="app-layout">
      <Sidebar isOpen={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="app-main">
        {isHome ? (
          <MobileHeader onToggleMenu={() => setMenuOpen((prev) => !prev)} />
        ) : (
          <SectionNavigationHeader />
        )}
        {children}
      </div>
    </div>
  );
}

const wrapProtected = (element) => (
  <ProtectedRoute>
    <AppLayout>{element}</AppLayout>
  </ProtectedRoute>
);

const router = createBrowserRouter([
  {
    element: <RootShell />,
    children: [
      // Public Routes
      { path: '/login', element: <Login /> },
      { path: '/register', element: <Register /> },
      { path: '/forgot-password', element: <ForgotPassword /> },
      { path: '/reset-password/:uid/:token', element: <ResetPassword /> },

      // Protected Routes
      { path: '/', element: wrapProtected(<Dashboard />) },
      { path: '/business-profile', element: wrapProtected(<BusinessProfile />) },
      { path: '/customers', element: wrapProtected(<Customers />) },
      { path: '/customers/:id', element: wrapProtected(<CustomerDetail />) },
      { path: '/suppliers', element: wrapProtected(<Suppliers />) },
      { path: '/suppliers/:id', element: wrapProtected(<SupplierDetail />) },
      { path: '/purchases', element: wrapProtected(<Purchases />) },
      { path: '/purchases/:id', element: wrapProtected(<PurchaseDetail />) },
      { path: '/sales', element: wrapProtected(<Sales />) },
      { path: '/sales/:id', element: wrapProtected(<SaleDetail />) },
      { path: '/stock', element: wrapProtected(<Stock />) },
      { path: '/expenses', element: wrapProtected(<Expenses />) },
      { path: '/expenses/:id', element: wrapProtected(<ExpenseDetail />) },
      { path: '/profit-loss', element: wrapProtected(<ProfitLoss />) },
      { path: '/reports', element: wrapProtected(<Reports />) },
      { path: '/reports/:type', element: wrapProtected(<ReportDetail />) },
      { path: '/invoices', element: wrapProtected(<InvoiceList />) },
      { path: '/invoices/new', element: wrapProtected(<InvoiceNew />) },
      { path: '/invoices/:id', element: wrapProtected(<InvoiceDetail />) },
      { path: '/ledger', element: wrapProtected(<Ledger />) },
    ],
  },
]);

export default function App() {
  useEffect(() => {
    const handleWheel = () => {
      if (document.activeElement?.type === 'number') {
        document.activeElement.blur();
      }
    };
    window.addEventListener('wheel', handleWheel, { passive: false });
    return () => window.removeEventListener('wheel', handleWheel);
  }, []);

  return <RouterProvider router={router} />;
}
