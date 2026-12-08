import { beforeEach, describe, expect, it, vi } from 'vitest';
import { validateAnnotation } from '../api/_lib/mapTypes';
import { getMapAnnotations, saveMapAnnotation } from '../api/_lib/mapAnnotations';
import { getGoogleSheetsClient, getGoogleSheetsConfig } from '../api/_lib/googleSheets';

vi.mock('../api/_lib/googleSheets', () => ({ getGoogleSheetsClient: vi.fn(), getGoogleSheetsConfig: vi.fn() }));
const input = { kind: 'flow' as const, name: 'Pengumpulan', color: '#16a34a', mode: 'manual' as const, waypoints: [[-6.9, 107.608], [-6.901, 107.609]] as [number, number][], geometry: [[-6.9, 107.608], [-6.901, 107.609]] as [number, number][] };
let rows: any[][];
let header: string[];
let update: ReturnType<typeof vi.fn>;
beforeEach(() => {
  rows = [];
  header = ['id', 'kind', 'name', 'color', 'mode', 'waypoints', 'geometry', 'created_at', 'updated_at', 'deleted_at', 'stroke_width'];
  update = vi.fn().mockImplementation(async ({ range, requestBody }) => {
    if (range.endsWith('!K1')) header[10] = requestBody.values[0][0];
    else if (range.endsWith('!A2:K2')) rows[0] = requestBody.values[0];
    return { data: {} };
  });
  const sheets = { spreadsheets: {
    get: vi.fn().mockResolvedValue({ data: { sheets: [{ properties: { title: 'waste_flows' } }] } }),
    values: {
      get: vi.fn().mockImplementation(async ({ range }) => ({ data: { values: range.endsWith('!A1:K1') ? [header] : rows } })),
      append: vi.fn().mockImplementation(async ({ requestBody }) => { rows.push(requestBody.values[0]); return { data: {} }; }),
      update,
    },
  } };
  vi.mocked(getGoogleSheetsClient).mockReturnValue(sheets as any);
  vi.mocked(getGoogleSheetsConfig).mockReturnValue({ spreadsheetId: 'test', sheetName: 'trash_locations', clientEmail: 'test@example.com', privateKey: 'test' });
});
describe('Flow stroke width', () => {
  it('validates the width and defaults legacy flow records to 4px', () => {
    expect(validateAnnotation(input).stroke_width).toBe(4);
    for (const width of [1, 4, 12]) expect(validateAnnotation({ ...input, stroke_width: width }).stroke_width).toBe(width);
    for (const width of [0, -1, 13, 2.5, NaN, Infinity, '5', null]) expect(() => validateAnnotation({ ...input, stroke_width: width })).toThrow('Ketebalan');
  });
  it('persists a custom width and loads it unchanged', async () => {
    const saved = await saveMapAnnotation({ ...input, stroke_width: 9 });
    expect(rows[0][10]).toBe(9);
    expect((await getMapAnnotations())[0].stroke_width).toBe(9);
    await saveMapAnnotation({ ...input, stroke_width: 2 }, saved.id);
    expect((await getMapAnnotations())[0].stroke_width).toBe(2);
    expect(rows[0][0]).toBe(saved.id);
    expect(rows[0][7]).toBe(saved.created_at);
    expect(rows[0][9]).toBe('');
  });
  it('migrates the header without removing existing routes', async () => {
    header = header.slice(0, 10);
    rows = [['old-flow', 'flow', input.name, input.color, input.mode, JSON.stringify(input.waypoints), JSON.stringify(input.geometry), 'created', 'updated', '']];
    const result = await getMapAnnotations();
    expect(result[0].id).toBe('old-flow');
    expect(result[0].stroke_width).toBe(4);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ range: "'waste_flows'!K1" }));
    expect(rows[0]).toHaveLength(10);
  });
});
