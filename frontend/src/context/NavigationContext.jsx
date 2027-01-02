import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  useBlocker,
  useLocation,
  useNavigate,
  useNavigationType,
} from 'react-router-dom';

const NavigationContext = createContext(null);

const REPORT_TITLES = {
  purchase: 'Purchase Report',
  sales: 'Sales Report',
  stock: 'Stock Report',
  expense: 'Expense Report',
  customer: 'Customer Report',
  supplier: 'Supplier Report',
};

export function getDefaultHeaderMeta(pathname) {
  if (pathname === '/') return { title: 'Home', fallback: '/' };
  if (pathname === '/business-profile') return { title: 'Business Profile', fallback: '/' };
  if (pathname === '/customers') return { title: 'Customers', fallback: '/' };
  if (pathname === '/customers/new') return { title: 'Add Customer', fallback: '/customers' };
  if (pathname.startsWith('/customers/')) return { title: 'Customer Details', fallback: '/customers' };
  if (pathname === '/suppliers') return { title: 'Suppliers', fallback: '/' };
  if (pathname === '/suppliers/new') return { title: 'Add Supplier', fallback: '/suppliers' };
  if (pathname.startsWith('/suppliers/')) return { title: 'Supplier Details', fallback: '/suppliers' };
  if (pathname === '/purchases') return { title: 'Purchases', fallback: '/' };
  if (pathname === '/purchases/new') return { title: 'Add Purchase', fallback: '/purchases' };
  if (pathname.startsWith('/purchases/')) return { title: 'Purchase Details', fallback: '/purchases' };
  if (pathname === '/sales') return { title: 'Sales', fallback: '/' };
  if (pathname === '/sales/new') return { title: 'Add Sale', fallback: '/sales' };
  if (pathname.startsWith('/sales/')) return { title: 'Sale Details', fallback: '/sales' };
  if (pathname === '/stock') return { title: 'Stock', fallback: '/' };
  if (pathname === '/expenses') return { title: 'Expenses', fallback: '/' };
  if (pathname === '/expenses/new') return { title: 'Add Expense', fallback: '/expenses' };
  if (pathname.startsWith('/expenses/')) return { title: 'Expense Details', fallback: '/expenses' };
  if (pathname === '/profit-loss') return { title: 'Profit & Loss', fallback: '/reports' };
  if (pathname === '/reports') return { title: 'Reports', fallback: '/' };
  if (pathname.startsWith('/reports/')) {
    const slug = pathname.replace('/reports/', '').split('/')[0];
    return { title: REPORT_TITLES[slug] || 'Report', fallback: '/reports' };
  }
  if (pathname === '/invoices') return { title: 'Invoices', fallback: '/' };
  if (pathname === '/invoices/new') return { title: 'Create New Invoice', fallback: '/invoices' };
  if (pathname.startsWith('/invoices/')) return { title: 'Invoice Details', fallback: '/invoices' };
  if (pathname === '/ledger') return { title: 'Money & Ledger', fallback: '/' };
  return { title: 'Coal Invoice', fallback: '/' };
}

export function NavigationProvider({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const navigationType = useNavigationType();

  const [headerOverride, setHeaderOverride] = useState(null);
  const [confirmPrompt, setConfirmPrompt] = useState(null);

  const dirtyRef = useRef(false);
  const onBeforeBackRef = useRef(null);
  const stackRef = useRef([{ key: location.key, pathname: location.pathname, search: location.search }]);
  const pendingBackActionRef = useRef(null);

  // Maintain intelligent navigation stack for loop-free Back navigation
  useEffect(() => {
    const stack = stackRef.current;
    const entry = {
      key: location.key,
      pathname: location.pathname,
      search: location.search,
    };

    if (navigationType === 'REPLACE') {
      if (stack.length > 0) {
        stack[stack.length - 1] = entry;
      } else {
        stack.push(entry);
      }
      return;
    }

    if (navigationType === 'POP') {
      const existingIdx = stack.findIndex((item) => item.key === location.key);
      if (existingIdx !== -1) {
        stackRef.current = stack.slice(0, existingIdx + 1);
      } else {
        stackRef.current = [...stack, entry];
      }
      return;
    }

    // PUSH
    const top = stack[stack.length - 1];
    if (!top || top.pathname !== entry.pathname || top.search !== entry.search) {
      stackRef.current = [...stack.slice(-24), entry];
    }
  }, [location.key, location.pathname, location.search, navigationType]);

  // Warn on tab close/refresh when form has unsaved edits
  useEffect(() => {
    const handleBeforeUnload = (event) => {
      if (!dirtyRef.current) return undefined;
      event.preventDefault();
      event.returnValue = '';
      return '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  // Block route transitions (Browser Back, Android Hardware Back, Links, navigate) when unsaved changes exist
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    if (!dirtyRef.current) return false;
    return (
      currentLocation.pathname !== nextLocation.pathname ||
      currentLocation.search !== nextLocation.search
    );
  });

  const isDialogVisible = Boolean(confirmPrompt) || blocker.state === 'blocked';

  const clearDirtyNow = useCallback(() => {
    dirtyRef.current = false;
  }, []);

  const setHeaderConfig = useCallback((config) => {
    if (!config) {
      dirtyRef.current = false;
      onBeforeBackRef.current = null;
      setHeaderOverride(null);
      return;
    }
    dirtyRef.current = Boolean(config.hasUnsavedChanges);
    onBeforeBackRef.current = config.onBeforeBack || null;
    setHeaderOverride((prev) => {
      if (
        prev &&
        prev.pathname === config.pathname &&
        prev.title === config.title &&
        prev.fallback === config.fallback
      ) {
        return prev;
      }
      return {
        pathname: config.pathname,
        title: config.title,
        fallback: config.fallback,
      };
    });
  }, []);

  const defaultMeta = getDefaultHeaderMeta(location.pathname);
  const activeOverride = headerOverride?.pathname === location.pathname ? headerOverride : null;
  const pageTitle = activeOverride?.title || defaultMeta.title;
  const fallbackRoute = activeOverride?.fallback || defaultMeta.fallback;

  const performIntelligentBack = useCallback(() => {
    const stack = stackRef.current;
    const prevEntry = stack.length >= 2 ? stack[stack.length - 2] : null;
    const currentPath = location.pathname;
    const canPopHistory = typeof window !== 'undefined' && (window.history.state?.idx ?? 0) > 0;

    // Avoid looping back into a `/new` creation screen after creating a record
    const prevIsNewCreation = prevEntry?.pathname?.endsWith('/new') && !currentPath.endsWith('/new');
    const prevIsSamePage = prevEntry && prevEntry.pathname === currentPath && prevEntry.search === location.search;

    if (canPopHistory && prevEntry && !prevIsNewCreation && !prevIsSamePage) {
      navigate(-1);
    } else {
      navigate(fallbackRoute, { replace: prevIsNewCreation });
    }
  }, [fallbackRoute, location.pathname, location.search, navigate]);

  const handleBack = useCallback(() => {
    if (onBeforeBackRef.current) {
      if (dirtyRef.current) {
        pendingBackActionRef.current = () => {
          dirtyRef.current = false;
          onBeforeBackRef.current?.();
        };
        setConfirmPrompt({ source: 'action' });
        return;
      }
      onBeforeBackRef.current();
      return;
    }

    if (dirtyRef.current) {
      pendingBackActionRef.current = () => {
        dirtyRef.current = false;
        performIntelligentBack();
      };
      setConfirmPrompt({ source: 'action' });
      return;
    }

    performIntelligentBack();
  }, [performIntelligentBack]);

  const handleStay = useCallback(() => {
    pendingBackActionRef.current = null;
    setConfirmPrompt(null);
    if (blocker.state === 'blocked') {
      blocker.reset();
    }
  }, [blocker]);

  const handleDiscard = useCallback(() => {
    dirtyRef.current = false;
    setConfirmPrompt(null);
    if (blocker.state === 'blocked') {
      blocker.proceed();
      return;
    }
    const action = pendingBackActionRef.current;
    pendingBackActionRef.current = null;
    action?.();
  }, [blocker]);

  const value = useMemo(
    () => ({
      pageTitle,
      fallbackRoute,
      handleBack,
      setHeaderConfig,
      clearDirtyNow,
    }),
    [pageTitle, fallbackRoute, handleBack, setHeaderConfig, clearDirtyNow]
  );

  return (
    <NavigationContext.Provider value={value}>
      {children}

      {isDialogVisible && (
        <div
          className="nav-confirm-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="unsaved-dialog-title"
        >
          <div className="nav-confirm-card">
            <h2 id="unsaved-dialog-title" className="nav-confirm-title">
              Discard unsaved changes?
            </h2>
            <p className="nav-confirm-desc">
              You have unsaved changes on this form. If you leave now, your edits will be lost.
            </p>
            <div className="nav-confirm-actions">
              <button
                type="button"
                className="nav-confirm-btn nav-confirm-btn--stay"
                onClick={handleStay}
              >
                Keep Editing
              </button>
              <button
                type="button"
                className="nav-confirm-btn nav-confirm-btn--discard"
                onClick={handleDiscard}
              >
                Discard Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </NavigationContext.Provider>
  );
}

export function useAppNavigation() {
  const ctx = useContext(NavigationContext);
  if (!ctx) {
    throw new Error('useAppNavigation must be used within NavigationProvider');
  }
  return ctx;
}

/**
 * Registers dynamic title, fallback parent route, unsaved changes state, or
 * custom inline-edit back handler while a secondary page is mounted.
 */
export function usePageHeaderConfig({
  title,
  fallback,
  hasUnsavedChanges = false,
  onBeforeBack = null,
}) {
  const location = useLocation();
  const { setHeaderConfig, clearDirtyNow } = useAppNavigation();

  const onBeforeBackRef = useRef(onBeforeBack);
  const hasCustomHandler = Boolean(onBeforeBack);

  useEffect(() => {
    onBeforeBackRef.current = onBeforeBack;
    setHeaderConfig({
      pathname: location.pathname,
      title,
      fallback,
      hasUnsavedChanges,
      onBeforeBack: hasCustomHandler ? () => onBeforeBackRef.current?.() : null,
    });
  }, [
    location.pathname,
    title,
    fallback,
    hasUnsavedChanges,
    hasCustomHandler,
    onBeforeBack,
    setHeaderConfig,
  ]);

  useEffect(() => {
    return () => {
      setHeaderConfig(null);
    };
  }, [setHeaderConfig]);

  return { clearDirtyNow };
}
