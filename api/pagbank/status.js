/**
 * Vercel Serverless Function: Consulta de Status de Pedido PagBank API v4
 * Endpoint: POST /api/pagbank/status (ou GET /api/pagbank/status?id=ORDE_...)
 */

function getPagBankBaseUrl(isSandbox) {
  return isSandbox ? 'https://sandbox.api.pagseguro.com' : 'https://api.pagseguro.com';
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const body = req.method === 'POST' ? req.body || {} : {};
    const orderId = String(body.orderId || req.query?.id || '').trim();
    const token = String(process.env.PAGBANK_TOKEN || body.pagbankToken || '').trim();
    const isSandbox = Boolean(body.isSandbox || process.env.PAGBANK_SANDBOX === 'true');

    if (!orderId) {
      return res.status(400).json({ ok: false, error: 'ID do pedido PagBank não informado.' });
    }
    if (!token) {
      return res.status(400).json({ ok: false, error: 'Token PagBank não configurado.' });
    }

    const baseUrl = getPagBankBaseUrl(isSandbox);
    const pbRes = await fetch(`${baseUrl}/orders/${encodeURIComponent(orderId)}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json'
      }
    });

    const data = await pbRes.json().catch(() => ({}));
    if (!pbRes.ok) {
      return res.status(pbRes.status).json({
        ok: false,
        status: 'pending',
        error: data?.error_messages?.[0]?.description || `Erro HTTP ${pbRes.status}`
      });
    }

    const charges = Array.isArray(data.charges) ? data.charges : [];
    const paidCharge = charges.find((c) => ['PAID', 'AUTHORIZED'].includes(String(c.status || '').toUpperCase()));
    const declinedCharge = charges.find((c) => ['DECLINED', 'CANCELED'].includes(String(c.status || '').toUpperCase()));

    let status = 'pending';
    let rawStatus = 'WAITING';
    if (paidCharge) {
      status = 'approved';
      rawStatus = paidCharge.status;
    } else if (declinedCharge) {
      status = 'rejected';
      rawStatus = declinedCharge.status;
    }

    return res.status(200).json({
      ok: true,
      id: data.id,
      status,
      rawStatus,
      chargesCount: charges.length
    });
  } catch (err) {
    console.error('[PagBank Status Error]:', err);
    return res.status(500).json({
      ok: false,
      status: 'pending',
      error: err?.message || 'Erro ao consultar status no PagBank.'
    });
  }
}
