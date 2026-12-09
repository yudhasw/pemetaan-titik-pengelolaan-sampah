import { useCallback, useEffect, useRef, useState } from 'react';
import { Actor, DEFAULT_ACTOR_NAMES, DEFAULT_TOPIC_NAMES, SeasonalEntry, SeasonalTopic, StudyData, StudyRecord, StudyResource, ACTOR_ROLES, studiesApi } from '../services/studies';

export type CalendarDraft = Pick<SeasonalEntry, 'topic_id' | 'year' | 'month' | 'value' | 'notes'> & Partial<StudyRecord>;
const emptyData = (): StudyData => ({ actors: [], topics: [], entries: [] });
const entryKey = (topic: string, year: number, month: number) => `${topic}:${year}:${month}`;
function oldDraft(key: string, size: number): string[] {
  try { const values: unknown = JSON.parse(localStorage.getItem(key) || 'null'); return Array.isArray(values) && values.length === size && values.every(value => typeof value === 'string') ? values : []; }
  catch { return []; }
}
export function useStudies(enabled: boolean, authenticated: boolean) {
  const [data, setData] = useState<StudyData>(emptyData);
  const [actorDrafts, setActorDrafts] = useState<Record<string, Actor>>({});
  const [entryDrafts, setEntryDrafts] = useState<Record<string, CalendarDraft>>({});
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const requestVersion = useRef(0);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; requestVersion.current++; }; }, []);
  const refresh = useCallback(async () => {
    const version = ++requestVersion.current;
    setLoading(true); setError('');
    try {
      const result = await studiesApi.load();
      if (mounted.current && version === requestVersion.current) { setData(result); setActorDrafts({}); setEntryDrafts({}); setLoaded(true); setStatus('Data dimuat dari Google Sheets.'); }
    } catch (err) { if (mounted.current && version === requestVersion.current) setError((err as Error).message); }
    finally { if (mounted.current && version === requestVersion.current) setLoading(false); }
  }, []);
  useEffect(() => { if (enabled && authenticated && !loaded) void refresh(); }, [enabled, authenticated, loaded, refresh]);
  useEffect(() => {
    if (!authenticated) { requestVersion.current++; setData(emptyData()); setActorDrafts({}); setEntryDrafts({}); setLoaded(false); setLoading(false); setBusy(false); setError(''); setStatus(''); }
  }, [authenticated]);
  useEffect(() => {
    if (!Object.keys(actorDrafts).length && !Object.keys(entryDrafts).length) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [actorDrafts, entryDrafts]);
  const merge = (resource: StudyResource, items: StudyRecord[]) => setData(previous => ({ ...previous, [resource]: [...previous[resource].filter(old => !items.some(item => item.id === old.id)), ...items] }));
  async function mutate(action: (valid: () => boolean) => Promise<void>) {
    const version = requestVersion.current;
    const valid = () => mounted.current && requestVersion.current === version;
    setBusy(true); setError('');
    try { await action(valid); if (valid()) setStatus('Perubahan tersimpan di Google Sheets.'); return valid(); }
    catch (err) { if (valid()) setError((err as Error).message); return false; }
    finally { if (valid()) setBusy(false); }
  }
  const actors = data.actors.map(actor => actorDrafts[actor.id] || actor);
  function updateActor(actor: Actor, changes: Partial<Actor>) {
    setActorDrafts(previous => ({ ...previous, [actor.id]: { ...(previous[actor.id] || actor), ...changes } }));
  }
  function getEntry(topic: string, year: number, month: number): CalendarDraft {
    return entryDrafts[entryKey(topic, year, month)] || data.entries.find(entry => entry.topic_id === topic && entry.year === year && entry.month === month) || { topic_id: topic, year, month, value: '', notes: '' };
  }
  function updateEntry(topic: string, year: number, month: number, changes: Partial<CalendarDraft>) {
    const base = getEntry(topic, year, month);
    setEntryDrafts(previous => ({ ...previous, [entryKey(topic, year, month)]: { ...base, ...changes } }));
  }
  function saveActors() {
    const drafts = Object.values(actorDrafts);
    if (!drafts.length) return Promise.resolve(true);
    return mutate(async valid => { const saved = await studiesApi.save('actors', drafts); if (!valid()) return; merge('actors', saved); setActorDrafts({}); });
  }
  function saveCalendar(year: number) {
    const drafts = Object.values(entryDrafts).filter(entry => entry.year === year);
    if (!drafts.length) return Promise.resolve(true);
    return mutate(async valid => {
      const saved = await studiesApi.save('entries', drafts); if (!valid()) return;
      merge('entries', saved);
      setEntryDrafts(previous => Object.fromEntries(Object.entries(previous).filter(([, entry]) => entry.year !== year)));
    });
  }
  function saveActor(fields: Partial<Actor>, actor?: Actor) {
    return mutate(async valid => {
      const saved = await studiesApi.save('actors', [{ ...(actor || {}), ...fields }], !actor);
      if (!valid()) return;
      merge('actors', saved);
      if (actor) setActorDrafts(previous => Object.fromEntries(Object.entries(previous).filter(([id]) => id !== actor.id)));
    });
  }
  function saveTopic(fields: Partial<SeasonalTopic>, topic?: SeasonalTopic) {
    return mutate(async valid => { const saved = await studiesApi.save('topics', [{ ...(topic || {}), ...fields }], !topic); if (valid()) merge('topics', saved); });
  }
  function remove(resource: 'actors' | 'topics', item: Actor | SeasonalTopic) {
    return mutate(async valid => {
      await studiesApi.remove(resource, item.id, item.updated_at);
      if (!valid()) return;
      setData(previous => ({ ...previous, [resource]: previous[resource].filter(old => old.id !== item.id) }));
      if (resource === 'actors') setActorDrafts(previous => Object.fromEntries(Object.entries(previous).filter(([id]) => id !== item.id)));
      else setEntryDrafts(previous => Object.fromEntries(Object.entries(previous).filter(([, entry]) => entry.topic_id !== item.id)));
    });
  }
  const legacyRoles = oldDraft('tamansari:actor-roles:v1', 40);
  const legacyProximity = oldDraft('tamansari:actor-proximity:v1', 10);
  const legacyCalendar = oldDraft('tamansari:seasonal-calendar:v1', 36);
  function importActors() {
    actors.forEach(actor => {
      const index = DEFAULT_ACTOR_NAMES.indexOf(actor.name);
      if (index < 0) return;
      const changes: Partial<Actor> = {};
      ACTOR_ROLES.forEach(({ key }, col) => { if (legacyRoles[index * 4 + col] === 'yes') changes[key] = true; });
      const proximity = legacyProximity[index];
      if (proximity === 'Dekat' || proximity === 'Sedang' || proximity === 'Jauh') changes.proximity = proximity;
      if (Object.keys(changes).length) updateActor(actor, changes);
    });
    setStatus('Draf lama dimasukkan. Periksa lalu simpan perubahan.');
  }
  function importCalendar(year: number) {
    data.topics.forEach(topic => {
      const row = DEFAULT_TOPIC_NAMES.indexOf(topic.name);
      if (row < 0) return;
      for (let month = 1; month <= 12; month++) {
        const value = legacyCalendar[row * 12 + month - 1];
        if (value?.trim()) updateEntry(topic.id, year, month, { value });
      }
    });
    setStatus(`Draf lama dimasukkan ke tahun ${year}. Periksa lalu simpan kalender.`);
  }
  return { actors, topics: [...data.topics].sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)), loading, loaded, busy, error, status, refresh, updateActor, saveActors, saveActor, saveTopic, remove, getEntry, updateEntry, saveCalendar,
    actorChanges: Object.keys(actorDrafts).length, calendarChanges: (year: number) => Object.values(entryDrafts).filter(entry => entry.year === year).length,
    hasChanges: Object.keys(actorDrafts).length > 0 || Object.keys(entryDrafts).length > 0,
    hasLegacyActors: legacyRoles.some(value => value === 'yes') || legacyProximity.some(Boolean), hasLegacyCalendar: legacyCalendar.some(Boolean), importActors, importCalendar };
}
export type StudiesController = ReturnType<typeof useStudies>;
