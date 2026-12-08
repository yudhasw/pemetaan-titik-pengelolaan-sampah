import { useState } from 'react';
import { TrashLocation } from '../types/location';
import { markerLegend } from '../services/markerStyle';

export function MapLegend({ locations }: { locations: TrashLocation[] }) {
  const [collapsed, setCollapsed] = useState(false);
  return <div className={`map-legend ${collapsed ? 'legend-collapsed' : ''}`}>
    <button className="legend-header legend-header-button" onClick={() => setCollapsed(!collapsed)} aria-expanded={!collapsed}>
      <span>Legenda titik</span><span aria-hidden="true">{collapsed ? '+' : '−'}</span>
    </button>
    {!collapsed && <div className="legend-body custom-legend-body">
      {markerLegend(locations).map(entry => <div className="legend-item" key={`${entry.color}:${entry.label}`}><i className="custom-legend-dot" style={{ background: entry.color }} /><span>{entry.label} <small>({entry.count})</small></span></div>)}
      {!locations.length && <p>Belum ada titik. Atur warna dan keterangan saat menambah lokasi.</p>}
      <p className="legend-hint">Warna dan keterangan dapat diubah melalui Edit titik.</p>
    </div>}
  </div>;
}
