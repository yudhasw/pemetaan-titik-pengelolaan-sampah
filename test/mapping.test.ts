import { describe, expect, it } from 'vitest';
import { belongsToMapping, FLOW_TYPES, SPATIAL_TYPES } from '../src/types/mapping';
import { TrashLocation } from '../src/types/location';

const location = (type: string): TrashLocation => ({ id: 'test', waste_type: type, latitude: -6.9, longitude: 107.6, condition: 'Baik', created_at: '', updated_at: '' });

describe('Mapping inventories', () => {
  it('separates waste-flow points from the spatial inventory', () => {
    for (const type of FLOW_TYPES) {
      expect(belongsToMapping(location(type), 'flow')).toBe(true);
      expect(belongsToMapping(location(type), 'spatial')).toBe(false);
    }
    for (const type of SPATIAL_TYPES) {
      expect(belongsToMapping(location(type), 'spatial')).toBe(true);
      expect(belongsToMapping(location(type), 'flow')).toBe(false);
    }
  });
  it('keeps existing and custom initiatives in the spatial inventory', () => {
    for (const type of ['Budidaya Maggot', 'Organik', 'Biopori RW 03']) {
      expect(belongsToMapping(location(type), 'spatial')).toBe(true);
      expect(belongsToMapping(location(type), 'flow')).toBe(false);
    }
  });
  it('does not treat non-map studies as spatial inventories', () => {
    expect(belongsToMapping(location('Bank Sampah'), 'institutions')).toBe(false);
    expect(belongsToMapping(location('Bank Sampah'), 'seasonal')).toBe(false);
  });
  it('keeps every category and custom category on the map where it was created', () => {
    for (const category of [...FLOW_TYPES, ...SPATIAL_TYPES, 'Bank Sampah', 'Jenis kustom']) {
      const flowPoint: TrashLocation = { ...location(category), mapping_type: 'flow' };
      expect(belongsToMapping(flowPoint, 'flow')).toBe(true);
      expect(belongsToMapping(flowPoint, 'spatial')).toBe(false);
      const spatialPoint: TrashLocation = { ...flowPoint, mapping_type: 'spatial' };
      expect(belongsToMapping(spatialPoint, 'spatial')).toBe(true);
      expect(belongsToMapping(spatialPoint, 'flow')).toBe(false);
    }
  });
});
