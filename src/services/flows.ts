import type { AnnotationInput, MapAnnotation, MapPoint } from '../../api/_lib/mapTypes';
export type { AnnotationInput, MapAnnotation, MapPoint } from '../../api/_lib/mapTypes';

async function request<T>(method: string, body?: unknown, id?: string): Promise<T> {
  const response = await fetch(`/api/flows${id ? `?id=${encodeURIComponent(id)}` : ''}`, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const json = await response.json();
  if (!response.ok || !json.success) throw new Error(json.error || 'Gagal memproses gambar peta.');
  return json.data;
}
export const flowsApi = {
  list: () => request<MapAnnotation[]>('GET'),
  save: (input: AnnotationInput, id?: string) => request<MapAnnotation>(id ? 'PATCH' : 'POST', { ...input, id }),
  remove: (id: string) => request<void>('DELETE', undefined, id),
};

let lastRouteRequest = 0;
export async function routeAlongRoad(points: MapPoint[], signal?: AbortSignal): Promise<MapPoint[]> {
  if (points.length < 2 || points.length > 20) throw new Error('Pilih 2–20 titik untuk rute jalan.');
  if (Date.now() - lastRouteRequest < 1100) throw new Error('Tunggu sebentar sebelum menghitung rute berikutnya.');
  lastRouteRequest = Date.now();
  const coordinates = points.map(([lat, lng]) => `${lng},${lat}`).join(';');
  const base = import.meta.env.VITE_ROUTING_URL || 'https://routing.openstreetmap.de/routed-foot/route/v1/driving';
  const response = await fetch(`${base.replace(/\/$/, '')}/${coordinates}?overview=full&geometries=geojson&radiuses=${points.map(() => '60').join(';')}`, { signal });
  if (!response.ok) throw new Error('Layanan rute tidak tersedia. Coba lagi atau gunakan gambar manual.');
  const data = await response.json();
  const path: unknown = data.routes?.[0]?.geometry?.coordinates;
  if (data.code !== 'Ok' || !Array.isArray(path) || path.length < 2 || path.length > 1500) throw new Error('Jalan/gang tidak ditemukan di dekat titik pilihan. Tambahkan titik perantara atau gunakan gambar manual.');
  return path.map((point: unknown) => {
    if (!Array.isArray(point) || point.length !== 2 || !point.every(n => typeof n === 'number' && Number.isFinite(n)) || Math.abs(point[0]) > 180 || Math.abs(point[1]) > 90) throw new Error('Geometri rute dari server tidak valid.');
    return [point[1], point[0]];
  });
}
