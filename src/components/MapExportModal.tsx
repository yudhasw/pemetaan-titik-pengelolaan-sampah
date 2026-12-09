import * as htmlToImage from 'html-to-image';
import React, { useEffect, useRef, useState } from 'react';
import { CircleMarker, MapContainer, TileLayer, Tooltip, ScaleControl } from 'react-leaflet';
import { markerLegend, markerStyle, markerTextColor, createPointNumbers, numberedPointLegend } from '../services/markerStyle';
import { TrashLocation } from '../types/location';
import { TamansariBoundary } from './TamansariBoundary';
import { FlowPaths } from './FlowPaths';
import { MapAnnotation } from '../services/flows';
import { Polygon } from 'react-leaflet';

interface MapExportModalProps {
  flowMapping?: boolean;
  annotations?: MapAnnotation[];
  isOpen: boolean;
  onClose: () => void;
  locations: TrashLocation[];
  stats: {
    total: number;
    baik: number;
    penuh: number;
    rusak: number;
  };
}

// Koordinat pusat Kelurahan Tamansari, Bandung Wetan
const TAMANSARI_CENTER: [number, number] = [-6.8998, 107.6086];
const TAMANSARI_ZOOM = 15;

export const MapExportModal: React.FC<MapExportModalProps> = ({
  flowMapping = false,
  annotations = [],
  isOpen,
  onClose,
  locations,
  stats,
}) => {
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const mapLayoutRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const mapTitle = flowMapping ? 'Peta Aliran Sampah' : 'Peta Spasial';
  const pointNumbers = createPointNumbers(locations);
  const pointEntries = numberedPointLegend(locations, pointNumbers);
  const typeEntries = markerLegend(locations);
  const sheetHeight = Math.max(660, (flowMapping ? 350 : 500) + pointEntries.reduce((sum, entry) => sum + 8 + Math.ceil(entry.name.length / 30) * 14, 0) + typeEntries.reduce((sum, entry) => sum + 6 + Math.ceil(entry.label.length / 30) * 14, 0));

  const todayFormatted = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const handleDownloadPng = async () => {
    if (!mapLayoutRef.current) return;
    setIsExporting(true);
    setErrorMessage(null);

    try {
      // Tunggu tile Leaflet ter-render sempurna
      await new Promise((resolve) => setTimeout(resolve, 800));

      const dataUrl = await htmlToImage.toPng(mapLayoutRef.current, {
        quality: 0.98,
        pixelRatio: 2, // Resolusi tinggi tajam
        skipFonts: true,
        cacheBust: false,
      });

      const filename = `${flowMapping ? 'Peta_Aliran_Sampah' : 'Peta_Spasial'}_Tamansari_${new Date()
        .toISOString()
        .slice(0, 10)}.png`;

      const downloadLink = document.createElement('a');
      downloadLink.href = dataUrl;
      downloadLink.download = filename;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);
    } catch (err: any) {
      console.warn('Gagal render canvas toPng, menggunakan alternatif cetak:', err);
      setErrorMessage(
        'Browser membatasi pengambilan gambar tile peta secara langsung. Silakan gunakan tombol "Cetak / Simpan PDF" di samping.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="map-export-modal-backdrop" role="dialog" aria-modal="true">
      <div className="map-export-modal-card">
        {/* Modal Top Control Bar */}
        <div className="map-export-control-bar">
          <div className="export-bar-info">
            <h3 className="export-bar-title">Ekspor {mapTitle}</h3>
            <span className="export-bar-sub">
              Format Layout Formal GIS — Kelurahan Tamansari, Kota Bandung
            </span>
          </div>

          <div className="export-bar-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm btn-export-png"
              onClick={handleDownloadPng}
              disabled={isExporting}
            >
              {isExporting ? (
                <>
                  <span className="spinner-border spinner-xs"></span>
                  <span>Memproses Foto...</span>
                </>
              ) : (
                <>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                    <polyline points="7 10 12 15 17 10"></polyline>
                    <line x1="12" y1="15" x2="12" y2="3"></line>
                  </svg>
                  <span>Unduh Foto Peta (.PNG HD)</span>
                </>
              )}
            </button>

            <button
              type="button"
              className="btn btn-outline btn-sm btn-export-print"
              onClick={handlePrint}
              title="Cetak langsung atau simpan sebagai dokumen PDF"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="6 9 6 2 18 2 18 9"></polyline>
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
                <rect x="6" y="14" width="12" height="8"></rect>
              </svg>
              <span>Cetak / Simpan PDF</span>
            </button>

            <button
              type="button"
              className="btn-modal-close"
              onClick={onClose}
              aria-label="Tutup"
            >
              &times;
            </button>
          </div>
        </div>

        {errorMessage && (
          <div className="export-alert-warn">
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Scrollable Preview Area */}
        <div className="map-export-scroll-container">
          {/* Cartographic Map Sheet (Persis seperti layout ArcGIS/QGIS di foto pengguna) */}
          <div className="gis-cartographic-sheet" ref={mapLayoutRef} style={{ height: sheetHeight }}>
            {/* Outer Neatline Border */}
            <div className="gis-neatline-outer">
              <div className="gis-neatline-inner">
                {/* 1. Main Map Frame (Kiri) */}
                <div className="gis-map-frame">
                  <div className="gis-map-header-tag">Kawasan Kelurahan Tamansari</div>

                  <MapContainer
                    center={TAMANSARI_CENTER}
                    zoom={TAMANSARI_ZOOM}
                    zoomSnap={0.25}
                    className="gis-leaflet-canvas"
                    zoomControl={false}
                    attributionControl={false}
                    dragging={false}
                    scrollWheelZoom={false}
                    doubleClickZoom={false}
                  >
                    <TileLayer
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                      maxZoom={19}
                    />
                    <ScaleControl position="bottomleft" imperial={false} maxWidth={140} />

                    {/* Render titik-titik inisiatif persampahan */}
                    <TamansariBoundary focusGeometry={annotations.find(item => item.kind === 'rw13-boundary')?.geometry} fitPadding={flowMapping ? 24 : 8} />
                    <FlowPaths annotations={annotations} />
                    {annotations.filter(item => item.kind === 'rw13-boundary').map(item => <Polygon key={item.id} positions={item.geometry} pathOptions={{ color: item.color, dashArray: '6 5', fillOpacity: .03 }} interactive={false} />)}
                    {locations.map((loc) => {
                      const color = markerStyle(loc).color;
                      return (
                        <CircleMarker
                          key={loc.id}
                          center={[loc.latitude, loc.longitude]}
                          radius={flowMapping ? 10 : 12}
                          pathOptions={{
                            fillColor: color,
                            fillOpacity: flowMapping ? 0.95 : 1,
                            color: flowMapping ? '#ffffff' : '#0f172a',
                            weight: flowMapping ? 2 : 2.5,
                          }}
                        >
                          {
                            <Tooltip permanent direction="center" className={`point-number-tooltip${flowMapping ? '' : ' spatial-export-point-number'}`} opacity={1}>
                              <span style={{ color: markerTextColor(color) }}>{pointNumbers.get(loc.id)}</span>
                            </Tooltip>
                          }
                        </CircleMarker>
                      );
                    })}
                  </MapContainer>

                </div>

                {/* 2. Cartographic Sidebar (Kanan) */}
                <div className="gis-sidebar-frame">
                  {/* Title Box */}
                  <div className="gis-title-box">
                    <h1 className="gis-main-title">
                      {mapTitle.toUpperCase()}
                    </h1>
                    <div className="gis-subtitle">
                      Kelurahan Tamansari, Bandung
                    </div>
                    <div className="gis-sub-region">
                      Kecamatan Bandung Wetan, Kota Bandung
                    </div>
                  </div>

                  <div className="gis-divider"></div>

                  {/* Legend Box */}
                  <div className="gis-legend-box">
                    <h2 className="gis-legend-heading">Legenda</h2>

                    <div className="gis-legend-section">
                      <span className="gis-section-label">Jenis titik pemetaan ({stats.total}):</span>
                      {typeEntries.map(entry => <div className="gis-legend-item" key={`${entry.color}:${entry.label}`}><span className="legend-symbol symbol-dot" style={{ background: entry.color }} /><span className="legend-name">{entry.label} ({entry.count})</span></div>)}
                    </div>
                    {<div className="gis-legend-section gis-numbered-point-legend">
                      <span className="gis-section-label">Nomor & nama inisiatif:</span>
                      {pointEntries.map(entry => <div className="gis-legend-item" key={entry.id}><span className="legend-symbol symbol-dot" style={{ background: entry.color }} /><strong className="legend-point-number">{entry.number}</strong><span className="legend-name">{entry.name}</span></div>)}
                    </div>}
                    {!flowMapping && <div className="gis-legend-section">
                      <span className="gis-section-label">Batas Wilayah & Transportasi:</span>
                      <div className="gis-legend-item">
                        <span className="legend-symbol symbol-line line-kelurahan"></span>
                        <span className="legend-name">Batas Kelurahan Tamansari</span>
                      </div>
                      <div className="gis-legend-item">
                        <span className="legend-symbol symbol-line line-arteri"></span>
                        <span className="legend-name">Jalan Utama / Arteri</span>
                      </div>
                      <div className="gis-legend-item">
                        <span className="legend-symbol symbol-line line-lokal"></span>
                        <span className="legend-name">Jalan Lokal / Lingkungan</span>
                      </div>
                      <div className="gis-legend-item">
                        <span className="legend-symbol symbol-line line-sungai"></span>
                        <span className="legend-name">Sungai Cikapundung</span>
                      </div>
                    </div>}
                  </div>

                  <div className="gis-divider"></div>

                  {/* North Arrow & Scale Bar */}
                  <div className="gis-scale-compass-box">
                    {/* North Arrow SVG (Klasik Kartografi N) */}
                    <div className="gis-north-arrow">
                      <svg width="42" height="52" viewBox="0 0 100 120" fill="none">
                        <polygon points="50,15 35,65 50,55" fill="#1e293b" />
                        <polygon points="50,15 65,65 50,55" fill="#64748b" />
                        <polygon points="50,95 35,65 50,55" fill="#94a3b8" />
                        <polygon points="50,95 65,65 50,55" fill="#cbd5e1" />
                        <text x="50" y="12" textAnchor="middle" fontSize="16" fontWeight="bold" fill="#0f172a">
                          N
                        </text>
                      </svg>
                    </div>

                    {/* Scale block */}
                    <div className="gis-scale-block">
                      <div className="gis-scale-text">SKALA</div>
                      <div className="gis-sub-region">Lihat batang skala pada peta</div>
                    </div>
                  </div>

                  <div className="gis-divider"></div>

                  {/* Cartographic Metadata / Source */}
                  <div className="gis-metadata-box">
                    <div className="gis-meta-row">
                      <span className="meta-key">Tanggal Pembuatan:</span>
                      <span className="meta-val">{todayFormatted}</span>
                    </div>
                    <div className="gis-meta-row">
                      <span className="meta-key">Sistem Proyeksi:</span>
                      <span className="meta-val">Web Mercator (EPSG:3857)</span>
                    </div>
                    <div className="gis-meta-row">
                      <span className="meta-key">Sumber Data:</span>
                      <span className="meta-val">Survei Lapangan Tamansari & OpenStreetMap</span>
                    </div>
                    <div className="gis-meta-row">
                      <span className="meta-key">Total Terdata:</span>
                      <span className="meta-val">{stats.total} Inisiatif Sampah</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
export default MapExportModal;
