import { TrashLocation } from './location';
import { FLOW_POINT_TYPES, resolveLocationMapping } from '../../api/_lib/locationMapping';

export type MappingView = 'spatial' | 'flow' | 'institutions' | 'seasonal';
export const MAPPING_VIEWS: { id: MappingView; label: string; shortLabel: string; description: string }[] = [
  { id: 'spatial', label: 'Sosial & Spasial', shortLabel: 'Spasial', description: 'Rumah penghasil sampah, instalasi, kebutuhan energi, sumber air, dan area pemanfaatan ampas biogas.' },
  { id: 'flow', label: 'Aliran Sampah', shortLabel: 'Aliran', description: 'Titik pemilahan, pengumpulan, dan pembuangan liar di Kelurahan Tamansari.' },
  { id: 'institutions', label: 'Kelembagaan & Peran', shortLabel: 'Lembaga', description: 'Peran aktor dan kedekatan lembaga dengan masyarakat.' },
  { id: 'seasonal', label: 'Kalender Musim', shortLabel: 'Musim', description: 'Perubahan timbulan sampah, cuaca, dan ketersediaan air sepanjang tahun.' },
];
export const SPATIAL_TYPES = ['Rumah Penghasil Sampah', 'Lokasi Instalasi', 'Kebutuhan Energi', 'Sumber Air', 'Area Pemanfaatan Ampas Biogas'];
export const FLOW_TYPES = FLOW_POINT_TYPES;
export const MAPPING_TYPES = [...SPATIAL_TYPES, ...FLOW_TYPES];

// A point's map is independent of its category. Legacy records use category fallback.
export function belongsToMapping(location: TrashLocation, mapping: MappingView) {
  return (mapping === 'flow' || mapping === 'spatial') && resolveLocationMapping(location) === mapping;
}
