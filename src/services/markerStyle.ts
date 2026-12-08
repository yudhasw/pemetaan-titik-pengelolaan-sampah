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
