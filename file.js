import { Readable } from 'node:stream';

// Link pendek seperti /aB3xK9.jpg: file diambil dari Blob, alamatnya tetap pendek
export default async function handler(req, res) {
  const store = (process.env.BLOB_STORE_ID || '').replace(/^store_/, '').toLowerCase();
  const name = String(req.query.f || '');
  if (!store || !/^[A-Za-z0-9]{6}\.[a-z0-9]+$/.test(name)) return res.status(404).send('File tidak ditemukan');
  const headers = { 'accept-encoding': 'identity' };
  if (req.headers.range) headers.range = req.headers.range; // supaya video bisa diputar
  const r = await fetch(`https://${store}.public.blob.vercel-storage.com/${name}`, { headers });
  res.statusCode = r.status;
  for (const h of ['content-type', 'content-length', 'content-range', 'accept-ranges', 'cache-control']) {
    const value = r.headers.get(h);
    if (value) res.setHeader(h, value);
  }
  if (!r.body || req.method === 'HEAD') return res.end();
  Readable.fromWeb(r.body).pipe(res);
}
