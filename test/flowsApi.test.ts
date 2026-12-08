import { beforeEach, describe, expect, it, vi } from 'vitest';
import handler from '../api/flows';
import { createSessionCookie } from '../api/_lib/auth';
import * as repository from '../api/_lib/mapAnnotations';

vi.mock('../api/_lib/mapAnnotations', () => ({ getMapAnnotations: vi.fn(), saveMapAnnotation: vi.fn(), deleteMapAnnotation: vi.fn() }));
const payload = { kind: 'flow', name: 'Pengumpulan organik', color: '#16a34a', mode: 'road', waypoints: [[-6.9, 107.608], [-6.901, 107.609]], geometry: [[-6.9, 107.608], [-6.9004, 107.6081], [-6.901, 107.609]] };
const response = () => {
  const res: any = { statusCode: 200, body: undefined, setHeader: vi.fn() };
  res.status = (code: number) => { res.statusCode = code; return res; };
  res.json = (body: unknown) => { res.body = body; return res; };
  return res;
};
const request = (method: string, body: unknown = payload, query = {}) => ({ method, body, query, headers: { host: 'example.com', origin: 'https://example.com', cookie: createSessionCookie() } } as any);
beforeEach(() => vi.clearAllMocks());
describe('Map annotations API', () => {
  it('requires a session before reading annotations', async () => {
    const req = request('GET'); req.headers.cookie = '';
    const res = response(); await handler(req, res);
    expect(res.statusCode).toBe(401);
    expect(repository.getMapAnnotations).not.toHaveBeenCalled();
  });
  it('rejects writes from a different origin', async () => {
    const req = request('POST'); req.headers.origin = 'https://evil.example';
    const res = response(); await handler(req, res);
    expect(res.statusCode).toBe(403);
    expect(repository.saveMapAnnotation).not.toHaveBeenCalled();
  });
  it('returns saved line geometry including intermediate road vertices', async () => {
    vi.mocked(repository.saveMapAnnotation).mockResolvedValue({ ...payload, id: 'flow-1', created_at: '', updated_at: '' } as any);
    const res = response(); await handler(request('POST'), res);
    expect(res.statusCode).toBe(201);
    expect(res.body.data.geometry).toHaveLength(3);
    expect(repository.saveMapAnnotation).toHaveBeenCalledWith({ ...payload, stroke_width: 4 }, undefined);
  });
  it('validates before writing and rejects malformed JSON', async () => {
    for (const body of [{ ...payload, color: '<script>' }, '{broken']) {
      const res = response(); await handler(request('POST', body), res);
      expect(res.statusCode).toBe(400);
    }
    expect(repository.saveMapAnnotation).not.toHaveBeenCalled();
  });
  it('requires an id for updates and soft deletion', async () => {
    for (const method of ['PATCH', 'DELETE']) {
      const res = response(); await handler(request(method), res);
      expect(res.statusCode).toBe(400);
    }
    const res = response(); await handler(request('DELETE', {}, { id: 'flow-1' }), res);
    expect(res.statusCode).toBe(200);
    expect(repository.deleteMapAnnotation).toHaveBeenCalledWith('flow-1');
  });
});
