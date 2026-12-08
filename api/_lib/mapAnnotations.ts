import crypto from 'crypto';
import { getGoogleSheetsClient, getGoogleSheetsConfig } from './googleSheets.js';
import { AnnotationInput, MapAnnotation, validateAnnotation, annotationWidth } from './mapTypes.js';

const COLUMNS = ['id', 'kind', 'name', 'color', 'mode', 'waypoints', 'geometry', 'created_at', 'updated_at', 'deleted_at', 'stroke_width'];
async function context() {
  const { spreadsheetId } = getGoogleSheetsConfig();
  const sheetName = process.env.GOOGLE_FLOW_SHEET_NAME || 'waste_flows';
  const range = `'${sheetName.replace(/'/g, "''")}'`;
  const sheets = getGoogleSheetsClient();
  // Create the new worksheet without changing the existing location worksheet.
  const metadata = await sheets.spreadsheets.get({ spreadsheetId, fields: 'sheets.properties' });
  if (!metadata.data.sheets?.some(sheet => sheet.properties?.title === sheetName)) {
    try {
      await sheets.spreadsheets.batchUpdate({ spreadsheetId, requestBody: { requests: [{ addSheet: { properties: { title: sheetName } } }] } });
    } catch (error) {
      const retry = await sheets.spreadsheets.get({ spreadsheetId, fields: 'sheets.properties' });
      if (!retry.data.sheets?.some(sheet => sheet.properties?.title === sheetName)) throw error;
    }
  }
  const header = await sheets.spreadsheets.values.get({ spreadsheetId, range: `${range}!A1:K1` });
  if (!header.data.values?.[0]?.[0]) await sheets.spreadsheets.values.update({ spreadsheetId, range: `${range}!A1:K1`, valueInputOption: 'RAW', requestBody: { values: [COLUMNS] } });
  else if (!header.data.values[0][10]) await sheets.spreadsheets.values.update({ spreadsheetId, range: `${range}!K1`, valueInputOption: 'RAW', requestBody: { values: [['stroke_width']] } });
  return { sheets, spreadsheetId, range };
}

function parseRow(row: string[]): MapAnnotation | null {
  if (!row[0] || row[9]) return null;
  try {
    const input = validateAnnotation({ kind: row[1], name: row[2], color: row[3], mode: row[4], waypoints: JSON.parse(row[5]), geometry: JSON.parse(row[6]), stroke_width: row[10] !== undefined && row[10] !== '' ? Number(row[10]) : undefined });
    return { ...input, id: row[0], created_at: row[7], updated_at: row[8] };
  } catch { return null; }
}
export async function getMapAnnotations() {
  const { sheets, spreadsheetId, range } = await context();
  const result = await sheets.spreadsheets.values.get({ spreadsheetId, range: `${range}!A2:K` });
  return (result.data.values || []).map(parseRow).filter((item): item is MapAnnotation => Boolean(item));
}
export async function saveMapAnnotation(input: AnnotationInput, id?: string) {
  const { sheets, spreadsheetId, range } = await context();
  const now = new Date().toISOString();
  let created = now;
  let rowNumber = -1;
  if (id) {
    const response = await sheets.spreadsheets.values.get({ spreadsheetId, range: `${range}!A2:K` });
    const rows = response.data.values || [];
    const index = rows.findIndex(row => row[0] === id && !row[9]);
    if (index < 0) throw new Error('Gambar tidak ditemukan.');
    rowNumber = index + 2;
    created = rows[index][7];
  }
  const annotation: MapAnnotation = { ...input, stroke_width: annotationWidth(input), id: id || crypto.randomUUID(), created_at: created, updated_at: now };
  const row = [annotation.id, input.kind, input.name, input.color, input.mode, JSON.stringify(input.waypoints), JSON.stringify(input.geometry), created, now, '', annotation.stroke_width];
  if (id) await sheets.spreadsheets.values.update({ spreadsheetId, range: `${range}!A${rowNumber}:K${rowNumber}`, valueInputOption: 'RAW', requestBody: { values: [row] } });
  else await sheets.spreadsheets.values.append({ spreadsheetId, range: `${range}!A:K`, valueInputOption: 'RAW', insertDataOption: 'INSERT_ROWS', requestBody: { values: [row] } });
  return annotation;
}
export async function deleteMapAnnotation(id: string) {
  const { sheets, spreadsheetId, range } = await context();
  const response = await sheets.spreadsheets.values.get({ spreadsheetId, range: `${range}!A2:K` });
  const index = (response.data.values || []).findIndex(row => row[0] === id && !row[9]);
  if (index < 0) throw new Error('Gambar tidak ditemukan.');
  await sheets.spreadsheets.values.update({ spreadsheetId, range: `${range}!J${index + 2}`, valueInputOption: 'RAW', requestBody: { values: [[new Date().toISOString()]] } });
}
