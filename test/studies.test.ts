import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getGoogleSheetsClient, getGoogleSheetsConfig } from '../api/_lib/googleSheets';
import { deleteStudyRecord, getStudyData, saveStudyRecords, setupStudyData, STUDY_TABLES } from '../api/_lib/studies';
import { Actor, SeasonalEntry, SeasonalTopic, validateStudyItem } from '../api/_lib/studyTypes';

vi.mock('../api/_lib/googleSheets', () => ({ getGoogleSheetsClient: vi.fn(), getGoogleSheetsConfig: vi.fn() }));
type MemorySheet = { id: number; rows: any[][] };
let memory: Map<string, MemorySheet>;
let batchUpdate: ReturnType<typeof vi.fn>;
function tableFor(range: string) {
  const name = range.split('!')[0].replace(/^'|'$/g, '');
  const table = memory.get(name);
  if (!table) throw new Error(`Missing worksheet ${name}`);
  return table;
}
const readRange = (range: string) => ({ values: range.includes('A1:') ? [tableFor(range).rows[0] || []] : tableFor(range).rows.slice(1) });
beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-09T00:00:00Z'));
  memory = new Map([['trash_locations', { id: 100, rows: [['id', 'label'], ['old-map-point', 'Tetap ada']] }]]);
  const decodeCells = (row: any) => row.values.map((cell: any) => Object.values(cell.userEnteredValue)[0]);
  batchUpdate = vi.fn().mockImplementation(async ({ requestBody }) => {
    for (const request of requestBody.requests) {
      if (request.addSheet) {
        const title = request.addSheet.properties.title;
        memory.set(title, { id: memory.size + 1, rows: [] });
      }
      if (request.appendCells) {
        const table = [...memory.values()].find(item => item.id === request.appendCells.sheetId)!;
        table.rows.push(...request.appendCells.rows.map(decodeCells));
      }
      if (request.updateCells) {
        const table = [...memory.values()].find(item => item.id === request.updateCells.start.sheetId)!;
        request.updateCells.rows.forEach((row: any, index: number) => { table.rows[request.updateCells.start.rowIndex + index] = decodeCells(row); });
      }
    }
    return { data: {} };
  });
  const client = { spreadsheets: {
    get: vi.fn().mockImplementation(async () => ({ data: { properties: { title: 'Test workbook' }, sheets: [...memory].map(([title, table]) => ({ properties: { title, sheetId: table.id } })) } })),
    batchUpdate,
    values: {
      get: vi.fn().mockImplementation(async ({ range }) => ({ data: readRange(range) })),
      batchGet: vi.fn().mockImplementation(async ({ ranges }) => ({ data: { valueRanges: ranges.map(readRange) } })),
      batchUpdate: vi.fn().mockImplementation(async ({ requestBody }) => {
        for (const item of requestBody.data) {
          const offset = item.range.includes('!M1:') ? 12 : 0;
          const table = tableFor(item.range);
          table.rows[0] ||= [];
          item.values[0].forEach((value: unknown, index: number) => { table.rows[0][offset + index] = value; });
        }
        return { data: {} };
      }),
      update: vi.fn().mockImplementation(async ({ range, requestBody }) => {
        const table = tableFor(range);
        const address = range.split('!')[1];
        const [, column, row] = address.match(/^([A-Z]+)(\d+)$/)!;
        table.rows[Number(row) - 1][column.charCodeAt(0) - 65] = requestBody.values[0][0];
        return { data: {} };
      }),
    },
  } };
  vi.mocked(getGoogleSheetsClient).mockReturnValue(client as any);
  vi.mocked(getGoogleSheetsConfig).mockReturnValue({ spreadsheetId: 'fake-workbook', sheetName: 'trash_locations', clientEmail: 'test@example.com', privateKey: 'test' });
});
afterEach(() => vi.useRealTimers());

describe('Shared study storage', () => {
  it('extends legacy actor headers without moving or overwriting existing data', async () => {
    await setupStudyData();
    const actors = memory.get('actors')!;
    actors.rows = actors.rows.map(row => row.slice(0, 12));
    const legacy = actors.rows.slice(1).map(row => [...row]);
    const data = await getStudyData();
    expect(actors.rows[0]).toEqual([...STUDY_TABLES.actors.columns]);
    expect(actors.rows.slice(1)).toEqual(legacy);
    expect(data.actors[0]).toMatchObject({ diagram_x: null, diagram_y: null, diagram_pinned: false });
  });
  it('persists independent role rankings, coordinates, and pin state across reloads', async () => {
    await setupStudyData();
    const actor = (await getStudyData()).actors[0];
    const rankings = { decision_maker: 1, coordinator: 3, daily_operator: 5, supporter: null };
    vi.advanceTimersByTime(1000);
    const [saved] = await saveStudyRecords('actors', [{ ...actor, role_rankings: rankings, diagram_x: 300, diagram_y: 400, diagram_pinned: true }]) as Actor[];
    expect((await getStudyData()).actors.find(item => item.id === actor.id)).toMatchObject({ role_rankings: rankings, diagram_x: 300, diagram_y: 400, diagram_pinned: true });
    vi.advanceTimersByTime(1000);
    await saveStudyRecords('actors', [{ ...saved, role_rankings: { ...rankings, coordinator: 2 }, diagram_pinned: false }]);
    expect((await getStudyData()).actors.find(item => item.id === actor.id)).toMatchObject({ role_rankings: { ...rankings, coordinator: 2 }, diagram_x: 300, diagram_y: 400, diagram_pinned: false });
    await deleteStudyRecord('actors', actor.id, (await getStudyData()).actors.find(item => item.id === actor.id)!.updated_at);
    expect((await getStudyData()).actors.some(item => item.id === actor.id)).toBe(false);
    expect(memory.get('actors')!.rows[1][12]).toContain('coordinator');
  });
  it('creates all three worksheets and headers, seeds known names, and leaves map data intact', async () => {
    const originalMap = JSON.stringify(memory.get('trash_locations'));
    const result = await setupStudyData();
    expect(result.tabs.map(tab => tab.records)).toEqual([10, 3, 0]);
    for (const table of Object.values(STUDY_TABLES)) expect(memory.get(table.title)?.rows[0]).toEqual([...table.columns]);
    expect(JSON.stringify(memory.get('trash_locations'))).toBe(originalMap);
    await setupStudyData();
    expect((await getStudyData()).actors).toHaveLength(10);
  });
  it('saves roles and power ranking and rejects an outdated revision', async () => {
    await setupStudyData();
    const actor = (await getStudyData()).actors[0];
    vi.advanceTimersByTime(1000);
    const [saved] = await saveStudyRecords('actors', [{ ...actor, decision_maker: true, power_ranking: 4 }]) as Actor[];
    expect((await getStudyData()).actors.find(item => item.id === actor.id)).toMatchObject({ decision_maker: true, power_ranking: 4 });
    await expect(saveStudyRecords('actors', [{ ...actor, name: 'Versi lama' }])).rejects.toThrow('perangkat lain');
    await expect(deleteStudyRecord('actors', saved.id, actor.updated_at)).rejects.toThrow('perangkat lain');
  });
  it('archives actors without deleting sheet rows', async () => {
    await setupStudyData();
    const actor = (await getStudyData()).actors[0];
    const rowCount = memory.get('actors')!.rows.length;
    await deleteStudyRecord('actors', actor.id, actor.updated_at);
    expect((await getStudyData()).actors).toHaveLength(9);
    expect(memory.get('actors')!.rows.length).toBe(rowCount);
    expect(memory.get('actors')!.rows[1][11]).toBeTruthy();
  });
  it('saves new and existing calendar cells in one batch and separates years', async () => {
    await setupStudyData();
    const topic = (await getStudyData()).topics[0];
    const [old] = await saveStudyRecords('entries', [{ topic_id: topic.id, year: 2026, month: 1, value: '100', notes: 'kg/hari' }]) as SeasonalEntry[];
    vi.advanceTimersByTime(1000);
    batchUpdate.mockClear();
    await saveStudyRecords('entries', [{ ...old, value: '120' }, { topic_id: topic.id, year: 2027, month: 1, value: '80' }]);
    expect(batchUpdate).toHaveBeenCalledTimes(1);
    const data = await getStudyData();
    expect(data.entries).toHaveLength(2);
    expect(data.entries.find(item => item.year === 2026)?.value).toBe('120');
    expect(data.entries.find(item => item.year === 2027)?.value).toBe('80');
    expect(data.entries.find(item => item.year === 2026)?.notes).toBe('kg/hari');
  });
  it('rejects calendar entries for an archived topic while retaining old notes', async () => {
    await setupStudyData();
    const topic = (await getStudyData()).topics[0];
    await saveStudyRecords('entries', [{ topic_id: topic.id, year: 2026, month: 1, value: 'Hujan' }]);
    await deleteStudyRecord('topics', topic.id, topic.updated_at);
    await expect(saveStudyRecords('entries', [{ topic_id: topic.id, year: 2026, month: 2, value: 'Hujan' }])).rejects.toThrow('Topik kalender');
    expect(memory.get('seasonal_entries')!.rows).toHaveLength(2);
  });
  it('allows topic edits and prevents duplicate names or incompatible headers', async () => {
    await setupStudyData();
    const [topic] = await saveStudyRecords('topics', [{ name: 'Energi', unit: 'kWh', sort_order: 4 }], true) as SeasonalTopic[];
    vi.advanceTimersByTime(1000);
    await saveStudyRecords('topics', [{ ...topic, unit: 'kWh/hari' }]);
    await expect(saveStudyRecords('topics', [{ name: 'Energi', unit: '' }], true)).rejects.toThrow('Nama sudah digunakan');
    memory.get('actors')!.rows[0][0] = 'wrong_header';
    await expect(getStudyData()).rejects.toThrow('Header tab actors');
  });
});
describe('Study input validation', () => {
  it('rejects invalid per-role ranks, coordinates, or pins without a location', () => {
    for (const rank of [0, 6, 1.5, '2']) expect(() => validateStudyItem('actors', { name: 'RW', role_rankings: { coordinator: rank } })).toThrow();
    for (const position of [{ diagram_x: 5 }, { diagram_x: NaN, diagram_y: 10 }, { diagram_x: 1101, diagram_y: 10 }, { diagram_pinned: true }, { diagram_pinned: 'TRUE' }]) expect(() => validateStudyItem('actors', { name: 'RW', ...position })).toThrow();
    expect(validateStudyItem('actors', { name: 'RW', coordinator: true, influence: 3 })).toMatchObject({ role_rankings: { coordinator: 3, decision_maker: null } });
  });
  it('validates role booleans, proximity, influence, year and month', () => {
    expect(() => validateStudyItem('actors', { name: 'RW', power_ranking: 0 })).toThrow();
    expect(() => validateStudyItem('actors', { name: 'RW', power_ranking: 6 })).toThrow();
    expect(() => validateStudyItem('actors', { name: 'RW', power_ranking: 1.5 })).toThrow();
    expect(validateStudyItem('actors', { name: 'RW', power_ranking: 2 })).toMatchObject({ power_ranking: 2, influence: 2 });
    expect(validateStudyItem('actors', { name: 'RW', power_ranking: null, influence: 4 })).toMatchObject({ power_ranking: null, influence: null });
    expect(() => validateStudyItem('actors', { name: 'RW', decision_maker: 'TRUE' })).toThrow();
    expect(() => validateStudyItem('actors', { name: 'RW', influence: 6 })).toThrow();
    expect(() => validateStudyItem('actors', { name: 'RW', proximity: 'Sangat dekat' })).toThrow();
    expect(() => validateStudyItem('entries', { topic_id: 'id', year: 2026, month: 13 })).toThrow();
    expect(() => validateStudyItem('entries', { topic_id: 'id', year: '2026', month: 1 })).toThrow();
    expect(validateStudyItem('actors', { name: ' RW ' })).toMatchObject({ name: 'RW', proximity: '', influence: null, decision_maker: false });
  });
});
