export type Proximity = 'Dekat' | 'Sedang' | 'Jauh';
export interface StudyRecord { id: string; created_at: string; updated_at: string; deleted_at?: string }
export interface Actor extends StudyRecord {
  name: string;
  decision_maker: boolean;
  coordinator: boolean;
  daily_operator: boolean;
  supporter: boolean;
  proximity: Proximity | '';
  influence: number | null;
  power_ranking: number | null;
  notes: string;
}
export interface SeasonalTopic extends StudyRecord { name: string; unit: string; sort_order: number }
export interface SeasonalEntry extends StudyRecord { topic_id: string; year: number; month: number; value: string; notes: string }
export interface StudyData { actors: Actor[]; topics: SeasonalTopic[]; entries: SeasonalEntry[] }
export type StudyResource = keyof StudyData;
export type StudyItem = Actor | SeasonalTopic | SeasonalEntry;
export type StudyDraft = Partial<StudyRecord> & Record<string, unknown>;
export const ACTOR_ROLES = [
  { key: 'decision_maker', label: 'Pengambil keputusan' },
  { key: 'coordinator', label: 'Koordinator' },
  { key: 'daily_operator', label: 'Pelaksana harian' },
  { key: 'supporter', label: 'Pendukung' },
] as const;
export const DEFAULT_ACTOR_NAMES = ['Ketua RW', 'LH 13', 'GAS LAH', 'PKBS-DLH', 'PKK', 'Karang Taruna', 'Mitra luar (ITB / UNISBA)', 'Kelurahan', 'Provinsi', 'Masyarakat'];
export const DEFAULT_TOPIC_NAMES = ['Timbulan sampah', 'Cuaca / curah hujan', 'Ketersediaan air'];
export const POWER_RANKINGS = [
  { value: 1, color: '#166534', label: 'Hijau tua' },
  { value: 2, color: '#86efac', label: 'Hijau muda' },
  { value: 3, color: '#f97316', label: 'Oranye' },
  { value: 4, color: '#60a5fa', label: 'Biru' },
  { value: 5, color: '#c084fc', label: 'Ungu' },
] as const;

export class StudyError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
const stringField = (p: Record<string, unknown>, key: string, max: number, required = false) => {
  const value = p[key] ?? '';
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) throw new StudyError(`${key} ${required ? 'wajib diisi dan ' : ''}maksimal ${max} karakter.`);
  return value.trim();
};
const integerField = (value: unknown, min: number, max: number, field: string) => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) throw new StudyError(`${field} harus berupa angka bulat ${min}–${max}.`);
  return value;
};
export function validateStudyItem(resource: StudyResource, raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new StudyError('Data tidak valid.');
  const p = raw as Record<string, unknown>;
  if (resource === 'actors') {
    const roles: Record<string, boolean> = {};
    for (const { key } of ACTOR_ROLES) {
      if (p[key] !== undefined && typeof p[key] !== 'boolean') throw new StudyError(`${key} harus TRUE atau FALSE.`);
      roles[key] = p[key] === true;
    }
    if (p.proximity !== undefined && p.proximity !== '' && !['Dekat', 'Sedang', 'Jauh'].includes(String(p.proximity))) throw new StudyError('Kedekatan harus Dekat, Sedang, atau Jauh.');
    const influence = p.influence == null || p.influence === '' ? null : integerField(p.influence, 1, 5, 'Pengaruh');
    const power_ranking = p.power_ranking === undefined ? influence : p.power_ranking == null || p.power_ranking === '' ? null : integerField(p.power_ranking, 1, 5, 'Power ranking');
    return { name: stringField(p, 'name', 100, true), ...roles, proximity: p.proximity || '', influence: power_ranking, power_ranking, notes: stringField(p, 'notes', 1000) };
  }
  if (resource === 'topics') return { name: stringField(p, 'name', 100, true), unit: stringField(p, 'unit', 50), sort_order: integerField(p.sort_order ?? 0, 0, 999, 'Urutan') };
  return { topic_id: stringField(p, 'topic_id', 200, true), year: integerField(p.year, 1900, 2200, 'Tahun'), month: integerField(p.month, 1, 12, 'Bulan'), value: stringField(p, 'value', 1000), notes: stringField(p, 'notes', 1000) };
}
