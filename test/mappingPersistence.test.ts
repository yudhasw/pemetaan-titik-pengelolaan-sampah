import { describe, expect, it, vi } from 'vitest';
import { createLocation, rowToTrashLocation, SHEET_COLUMNS, updateLocation } from '../api/_lib/googleSheets';
import { validateCreateLocation, validateUpdateLocation } from '../api/_lib/validation';
import { belongsToMapping } from '../src/types/mapping';

const config = { spreadsheetId: 'test', sheetName: 'trash_locations', clientEmail: 'test@example.com', privateKey: 'test' };
describe('Map membership persistence', () => {
  it('saves the selected map and retains it after reloading a custom-category point', async () => {
    const dto = validateCreateLocation({ latitude: -6.9, longitude: 107.608, waste_type: 'Sumber Air', condition: 'Baik', mapping_type: 'flow' }).data!;
    expect(dto.mapping_type).toBe('flow');
    const append = vi.fn().mockResolvedValue({ data: {} });
    const sheets = { spreadsheets: { values: { get: vi.fn().mockResolvedValue({ data: { values: [[...SHEET_COLUMNS]] } }), append } } } as any;
    const created = await createLocation(dto, sheets, config);
    const writtenRow = append.mock.calls[0][0].requestBody.values[0];
    expect(created.mapping_type).toBe('flow');
    expect(writtenRow[14]).toBe('flow');
    const reloaded = rowToTrashLocation(writtenRow)!;
    expect(belongsToMapping(reloaded, 'flow')).toBe(true);
    expect(belongsToMapping(reloaded, 'spatial')).toBe(false);
  });
  it.each([true, false])('retains flow membership when editing a category (explicit map: %s)', async explicit => {
    const row = ['id-1', '-6.9', '107.608', 'Titik Pengumpulan', 'Baik', '', '', 'created', 'updated', '', '', '', '', '', ...(explicit ? ['flow'] : [])];
    const update = vi.fn().mockResolvedValue({ data: {} });
    const sheets = { spreadsheets: { values: { get: vi.fn().mockResolvedValue({ data: { values: [row] } }), update } } } as any;
    const result = await updateLocation({ id: 'id-1', waste_type: 'Kategori bebas' }, sheets, config);
    expect(result.mapping_type).toBe('flow');
    expect(update.mock.calls[0][0].requestBody.values[0][13]).toBe('flow');
    expect(belongsToMapping(result, 'flow')).toBe(true);
  });
  it('only accepts the two location maps', () => {
    expect(validateCreateLocation({ latitude: -6.9, longitude: 107.608, waste_type: 'Bank Sampah', condition: 'Baik', mapping_type: 'institutions' }).errors.mapping_type).toBeDefined();
    expect(validateUpdateLocation({ id: 'id', mapping_type: 'invalid' }).valid).toBe(false);
    expect(validateUpdateLocation({ id: 'id', mapping_type: 'flow' }).data?.mapping_type).toBe('flow');
  });
});
