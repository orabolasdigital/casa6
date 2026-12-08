/**
 * @license
 * Casa 6 - Bianca Tofoli
 * Módulo de Fluxo de Caixa Integrado (Resumo Mensal, Lançamentos, Categorias e Regras)
 * Coleções Firestore:
 * - 'fluxo_caixa_lancamentos'
 * - 'fluxo_caixa_config' (saldos iniciais por ano)
 */

import { collection, doc, setDoc, getDocs, deleteDoc, writeBatch, onSnapshot } from 'firebase/firestore';
import { db, isFirebaseReady } from './firebase';

export type CashflowType = 'Entrada' | 'Saída';
export type CashflowStatus = 'Realizado' | 'Previsto';
export type CashflowRecurrence = 'Única' | 'Parcelado' | 'Mensal' | 'Anual';
export type CashflowPaymentMethod =
  | 'Pix'
  | 'Cartão de crédito'
  | 'Cartão de débito'
  | 'Boleto'
  | 'Transferência'
  | 'Plataforma online'
  | 'Dinheiro';

export type CashflowSource = 'manual' | 'site' | 'agenda';

export const ENTRADA_CATEGORIES = [
  {
    name: 'Venda de produtos',
    description:
      'Bússola Profissional, Bússola Amorosa, Bússola de Reconexão, Bússola Pessoal, Mapa Natal, Revolução Solar, Oráculo Sinais dos Signos, cards astrológicos, relatórios e atendimentos avulsos'
  },
  {
    name: 'Assinaturas recorrentes',
    description: 'Patota Astral e outras mensalidades recorrentes'
  },
  {
    name: 'Projetos externos',
    description: 'Palestras, eventos, workshops (WAAP) e ações em empresas'
  },
  {
    name: 'Outras entradas',
    description: 'Parcerias, reembolsos, rendimentos e o que não se encaixar acima'
  }
] as const;

export const SAIDA_CATEGORIES = [
  {
    name: 'Compra de materiais',
    description: 'Impressão, papelaria, embalagens, insumos do Oráculo, frete'
  },
  {
    name: 'Pagamento de parceiros',
    description: 'Designers, editores, freelancers, comissões, coanfitriões de eventos'
  },
  {
    name: 'Assinaturas internas',
    description: 'Ferramentas mensais ou anuais: site e hospedagem, domínio, Canva, Google Workspace, IA, plataforma de pagamento'
  },
  {
    name: 'Impostos e taxas',
    description: 'DAS / Simples Nacional, tarifas bancárias, taxas de cartão e de plataformas de venda'
  },
  {
    name: 'Marketing e divulgação',
    description: 'Anúncios, impulsionamentos, brindes, materiais de divulgação'
  },
  {
    name: 'Outras saídas',
    description: 'Cursos, deslocamentos e o que não se encaixar acima'
  }
] as const;

export const PAYMENT_METHODS: CashflowPaymentMethod[] = [
  'Pix',
  'Cartão de crédito',
  'Cartão de débito',
  'Boleto',
  'Transferência',
  'Plataforma online',
  'Dinheiro'
];

export const RECURRENCE_OPTIONS: CashflowRecurrence[] = ['Única', 'Parcelado', 'Mensal', 'Anual'];

export interface CashflowCatalogProduct {
  name: string;
  category: string;
  description: string;
  defaultPrice?: number;
  defaultRecurrence: CashflowRecurrence;
}

export const CASHFLOW_PRODUCT_CATALOG: CashflowCatalogProduct[] = [
  { name: 'Bússola Profissional', category: 'Venda de produtos', description: 'Mapeamento vocacional e plano estratégico', defaultPrice: 47, defaultRecurrence: 'Única' },
  { name: 'Bússola Amorosa', category: 'Venda de produtos', description: 'Guia afetivo: briefing + análise astrológica', defaultPrice: 47, defaultRecurrence: 'Única' },
  { name: 'Bússola de Reconexão', category: 'Venda de produtos', description: 'Voltar para Si: guia prático e terapêutico de 10 páginas', defaultPrice: 47, defaultRecurrence: 'Única' },
  { name: 'Bússola Pessoal', category: 'Venda de produtos', description: 'Orientação mensal personalizada', defaultPrice: 47, defaultRecurrence: 'Única' },
  { name: 'Mapa Natal', category: 'Venda de produtos', description: 'Análise da estrutura de vida', defaultPrice: 480, defaultRecurrence: 'Única' },
  { name: 'Revolução Solar', category: 'Venda de produtos', description: 'Planejamento do ano astrológico', defaultPrice: 440, defaultRecurrence: 'Única' },
  { name: 'Combo Mapa Natal + Roda + Revolução', category: 'Venda de produtos', description: 'Pacote completo de atendimentos', defaultPrice: 920, defaultRecurrence: 'Única' },
  { name: 'Pronto Socorro Astrológico', category: 'Venda de produtos', description: 'Atendimento pontual objetivo', defaultPrice: 97, defaultRecurrence: 'Única' },
  { name: 'Relatório Pós-Atendimento', category: 'Venda de produtos', description: 'Síntese da sessão e compromissos firmados', defaultRecurrence: 'Única' },
  { name: 'Oráculo Sinais dos Signos', category: 'Venda de produtos', description: 'Produto exclusivo vendido na Lojinha do site', defaultPrice: 135, defaultRecurrence: 'Única' },
  { name: 'Cards astrológicos', category: 'Venda de produtos', description: 'Cards personalizados para clientes', defaultRecurrence: 'Única' },
  { name: 'Patota Astral', category: 'Assinaturas recorrentes', description: 'Assinatura via WhatsApp com áudios, previsões e aulas', defaultPrice: 47, defaultRecurrence: 'Mensal' },
  { name: 'WAAP', category: 'Projetos externos', description: 'Workshop Astrológico de Autoconhecimento Profissional', defaultRecurrence: 'Única' },
  { name: 'Palestras', category: 'Projetos externos', description: 'Palestras corporativas e de desenvolvimento humano', defaultRecurrence: 'Única' },
  { name: 'Eventos', category: 'Projetos externos', description: 'Eventos, imersões e participações', defaultRecurrence: 'Única' }
];

export interface CashflowEntry {
  id: string;
  data: string; // YYYY-MM-DD
  tipo: CashflowType;
  categoria: string;
  produtoServico: string;
  valor: number; // sempre positivo (valor desta linha/parcela)
  status: CashflowStatus;
  parcela: number;
  totalParcelas: number;
  valorTotal: number; // valor cheio da venda/compra
  codigo: string; // V-0001 para Entrada, C-0001 para Saída
  clienteParceiro: string;
  formaPagamento: CashflowPaymentMethod;
  recorrencia: CashflowRecurrence;
  observacoes: string;
  source: CashflowSource;
  orderId?: string;
  appointmentId?: string;
  contactId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CashflowYearConfig {
  openingBalances: Record<string, number>; // ex: { "2026": 0, "2027": 0 }
  updatedAt?: string;
}

const LS_CASHFLOW_ENTRIES = 'casa6_cashflow_entries_v1';
const LS_CASHFLOW_CONFIG = 'casa6_cashflow_config_v1';
const FIRESTORE_ENTRIES = 'fluxo_caixa_lancamentos';
const FIRESTORE_CONFIG = 'fluxo_caixa_config';

export function addMonthsToIsoDate(isoDate: string, monthsToAdd: number): string {
  const parts = isoDate.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some(isNaN)) return isoDate;
  const d = new Date(parts[0], parts[1] - 1 + monthsToAdd, parts[2]);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function generateNextCashflowCode(entries: CashflowEntry[], tipo: CashflowType): string {
  const prefix = tipo === 'Entrada' ? 'V' : 'C';
  let maxNum = 0;
  for (const e of entries) {
    const m = (e.codigo || '').match(new RegExp(`^${prefix}-(\\d+)$`, 'i'));
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${prefix}-${String(maxNum + 1).padStart(4, '0')}`;
}

function readLocalEntries(): CashflowEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LS_CASHFLOW_ENTRIES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignora
  }
  return [];
}

function writeLocalEntries(list: CashflowEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LS_CASHFLOW_ENTRIES, JSON.stringify(list));
  } catch {
    // ignora
  }
}

export async function getCashflowEntries(): Promise<CashflowEntry[]> {
  if (isFirebaseReady && db) {
    try {
      const snap = await getDocs(collection(db, FIRESTORE_ENTRIES));
      const list = snap.docs.map((d) => d.data() as CashflowEntry);
      writeLocalEntries(list);
      return list;
    } catch (err) {
      console.warn('[CashflowService] Fallback local:', err);
    }
  }
  return readLocalEntries();
}

export function subscribeCashflowEntries(onUpdate: (entries: CashflowEntry[]) => void): () => void {
  getCashflowEntries().then(onUpdate).catch(() => {});
  if (!isFirebaseReady || !db) return () => {};
  return onSnapshot(
    collection(db, FIRESTORE_ENTRIES),
    (snap) => {
      const list = snap.docs.map((d) => d.data() as CashflowEntry);
      writeLocalEntries(list);
      onUpdate(list);
    },
    (err) => console.warn('[CashflowService] Erro listener realtime:', err)
  );
}

export async function getCashflowConfig(): Promise<CashflowYearConfig> {
  if (isFirebaseReady && db) {
    try {
      const snap = await getDocs(collection(db, FIRESTORE_CONFIG));
      const mainDoc = snap.docs.find((d) => d.id === 'saldos_iniciais');
      if (mainDoc) {
        const cfg = mainDoc.data() as CashflowYearConfig;
        if (typeof window !== 'undefined') localStorage.setItem(LS_CASHFLOW_CONFIG, JSON.stringify(cfg));
        return cfg;
      }
    } catch {
      // fallback
    }
  }
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(LS_CASHFLOW_CONFIG);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignora
    }
  }
  return { openingBalances: { '2025': 0, '2026': 0, '2027': 0 } };
}

export async function saveOpeningBalanceForYear(year: number, balance: number): Promise<CashflowYearConfig> {
  const current = await getCashflowConfig();
  const updated: CashflowYearConfig = {
    openingBalances: {
      ...(current.openingBalances || {}),
      [String(year)]: Number(balance) || 0
    },
    updatedAt: new Date().toISOString()
  };
  if (typeof window !== 'undefined') {
    localStorage.setItem(LS_CASHFLOW_CONFIG, JSON.stringify(updated));
  }
  if (isFirebaseReady && db) {
    try {
      await setDoc(doc(db, FIRESTORE_CONFIG, 'saldos_iniciais'), updated, { merge: true });
    } catch (err) {
      console.warn('[CashflowService] Erro ao salvar saldo inicial:', err);
    }
  }
  return updated;
}

export async function saveCashflowEntriesBatch(newEntries: CashflowEntry[]): Promise<CashflowEntry[]> {
  const current = await getCashflowEntries();
  const map = new Map<string, CashflowEntry>();
  current.forEach((e) => map.set(e.id, e));
  newEntries.forEach((e) => map.set(e.id, e));
  const merged = Array.from(map.values()).sort((a, b) => b.data.localeCompare(a.data));
  writeLocalEntries(merged);

  if (isFirebaseReady && db && newEntries.length > 0) {
    try {
      const chunkSize = 400;
      for (let i = 0; i < newEntries.length; i += chunkSize) {
        const batch = writeBatch(db);
        for (const item of newEntries.slice(i, i + chunkSize)) {
          batch.set(doc(db, FIRESTORE_ENTRIES, item.id), item, { merge: true });
        }
        await batch.commit();
      }
    } catch (err) {
      console.warn('[CashflowService] Erro ao gravar lote no Firestore:', err);
    }
  }

  return merged;
}

export async function deleteCashflowEntry(id: string): Promise<CashflowEntry[]> {
  const current = await getCashflowEntries();
  const filtered = current.filter((e) => e.id !== id);
  writeLocalEntries(filtered);
  if (isFirebaseReady && db) {
    try {
      await deleteDoc(doc(db, FIRESTORE_ENTRIES, id));
    } catch (err) {
      console.warn('[CashflowService] Erro ao excluir do Firestore:', err);
    }
  }
  return filtered;
}

/**
 * Cria 1 ou N lançamentos automaticamente respeitando as regras da planilha:
 * - Parcelado: gera 1 linha por parcela, mês a mês, mesmo código, parcela 1..N, valorTotal cheio.
 * - Taxa de cartão/plataforma opcional: gera linha de Saída em 'Impostos e taxas' com o mesmo código.
 */
export async function createCashflowEntryWithRules(params: {
  id?: string;
  data: string;
  tipo: CashflowType;
  categoria: string;
  produtoServico: string;
  valorTotal: number;
  status: CashflowStatus;
  totalParcelas: number;
  parcelaInicial?: number;
  codigo?: string;
  clienteParceiro: string;
  formaPagamento: CashflowPaymentMethod;
  recorrencia: CashflowRecurrence;
  observacoes: string;
  taxaCartao?: number;
  repetirMeses?: number;
  source?: CashflowSource;
  orderId?: string;
  appointmentId?: string;
  contactId?: string;
}): Promise<CashflowEntry[]> {
  const existing = await getCashflowEntries();
  const now = new Date().toISOString();
  const safeTotal = Math.abs(Number(params.valorTotal) || 0);
  const totalParcelas = Math.max(1, Math.floor(Number(params.totalParcelas) || 1));
  const codigo = (params.codigo || '').trim() || generateNextCashflowCode(existing, params.tipo);
  const toCreate: CashflowEntry[] = [];

  // Edição de linha única existente
  if (params.id) {
    const edited: CashflowEntry = {
      id: params.id,
      data: params.data,
      tipo: params.tipo,
      categoria: params.categoria,
      produtoServico: params.produtoServico.trim(),
      valor: safeTotal,
      status: params.status,
      parcela: params.parcelaInicial || 1,
      totalParcelas,
      valorTotal: safeTotal,
      codigo,
      clienteParceiro: params.clienteParceiro.trim(),
      formaPagamento: params.formaPagamento,
      recorrencia: params.recorrencia,
      observacoes: params.observacoes.trim(),
      source: params.source || 'manual',
      ...(params.orderId ? { orderId: params.orderId } : {}),
      ...(params.appointmentId ? { appointmentId: params.appointmentId } : {}),
      ...(params.contactId ? { contactId: params.contactId } : {}),
      createdAt: now,
      updatedAt: now
    };
    return saveCashflowEntriesBatch([edited]);
  }

  // Criação com parcelamento ou repetição mensal
  const repeatCount =
    params.recorrencia === 'Mensal' && (params.repetirMeses || 1) > 1
      ? Math.min(24, Math.floor(params.repetirMeses || 1))
      : 1;

  if (totalParcelas > 1) {
    const parcelaValue = Number((safeTotal / totalParcelas).toFixed(2));
    for (let p = 1; p <= totalParcelas; p++) {
      const pDate = addMonthsToIsoDate(params.data, p - 1);
      toCreate.push({
        id: `cf_${Date.now()}_${p}_${Math.random().toString(36).slice(2, 6)}`,
        data: pDate,
        tipo: params.tipo,
        categoria: params.categoria,
        produtoServico: params.produtoServico.trim(),
        valor: parcelaValue,
        status: p === 1 ? params.status : 'Previsto',
        parcela: p,
        totalParcelas,
        valorTotal: safeTotal,
        codigo,
        clienteParceiro: params.clienteParceiro.trim(),
        formaPagamento: params.formaPagamento,
        recorrencia: 'Parcelado',
        observacoes: params.observacoes.trim(),
        source: params.source || 'manual',
        ...(params.orderId ? { orderId: params.orderId } : {}),
        ...(params.appointmentId ? { appointmentId: params.appointmentId } : {}),
        ...(params.contactId ? { contactId: params.contactId } : {}),
        createdAt: now,
        updatedAt: now
      });
    }
  } else {
    for (let m = 0; m < repeatCount; m++) {
      const mDate = addMonthsToIsoDate(params.data, m);
      const mCode = m === 0 ? codigo : generateNextCashflowCode([...existing, ...toCreate], params.tipo);
      toCreate.push({
        id: `cf_${Date.now()}_${m}_${Math.random().toString(36).slice(2, 6)}`,
        data: mDate,
        tipo: params.tipo,
        categoria: params.categoria,
        produtoServico: params.produtoServico.trim(),
        valor: safeTotal,
        status: m === 0 ? params.status : 'Previsto',
        parcela: 1,
        totalParcelas: 1,
        valorTotal: safeTotal,
        codigo: mCode,
        clienteParceiro: params.clienteParceiro.trim(),
        formaPagamento: params.formaPagamento,
        recorrencia: params.recorrencia,
        observacoes: params.observacoes.trim(),
        source: params.source || 'manual',
        ...(params.orderId ? { orderId: params.orderId } : {}),
        ...(params.appointmentId ? { appointmentId: params.appointmentId } : {}),
        ...(params.contactId ? { contactId: params.contactId } : {}),
        createdAt: now,
        updatedAt: now
      });
    }
  }

  // Regra da planilha: taxa de cartão/plataforma entra como Saída separada em 'Impostos e taxas' com o mesmo Código
  if (params.tipo === 'Entrada' && params.taxaCartao && params.taxaCartao > 0) {
    toCreate.push({
      id: `cf_fee_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      data: params.data,
      tipo: 'Saída',
      categoria: 'Impostos e taxas',
      produtoServico: `Taxa ${params.formaPagamento} (${params.produtoServico.trim()})`,
      valor: Math.abs(Number(params.taxaCartao)),
      status: params.status,
      parcela: 1,
      totalParcelas: 1,
      valorTotal: Math.abs(Number(params.taxaCartao)),
      codigo,
      clienteParceiro: params.formaPagamento === 'Plataforma online' ? 'Plataforma' : 'Mercado Pago / Operadora',
      formaPagamento: params.formaPagamento,
      recorrencia: 'Única',
      observacoes: `Taxa vinculada à venda ${codigo}`,
      source: params.source || 'manual',
      ...(params.orderId ? { orderId: params.orderId } : {}),
      createdAt: now,
      updatedAt: now
    });
  }

  return saveCashflowEntriesBatch(toCreate);
}

/**
 * Integração automática: registra toda compra concluída no site (Mercado Pago)
 */
export async function recordSitePurchaseInCashflow(params: {
  orderId: string;
  serviceType: 'bussula' | 'patota' | 'loja' | 'atendimento';
  itemTitle: string;
  amount: number;
  customerName: string;
  paymentMethod: 'pix' | 'credit_card';
  voucherCode?: string;
}): Promise<void> {
  if (!params.amount || params.amount <= 0) return;
  const existing = await getCashflowEntries();
  if (existing.some((e) => e.orderId === params.orderId)) return;

  const isPatota = params.serviceType === 'patota';
  await createCashflowEntryWithRules({
    data: new Date().toISOString().split('T')[0],
    tipo: 'Entrada',
    categoria: isPatota ? 'Assinaturas recorrentes' : 'Venda de produtos',
    produtoServico: params.itemTitle,
    valorTotal: params.amount,
    status: 'Realizado',
    totalParcelas: 1,
    clienteParceiro: params.customerName,
    formaPagamento: params.paymentMethod === 'pix' ? 'Pix' : 'Cartão de crédito',
    recorrencia: isPatota ? 'Mensal' : 'Única',
    observacoes: `Compra online pelo site (Pedido ${params.orderId}${params.voucherCode ? `, Voucher ${params.voucherCode}` : ''})`,
    source: 'site',
    orderId: params.orderId
  });
}

/**
 * Integração automática: sincroniza um atendimento da Agenda com o Fluxo de Caixa (sem duplicar)
 */
export async function syncAppointmentToCashflow(apt: {
  id: string;
  contactId?: string;
  clientName: string;
  serviceName: string;
  date: string;
  status: 'agendado' | 'confirmado' | 'realizado' | 'cancelado';
  amount: number;
  notes?: string;
}): Promise<void> {
  if (!apt.amount || apt.amount <= 0) return;
  const existing = await getCashflowEntries();
  const linked = existing.find((e) => e.appointmentId === apt.id);

  if (apt.status === 'cancelado') {
    if (linked) await deleteCashflowEntry(linked.id);
    return;
  }

  const cfStatus: CashflowStatus = apt.status === 'realizado' ? 'Realizado' : 'Previsto';
  const isExternalProject = /palestra|workshop|waap|evento/i.test(apt.serviceName);
  const categoria = isExternalProject ? 'Projetos externos' : 'Venda de produtos';
  const now = new Date().toISOString();

  const entry: CashflowEntry = {
    id: linked?.id || `cf_apt_${apt.id}`,
    data: apt.date || now.split('T')[0],
    tipo: 'Entrada',
    categoria,
    produtoServico: apt.serviceName,
    valor: Math.abs(Number(apt.amount)),
    status: cfStatus,
    parcela: 1,
    totalParcelas: 1,
    valorTotal: Math.abs(Number(apt.amount)),
    codigo: linked?.codigo || generateNextCashflowCode(existing, 'Entrada'),
    clienteParceiro: apt.clientName,
    formaPagamento: linked?.formaPagamento || 'Pix',
    recorrencia: 'Única',
    observacoes: apt.notes ? `Agenda: ${apt.notes}` : 'Atendimento vinculado da Agenda Casa 6',
    source: 'agenda',
    appointmentId: apt.id,
    ...(apt.contactId ? { contactId: apt.contactId } : {}),
    createdAt: linked?.createdAt || now,
    updatedAt: now
  };

  await saveCashflowEntriesBatch([entry]);
}
