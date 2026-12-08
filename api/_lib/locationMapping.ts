export type LocationMapping = 'spatial' | 'flow';
export const FLOW_POINT_TYPES = ['Titik Pemilahan', 'Titik Pengumpulan', 'Titik Pembuangan Liar'];

// Category inference is only a fallback for records created before mapping_type existed.
export function resolveLocationMapping(location: { mapping_type?: LocationMapping; waste_type: string }): LocationMapping {
  return location.mapping_type || (FLOW_POINT_TYPES.includes(location.waste_type) ? 'flow' : 'spatial');
}
