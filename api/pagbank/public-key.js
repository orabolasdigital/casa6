/**
 * Vercel Serverless Function: Chave Pública RSA do PagBank para Criptografia de Cartão (PCI-DSS)
 * Endpoint: POST /api/pagbank/public-key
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
    const token = String(process.env.PAGBANK_TOKEN || body.pagbankToken || '').trim();
    const isSandbox = Boolean(body.isSandbox || process.env.PAGBANK_SANDBOX === 'true');

    if (!token) {
      return res.status(400).json({
        ok: false,
        error: 'Token de API do PagBank não configurado.'
      });
    }

    const baseUrl = getPagBankBaseUrl(isSandbox);

    // 1. Tenta ler a chave pública já existente na conta
    const getRes = await fetch(`${baseUrl}/public-keys/card`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json'
      }
    });

    if (getRes.ok) {
      const data = await getRes.json();
      if (data?.public_key) {
        return res.status(200).json({ ok: true, publicKey: data.public_key, createdAt: data.created_at });
      }
    }

    // 2. Se não existir (404), gera automaticamente
    const postRes = await fetch(`${baseUrl}/public-keys`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({ type: 'card' })
    });

    const postData = await postRes.json().catch(() => ({}));
    if (!postRes.ok || !postData?.public_key) {
      return res.status(postRes.status || 500).json({
        ok: false,
        error: postData?.error_messages?.[0]?.description || 'Não foi possível obter a chave pública do PagBank.'
      });
    }

    return res.status(200).json({
      ok: true,
      publicKey: postData.public_key,
      createdAt: postData.created_at
    });
  } catch (err) {
    console.error('[PagBank PublicKey Error]:', err);
    return res.status(500).json({
      ok: false,
      error: err?.message || 'Erro interno ao consultar chave pública PagBank.'
    });
  }
}
