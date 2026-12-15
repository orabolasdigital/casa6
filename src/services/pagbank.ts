/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Serviço Oficial de Integração PagBank API v4 (PIX e Cartão de Crédito Transparente)
 */

import { getPaymentCredentials } from './adminConfigService';
import { ShippingAddress } from '../types';

declare global {
  interface Window {
    PagSeguro?: {
      encryptCard: (params: {
        publicKey: string;
        holder: string;
        number: string;
        expMonth: string;
        expYear: string;
        securityCode: string;
      }) => {
        encryptedCard: string;
        hasErrors: boolean;
        errors?: Array<{ code: string; message: string }>;
      };
    };
  }
}

export interface PagBankOrderResponse {
  ok: boolean;
  id: string;
  orderId: string;
  referenceId: string;
  chargeId?: string;
  status: 'approved' | 'pending' | 'rejected';
  rawStatus?: string;
  statusDetail?: string;
  error?: string;
  pix?: {
    qrCodeText: string;
    qrCodePngUrl: string;
    expirationDate: string;
  };
}

let cachedPublicKey = '';

async function ensurePagBankSdkLoaded(): Promise<void> {
  if (typeof window === 'undefined') return;
  if (window.PagSeguro?.encryptCard) return;

  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector('script[src*="pagseguro.min.js"]') as HTMLScriptElement | null;
    if (existing) {
      let tries = 0;
      const timer = setInterval(() => {
        tries += 1;
        if (window.PagSeguro?.encryptCard) {
          clearInterval(timer);
          resolve();
        } else if (tries > 40) {
          clearInterval(timer);
          reject(new Error('SDK de criptografia do PagBank demorou para carregar. Recarregue a página e tente novamente.'));
        }
      }, 150);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://assets.pagseguro.com.br/checkout-sdk-js/rc/dist/browser/pagseguro.min.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Falha ao carregar o SDK oficial do PagBank.'));
    document.head.appendChild(script);
  });
}

export async function getPagBankPublicKey(): Promise<string> {
  const creds = await getPaymentCredentials();
  if (creds.publicKey && creds.publicKey.length > 80) {
    cachedPublicKey = creds.publicKey;
    return creds.publicKey;
  }
  if (cachedPublicKey) return cachedPublicKey;

  const res = await fetch('/api/pagbank/public-key', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      pagbankToken: creds.accessToken || '',
      isSandbox: Boolean(creds.isSandbox)
    })
  });
  const data = await res.json();
  if (!res.ok || !data.ok || !data.publicKey) {
    throw new Error(data.error || 'Não foi possível carregar a chave pública do PagBank.');
  }
  cachedPublicKey = data.publicKey;
  return data.publicKey;
}

export async function encryptCardWithPagBank(params: {
  holder: string;
  number: string;
  expMonth: string;
  expYear: string;
  securityCode: string;
}): Promise<string> {
  await ensurePagBankSdkLoaded();
  if (!window.PagSeguro?.encryptCard) {
    throw new Error('SDK de criptografia do PagBank indisponível no navegador.');
  }

  const publicKey = await getPagBankPublicKey();
  const cleanNumber = params.number.replace(/\D/g, '');
  const cleanMonth = params.expMonth.replace(/\D/g, '').padStart(2, '0').slice(0, 2);
  let cleanYear = params.expYear.replace(/\D/g, '');
  if (cleanYear.length === 2) cleanYear = `20${cleanYear}`;
  const cleanCvv = params.securityCode.replace(/\D/g, '');

  const encrypted = window.PagSeguro.encryptCard({
    publicKey,
    holder: params.holder.trim(),
    number: cleanNumber,
    expMonth: cleanMonth,
    expYear: cleanYear,
    securityCode: cleanCvv
  });

  if (encrypted.hasErrors || !encrypted.encryptedCard) {
    const firstCode = encrypted.errors?.[0]?.code || '';
    const map: Record<string, string> = {
      INVALID_NUMBER: 'Número do cartão inválido. Confira os dígitos.',
      INVALID_SECURITY_CODE: 'Código de segurança (CVV) inválido.',
      INVALID_EXPIRATION_MONTH: 'Mês de validade do cartão inválido (use 01 a 12).',
      INVALID_EXPIRATION_YEAR: 'Ano de validade do cartão inválido.',
      INVALID_HOLDER: 'Informe o nome completo exatamente como está no cartão.',
      INVALID_PUBLIC_KEY: 'Chave pública do PagBank inválida. Recarregue a página.'
    };
    throw new Error(map[firstCode] || encrypted.errors?.[0]?.message || 'Dados do cartão inválidos. Verifique e tente novamente.');
  }

  return encrypted.encryptedCard;
}

export interface PagBankInstallmentPlan {
  installments: number;
  installmentValueCents: number;
  totalAmountCents: number;
  interestCents: number;
  interestFree: boolean;
}

export async function calculatePagBankInstallments(
  amount: number,
  cardBin = ''
): Promise<{ plans: PagBankInstallmentPlan[]; source: string }> {
  const creds = await getPaymentCredentials();
  const res = await fetch('/api/pagbank/calculate-fees', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      amount,
      cardBin: cardBin.replace(/\D/g, '').slice(0, 6),
      pagbankToken: creds.accessToken || '',
      isSandbox: Boolean(creds.isSandbox)
    })
  });
  const data = await res.json().catch(() => ({}));
  if (Array.isArray(data.plans) && data.plans.length > 0) {
    return { plans: data.plans as PagBankInstallmentPlan[], source: data.source || 'estimated' };
  }
  const baseCents = Math.round(amount * 100);
  return {
    source: 'estimated',
    plans: [1, 2, 3].map((n) => {
      if (n === 1) {
        return { installments: 1, installmentValueCents: baseCents, totalAmountCents: baseCents, interestCents: 0, interestFree: true };
      }
      const r = 0.0299;
      const factor = (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
      const inst = Math.round(baseCents * factor);
      const total = inst * n;
      return { installments: n, installmentValueCents: inst, totalAmountCents: total, interestCents: total - baseCents, interestFree: false };
    })
  };
}

export async function createPagBankOrder(params: {
  paymentMethod: 'pix' | 'credit_card';
  amount: number;
  itemTitle: string;
  serviceType: 'bussula' | 'patota' | 'loja' | 'atendimento';
  customer: {
    name: string;
    email: string;
    cpf: string;
    whatsapp: string;
  };
  card?: {
    encrypted: string;
    securityCode: string;
    holderName: string;
    installments: number;
    totalWithInterestCents?: number;
  };
  shippingAddress?: ShippingAddress;
}): Promise<PagBankOrderResponse> {
  const creds = await getPaymentCredentials();
  const res = await fetch('/api/pagbank/create-order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...params,
      pagbankToken: creds.accessToken || '',
      isSandbox: Boolean(creds.isSandbox)
    })
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `Não foi possível processar o pagamento PagBank (HTTP ${res.status}).`);
  }
  return data as PagBankOrderResponse;
}

export async function checkPagBankOrderStatus(orderId: string): Promise<{
  status: 'approved' | 'pending' | 'rejected';
  rawStatus?: string;
}> {
  const creds = await getPaymentCredentials();
  const res = await fetch('/api/pagbank/status', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      orderId,
      pagbankToken: creds.accessToken || '',
      isSandbox: Boolean(creds.isSandbox)
    })
  });
  const data = await res.json().catch(() => ({}));
  return {
    status: data.status || 'pending',
    rawStatus: data.rawStatus
  };
}
