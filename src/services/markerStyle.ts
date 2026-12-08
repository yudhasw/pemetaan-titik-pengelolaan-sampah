import { TrashLocation } from '../types/location';

export const DEFAULT_MARKER_COLOR = '#16a34a';
export const safeColor = (color?: string) => color && /^#[0-9a-f]{6}$/i.test(color) ? color : DEFAULT_MARKER_COLOR;
export function markerStyle(location: TrashLocation) {
  return { color: safeColor(location.marker_color), label: location.marker_label || location.waste_type || 'Titik lokasi' };
}
export function markerLegend(locations: TrashLocation[]) {
  const entries = new Map<string, { color: string; label: string; count: number }>();
  for (const location of locations) {
    const style = markerStyle(location);
    const key = `${style.color.toLowerCase()}:${style.label}`;
    const previous = entries.get(key);
    entries.set(key, { ...style, count: (previous?.count || 0) + 1 });
  }
  return [...entries.values()];
}

// Number from the full inventory, so filtering a map does not renumber its points.
export function createPointNumbers(locations: TrashLocation[]): ReadonlyMap<string, number> {
  const sorted = [...locations].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
  return new Map(sorted.map((location, index) => [location.id, index + 1]));
}
export function numberedPointLegend(locations: TrashLocation[], numbers = createPointNumbers(locations)) {
  return locations.map(location => ({ id: location.id, number: numbers.get(location.id)!, name: location.label?.trim() || 'Inisiatif tanpa nama', color: markerStyle(location).color }))
    .sort((a, b) => a.number - b.number);
}
export function markerTextColor(color: string) {
  const hex = safeColor(color).slice(1);
  const [r, g, b] = [0, 2, 4].map(index => parseInt(hex.slice(index, index + 2), 16));
  return r * .299 + g * .587 + b * .114 > 160 ? '#0f172a' : '#ffffff';
}
