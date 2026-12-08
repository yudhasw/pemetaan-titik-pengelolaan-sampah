import React from 'react';
import { TrashLocation } from '../types/location';

interface LocationPopupProps {
  location: TrashLocation;
  onViewDetails: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export const LocationPopup: React.FC<LocationPopupProps> = ({ location, onViewDetails, onEdit, onDelete }) => (
  <div className="location-popup location-popup-compact">
    <div className="popup-header">
      <h3 className="popup-title">{location.label || 'Inisiatif tanpa nama'}</h3>
    </div>
    <div className="popup-body">
      <div className="popup-row">
        <span className="popup-label">Kategori:</span>
        <span className="popup-value font-medium">{location.waste_type}</span>
      </div>
      <div className="popup-row popup-address-row">
        <span className="popup-label">Alamat:</span>
        <span className="popup-value popup-address-text">{location.address || 'Alamat belum diisi'}</span>
      </div>
    </div>
    <div className="popup-actions">
      <button type="button" className="btn btn-sm btn-primary btn-popup-details" title="Lihat detail di daftar" aria-label="Lihat detail di daftar" onClick={onViewDetails}>Detail →</button>
      <button type="button" className="btn btn-sm btn-outline" onClick={onEdit}>Edit</button>
      <button type="button" className="btn btn-sm btn-danger" onClick={onDelete}>Hapus</button>
    </div>
  </div>
);
