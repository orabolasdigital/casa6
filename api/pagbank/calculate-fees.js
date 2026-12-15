/**
 * Vercel Serverless Function: Simulação de Parcelamento PagBank (máx. 3x, juros pagos pelo comprador)
 * Endpoint: POST /api/pagbank/calculate-fees
 */

function getPagBankBaseUrl(isSandbox) {
  return isSandbox ? 'https://sandbox.api.pagseguro.com' : 'https://api.pagseguro.com';
}

// Tabela padrão de contingência caso a conta ainda aguarde liberação da API de fees ou o BIN ainda não tenha sido digitado
// (Taxa média PagBank parcelamento comprador ~2.99% a.m. composto: 1x sem juros, 2x e 3x com juros ao comprador)
function buildFallbackPlans(amountCents) {
  const rate = 0.0299;
  const plans = [];
  for (let n = 1; n <= 3; n++) {
    if (n === 1) {
      plans.push({
        installments: 1,
        installmentValueCents: amountCents,
        totalAmountCents: amountCents,
        interestCents: 0,
        interestFree: true
      });
    } else {
      // Fórmula Price (PMT) com repasse integral dos juros ao comprador
      const factor = (rate * Math.pow(1 + rate, n)) / (Math.pow(1 + rate, n) - 1);
      const installmentValueCents = Math.round(amountCents * factor);
      const totalAmountCents = installmentValueCents * n;
      plans.push({
        installments: n,
        installmentValueCents,
        totalAmountCents,
        interestCents: Math.max(0, totalAmountCents - amountCents),
        interestFree: false
      });
    }
  }
  return plans;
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
    const amountCents = Math.round(Number(body.amount || 0) * 100);
    const bin = String(body.cardBin || '').replace(/\D/g, '').slice(0, 6);

    if (!amountCents || amountCents <= 0) {
      return res.status(400).json({ ok: false, error: 'Valor inválido.' });
    }

    if (!token || bin.length < 6) {
      return res.status(200).json({
        ok: true,
        source: 'estimated',
        plans: buildFallbackPlans(amountCents)
      });
    }

    const baseUrl = getPagBankBaseUrl(isSandbox);
    const url = `${baseUrl}/charges/fees/calculate?payment_methods=CREDIT_CARD&value=${amountCents}&max_installments=3&max_installments_no_interest=1&credit_card_bin=${bin}`;

    const pbRes = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json'
      }
    });

    if (!pbRes.ok) {
      return res.status(200).json({
        ok: true,
        source: 'estimated',
        plans: buildFallbackPlans(amountCents)
      });
    }

    const data = await pbRes.json().catch(() => ({}));
    const creditCardMap = data?.payment_methods?.credit_card || {};
    const firstBrandKey = Object.keys(creditCardMap)[0];
    const installmentPlans = firstBrandKey ? creditCardMap[firstBrandKey]?.installment_plans || [] : [];

    if (!Array.isArray(installmentPlans) || installmentPlans.length === 0) {
      return res.status(200).json({
        ok: true,
        source: 'estimated',
        plans: buildFallbackPlans(amountCents)
      });
    }

    const parsed = installmentPlans
      .filter((p) => Number(p.installments) >= 1 && Number(p.installments) <= 3)
      .map((p) => {
        const totalAmountCents = Number(p.amount?.value) || amountCents;
        const interestCents = Number(p.amount?.fees?.buyer?.interest?.total) || Math.max(0, totalAmountCents - amountCents);
        return {
          installments: Number(p.installments),
          installmentValueCents: Number(p.installment_value) || Math.round(totalAmountCents / Number(p.installments)),
          totalAmountCents,
          interestCents,
          interestFree: Boolean(p.interest_free)
        };
      });

    return res.status(200).json({
      ok: true,
      source: 'pagbank_api',
      brand: firstBrandKey,
      plans: parsed.length > 0 ? parsed : buildFallbackPlans(amountCents)
    });
  } catch (err) {
    console.warn('[PagBank CalculateFees Fallback]:', err?.message);
    const amountCents = Math.round(Number(req.body?.amount || 0) * 100);
    return res.status(200).json({
      ok: true,
      source: 'estimated',
      plans: buildFallbackPlans(Math.max(100, amountCents))
    });
  }
}
