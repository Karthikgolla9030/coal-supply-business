import { Plus } from 'lucide-react';

/**
 * Reusable Floating Add Action Button anchored comfortably inward from the bottom-right corner.
 */
export default function FloatingAddButton({
  id,
  onClick,
  ariaLabel = 'Add',
}) {
  return (
    <button
      type="button"
      id={id}
      className="app-fab"
      aria-label={ariaLabel}
      title={ariaLabel}
      onClick={onClick}
    >
      <Plus size={24} strokeWidth={2.4} aria-hidden="true" />
    </button>
  );
}
