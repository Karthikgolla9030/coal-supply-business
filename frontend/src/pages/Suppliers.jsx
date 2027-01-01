import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import StatusBadge from '../components/StatusBadge';
import { getSuppliers } from '../api/suppliers';
import {
  Search,
  Plus,
  MapPin,
  Phone,
  Truck,
  Filter,
  FileText,
  CreditCard,
} from 'lucide-react';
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

export default function SuppliersPage() {
  const navigate = useNavigate();

  const [suppliers, setSuppliers] = useState([]);
  const [count, setCount] = useState(0);
  const [statusCounts, setStatusCounts] = useState({ all: 0, active: 0, inactive: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryTick, setRetryTick] = useState(0);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'inactive'
  const [showFilters, setShowFilters] = useState(true);
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search, 350);

  const handleRetry = useCallback(() => {
    setRetryTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const baseParams = {};
    if (debouncedSearch) baseParams.search = debouncedSearch;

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

        const listReq = getSuppliers(listParams);
        const allReq =
          statusFilter === 'all' && page === 1
            ? listReq
            : getSuppliers({ ...baseParams, page: 1, is_active: '' });
        const activeReq =
          statusFilter === 'active' && page === 1
            ? listReq
            : getSuppliers({ ...baseParams, page: 1, is_active: 'true' });
        const inactiveReq =
          statusFilter === 'inactive' && page === 1
            ? listReq
            : getSuppliers({ ...baseParams, page: 1, is_active: 'false' });

        return Promise.all([listReq, allReq, activeReq, inactiveReq]);
      })
      .then(([listRes, allRes, activeRes, inactiveRes]) => {
        if (cancelled) return;
        const main = parseListResponse(listRes.data);
        setSuppliers(main.items);
        setCount(main.total);
        setStatusCounts({
          all: parseListResponse(allRes.data).total,
          active: parseListResponse(activeRes.data).total,
          inactive: parseListResponse(inactiveRes.data).total,
        });
      })
      .catch(() => {
        if (!cancelled) {
          setError('Failed to load suppliers. Please try again.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, statusFilter, page, retryTick]);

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
    : `${count} ${count === 1 ? 'Supplier' : 'Suppliers'}`;

  return (
    <div className="page-content cust-page">
      <div className="cust-header-row">
        <div className="cust-heading-group">
          <Truck size={22} className="cust-heading-icon" aria-hidden="true" />
          <div className="cust-heading-text">
            <h1 className="cust-title">Suppliers</h1>
            <p className="cust-subtitle">{subtitleCount}</p>
          </div>
        </div>

        <button
          type="button"
          className="cust-add-btn"
          id="add-supplier-btn"
          onClick={() => navigate('/suppliers/new')}
        >
          <Plus size={16} strokeWidth={2.2} />
          <span>Add Supplier</span>
        </button>
      </div>

      <div className="cust-search-row">
        <div className="cust-search-wrap">
          <span className="cust-search-icon" aria-hidden="true">
            <Search size={16} />
          </span>
          <input
            id="supplier-search"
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
        <div className="cust-filter-pills" role="tablist" aria-label="Supplier status filter">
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
          Loading suppliers…
        </div>
      )}

      {!loading && !error && suppliers.length === 0 && (
        <div className="cust-empty">
          <div className="cust-empty-icon-box" aria-hidden="true">
            <Truck size={30} strokeWidth={1.8} />
          </div>
          <p className="cust-empty-title">
            {search ? 'No Suppliers Found' : 'No Suppliers Yet'}
          </p>
        </div>
      )}

      {!loading && !error && suppliers.length > 0 && (
        <>
          <div className="cust-cards-grid">
            {suppliers.map((s) => {
              const avatarInitial = (s.name || '?').trim().charAt(0).toUpperCase();

              return (
                <div
                  key={s.id}
                  className="cust-card"
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate(`/suppliers/${s.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate(`/suppliers/${s.id}`);
                    }
                  }}
                >
                  <div className="cust-avatar" aria-hidden="true">
                    {avatarInitial}
                  </div>

                  <div className="cust-card-content">
                    <div className="cust-card-top">
                      <h2 className="cust-card-name">{s.name}</h2>
                      <StatusBadge isActive={s.is_active} />
                    </div>

                    {s.gstin && (
                      <div className="cust-card-id-row">
                        <FileText size={14} className="cust-card-meta-icon" aria-hidden="true" />
                        <span className="cust-card-id-text">GSTIN: {s.gstin}</span>
                      </div>
                    )}

                    {s.aadhaar_no && (
                      <div className="cust-card-id-row">
                        <CreditCard size={14} className="cust-card-meta-icon" aria-hidden="true" />
                        <span className="cust-card-id-text">Aadhaar: {s.aadhaar_no}</span>
                      </div>
                    )}

                    {(s.phone || s.state) && (
                      <div className="cust-card-bottom">
                        {s.phone ? (
                          <a
                            href={`tel:${s.phone}`}
                            onClick={(e) => e.stopPropagation()}
                            className="cust-card-phone"
                          >
                            <Phone size={13} aria-hidden="true" />
                            <span>{s.phone}</span>
                          </a>
                        ) : (
                          <span />
                        )}

                        {s.state && (
                          <span className="cust-card-state">
                            <MapPin size={13} className="cust-card-meta-icon" aria-hidden="true" />
                            <span>{s.state}</span>
                          </span>
                        )}
                      </div>
                    )}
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
