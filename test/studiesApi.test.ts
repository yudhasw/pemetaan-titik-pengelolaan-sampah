import { beforeEach, describe, expect, it, vi } from 'vitest';
import handler from '../api/studies';
import { createSessionCookie } from '../api/_lib/auth';
import * as repository from '../api/_lib/studies';
import { StudyError } from '../api/_lib/studyTypes';

vi.mock('../api/_lib/studies', () => ({ getStudyData: vi.fn(), saveStudyRecords: vi.fn(), deleteStudyRecord: vi.fn() }));
const request = (method: string, body: unknown = {}, resource = 'actors') => ({ method, body, query: { resource }, headers: { host: 'example.com', origin: 'https://example.com', cookie: createSessionCookie() } } as any);
const response = () => {
  const res: any = { statusCode: 200, body: undefined, setHeader: vi.fn() };
  res.status = (code: number) => { res.statusCode = code; return res; };
  res.json = (body: unknown) => { res.body = body; return res; };
  return res;
};
beforeEach(() => vi.clearAllMocks());
describe('Studies endpoint', () => {
  it('requires login and verifies origins before writes', async () => {
    const req = request('GET'); req.headers.cookie = '';
    const res = response(); await handler(req, res); expect(res.statusCode).toBe(401);
    const write = request('POST'); write.headers.origin = 'https://other.example';
    const rejected = response(); await handler(write, rejected); expect(rejected.statusCode).toBe(403);
    expect(repository.saveStudyRecords).not.toHaveBeenCalled();
  });
  it('loads shared data with caching disabled', async () => {
    vi.mocked(repository.getStudyData).mockResolvedValue({ actors: [], topics: [], entries: [] });
    const res = response(); await handler(request('GET'), res);
    expect(res.statusCode).toBe(200); expect(res.body.success).toBe(true);
    expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
  });
  it('rejects malformed bodies and unknown resources', async () => {
    for (const req of [request('POST', '{bad'), request('POST', {} , 'unknown'), request('DELETE', {})]) {
      const res = response(); await handler(req, res); expect(res.statusCode).toBe(400);
    }
  });
  it('surfaces stale-write conflicts instead of claiming success', async () => {
    vi.mocked(repository.saveStudyRecords).mockRejectedValue(new StudyError('Data berubah di perangkat lain.', 409));
    const res = response(); await handler(request('PATCH', { records: [{ id: 'actor' }] }), res);
    expect(res.statusCode).toBe(409); expect(res.body.success).toBe(false);
  });
});
