import { describe, expect, it, vi } from 'vitest';
import { validateAnnotation } from '../api/_lib/mapTypes';
import { validateCreateLocation, validateUpdateLocation } from '../api/_lib/validation';
import { rowToTrashLocation, updateLocation } from '../api/_lib/googleSheets';
import { markerLegend, markerStyle } from '../src/services/markerStyle';

const row = ['id-1', '-6.9', '107.608', 'Bank Sampah', 'Rusak', 'Bank A', '', '2026-12-08', '2026-12-08', '', '', '', '#22c55e', 'Tempat sampah'];
const base = { latitude: -6.9, longitude: 107.608, waste_type: 'Bank Sampah', condition: 'Baik' };
describe('Custom map symbols', () => {
  it('groups legend descriptions independently of initiative names', () => {
    const location = rowToTrashLocation(row)!;
    const entries = markerLegend([
      { ...location, label: 'Bank Sampah RT 01' },
      { ...location, id: 'id-2', label: 'Bank Sampah RT 02' },
    ]);
    expect(entries).toEqual([{ color: '#22c55e', label: 'Tempat sampah', count: 2 }]);
    expect(markerLegend([{ ...location, label: 'Nama inisiatif', marker_label: undefined }])[0].label).toBe('Bank Sampah');
  });
  it('preserves colors and legend labels and rejects injected color strings', () => {
    const result = validateCreateLocation({ ...base, marker_color: '#22c55e', marker_label: ' Tempat sampah ' });
    expect(result.data?.marker_color).toBe('#22c55e');
    expect(result.data?.marker_label).toBe('Tempat sampah');
    expect(validateCreateLocation({ ...base, marker_color: 'red; background:url(evil)' }).valid).toBe(false);
    expect(validateUpdateLocation({ id: 'id', marker_color: '<script>' }).valid).toBe(false);
  });
  it('does not use the legacy condition to color points', () => {
    const location = rowToTrashLocation(row)!;
    expect(markerStyle(location)).toEqual({ color: '#22c55e', label: 'Tempat sampah' });
    expect(markerLegend([location, { ...location, id: 'id-2', condition: 'Penuh' }])).toEqual([{ color: '#22c55e', label: 'Tempat sampah', count: 2 }]);
    expect(markerStyle({ ...location, marker_color: undefined, marker_label: undefined })).toEqual({ color: '#16a34a', label: 'Bank Sampah' });
  });
  it('keeps custom symbols when editing an unrelated location field', async () => {
    const update = vi.fn().mockResolvedValue({ data: {} });
    const sheets = { spreadsheets: { values: { get: vi.fn().mockResolvedValue({ data: { values: [row] } }), update } } } as any;
    const config = { spreadsheetId: 'test', sheetName: 'trash_locations', clientEmail: 'test@example.com', privateKey: 'test' };
    const result = await updateLocation({ id: 'id-1', label: 'Nama baru' }, sheets, config);
    expect(result.marker_color).toBe('#22c55e');
    expect(result.marker_label).toBe('Tempat sampah');
    const values = update.mock.calls[0][0].requestBody.values[0];
    expect(values[11]).toBe('#22c55e');
    expect(values[12]).toBe('Tempat sampah');
  });
});
describe('Flow and boundary geometry validation', () => {
  const flow = { kind: 'flow', name: 'Organik', color: '#ea580c', mode: 'road', waypoints: [[-6.9, 107.608], [-6.901, 107.609]], geometry: [[-6.9, 107.608], [-6.9002, 107.6085], [-6.901, 107.609]] };
  it('accepts a curved road geometry and retains its intermediate vertices', () => {
    expect(validateAnnotation(flow).geometry).toHaveLength(3);
  });
  it('rejects invalid coordinates, unbounded payloads, and invalid colors', () => {
    expect(() => validateAnnotation({ ...flow, geometry: [[NaN, 100], [0, 0]] })).toThrow();
    expect(() => validateAnnotation({ ...flow, waypoints: [[0, 190], [0, 0]] })).toThrow();
    expect(() => validateAnnotation({ ...flow, geometry: Array(1501).fill([0, 0]) })).toThrow();
    expect(() => validateAnnotation({ ...flow, color: 'url(evil)' })).toThrow();
  });
  it('requires at least three corners and manual drawing for RW boundaries', () => {
    expect(() => validateAnnotation({ ...flow, kind: 'rw13-boundary', mode: 'manual' })).toThrow();
    expect(validateAnnotation({ ...flow, kind: 'rw13-boundary', mode: 'manual', waypoints: flow.geometry }).kind).toBe('rw13-boundary');
  });
});
