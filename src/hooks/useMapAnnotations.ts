import { useCallback, useEffect, useState } from 'react';
import { flowsApi, MapAnnotation } from '../services/flows';

export function useMapAnnotations(enabled: boolean) {
  const [annotations, setAnnotations] = useState<MapAnnotation[]>([]);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    if (!enabled) return;
    try { setAnnotations(await flowsApi.list()); setError(''); }
    catch (err) { setError(`Gagal memuat alur/batas: ${(err as Error).message}`); }
  }, [enabled]);
  useEffect(() => { if (enabled) void refresh(); else setAnnotations([]); }, [enabled, refresh]);
  return { annotations, setAnnotations, error, refresh };
}
