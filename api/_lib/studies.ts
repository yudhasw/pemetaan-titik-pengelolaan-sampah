import crypto from 'crypto';
import { getGoogleSheetsClient, getGoogleSheetsConfig } from './googleSheets.js';
import { ACTOR_ROLES, DEFAULT_ACTOR_NAMES, DEFAULT_TOPIC_NAMES, StudyData, StudyError, StudyItem, StudyResource, validateStudyItem } from './studyTypes.js';

export const STUDY_TABLES = {
  actors: { title: 'actors', columns: ['id', 'name', 'decision_maker', 'coordinator', 'daily_operator', 'supporter', 'proximity', 'influence', 'notes', 'created_at', 'updated_at', 'deleted_at', 'role_rankings', 'diagram_x', 'diagram_y', 'diagram_pinned'] },
  topics: { title: 'seasonal_topics', columns: ['id', 'name', 'unit', 'sort_order', 'created_at', 'updated_at', 'deleted_at'] },
  entries: { title: 'seasonal_entries', columns: ['id', 'topic_id', 'year', 'month', 'value', 'notes', 'created_at', 'updated_at', 'deleted_at'] },
} as const;
const resources: StudyResource[] = ['actors', 'topics', 'entries'];
function context() {
  return { sheets: getGoogleSheetsClient(), spreadsheetId: getGoogleSheetsConfig().spreadsheetId };
}
const columnLetter = (length: number) => String.fromCharCode(64 + length);
const rangeFor = (resource: StudyResource, rows = '2:') => {
  const table = STUDY_TABLES[resource];
  const [start, end] = rows.split(':');
  return `'${table.title}'!A${start}:${columnLetter(table.columns.length)}${end || ''}`;
};
export async function ensureStudySheets() {
  const { sheets, spreadsheetId } = context();
  const meta = await sheets.spreadsheets.get({ spreadsheetId, fields: 'spreadsheetId,spreadsheetUrl,properties.title,sheets.properties' });
  const existing = meta.data.sheets || [];
  const missing = resources.filter(resource => !existing.some(sheet => sheet.properties?.title === STUDY_TABLES[resource].title));
  if (missing.length) {
    try {
      await sheets.spreadsheets.batchUpdate({ spreadsheetId, requestBody: { requests: missing.map(resource => ({ addSheet: { properties: { title: STUDY_TABLES[resource].title, gridProperties: { frozenRowCount: 1 } } } })) } });
    } catch (error) {
      const retry = await sheets.spreadsheets.get({ spreadsheetId, fields: 'sheets.properties' });
      if (missing.some(resource => !retry.data.sheets?.some(sheet => sheet.properties?.title === STUDY_TABLES[resource].title))) throw error;
    }
  }
  const headers = await sheets.spreadsheets.values.batchGet({ spreadsheetId, ranges: resources.map(resource => rangeFor(resource, '1:1')) });
  const empty: StudyResource[] = [];
  const extensions: { range: string; values: string[][] }[] = [];
  resources.forEach((resource, index) => {
    const values = headers.data.valueRanges?.[index]?.values?.[0] || [];
    if (!values.some(value => value !== '')) empty.push(resource);
    else if (resource === 'actors' && values.length === 12 && STUDY_TABLES.actors.columns.slice(0, 12).every((name, col) => values[col] === name)) extensions.push({ range: "'actors'!M1:P1", values: [[...STUDY_TABLES.actors.columns.slice(12)]] });
    else if (STUDY_TABLES[resource].columns.some((name, col) => values[col] !== name)) throw new StudyError(`Header tab ${STUDY_TABLES[resource].title} tidak sesuai. Data tidak diubah.`, 409);
  });
  if (empty.length) await sheets.spreadsheets.values.batchUpdate({ spreadsheetId, requestBody: { valueInputOption: 'RAW', data: empty.map(resource => ({ range: rangeFor(resource, '1:1'), values: [[...STUDY_TABLES[resource].columns]] })) } });
  if (extensions.length) await sheets.spreadsheets.values.batchUpdate({ spreadsheetId, requestBody: { valueInputOption: 'RAW', data: extensions } });
  const finalSheets = missing.length ? (await sheets.spreadsheets.get({ spreadsheetId, fields: 'sheets.properties' })).data.sheets || [] : existing;
  const sheetIds = Object.fromEntries(resources.map(resource => [resource, finalSheets.find(sheet => sheet.properties?.title === STUDY_TABLES[resource].title)!.properties!.sheetId!])) as Record<StudyResource, number>;
  return { spreadsheetId, spreadsheetUrl: meta.data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`, title: meta.data.properties?.title, sheetIds };
}
function decode(resource: StudyResource, row: unknown[]): StudyItem | null {
  const columns = STUDY_TABLES[resource].columns;
  const data: Record<string, unknown> = Object.fromEntries(columns.map((key, index) => [key, row[index] ?? '']));
  if (!data.id || data.deleted_at) return null;
  if (resource === 'actors') {
    ACTOR_ROLES.forEach(({ key }) => { data[key] = data[key] === true || String(data[key]).toUpperCase() === 'TRUE'; });
    data.influence = data.influence === '' ? null : Number(data.influence);
    if (data.role_rankings) {
      try { data.role_rankings = JSON.parse(String(data.role_rankings)); }
      catch { throw new StudyError('Ranking per peran di Sheet tidak valid.', 409); }
    } else delete data.role_rankings;
    data.diagram_x = data.diagram_x === '' ? null : Number(data.diagram_x);
    data.diagram_y = data.diagram_y === '' ? null : Number(data.diagram_y);
    data.diagram_pinned = data.diagram_pinned === true || String(data.diagram_pinned).toUpperCase() === 'TRUE';
  } else if (resource === 'topics') data.sort_order = Number(data.sort_order || 0);
  else { data.year = Number(data.year); data.month = Number(data.month); data.value = String(data.value); data.notes = String(data.notes); }
  return { ...validateStudyItem(resource, data), id: String(data.id), created_at: String(data.created_at), updated_at: String(data.updated_at) } as unknown as StudyItem;
}
async function readRows(resource: StudyResource) {
  const { sheets, spreadsheetId } = context();
  const response = await sheets.spreadsheets.values.get({ spreadsheetId, range: rangeFor(resource) });
  return response.data.values || [];
}
export async function getStudyData(): Promise<StudyData> {
  await ensureStudySheets();
  const { sheets, spreadsheetId } = context();
  const response = await sheets.spreadsheets.values.batchGet({ spreadsheetId, ranges: resources.map(resource => rangeFor(resource)) });
  const result = {} as StudyData;
  resources.forEach((resource, index) => {
    const rows = response.data.valueRanges?.[index]?.values || [];
    (result[resource] as StudyItem[]) = rows.map(row => decode(resource, row)).filter((item): item is StudyItem => item !== null);
  });
  return result;
}
export async function saveStudyRecords(resource: StudyResource, raw: unknown, creating = false): Promise<StudyItem[]> {
  if (!Array.isArray(raw) || !raw.length || raw.length > 240) throw new StudyError('Simpan 1–240 baris dalam satu permintaan.');
  const prepared = raw.map(item => ({ raw: item as Record<string, unknown>, data: validateStudyItem(resource, item) }));
  const { sheetIds } = await ensureStudySheets();
  const { sheets, spreadsheetId } = context();
  const rows = await readRows(resource);
  const active = rows.map((row, index) => ({ item: decode(resource, row), row: index + 2 })).filter(record => record.item !== null);
  if (resource === 'entries') {
    const topics = (await readRows('topics')).map(row => decode('topics', row)).filter(Boolean);
    if (prepared.some(({ data }) => !topics.some(topic => topic?.id === data.topic_id))) throw new StudyError('Topik kalender tidak ditemukan atau sudah dihapus.', 409);
  }
  const seen = new Set<string>();
  const updates: { row: number; cells: unknown[] }[] = [];
  const additions: unknown[][] = [];
  const saved: StudyItem[] = [];
  const now = new Date().toISOString();
  for (const { raw: p, data } of prepared) {
    const key = resource === 'entries' ? `${data.topic_id}:${data.year}:${data.month}` : String(p.id || crypto.randomUUID());
    if (seen.has(key)) throw new StudyError('Baris duplikat dalam permintaan.');
    seen.add(key);
    const match = resource === 'entries'
      ? active.find(({ item }) => item && 'topic_id' in item && `${item.topic_id}:${item.year}:${item.month}` === key)
      : active.find(({ item }) => item?.id === p.id);
    if (resource !== 'entries' && !creating && !match) throw new StudyError('Data sudah dihapus atau tidak ditemukan.', 409);
    if (creating && match) throw new StudyError('ID sudah digunakan.', 409);
    if (match && p.updated_at !== match.item!.updated_at) throw new StudyError('Data berubah di perangkat lain. Muat ulang sebelum menyimpan.', 409);
    if (!match && p.id) throw new StudyError('Data tidak ditemukan. Muat ulang terlebih dahulu.', 409);
    if (resource !== 'entries') {
      const duplicate = [...active.map(record => record.item), ...saved].some(item => item && 'name' in item && item.id !== p.id && item.name.trim().toLocaleLowerCase('id') === String(data.name).toLocaleLowerCase('id'));
      if (duplicate) throw new StudyError('Nama sudah digunakan.');
    }
    const item = { ...data, id: match?.item?.id || crypto.randomUUID(), created_at: match?.item?.created_at || now, updated_at: now, deleted_at: '' } as unknown as StudyItem;
    const cells = STUDY_TABLES[resource].columns.map(column => column === 'role_rankings' ? JSON.stringify((item as unknown as Record<string, unknown>)[column]) : (item as unknown as Record<string, unknown>)[column] ?? '');
    if (match) updates.push({ row: match.row, cells });
    else additions.push(cells);
    saved.push(item);
  }
  const cellData = (cells: unknown[]) => ({ values: cells.map(value => ({ userEnteredValue: typeof value === 'boolean' ? { boolValue: value } : typeof value === 'number' ? { numberValue: value } : { stringValue: String(value) } })) });
  const requests: object[] = updates.map(({ row, cells }) => ({ updateCells: { start: { sheetId: sheetIds[resource], rowIndex: row - 1, columnIndex: 0 }, rows: [cellData(cells)], fields: 'userEnteredValue' } }));
  if (additions.length) requests.push({ appendCells: { sheetId: sheetIds[resource], rows: additions.map(cellData), fields: 'userEnteredValue' } });
  await sheets.spreadsheets.batchUpdate({ spreadsheetId, requestBody: { requests } });
  return saved;
}
export async function deleteStudyRecord(resource: StudyResource, id: string, updatedAt: string) {
  if (resource === 'entries') throw new StudyError('Kosongkan nilai dan catatan, lalu simpan untuk mengosongkan bulan.');
  const { sheets, spreadsheetId } = context();
  const rows = await readRows(resource);
  const deletedColumn = STUDY_TABLES[resource].columns.indexOf('deleted_at');
  const index = rows.findIndex(row => row[0] === id && !row[deletedColumn]);
  if (index < 0) throw new StudyError('Data tidak ditemukan.', 404);
  const item = decode(resource, rows[index])!;
  if (updatedAt !== item.updated_at) throw new StudyError('Data berubah di perangkat lain. Muat ulang sebelum menghapus.', 409);
  const last = columnLetter(deletedColumn + 1);
  await sheets.spreadsheets.values.update({ spreadsheetId, range: `'${STUDY_TABLES[resource].title}'!${last}${index + 2}`, valueInputOption: 'RAW', requestBody: { values: [[new Date().toISOString()]] } });
}
export async function setupStudyData() {
  const info = await ensureStudySheets();
  let data = await getStudyData();
  if (!(await readRows('actors')).length) await saveStudyRecords('actors', DEFAULT_ACTOR_NAMES.map(name => ({ name })), true);
  if (!(await readRows('topics')).length) await saveStudyRecords('topics', DEFAULT_TOPIC_NAMES.map((name, index) => ({ name, unit: 'catatan', sort_order: index + 1 })), true);
  data = await getStudyData();
  const seedNotes = data.actors.filter(actor => actor.notes === 'Peran dan kedekatan belum diisi.' && !actor.proximity && actor.influence === null && ACTOR_ROLES.every(({ key }) => !actor[key]));
  if (seedNotes.length) await saveStudyRecords('actors', seedNotes.map(actor => ({ ...actor, notes: '' })));
  return { ...info, tabs: resources.map(resource => ({ name: STUDY_TABLES[resource].title, records: data[resource].length })) };
}
