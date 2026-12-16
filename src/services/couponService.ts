/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Módulo Oficial de Cupons de Desconto (Firestore: 'cupons_desconto')
 */

import { collection, doc, setDoc, getDocs, deleteDoc, onSnapshot, increment } from 'firebase/firestore';
import { db, isFirebaseReady } from './firebase';

export type CouponScope = 'todos' | 'bussola' | 'patota' | 'atendimento' | 'loja';

export interface CouponItem {
  id: string;
  code: string; // Ex: NIVER15
  description: string;
  discountType: 'percent' | 'fixed';
  discountValue: number; // % (ex: 15) ou R$ (ex: 50)
  applicableTo: CouponScope;
  maxUses: number; // 0 = ilimitado
  usedCount: number;
  totalDiscountGiven: number;
  isActive: boolean;
  expiresAt?: string; // YYYY-MM-DD (opcional)
  createdAt: string;
  updatedAt: string;
}

export interface CouponValidationResult {
  valid: boolean;
  coupon?: CouponItem;
  discountAmount: number;
  finalAmount: number;
  error?: string;
}

const LOCAL_STORAGE_COUPONS_KEY = 'casa6_cupons_desconto_v1';
const SESSION_COUPON_KEY = 'casa6_active_url_coupon';

export const DEFAULT_COUPONS: CouponItem[] = [
  {
    id: 'niver15',
    code: 'NIVER15',
    description: 'Presente de Aniversário (Revolução Solar) — 15% OFF',
    discountType: 'percent',
    discountValue: 15,
    applicableTo: 'todos',
    maxUses: 0,
    usedCount: 0,
    totalDiscountGiven: 0,
    isActive: true,
    expiresAt: '',
    createdAt: '2026-12-15T00:00:00.000Z',
    updatedAt: '2026-12-15T00:00:00.000Z'
  }
];

export function normalizeCouponCode(raw: string): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
}

export function captureCouponFromUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = normalizeCouponCode(params.get('cupom') || params.get('coupon') || '');
    if (fromQuery) {
      sessionStorage.setItem(SESSION_COUPON_KEY, fromQuery);
      return fromQuery;
    }
    return normalizeCouponCode(sessionStorage.getItem(SESSION_COUPON_KEY) || '');
  } catch {
    return '';
  }
}

export function getCapturedCouponFromUrl(): string {
  return captureCouponFromUrl();
}

export function clearCapturedCouponFromUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(SESSION_COUPON_KEY);
  } catch {
    // ignora
  }
}

function getLocalCoupons(): CouponItem[] {
  if (typeof window === 'undefined') return DEFAULT_COUPONS;
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_COUPONS_KEY);
    if (!raw) {
      localStorage.setItem(LOCAL_STORAGE_COUPONS_KEY, JSON.stringify(DEFAULT_COUPONS));
      return DEFAULT_COUPONS;
    }
    const parsed = JSON.parse(raw) as CouponItem[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_COUPONS;
  } catch {
    return DEFAULT_COUPONS;
  }
}

function saveLocalCoupons(items: CouponItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_STORAGE_COUPONS_KEY, JSON.stringify(items));
  } catch {
    // ignora
  }
}

export async function getCouponsList(): Promise<CouponItem[]> {
  if (isFirebaseReady && db) {
    try {
      const snap = await getDocs(collection(db, 'cupons_desconto'));
      if (!snap.empty) {
        const list = snap.docs.map((d) => d.data() as CouponItem);
        saveLocalCoupons(list);
        return list;
      }
      for (const seed of DEFAULT_COUPONS) {
        await setDoc(doc(db, 'cupons_desconto', seed.id), seed, { merge: true });
      }
      saveLocalCoupons(DEFAULT_COUPONS);
      return DEFAULT_COUPONS;
    } catch (err) {
      console.warn('[CouponService] Erro Firestore, usando cache local:', err);
    }
  }
  return getLocalCoupons();
}

export function subscribeCoupons(onUpdate: (items: CouponItem[]) => void): () => void {
  getCouponsList().then(onUpdate).catch(() => {});

  if (!isFirebaseReady || !db) {
    return () => {};
  }

  return onSnapshot(
    collection(db, 'cupons_desconto'),
    (snap) => {
      if (!snap.empty) {
        const list = snap.docs.map((d) => d.data() as CouponItem);
        saveLocalCoupons(list);
        onUpdate(list);
      }
    },
    (err) => console.warn('[CouponService] Erro listener realtime:', err)
  );
}

export async function saveCouponItem(input: Partial<CouponItem>): Promise<CouponItem> {
  const code = normalizeCouponCode(input.code || '');
  if (!code) throw new Error('Informe o código do cupom (ex.: NIVER15).');
  const discountValue = Number(input.discountValue || 0);
  if (discountValue <= 0) throw new Error('Informe um valor de desconto maior que zero.');
  if (input.discountType === 'percent' && discountValue > 95) {
    throw new Error('O desconto percentual não pode ultrapassar 95%.');
  }

  const now = new Date().toISOString();
  const id = input.id || code.toLowerCase();
  const item: CouponItem = {
    id,
    code,
    description: (input.description || '').trim() || `Cupom ${code}`,
    discountType: input.discountType || 'percent',
    discountValue,
    applicableTo: input.applicableTo || 'todos',
    maxUses: Math.max(0, Number(input.maxUses || 0)),
    usedCount: Math.max(0, Number(input.usedCount || 0)),
    totalDiscountGiven: Math.max(0, Number(input.totalDiscountGiven || 0)),
    isActive: input.isActive !== false,
    expiresAt: (input.expiresAt || '').trim(),
    createdAt: input.createdAt || now,
    updatedAt: now
  };

  if (isFirebaseReady && db) {
    await setDoc(doc(db, 'cupons_desconto', id), item, { merge: true });
  }

  const current = getLocalCoupons();
  const idx = current.findIndex((c) => c.id === id);
  const next = idx >= 0 ? current.map((c, i) => (i === idx ? item : c)) : [item, ...current];
  saveLocalCoupons(next);
  return item;
}

export async function deleteCouponItem(id: string): Promise<void> {
  if (isFirebaseReady && db) {
    await deleteDoc(doc(db, 'cupons_desconto', id));
  }
  const next = getLocalCoupons().filter((c) => c.id !== id);
  saveLocalCoupons(next);
}

export async function validateCouponCode(
  rawCode: string,
  serviceType: 'bussola' | 'patota' | 'atendimento' | 'loja',
  originalAmount: number
): Promise<CouponValidationResult> {
  const code = normalizeCouponCode(rawCode);
  if (!code) {
    return { valid: false, discountAmount: 0, finalAmount: originalAmount, error: 'Digite um código de cupom.' };
  }

  const list = await getCouponsList();
  const coupon = list.find((c) => normalizeCouponCode(c.code) === code);

  if (!coupon) {
    return { valid: false, discountAmount: 0, finalAmount: originalAmount, error: `Cupom "${code}" não encontrado.` };
  }

  if (!coupon.isActive) {
    return { valid: false, discountAmount: 0, finalAmount: originalAmount, error: `O cupom "${code}" está inativo.` };
  }

  if (coupon.expiresAt) {
    const todayYmd = new Date().toISOString().split('T')[0];
    if (todayYmd > coupon.expiresAt) {
      return { valid: false, discountAmount: 0, finalAmount: originalAmount, error: `O cupom "${code}" expirou em ${coupon.expiresAt.split('-').reverse().join('/')}.` };
    }
  }

  if (coupon.maxUses > 0 && coupon.usedCount >= coupon.maxUses) {
    return { valid: false, discountAmount: 0, finalAmount: originalAmount, error: `O cupom "${code}" atingiu o limite máximo de usos.` };
  }

  if (coupon.applicableTo !== 'todos' && coupon.applicableTo !== serviceType) {
    const scopeNames: Record<CouponScope, string> = {
      todos: 'todos os serviços',
      bussola: 'Bússola',
      patota: 'Patota Astral',
      atendimento: 'Atendimentos Individuais',
      loja: 'Lojinha'
    };
    return {
      valid: false,
      discountAmount: 0,
      finalAmount: originalAmount,
      error: `O cupom "${code}" é válido apenas para ${scopeNames[coupon.applicableTo]}.`
    };
  }

  const rawDiscount =
    coupon.discountType === 'percent'
      ? (originalAmount * coupon.discountValue) / 100
      : coupon.discountValue;

  const discountAmount = Math.min(Math.max(0, Math.round(rawDiscount * 100) / 100), Math.max(0, originalAmount - 1));
  const finalAmount = Math.max(1, Math.round((originalAmount - discountAmount) * 100) / 100);

  return {
    valid: true,
    coupon,
    discountAmount,
    finalAmount
  };
}

export async function recordCouponUsage(couponId: string, discountAmount: number): Promise<void> {
  if (!couponId) return;
  const now = new Date().toISOString();

  if (isFirebaseReady && db) {
    try {
      await setDoc(
        doc(db, 'cupons_desconto', couponId),
        {
          usedCount: increment(1),
          totalDiscountGiven: increment(Math.max(0, Number(discountAmount || 0))),
          updatedAt: now
        },
        { merge: true }
      );
    } catch (err) {
      console.warn('[CouponService] Falha ao contabilizar uso do cupom no Firestore:', err);
    }
  }

  const current = getLocalCoupons();
  const updated = current.map((c) =>
    c.id === couponId
      ? {
          ...c,
          usedCount: (c.usedCount || 0) + 1,
          totalDiscountGiven: Math.round(((c.totalDiscountGiven || 0) + Math.max(0, discountAmount)) * 100) / 100,
          updatedAt: now
        }
      : c
  );
  saveLocalCoupons(updated);
}
