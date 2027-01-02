import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import StatusBadge from '../components/StatusBadge';
import { getCustomers } from '../api/customers';
import { clearApiCache } from '../api/client';
import { Search, Users, Plus, Phone, MapPin, CreditCard, FilterX } from 'lucide-react';
import FilterToggleButton from '../components/FilterToggleButton';
import './Customers.css';

function useDebounce(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

const parseListResponse = (data) => {
  if (Array.isArray(data)) {
    return { items: data, total: data.length };
  }
  const items = data?.results || [];
  return { items, total: data?.count ?? items.length };
};

export default function CustomersPage() {
  const navigate = useNavigate();

  const [customers, setCustomers] = useState([]);
  const [count, setCount] = useState(0);
  const [statusCounts, setStatusCounts] = useState({ all: 0, active: 0, inactive: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryTick, setRetryTick] = useState(0);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'inactive'
  const [showFilters, setShowFilters] = useState(false);
  const [partyType] = useState('');
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search, 350);
  const countsCacheRef = useRef({});

  const handleRetry = useCallback(() => {
    countsCacheRef.current = {};
    clearApiCache();
    setRetryTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const baseParams = {};
    if (debouncedSearch) baseParams.search = debouncedSearch;
    if (partyType) baseParams.party_type = partyType;
    const baseKey = `${debouncedSearch}|${partyType}`;

    const activeFlagFor = (tab) => {
      if (tab === 'active') return 'true';
      if (tab === 'inactive') return 'false';
      return '';
    };

    const listParams = {
      ...baseParams,
      page,
      is_active: activeFlagFor(statusFilter),
    };

    Promise.resolve()
      .then(async () => {
        if (!cancelled) {
          setLoading(true);
          setError(null);
        }

        const listRes = await getCustomers(listParams);
        if (cancelled) return null;

        const main = parseListResponse(listRes.data);
        setCustomers(main.items);
        setCount(main.total);

        const cachedCounts = countsCacheRef.current[baseKey];
        if (cachedCounts) {
          setStatusCounts(cachedCounts);
          return null;
        }

        // Single-page All response already contains every customer; derive status counts locally
        if (statusFilter === 'all' && page === 1 && main.total <= main.items.length) {
          const activeCount = main.items.filter((item) => item.is_active).length;
          const computedCounts = {
            all: main.total,
            active: activeCount,
            inactive: Math.max(0, main.total - activeCount),
          };
          countsCacheRef.current[baseKey] = computedCounts;
          setStatusCounts(computedCounts);
          return null;
        }

        const [allRes, activeRes, inactiveRes] = await Promise.all([
          statusFilter === 'all' && page === 1
            ? Promise.resolve(listRes)
            : getCustomers({ ...baseParams, page: 1, is_active: '' }),
          statusFilter === 'active' && page === 1
            ? Promise.resolve(listRes)
            : getCustomers({ ...baseParams, page: 1, is_active: 'true' }),
          statusFilter === 'inactive' && page === 1
            ? Promise.resolve(listRes)
            : getCustomers({ ...baseParams, page: 1, is_active: 'false' }),
        ]);

        if (cancelled) return null;

        const nextCounts = {
          all: parseListResponse(allRes.data).total,
          active: parseListResponse(activeRes.data).total,
          inactive: parseListResponse(inactiveRes.data).total,
        };
        countsCacheRef.current[baseKey] = nextCounts;
        setStatusCounts(nextCounts);
        return null;
      })
      .catch(() => {
        if (!cancelled) {
          setError('Failed to load customers. Please try again.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, statusFilter, partyType, page, retryTick]);

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleStatusSelect = (nextFilter) => {
    setStatusFilter(nextFilter);
    setPage(1);
  };

  const hasPanelFilter = statusFilter !== 'all';

  const totalPages = Math.max(1, Math.ceil(count / 25));
  const subtitleCount = loading && count === 0
    ? 'Loading...'
    : `${count} ${count === 1 ? 'Customer' : 'Customers'}`;

  return (
    <div className="page-content cust-page">
      <div className="cust-header-row">
        <p className="cust-subtitle">{subtitleCount}</p>

        <button
          type="button"
          className="cust-add-btn"
          id="add-customer-btn"
          onClick={() => navigate('/customers/new')}
        >
          <Plus size={16} strokeWidth={2.2} />
          <span>Add Customer</span>
        </button>
      </div>

      <div className="std-search-row">
        <div className="cust-search-wrap">
          <span className="cust-search-icon" aria-hidden="true">
            <Search size={16} />
          </span>
          <input
            id="customer-search"
            className="cust-search-input"
            type="text"
            placeholder="Search by name, GST, phone..."
            value={search}
            onChange={handleSearchChange}
          />
        </div>

        <FilterToggleButton
          id="customer-filter-toggle"
          isOpen={showFilters}
          hasActiveFilter={hasPanelFilter}
          ariaLabel="Toggle customer filters"
          ariaControls="customer-filter-panel"
          onClick={() => setShowFilters((open) => !open)}
        />
      </div>

      {showFilters && (
        <div className="std-filter-panel" id="customer-filter-panel">
          <div className="cust-filter-pills" role="tablist" aria-label="Customer status filter">
            {[
              { key: 'all', label: `All (${statusCounts.all})` },
              { key: 'active', label: `Active (${statusCounts.active})` },
              { key: 'inactive', label: `Inactive (${statusCounts.inactive})` },
            ].map((pill) => (
              <button
                key={pill.key}
                type="button"
                role="tab"
                aria-selected={statusFilter === pill.key}
                className={`cust-pill-btn${statusFilter === pill.key ? ' active' : ''}`}
                onClick={() => handleStatusSelect(pill.key)}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="std-filter-footer">
            <button
              type="button"
              id="customer-clear-filters"
              className="std-clear-btn"
              onClick={() => handleStatusSelect('all')}
              disabled={!hasPanelFilter}
            >
              <FilterX size={14} />
              <span>Clear Filters</span>
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{error}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleRetry}>
            Retry
          </button>
        </div>
      )}

      {loading && (
        <div className="loading-state">
          <div className="spinner" style={{ margin: '0 auto var(--space-3)' }} />
          Loading customers…
        </div>
      )}

      {!loading && !error && customers.length === 0 && (
        <div className="cust-empty">
          <div className="cust-empty-icon-box" aria-hidden="true">
            <Users size={30} strokeWidth={1.8} />
          </div>
          <p className="cust-empty-title">
            {search ? 'No Customers Found' : 'No Customers Yet'}
          </p>
        </div>
      )}

      {!loading && !error && customers.length > 0 && (
        <>
          <div className="cust-cards-grid">
            {customers.map((c) => {
              const avatarInitial = (c.name || '?').trim().charAt(0).toUpperCase();
              const idLabel = c.gst_registered
                ? `GSTIN: ${c.gstin || 'Registered'}`
                : c.aadhaar_no
                  ? `Aadhaar: ${c.aadhaar_no}`
                  : 'Unregistered';

              return (
                <div
                  key={c.id}
                  className="cust-card"
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate(`/customers/${c.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate(`/customers/${c.id}`);
                    }
                  }}
                >
                  <div className="cust-avatar" aria-hidden="true">
                    {avatarInitial}
                  </div>

                  <div className="cust-card-content">
                    <div className="cust-card-top">
                      <h2 className="cust-card-name">{c.name}</h2>
                      <StatusBadge isActive={c.is_active} />
                    </div>

                    <div className="cust-card-id-row">
                      <CreditCard size={14} className="cust-card-meta-icon" aria-hidden="true" />
                      <span className="cust-card-id-text">{idLabel}</span>
                    </div>

                    <div className="cust-card-bottom">
                      {c.phone ? (
                        <a
                          href={`tel:${c.phone}`}
                          onClick={(e) => e.stopPropagation()}
                          className="cust-card-phone"
                        >
                          <Phone size={13} aria-hidden="true" />
                          <span>{c.phone}</span>
                        </a>
                      ) : (
                        <span className="cust-card-phone cust-card-phone--muted">
                          <Phone size={13} aria-hidden="true" />
                          <span>—</span>
                        </span>
                      )}

                      {c.state && (
                        <span className="cust-card-state">
                          <MapPin size={13} className="cust-card-meta-icon" aria-hidden="true" />
                          <span>{c.state}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="pagination">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                ← Prev
              </button>
              <span className="pagination-info">Page {page} of {totalPages}</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
