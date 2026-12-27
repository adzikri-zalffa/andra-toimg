import { issueSignedToken } from '@vercel/blob';
import { handleUploadPresigned } from '@vercel/blob/client';

const NAME = /^[A-Za-z0-9]{6}\.(jpg|png|webp|gif|avif|mp4|webm|mov)$/;
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'video/mp4', 'video/webm', 'video/quicktime'];
const MAX = 50 * 1024 * 1024;

export default async function handler(req, res) {
  // GET: web mengecek apakah penyimpanan sudah tersambung
  if (req.method !== 'POST') return res.status(200).json({ ok: !!process.env.BLOB_STORE_ID });
  try {
    const result = await handleUploadPresigned({
      request: req,
      body: req.body,
      // Hanya dipakai untuk callback, yang tidak digunakan di sini
      webhookPublicKey: process.env.BLOB_WEBHOOK_PUBLIC_KEY || 'tidak-dipakai',
      getSignedToken: async pathname => {
        if (!NAME.test(pathname)) throw new Error('Nama file tidak valid');
        const rules = { allowedContentTypes: TYPES, maximumSizeInBytes: MAX, validUntil: Date.now() + 10 * 60 * 1000 };
        const token = await issueSignedToken({ pathname, operations: ['put'], ...rules });
        return { token, urlOptions: { ...rules, addRandomSuffix: false } };
      },
    });
    res.status(200).json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
}
