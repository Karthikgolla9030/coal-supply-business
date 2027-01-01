import React from 'react';
import { Menu } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function MobileHeader({ onToggleMenu }) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const initial = user
    ? (user.first_name ? user.first_name[0].toUpperCase() : (user.username ? user.username[0].toUpperCase() : 'U'))
    : '';

  return (
    <header className="mobile-header">
      <button
        type="button"
        className="mobile-menu-btn"
        onClick={onToggleMenu}
        aria-label="Open navigation menu"
      >
        <Menu size={22} />
      </button>

      <button
        type="button"
        className="mobile-header-brand"
        onClick={() => navigate('/')}
        aria-label="Coal Invoice Home"
      >
        <div className="mobile-header-logo-icon" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2l9 4.9V17L12 22l-9-4.9V7z" />
            <path d="M12 22V12" />
            <path d="M12 12L3 7" />
            <path d="M21 7l-9 5" />
          </svg>
        </div>
        <div className="mobile-header-title">
          <span className="mobile-header-title-accent">COAL</span> INVOICE
        </div>
      </button>

      <div className="mobile-header-user">
        {user ? (
          <button
            type="button"
            className="mobile-user-avatar"
            title={user.username || 'User Profile'}
            aria-label="Open business profile"
            onClick={() => navigate('/business-profile')}
          >
            {initial}
          </button>
        ) : (
          <div style={{ width: 38 }} aria-hidden="true" />
        )}
      </div>
    </header>
  );
}
