import type { LocationMapping } from './locationMapping.js';
export type PresetWasteType =
  | 'Budidaya Maggot'
  | 'Pengomposan'
  | 'Bank Sampah'
  | 'TPS3R'
  | 'Tempat Sampah Terpilah'
  | 'Organik'
  | 'Anorganik'
  | 'Campuran'
  | 'Lainnya';

export type WasteType = PresetWasteType | (string & {});

export type TrashCondition = 'Baik' | 'Penuh' | 'Rusak';

export interface TrashLocation {
  id: string;
  latitude: number;
  longitude: number;
  waste_type: WasteType;
  condition: TrashCondition;
  label?: string;
  description?: string;
  address?: string;
  gmaps_url?: string;
  marker_color?: string;
  marker_label?: string;
  mapping_type?: LocationMapping;
  created_at: string;
  updated_at: string;
  deleted_at?: string;
}

export interface CreateLocationDto {
  latitude: number;
  longitude: number;
  waste_type: WasteType;
  condition: TrashCondition;
  label?: string;
  description?: string;
  address?: string;
  gmaps_url?: string;
  marker_color?: string;
  marker_label?: string;
  mapping_type?: LocationMapping;
}

export interface UpdateLocationDto {
  id: string;
  latitude?: number;
  longitude?: number;
  waste_type?: WasteType;
  condition?: TrashCondition;
  label?: string;
  description?: string;
  address?: string;
  gmaps_url?: string;
  marker_color?: string;
  marker_label?: string;
  mapping_type?: LocationMapping;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface SessionPayload {
  authenticated: boolean;
  exp: number;
}
