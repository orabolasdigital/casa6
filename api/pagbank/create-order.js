/**
 * Vercel Serverless Function: Criação de Pedido PagBank API v4 (PIX e Cartão de Crédito Transparente)
 * Endpoint: POST /api/pagbank/create-order
 */

function getPagBankBaseUrl(isSandbox) {
  return isSandbox ? 'https://sandbox.api.pagseguro.com' : 'https://api.pagseguro.com';
}

function cleanDigits(val = '') {
  return String(val || '').replace(/\D/g, '');
}

function parsePhone(rawPhone = '') {
  const digits = cleanDigits(rawPhone);
  // Remove código do país 55 se presente
  const local = digits.length >= 12 && digits.startsWith('55') ? digits.slice(2) : digits;
  const area = local.slice(0, 2) || '11';
  const number = local.slice(2, 11) || '999999999';
  return {
    country: '55',
    area,
    number,
    type: 'MOBILE'
  };
}

function buildIsoExpiration(minutesFromNow = 60) {
  const d = new Date(Date.now() + minutesFromNow * 60 * 1000);
  // Formato ISO-8601 com offset -03:00 (Horário de Brasília)
  const brt = new Date(d.getTime() - 3 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${brt.getUTCFullYear()}-${pad(brt.getUTCMonth() + 1)}-${pad(brt.getUTCDate())}T${pad(
    brt.getUTCHours()
  )}:${pad(brt.getUTCMinutes())}:${pad(brt.getUTCSeconds())}-03:00`;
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
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Método não permitido. Use POST.' });
  }

  try {
    const {
      pagbankToken,
      isSandbox,
      paymentMethod, // 'pix' | 'credit_card'
      amount,
      itemTitle,
      serviceType,
      customer, // { name, email, cpf, whatsapp }
      card, // { encrypted, securityCode, holderName, installments }
      shippingAddress
    } = req.body || {};

    const token = String(process.env.PAGBANK_TOKEN || pagbankToken || '').trim();
    if (!token) {
      return res.status(400).json({
        ok: false,
        error: 'Token de API do PagBank não configurado no painel.'
      });
    }

    const numericAmount = Number(amount);
    if (!numericAmount || numericAmount <= 0) {
      return res.status(400).json({ ok: false, error: 'Valor do pedido inválido.' });
    }

    const amountCents = Math.round(numericAmount * 100);
    const cleanTaxId = cleanDigits(customer?.cpf || '');
    if (cleanTaxId.length !== 11 && cleanTaxId.length !== 14) {
      return res.status(400).json({
        ok: false,
        error: 'CPF/CNPJ válido é obrigatório para processar pagamentos no PagBank.'
      });
    }

    const referenceId = `C6-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const safeName = String(customer?.name || 'Cliente Casa 6').trim().slice(0, 120);
    const safeEmail = String(customer?.email || 'cliente@casa6.com.br').trim().toLowerCase();
    const phoneObj = parsePhone(customer?.whatsapp || '');

    const orderPayload = {
      reference_id: referenceId,
      customer: {
        name: safeName,
        email: safeEmail,
        tax_id: cleanTaxId,
        phones: [phoneObj]
      },
      items: [
        {
          reference_id: `${serviceType || 'casa6'}_item_1`,
          name: String(itemTitle || 'Serviço Casa 6').slice(0, 64),
          quantity: 1,
          unit_amount: amountCents
        }
      ],
      notification_urls: ['https://casa6-seven.vercel.app/api/pagbank/webhook']
    };

    if (shippingAddress && shippingAddress.cep) {
      orderPayload.shipping = {
        address: {
          street: String(shippingAddress.street || 'Rua').slice(0, 160),
          number: String(shippingAddress.number || 'S/N').slice(0, 20),
          complement: String(shippingAddress.complement || '').slice(0, 40) || undefined,
          locality: String(shippingAddress.neighborhood || 'Centro').slice(0, 60),
          city: String(shippingAddress.city || 'São Paulo').slice(0, 90),
          region_code: String(shippingAddress.state || 'SP').toUpperCase().slice(0, 2),
          country: 'BRA',
          postal_code: cleanDigits(shippingAddress.cep).slice(0, 8)
        }
      };
    }

    if (paymentMethod === 'pix') {
      orderPayload.qr_codes = [
        {
          amount: {
            value: amountCents
          },
          expiration_date: buildIsoExpiration(60)
        }
      ];
    } else if (paymentMethod === 'credit_card') {
      if (!card?.encrypted) {
        return res.status(400).json({
          ok: false,
          error: 'Dados criptografados do cartão não recebidos. Verifique os dados do cartão e tente novamente.'
        });
      }

      const installments = Math.min(3, Math.max(1, Number(card.installments) || 1));
      const totalChargeCents =
        installments > 1 && Number(card.totalWithInterestCents) > amountCents
          ? Math.round(Number(card.totalWithInterestCents))
          : amountCents;

      orderPayload.charges = [
        {
          reference_id: `CHG-${referenceId}`,
          description: String(itemTitle || 'Casa 6 - Bianca Tofoli').slice(0, 64),
          amount: {
            value: totalChargeCents,
            currency: 'BRL'
          },
          payment_method: {
            type: 'CREDIT_CARD',
            installments,
            capture: true,
            soft_descriptor: 'CASA6 BIANCA',
            card: {
              encrypted: card.encrypted,
              ...(card.securityCode ? { security_code: cleanDigits(card.securityCode).slice(0, 4) } : {}),
              holder: {
                name: String(card.holderName || safeName).trim().slice(0, 100),
                tax_id: cleanTaxId
              },
              store: false
            }
          }
        }
      ];
    } else {
      return res.status(400).json({ ok: false, error: 'Método de pagamento inválido. Use pix ou credit_card.' });
    }

    const baseUrl = getPagBankBaseUrl(Boolean(isSandbox || process.env.PAGBANK_SANDBOX === 'true'));
    const pbRes = await fetch(`${baseUrl}/orders`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(orderPayload)
    });

    const pbData = await pbRes.json().catch(() => ({}));

    if (!pbRes.ok) {
      const firstErr = pbData?.error_messages?.[0];
      const friendly = firstErr
        ? `${firstErr.description || firstErr.error}${firstErr.parameter_name ? ` (${firstErr.parameter_name})` : ''}`
        : `Erro PagBank HTTP ${pbRes.status}`;
      return res.status(pbRes.status).json({
        ok: false,
        error: friendly,
        details: pbData?.error_messages || pbData
      });
    }

    // Normaliza resposta para o Checkout Modal da Casa 6
    if (paymentMethod === 'pix') {
      const qrObj = pbData?.qr_codes?.[0] || {};
      const pngLink = (qrObj.links || []).find((l) => l.rel === 'QRCODE.PNG')?.href || '';
      return res.status(200).json({
        ok: true,
        id: pbData.id,
        orderId: pbData.id || referenceId,
        referenceId,
        status: 'pending',
        rawStatus: 'WAITING',
        pix: {
          qrCodeText: qrObj.text || '',
          qrCodePngUrl: pngLink,
          expirationDate: qrObj.expiration_date || ''
        }
      });
    }

    const charge = pbData?.charges?.[0] || {};
    const chargeStatus = String(charge.status || '').toUpperCase();
    let normalizedStatus = 'pending';
    if (chargeStatus === 'PAID' || chargeStatus === 'AUTHORIZED') {
      normalizedStatus = 'approved';
    } else if (chargeStatus === 'DECLINED' || chargeStatus === 'CANCELED') {
      normalizedStatus = 'rejected';
    }

    return res.status(200).json({
      ok: true,
      id: pbData.id,
      orderId: pbData.id || referenceId,
      referenceId,
      chargeId: charge.id,
      status: normalizedStatus,
      rawStatus: chargeStatus,
      statusDetail: charge.payment_response?.message || chargeStatus
    });
  } catch (err) {
    console.error('[PagBank CreateOrder Error]:', err);
    return res.status(500).json({
      ok: false,
      error: err?.message || 'Erro interno ao processar pedido no PagBank.'
    });
  }
}
