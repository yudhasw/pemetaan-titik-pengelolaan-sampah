import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyOrigin, verifyRequestSession } from './_lib/auth.js';
import { deleteStudyRecord, getStudyData, saveStudyRecords } from './_lib/studies.js';
import { StudyError, StudyResource } from './_lib/studyTypes.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (!verifyRequestSession(req)) return res.status(401).json({ success: false, error: 'Sesi berakhir. Silakan masuk kembali.' });
  if (!['GET', 'POST', 'PATCH', 'DELETE'].includes(req.method || '')) return res.status(405).json({ success: false, error: 'Metode tidak didukung.' });
  if (req.method !== 'GET' && !verifyOrigin(req)) return res.status(403).json({ success: false, error: 'Asal permintaan tidak sah.' });
  try {
    if (req.method === 'GET') return res.status(200).json({ success: true, data: await getStudyData() });
    let body;
    try { body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body; }
    catch { throw new StudyError('JSON tidak valid.'); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new StudyError('Data tidak valid.');
    const resource = req.query?.resource;
    if (!['actors', 'topics', 'entries'].includes(String(resource))) throw new StudyError('Jenis data tidak valid.');
    if (req.method === 'DELETE') {
      if (typeof body.id !== 'string' || typeof body.updated_at !== 'string') throw new StudyError('ID dan versi data wajib diisi.');
      await deleteStudyRecord(resource as StudyResource, body.id, body.updated_at);
      return res.status(200).json({ success: true });
    }
    const data = await saveStudyRecords(resource as StudyResource, body.records, req.method === 'POST');
    return res.status(req.method === 'POST' ? 201 : 200).json({ success: true, data });
  } catch (error) {
    return res.status(error instanceof StudyError ? error.status : 500).json({ success: false, error: error instanceof Error ? error.message : 'Gagal mengakses Google Sheets.' });
  }
}
