import { afterEach, describe, expect, it, vi } from 'vitest';
import { routeAlongRoad } from '../src/services/flows';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
describe('Walking routes', () => {
  it('uses routed vertices rather than connecting only the endpoints', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(5000);
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ code: 'Ok', routes: [{ geometry: { coordinates: [[107.608, -6.9], [107.6082, -6.9003], [107.609, -6.901]] } }] }) });
    vi.stubGlobal('fetch', fetchMock);
    const result = await routeAlongRoad([[-6.9, 107.608], [-6.901, 107.609]]);
    expect(result).toEqual([[-6.9, 107.608], [-6.9003, 107.6082], [-6.901, 107.609]]);
    expect(fetchMock.mock.calls[0][0]).toContain('107.608,-6.9;107.609,-6.901');
    expect(fetchMock.mock.calls[0][0]).toContain('geometries=geojson');
  });
  it('does not silently replace a failed road route with a straight line', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(10000);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ code: 'NoRoute' }) }));
    await expect(routeAlongRoad([[-6.9, 107.608], [-6.901, 107.609]])).rejects.toThrow('Jalan/gang');
  });
});
