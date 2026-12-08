import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyOrigin, verifyRequestSession } from './_lib/auth.js';
import { deleteMapAnnotation, getMapAnnotations, saveMapAnnotation } from './_lib/mapAnnotations.js';
import { validateAnnotation } from './_lib/mapTypes.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (!verifyRequestSession(req)) return res.status(401).json({ success: false, error: 'Sesi tidak valid. Silakan login kembali.' });
  if (!['GET', 'POST', 'PATCH', 'DELETE'].includes(req.method || '')) return res.status(405).json({ success: false, error: 'Metode tidak didukung.' });
  if (req.method !== 'GET' && !verifyOrigin(req)) return res.status(403).json({ success: false, error: 'Asal permintaan tidak sah.' });
  let body: Record<string, unknown> = {};
  try { body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {}; }
  catch { return res.status(400).json({ success: false, error: 'JSON tidak valid.' }); }
  try {
    if (req.method === 'GET') return res.status(200).json({ success: true, data: await getMapAnnotations() });
    const id = req.query.id || body.id;
    if ((req.method === 'DELETE' || req.method === 'PATCH') && (typeof id !== 'string' || !id.trim())) return res.status(400).json({ success: false, error: 'ID wajib diisi.' });
    if (req.method === 'DELETE') {
      await deleteMapAnnotation(id as string);
      return res.status(200).json({ success: true });
    }
    let input;
    try { input = validateAnnotation(body); }
    catch (error) { return res.status(400).json({ success: false, error: (error as Error).message }); }
    return res.status(req.method === 'POST' ? 201 : 200).json({ success: true, data: await saveMapAnnotation(input, req.method === 'PATCH' ? id as string : undefined) });
  } catch (error) {
    const message = (error as Error).message;
    return res.status(message.includes('tidak ditemukan') ? 404 : 500).json({ success: false, error: message });
  }
}
