import { ChevronLeft } from 'lucide-react';
import { useAppNavigation } from '../../context/NavigationContext';
import './SectionNavigationHeader.css';

/**
 * Minimal navigation header for all secondary application pages.
 * Renders left back chevron + horizontally centred section/page title.
 */
export default function SectionNavigationHeader() {
  const { pageTitle, handleBack } = useAppNavigation();

  return (
    <header className="section-nav-header no-print">
      <button
        type="button"
        className="section-nav-back-btn"
        onClick={handleBack}
        aria-label="Go back"
      >
        <ChevronLeft size={22} strokeWidth={2.1} aria-hidden="true" />
      </button>

      <h1 className="section-nav-title">{pageTitle}</h1>

      <div className="section-nav-spacer" aria-hidden="true" />
    </header>
  );
}
