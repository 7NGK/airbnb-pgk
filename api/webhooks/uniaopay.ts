// Vercel Serverless Webhook for União 7 Pay payment confirmations
export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
    const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    return res.status(200).json({
      ok: true,
      receivedAt: new Date().toISOString(),
      external_id: payload.external_id || null,
      status: payload.status || 'received',
    });
  } catch (err: any) {
    return res.status(400).json({ ok: false, error: err?.message || 'Invalid webhook payload' });
  }
}
