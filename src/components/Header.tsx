import React from 'react';
import { MappingView, MAPPING_VIEWS } from '../types/mapping';

interface HeaderProps {
  onAddClick: () => void;
  isAddingMode: boolean;
  onCancelAdd: () => void;
  onOpenMenu: () => void;
  totalLocations: number;
  activeMapping: MappingView;
  onMappingChange: (view: MappingView) => void;
  hasActiveFilters?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  onAddClick,
  isAddingMode,
  onCancelAdd,
  onOpenMenu,
  totalLocations,
  activeMapping,
  onMappingChange,
  hasActiveFilters = false,
}) => {
  return (
    <header className="app-header">
      {/* Brand Logo & Title */}
      <div className="header-brand">
        <div className="brand-icon">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 2a9 9 0 0 0-9 9c0 4.97 9 11 9 11s9-6.03 9-11a9 9 0 0 0-9-9z"></path>
            <circle cx="12" cy="11" r="3"></circle>
          </svg>
        </div>
        <div className="brand-text">
          <h1 className="brand-title">Pemetaan</h1>
          <span className="brand-subtitle hide-on-mobile">Kel. Tamansari, Bandung Wetan</span>
        </div>
        <div className="brand-badge hide-on-mobile" title="Total inisiatif terdata">
          {totalLocations}
        </div>
      </div>

      {/* Main mapping switch; short labels keep all four choices visible on mobile. */}
      <nav className="view-toggle-group mapping-nav" aria-label="Jenis pemetaan">
        {MAPPING_VIEWS.map((view, index) => (
          <button key={view.id} type="button"
            className={`view-toggle-btn ${activeMapping === view.id ? 'active' : ''}`}
            onClick={() => onMappingChange(view.id)} aria-pressed={activeMapping === view.id}
            title={view.label}>
            <span className="mapping-nav-number" aria-hidden="true">0{index + 1}</span>
            <span className="mapping-nav-full">{view.label}</span>
            <span className="mapping-nav-short">{view.shortLabel}</span>
          </button>
        ))}
      </nav>

      {/* Header Actions: Tombol Tambah (+) & Hamburger Menu (☰) */}
      <div className="header-actions">
        {(activeMapping === 'spatial' || activeMapping === 'flow') && (isAddingMode ? (
          <button
            type="button"
            className="btn btn-warning header-btn btn-add-compact"
            onClick={onCancelAdd}
            title="Batalkan penentuan titik"
            aria-label="Batalkan"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
            >
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
            <span className="hide-on-mobile">Batal</span>
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary header-btn btn-add-compact"
            onClick={onAddClick}
            title="Tambah Inisiatif Tempat Sampah Baru"
            aria-label="Tambah Lokasi"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
            >
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            <span className="hide-on-mobile">Tambah</span>
          </button>
        ))}

        {/* Hamburger Menu Icon (☰) */}
        <button
          type="button"
          className="btn btn-outline header-btn-menu"
          onClick={onOpenMenu}
          title="Menu & Pengaturan"
          aria-label="Buka Menu"
        >
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="3" y1="12" x2="21" y2="12"></line>
            <line x1="3" y1="6" x2="21" y2="6"></line>
            <line x1="3" y1="18" x2="21" y2="18"></line>
          </svg>
          {hasActiveFilters && (
            <span className="header-menu-badge-dot" title="Filter aktif"></span>
          )}
        </button>
      </div>
    </header>
  );
};
export default Header;
