import { Filter } from 'lucide-react';

/**
 * Standardized square icon-only Filter toggle button with subtle teal active dot.
 */
export default function FilterToggleButton({
  id,
  isOpen,
  hasActiveFilter = false,
  onClick,
  ariaLabel = 'Toggle filters',
  ariaControls,
}) {
  return (
    <button
      type="button"
      id={id}
      className={`std-filter-btn${isOpen ? ' is-open' : ''}`}
      aria-label={ariaLabel}
      aria-expanded={isOpen}
      aria-controls={ariaControls}
      onClick={onClick}
    >
      <Filter size={18} strokeWidth={1.9} />
      {hasActiveFilter && <span className="std-filter-dot" aria-hidden="true" />}
    </button>
  );
}
