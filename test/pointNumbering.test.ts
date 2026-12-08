import { describe, expect, it } from 'vitest';
import { createPointNumbers, numberedPointLegend, markerTextColor } from '../src/services/markerStyle';
import { TrashLocation } from '../src/types/location';

const point = (id: string, name: string, created: string, color: string): TrashLocation => ({ id, label: name, created_at: created, updated_at: created, latitude: -6.9, longitude: 107.608, waste_type: 'Titik Pengumpulan', condition: 'Baik', marker_color: color, marker_label: 'Tempat sampah' });
describe('Numbered flow points', () => {
  const points = [point('b', 'Bank sampah B', '2026-12-08T09:00:00Z', '#ff0000'), point('a', 'Bank sampah A', '2026-12-08T08:00:00Z', '#16a34a')];
  it('keeps map and export numbers deterministic regardless of response order', () => {
    const numbers = createPointNumbers(points);
    const exportNumbers = createPointNumbers([...points].reverse());
    expect(numbers.get('a')).toBe(1);
    expect(numbers.get('b')).toBe(2);
    expect([...numbers]).toEqual([...exportNumbers]);
  });
  it('retains full-inventory numbers after filtering and matches map colors', () => {
    expect(numberedPointLegend([points[0]], createPointNumbers(points))).toEqual([{ id: 'b', number: 2, name: 'Bank sampah B', color: '#ff0000' }]);
  });
  it('places initiative names rather than category descriptions in the numbered list', () => {
    expect(numberedPointLegend(points).map(entry => entry.name)).toEqual(['Bank sampah A', 'Bank sampah B']);
    expect(numberedPointLegend([{ ...points[0], label: '' }])[0].name).toBe('Inisiatif tanpa nama');
  });
  it('chooses readable number colors on light and dark symbols', () => {
    expect(markerTextColor('#ffffff')).toBe('#0f172a');
    expect(markerTextColor('#ffff00')).toBe('#0f172a');
    expect(markerTextColor('#000000')).toBe('#ffffff');
    expect(markerTextColor('#ff0000')).toBe('#ffffff');
  });
});
