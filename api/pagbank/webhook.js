/**
 * Vercel Serverless Function: Webhook de Notificações PagBank API v4
 * Endpoint: POST /api/pagbank/webhook
 */

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  if (req.method !== 'POST') {
    return res.status(200).json({ ok: true, service: 'Casa 6 PagBank Webhook ativo' });
  }

  try {
    const payload = req.body || {};
    const orderId = payload.id || 'desconhecido';
    const charges = Array.isArray(payload.charges) ? payload.charges : [];
    const statuses = charges.map((c) => `${c.id}:${c.status}`).join(', ');
    console.log(`[PagBank Webhook] Pedido ${orderId} | Charges: ${statuses || 'sem charges'}`);

    return res.status(200).json({
      ok: true,
      received: true,
      orderId
    });
  } catch (err) {
    console.error('[PagBank Webhook Error]:', err);
    return res.status(200).json({ ok: true, received: true });
  }
}
