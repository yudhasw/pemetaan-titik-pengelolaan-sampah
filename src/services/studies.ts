import type { StudyData, StudyItem, StudyResource } from '../../api/_lib/studyTypes';
export type { Actor, SeasonalEntry, SeasonalTopic, StudyData, StudyResource, StudyRecord, Proximity } from '../../api/_lib/studyTypes';
export { ACTOR_ROLES, DEFAULT_ACTOR_NAMES, DEFAULT_TOPIC_NAMES, POWER_RANKINGS } from '../../api/_lib/studyTypes';

async function request<T>(method: string, resource?: StudyResource, body?: unknown): Promise<T> {
  const response = await fetch(`/api/studies${resource ? `?resource=${resource}` : ''}`, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const result = await response.json().catch(() => ({ success: false, error: 'Respons server tidak dapat dibaca.' }));
  if (!response.ok || !result.success) throw new Error(result.error || 'Gagal mengakses data studi.');
  return result.data;
}
export const studiesApi = {
  load: () => request<StudyData>('GET'),
  save: (resource: StudyResource, records: unknown[], creating = false) => request<StudyItem[]>(creating ? 'POST' : 'PATCH', resource, { records }),
  remove: (resource: StudyResource, id: string, updated_at: string) => request<void>('DELETE', resource, { id, updated_at }),
};
