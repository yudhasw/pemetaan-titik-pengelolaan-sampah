export type MapPoint = [number, number]; // latitude, longitude
export interface MapAnnotation {
  id: string;
  kind: 'flow' | 'rw13-boundary';
  name: string;
  color: string;
  stroke_width?: number;
  mode: 'road' | 'manual';
  waypoints: MapPoint[];
  geometry: MapPoint[];
  created_at: string;
  updated_at: string;
}
export type AnnotationInput = Omit<MapAnnotation, 'id' | 'created_at' | 'updated_at'>;

export const MIN_FLOW_WIDTH = 1;
export const MAX_FLOW_WIDTH = 12;
export const DEFAULT_FLOW_WIDTH = 4;
export function annotationWidth(annotation: { kind: MapAnnotation['kind']; stroke_width?: number }) {
  return annotation.stroke_width ?? (annotation.kind === 'flow' ? DEFAULT_FLOW_WIDTH : 2);
}

export function validateAnnotation(payload: unknown): AnnotationInput {
  if (!payload || typeof payload !== 'object') throw new Error('Data alur tidak valid.');
  const p = payload as Record<string, unknown>;
  if (p.kind !== 'flow' && p.kind !== 'rw13-boundary') throw new Error('Jenis gambar tidak valid.');
  if (typeof p.name !== 'string' || !p.name.trim() || p.name.length > 100) throw new Error('Nama wajib diisi, maksimal 100 karakter.');
  if (typeof p.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(p.color)) throw new Error('Kode warna tidak valid.');
  if (p.stroke_width !== undefined && (typeof p.stroke_width !== 'number' || !Number.isInteger(p.stroke_width) || p.stroke_width < MIN_FLOW_WIDTH || p.stroke_width > MAX_FLOW_WIDTH)) throw new Error('Ketebalan garis harus berupa angka bulat 1–12 px.');
  if (p.mode !== 'road' && p.mode !== 'manual') throw new Error('Mode gambar tidak valid.');
  const validPoints = (points: unknown, min: number, max: number): points is MapPoint[] => Array.isArray(points) && points.length >= min && points.length <= max && points.every(point => Array.isArray(point) && point.length === 2 && point.every(n => typeof n === 'number' && Number.isFinite(n)) && Math.abs(point[0]) <= 90 && Math.abs(point[1]) <= 180);
  const min = p.kind === 'flow' ? 2 : 3;
  if (!validPoints(p.waypoints, min, 100) || !validPoints(p.geometry, min, 1500)) throw new Error('Koordinat gambar tidak valid atau terlalu banyak.');
  if (new Set(p.waypoints.map(point => point.join(','))).size < min || new Set(p.geometry.map(point => point.join(','))).size < min) throw new Error('Pilih titik yang berbeda untuk menggambar alur atau batas.');
  if (JSON.stringify(p.geometry).length > 45000) throw new Error('Geometri terlalu rinci untuk disimpan. Kurangi jumlah titik.');
  if (p.kind === 'rw13-boundary' && p.mode !== 'manual') throw new Error('Batas RW harus digambar manual.');
  return { kind: p.kind, name: p.name.trim(), color: p.color, stroke_width: annotationWidth({ kind: p.kind, stroke_width: p.stroke_width as number | undefined }), mode: p.mode, waypoints: p.waypoints, geometry: p.geometry };
}
