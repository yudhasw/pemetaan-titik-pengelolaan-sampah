import { useState } from 'react';
import { TrashLocation } from '../types/location';
import { markerLegend, numberedPointLegend } from '../services/markerStyle';

export function MapLegend({ locations, numbered = false, pointNumbers }: { locations: TrashLocation[]; numbered?: boolean; pointNumbers?: ReadonlyMap<string, number> }) {
  const [collapsed, setCollapsed] = useState(false);
  return <div className={`map-legend ${collapsed ? 'legend-collapsed' : ''}`}>
    <button className="legend-header legend-header-button" onClick={() => setCollapsed(!collapsed)} aria-expanded={!collapsed}>
      <span>Legenda titik</span><span aria-hidden="true">{collapsed ? '+' : '−'}</span>
    </button>
    {!collapsed && <div className="legend-body custom-legend-body">
      {numbered && locations.length > 0 && <span className="legend-subtitle">Jenis titik</span>}
      {markerLegend(locations).map(entry => <div className="legend-item" key={`${entry.color}:${entry.label}`}><i className="custom-legend-dot" style={{ background: entry.color }} /><span>{entry.label} <small>({entry.count})</small></span></div>)}
      {numbered && <div className="numbered-point-legend"><span className="legend-subtitle">Nomor & nama inisiatif</span>{numberedPointLegend(locations, pointNumbers).map(entry => <div className="legend-item" key={entry.id}><i className="custom-legend-dot" style={{ background: entry.color }} /><strong className="legend-point-number">{entry.number}</strong><span>{entry.name}</span></div>)}</div>}
      {!locations.length && <p>Belum ada titik. Atur warna dan keterangan saat menambah lokasi.</p>}
      <p className="legend-hint">Warna dan keterangan dapat diubah melalui Edit titik.</p>
    </div>}
  </div>;
}
