import L from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import { CircleMarker, Polygon, useMap, useMapEvents } from 'react-leaflet';
import { flowsApi, MapAnnotation, MapPoint, routeAlongRoad } from '../services/flows';
import { TrashLocation } from '../types/location';
import { FlowPreview } from './FlowPaths';
import { annotationWidth, DEFAULT_FLOW_WIDTH, MIN_FLOW_WIDTH, MAX_FLOW_WIDTH } from '../../api/_lib/mapTypes';

interface Props {
  locations: TrashLocation[];
  annotations: MapAnnotation[];
  onChange: (annotations: MapAnnotation[]) => void;
  onDrawingChange: (drawing: boolean) => void;
  onEditingChange: (id: string | undefined) => void;
  error?: string;
  onRetry: () => void;
}
export function FlowTools({ locations, annotations, onChange, onDrawingChange, onEditingChange, error, onRetry }: Props) {
  const map = useMap();
  const panel = useRef<HTMLDivElement>(null);
  const controller = useRef<AbortController>();
  const [open, setOpen] = useState(true);
  const [editing, setEditing] = useState(false);
  const [id, setId] = useState<string>();
  const [kind, setKind] = useState<'flow' | 'rw13-boundary'>('flow');
  const [mode, setMode] = useState<'road' | 'manual'>('road');
  const [name, setName] = useState('');
  const [color, setColor] = useState('#ea580c');
  const [strokeWidth, setStrokeWidth] = useState(DEFAULT_FLOW_WIDTH);
  const [points, setPoints] = useState<MapPoint[]>([]);
  const [geometry, setGeometry] = useState<MapPoint[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [picking, setPicking] = useState(false);
  const boundary = annotations.find(item => item.kind === 'rw13-boundary');

  useEffect(() => {
    if (panel.current) { L.DomEvent.disableClickPropagation(panel.current); L.DomEvent.disableScrollPropagation(panel.current); }
    return () => controller.current?.abort();
  }, []);
  useEffect(() => { onDrawingChange(picking); return () => onDrawingChange(false); }, [picking, onDrawingChange]);
  useEffect(() => { onEditingChange(editing && kind === 'flow' ? id : undefined); return () => onEditingChange(undefined); }, [editing, kind, id, onEditingChange]);
  useEffect(() => { map.getContainer().style.cursor = picking ? 'crosshair' : ''; return () => { map.getContainer().style.cursor = ''; }; }, [map, picking]);
  function changePoints(next: MapPoint[]) { setPoints(next); setGeometry([]); setMessage(''); }
  useMapEvents({ click(event) {
    if (picking && !busy) {
      if (points.length >= (mode === 'road' ? 20 : 100)) { setMessage('Batas jumlah titik tercapai.'); return; }
      changePoints([...points, [event.latlng.lat, event.latlng.lng]]);
    }
  } });
  function start(item?: MapAnnotation, boundaryMode = false) {
    setOpen(true); setEditing(true); setPicking(false); setId(item?.id);
    setKind(item?.kind || (boundaryMode ? 'rw13-boundary' : 'flow'));
    setName(item?.name || (boundaryMode ? 'Batas RW 13 — digitasi foto' : ''));
    setColor(item?.color || (boundaryMode ? '#7c3aed' : '#ea580c'));
    setStrokeWidth(item ? annotationWidth(item) : boundaryMode ? 2 : DEFAULT_FLOW_WIDTH);
    setMode(item?.mode || (boundaryMode ? 'manual' : 'road'));
    setPoints(item?.waypoints || []); setGeometry(item?.geometry || []); setMessage('');
  }
  function cancel() { controller.current?.abort(); setEditing(false); setPicking(false); setPoints([]); setGeometry([]); setMessage(''); }
  async function preview() {
    setBusy(true); setMessage(''); setPicking(false);
    const requestController = new AbortController();
    controller.current = requestController;
    const timeout = setTimeout(() => requestController.abort(), 15000);
    try { setGeometry(mode === 'road' ? await routeAlongRoad(points, requestController.signal) : points); }
    catch (err) { setMessage((err as Error).name === 'AbortError' ? 'Permintaan rute melebihi waktu. Coba lagi atau gambar manual.' : (err as Error).message); }
    finally { clearTimeout(timeout); setBusy(false); }
  }
  async function save() {
    if (picking) return;
    setBusy(true); setMessage('');
    try {
      const item = await flowsApi.save({ kind, name, color, stroke_width: strokeWidth, mode, waypoints: points, geometry }, id);
      onChange([...annotations.filter(old => old.id !== item.id), item]);
      if (kind === 'rw13-boundary') map.fitBounds(L.latLngBounds(item.geometry), { padding: [30, 30] });
      cancel();
    } catch (err) { setMessage((err as Error).message); }
    finally { setBusy(false); }
  }
  async function remove(item: MapAnnotation) {
    if (!window.confirm(`Hapus "${item.name}"? Data akan diarsipkan.`)) return;
    setBusy(true);
    try { await flowsApi.remove(item.id); onChange(annotations.filter(old => old.id !== item.id)); }
    catch (err) { setMessage((err as Error).message); }
    finally { setBusy(false); }
  }
  return <>
    {editing && kind === 'flow' && <FlowPreview points={geometry.length ? geometry : mode === 'manual' ? points : []} color={color} width={strokeWidth} />}
    {editing && kind === 'rw13-boundary' && points.length >= 3 && <Polygon positions={points} pathOptions={{ color, fillOpacity: .08, dashArray: '5 5' }} interactive={false} />}
    {editing && points.map((point, index) => <CircleMarker key={index} center={point} radius={5} pathOptions={{ color, fillColor: 'white', fillOpacity: 1 }} interactive={false} />)}
    <div className="flow-tools" ref={panel}>
      <button className="flow-tools-heading" onClick={() => setOpen(!open)} aria-expanded={open}>Aliran sampah · RW 13 <span>{open ? '−' : '+'}</span></button>
      {open && <div className="flow-tools-body">
        {error && <p className="flow-error" role="alert">{error} <button onClick={onRetry}>Muat ulang</button></p>}
        {!boundary && <p className="flow-note">Batas RW 13 belum tersedia dalam koordinat. Gunakan gambar batas sesuai foto acuan.</p>}
        {boundary && <p className="flow-note">Batas RW 13: digitasi partisipatif, perlu verifikasi lapangan.</p>}
        {!editing ? <>
          <div className="flow-actions"><button className="btn btn-primary" onClick={() => start()}>+ Buat alur</button><button className="btn btn-outline" onClick={() => start(boundary, true)}>{boundary ? 'Edit batas RW' : 'Gambar batas RW'}</button></div>
          {boundary && <button className="btn btn-outline" onClick={() => map.fitBounds(L.latLngBounds(boundary.geometry), { padding: [30, 30] })}>Fokus RW 13</button>}
          <ul className="flow-list">{annotations.filter(item => item.kind === 'flow').map(item => <li key={item.id}><i style={{ background: item.color }} /><span>{item.name}<small>{item.mode === 'road' ? 'Mengikuti jalan' : 'Gambar manual'}</small></span><button disabled={busy} onClick={() => start(item)} aria-label={`Edit ${item.name}`}>Edit</button><button disabled={busy} onClick={() => remove(item)} aria-label={`Hapus ${item.name}`}>Hapus</button></li>)}</ul>
        </> : <>
          <h3>{kind === 'flow' ? (id ? 'Edit alur' : 'Alur baru') : 'Digitasi batas RW 13'}</h3>
          <label>Keterangan<input value={name} maxLength={100} disabled={busy} onChange={event => setName(event.target.value)} placeholder="Contoh: Pengumpulan organik" /></label>
          <label>Warna<input type="color" value={color} disabled={busy} onChange={event => setColor(event.target.value)} /></label>
          {kind === 'flow' && <label className="flow-width-control" htmlFor="flow-stroke-width">Ketebalan garis <output htmlFor="flow-stroke-width">{strokeWidth} px</output><input id="flow-stroke-width" type="range" min={MIN_FLOW_WIDTH} max={MAX_FLOW_WIDTH} step={1} value={strokeWidth} disabled={busy} onChange={event => setStrokeWidth(Number(event.target.value))} /><span className="flow-width-sample" aria-hidden="true"><i style={{ borderTopWidth: strokeWidth, borderTopColor: color }} /></span></label>}
          {kind === 'flow' && <label>Cara menggambar<select value={mode} disabled={busy} onChange={event => { setMode(event.target.value as typeof mode); setGeometry([]); setPicking(false); }}><option value="road">Ikuti jalan / gang (jalan kaki)</option><option value="manual">Manual mengikuti klik peta</option></select></label>}
          {kind === 'flow' && <label>Tambahkan titik tersimpan<select disabled={busy} value="" onChange={event => { const location = locations.find(item => item.id === event.target.value); if (location) changePoints([...points, [location.latitude, location.longitude]]); }}><option value="">Pilih asal, perantara, atau tujuan…</option>{locations.map(location => <option key={location.id} value={location.id}>{location.label || location.waste_type}</option>)}</select></label>}
          <p className="flow-note">{kind === 'flow' ? 'Urutan klik: asal → titik perantara (opsional) → tujuan. Panah mengarah ke titik terakhir.' : 'Klik setiap sudut batas secara berurutan; bentuk akan ditutup otomatis. Foto acuan tidak memiliki koordinat, jadi cocokkan jalan dan sungai pada peta.'}</p>
          <div className="flow-actions"><button className={`btn ${picking ? 'btn-primary' : 'btn-outline'}`} disabled={busy} onClick={() => setPicking(!picking)}>{picking ? 'Selesai pilih titik' : 'Pilih titik di peta'}</button><button className="btn btn-outline" disabled={busy || !points.length} onClick={() => changePoints(points.slice(0, -1))}>Urungkan titik</button></div>
          <p className="flow-note">{points.length} titik dipilih</p>
          <div className="flow-actions"><button className="btn btn-outline" disabled={busy || points.length < (kind === 'flow' ? 2 : 3)} onClick={preview}>{busy ? 'Memproses…' : 'Pratinjau'}</button><button className="btn btn-primary" disabled={busy || picking || !name.trim() || geometry.length < (kind === 'flow' ? 2 : 3)} onClick={save}>Simpan</button><button className="btn btn-outline" disabled={busy} onClick={cancel}>Batal</button></div>
        </>}
        {message && <p className="flow-error" role="alert">{message}</p>}
        <p className="flow-attribution">Rute: <a href="https://routing.openstreetmap.de/about.html" target="_blank" rel="noreferrer">OSRM / FOSSGIS</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer">Perbaiki peta</a>. Saat Pratinjau, koordinat rute dikirim ke layanan rute publik.</p>
      </div>}
    </div>
  </>;
}
