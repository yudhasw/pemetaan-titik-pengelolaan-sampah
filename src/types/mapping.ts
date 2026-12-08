import { TrashLocation } from './location';

export type MappingView = 'spatial' | 'flow' | 'institutions' | 'seasonal';
export const MAPPING_VIEWS: { id: MappingView; label: string; shortLabel: string; description: string }[] = [
  { id: 'spatial', label: 'Sosial & Spasial', shortLabel: 'Spasial', description: 'Rumah penghasil sampah, instalasi, kebutuhan energi, sumber air, dan area pemanfaatan ampas biogas.' },
  { id: 'flow', label: 'Aliran Sampah', shortLabel: 'Aliran', description: 'Titik pemilahan, pengumpulan, dan pembuangan liar di Kelurahan Tamansari.' },
  { id: 'institutions', label: 'Kelembagaan & Peran', shortLabel: 'Lembaga', description: 'Peran aktor dan kedekatan lembaga dengan masyarakat.' },
  { id: 'seasonal', label: 'Kalender Musim', shortLabel: 'Musim', description: 'Perubahan timbulan sampah, cuaca, dan ketersediaan air sepanjang tahun.' },
];
export const SPATIAL_TYPES = ['Rumah Penghasil Sampah', 'Lokasi Instalasi', 'Kebutuhan Energi', 'Sumber Air', 'Area Pemanfaatan Ampas Biogas'];
export const FLOW_TYPES = ['Titik Pemilahan', 'Titik Pengumpulan', 'Titik Pembuangan Liar'];
export const MAPPING_TYPES = [...SPATIAL_TYPES, ...FLOW_TYPES];

// Existing waste-management initiatives belong to the spatial inventory.
export function belongsToMapping(location: TrashLocation, mapping: MappingView) {
  const isFlow = FLOW_TYPES.includes(location.waste_type);
  return mapping === 'flow' ? isFlow : mapping === 'spatial' ? !isFlow : false;
}
