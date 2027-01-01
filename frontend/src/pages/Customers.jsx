import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import { getCustomers } from '../api/customers';
import { Search, Users, Plus, Phone, MapPin, CreditCard, Filter } from 'lucide-react';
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
  const [showFilters, setShowFilters] = useState(true);
  const [partyType] = useState('');
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search, 350);

  const handleRetry = useCallback(() => {
    setRetryTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const baseParams = {};
    if (debouncedSearch) baseParams.search = debouncedSearch;
    if (partyType) baseParams.party_type = partyType;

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
      .then(() => {
        if (!cancelled) {
          setLoading(true);
          setError(null);
        }

        const listReq = getCustomers(listParams);
        const allReq =
          statusFilter === 'all' && page === 1
            ? listReq
            : getCustomers({ ...baseParams, page: 1, is_active: '' });
        const activeReq =
          statusFilter === 'active' && page === 1
            ? listReq
            : getCustomers({ ...baseParams, page: 1, is_active: 'true' });
        const inactiveReq =
          statusFilter === 'inactive' && page === 1
            ? listReq
            : getCustomers({ ...baseParams, page: 1, is_active: 'false' });

        return Promise.all([listReq, allReq, activeReq, inactiveReq]);
      })
      .then(([listRes, allRes, activeRes, inactiveRes]) => {
        if (cancelled) return;
        const main = parseListResponse(listRes.data);
        setCustomers(main.items);
        setCount(main.total);
        setStatusCounts({
          all: parseListResponse(allRes.data).total,
          active: parseListResponse(activeRes.data).total,
          inactive: parseListResponse(inactiveRes.data).total,
        });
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

  const totalPages = Math.max(1, Math.ceil(count / 25));
  const subtitleCount = loading && count === 0
    ? 'Loading...'
    : `${count} ${count === 1 ? 'Customer' : 'Customers'}`;

  return (
    <div className="page-content cust-page">
      <div className="cust-header-row">
        <div className="cust-heading-group">
          <Users size={22} className="cust-heading-icon" aria-hidden="true" />
          <div className="cust-heading-text">
            <h1 className="cust-title">Customers</h1>
            <p className="cust-subtitle">{subtitleCount}</p>
          </div>
        </div>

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

      <div className="cust-search-row">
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

        <button
          type="button"
          className={`cust-filter-btn${showFilters ? ' is-open' : ''}`}
          aria-label="Toggle status filters"
          aria-expanded={showFilters}
          onClick={() => setShowFilters((open) => !open)}
        >
          <Filter size={17} />
        </button>
      </div>

      {showFilters && (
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
        <EmptyState
          icon={<Users size={48} />}
          title="No customers found"
          message={
            search
              ? `No results for "${search}". Try a different search term.`
              : statusFilter === 'inactive'
                ? 'There are no inactive customers.'
                : 'Add your first customer to get started.'
          }
          action={
            !search && statusFilter !== 'inactive' && (
              <button type="button" className="cust-add-btn" onClick={() => navigate('/customers/new')}>
                <Plus size={16} /> Add Customer
              </button>
            )
          }
        />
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
