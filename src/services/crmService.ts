/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Módulo de CRM & Repositório Central de Cadastros (Coração do Sistema)
 * Coleção Firestore: 'crm_contatos'
 */

import { collection, doc, getDoc, setDoc, getDocs, deleteDoc, writeBatch, onSnapshot } from 'firebase/firestore';
import { db, isFirebaseReady } from './firebase';
import importedContactsData from '../data/imported_crm_contacts.json';
import {
  calculateAge,
  calculateAstroProfile,
  cleanPhone,
  inferGender,
  MONTH_NAMES,
  parseDate
} from '../utils/astroEngine';

export interface CRMContactDetail {
  id: string;
  cadastro: string; // COLUNA INICIAL: data do último acesso ou serviço prestado para este cliente
  nome: string;
  sobrenome: string;
  fullName: string;
  apelido: string;
  genero: 'Feminino' | 'Masculino';
  idade?: number;
  ddd: string;
  telefone: string;
  whatsapp: string;
  email: string;
  cpf?: string;
  welcomeSiteEmailSentAt?: string;
  dataNascimento: string;
  mesNascimento: string;
  mesNumero?: number;
  diaNascimento: string;
  anoNascimento: string;
  horarioNascimento: string;
  cidade: string;
  uf: string;
  sol: string;
  lua: string;
  ascendente: string;
  venus: string;
  marte: string;
  quiron: string;
  jupiter: string;
  saturno: string;
  meioDoCeu: string;
  patotaStatus: 'Ativo' | 'Inativo' | 'Não Assinante';
  patotaAssinatura: 'Mensal' | 'Trimestral' | 'Semestral' | 'Anual' | 'Bonificado' | '—';
  patotaValor?: string;
  patotaWhatsAppStatus?: 'Pendente' | 'Habilitado' | 'Removido';
  clienteDesde: string; // Data que a pessoa entrou na Patota (grupo de WhatsApp)
  ultimaEntrega: string; // Último cadastro / entrega realizada
  dataCadastro: string; // Compatibilidade legada
  ultimoAcesso: string; // Compatibilidade legada
  tags: string[];
  originTags?: string[]; // Tags históricas de entrada/serviço (imutáveis — não são apagadas ao editar Lista)
  totalInvested: number;
  notes: string;
  bussolaBriefings?: Partial<Record<'pessoal' | 'amorosa' | 'profissional' | 'reconexao', any>>;
  servicesHistory?: {
    id: string;
    serviceName: string;
    date: string;
    amount: number;
    status: 'concluido' | 'em_andamento' | 'agendado';
  }[];
  status?: 'ativo' | 'em_atendimento' | 'concluido' | 'inativo';
  createdAt: string;
  updatedAt: string;
}

export interface PatotaMilestone {
  type: '1_month' | '3_months' | '6_months' | '12_months';
  label: string;
  badgeClass: string;
  greetingMessage: string;
}

export interface PatotaTenureInfo {
  months: number;
  days: number;
  formattedText: string;
  milestone: PatotaMilestone | null;
}

export function calculatePatotaTenure(entradaStr?: string, apelidoOrNome = 'querida(o)'): PatotaTenureInfo {
  if (!entradaStr || entradaStr.trim() === '' || entradaStr === '—') {
    return {
      months: 0,
      days: 0,
      formattedText: '—',
      milestone: null
    };
  }

  let entryDate: Date | null = null;
  const parts = entradaStr.split(/[\/\-\.]/);

  if (parts.length === 3) {
    if (parts[0].length === 4) {
      entryDate = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    } else {
      entryDate = new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
    }
  } else if (parts.length === 2) {
    if (parts[0].length === 4 && parts[1].length === 4) {
      entryDate = new Date(parseInt(parts[0], 10), 0, 1);
    } else if (parts[0].length <= 2 && parts[1].length === 4) {
      entryDate = new Date(parseInt(parts[1], 10), parseInt(parts[0], 10) - 1, 1);
    }
  }

  if (!entryDate || isNaN(entryDate.getTime())) {
    return {
      months: 0,
      days: 0,
      formattedText: entradaStr,
      milestone: null
    };
  }

  const now = new Date();
  const diffTime = now.getTime() - entryDate.getTime();
  const diffDays = Math.max(0, Math.floor(diffTime / (1000 * 60 * 60 * 24)));

  const yearsDiff = now.getFullYear() - entryDate.getFullYear();
  const monthsDiff = (yearsDiff * 12) + (now.getMonth() - entryDate.getMonth());
  const effectiveMonths = Math.max(0, monthsDiff);

  let formattedText = '';
  if (effectiveMonths < 1) {
    formattedText = `${diffDays} dia${diffDays === 1 ? '' : 's'}`;
  } else if (effectiveMonths < 12) {
    formattedText = `${effectiveMonths} m${effectiveMonths === 1 ? 'ês' : 'eses'}`;
  } else {
    const y = Math.floor(effectiveMonths / 12);
    const m = effectiveMonths % 12;
    formattedText = m > 0 ? `${y} ano${y > 1 ? 's' : ''} e ${m} m${m === 1 ? 'ês' : 'eses'}` : `${y} ano${y > 1 ? 's' : ''}`;
  }

  let milestone: PatotaMilestone | null = null;

  if (effectiveMonths === 1 || (diffDays >= 25 && diffDays <= 38)) {
    milestone = {
      type: '1_month',
      label: '🎉 1 Mês',
      badgeClass: 'bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold',
      greetingMessage: `Olá, ${apelidoOrNome}! 🌟 Passando para comemorar seu primeiro mês com a gente na Patota da Casa 6! Como você está se sentindo na nossa comunidade? Conta comigo para o que precisar!`
    };
  } else if (effectiveMonths === 3 || (diffDays >= 80 && diffDays <= 105)) {
    milestone = {
      type: '3_months',
      label: '⭐ 3 Meses',
      badgeClass: 'bg-amber-100 text-amber-800 border border-amber-300 font-bold',
      greetingMessage: `Olá, ${apelidoOrNome}! 💫 Parabéns pelos seus 3 meses na Patota da Casa 6! Sua presença e energia diária no nosso grupo são muito especiais. Um abraço cósmico com muito carinho!`
    };
  } else if (effectiveMonths === 6 || (diffDays >= 170 && diffDays <= 195)) {
    milestone = {
      type: '6_months',
      label: '🌟 6 Meses',
      badgeClass: 'bg-indigo-100 text-indigo-800 border border-indigo-300 font-bold',
      greetingMessage: `Olá, ${apelidoOrNome}! 🔮 Você completou 6 meses de caminhada com a gente na Patota da Casa 6! Metade de um ciclo solar completo! Sou muito grata pela sua confiança. Vamos juntas rumo aos próximos passos!`
    };
  } else if (effectiveMonths % 12 === 0 && effectiveMonths >= 12) {
    const anos = effectiveMonths / 12;
    milestone = {
      type: '12_months',
      label: `👑 ${anos} Ano${anos > 1 ? 's' : ''}`,
      badgeClass: 'bg-purple-100 text-purple-900 border border-purple-300 font-black shadow-xs',
      greetingMessage: `Olá, ${apelidoOrNome}! 🎂👑 Parabéns por completar ${anos} ano${anos > 1 ? 's' : ''} conosco na Patota da Casa 6! Sua fidelidade e carinho inspiram muito o nosso trabalho. Que o céu continue iluminando cada passo do seu caminho!`
    };
  }

  return {
    months: effectiveMonths,
    days: diffDays,
    formattedText,
    milestone
  };
}

export type PatotaPlanStatusCode = 'comprado' | 'a_vencer' | 'vencido' | 'cancelado';
export type PatotaGroupAccessState = 'ingressar' | 'no_grupo' | 'renovar';

export interface PatotaSubscriptionState {
  planLabel: string;
  planMonths: number | null;
  isBonificado: boolean;
  purchaseDateStr: string;
  expiresAtFormatted: string | null;
  expiresAtMs: number | null;
  daysRemaining: number | null;
  elapsedMonths: number;
  elapsedDays: number;
  elapsedText: string;
  statusCode: PatotaPlanStatusCode;
  statusLabel: string;
  statusBadgeClass: string;
  countdownText: string;
  countdownClass: string;
  tenureTag: PatotaMilestone | null;
  groupAccessState: PatotaGroupAccessState;
  wasRemovedFromGroup: boolean;
}

function parsePatotaPurchaseDate(dateStr?: string): Date | null {
  if (!dateStr || dateStr.trim() === '' || dateStr === '—') return null;
  const parts = dateStr.trim().split(/[\/\-\.]/);
  let parsed: Date | null = null;

  if (parts.length === 3) {
    if (parts[0].length === 4) {
      parsed = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    } else {
      parsed = new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
    }
  } else if (parts.length === 2) {
    if (parts[0].length === 4 && parts[1].length === 4) {
      parsed = new Date(parseInt(parts[0], 10), 0, 1);
    } else if (parts[0].length <= 2 && parts[1].length === 4) {
      parsed = new Date(parseInt(parts[1], 10), parseInt(parts[0], 10) - 1, 1);
    }
  }

  return parsed && !isNaN(parsed.getTime()) ? parsed : null;
}

function getPlanDurationMonths(plan?: string): { months: number | null; label: string; isBonificado: boolean } {
  const normalized = (plan || '').trim().toLowerCase();
  if (normalized === 'mensal') return { months: 1, label: 'Mensal', isBonificado: false };
  if (normalized === 'trimestral') return { months: 3, label: 'Trimestral', isBonificado: false };
  if (normalized === 'semestral') return { months: 6, label: 'Semestral', isBonificado: false };
  if (normalized === 'anual') return { months: 12, label: 'Anual', isBonificado: false };
  if (normalized === 'bonificado') return { months: null, label: 'Bonificado', isBonificado: true };
  // Planos legados sem definição explícita seguem ciclo anual padrão
  return { months: 12, label: 'Anual', isBonificado: false };
}

/**
 * Calcula o estado completo da assinatura Patota Astral:
 * - Status comercial (Comprou, A Vencer, Vencido, Cancelado)
 * - Contagem regressiva restante conforme o plano escolhido
 * - Tag de permanência no grupo ao passar 1, 3, 6 e 12 meses
 * - Estado de acesso ao grupo VIP (Ingressar, No Grupo, Renovar)
 */
export function calculatePatotaSubscriptionState(contact: CRMContactDetail): PatotaSubscriptionState {
  const purchaseDateStr = contact.clienteDesde || contact.dataCadastro || '—';
  const apelidoOrNome = contact.apelido || contact.nome || 'querida(o)';
  const purchaseDate = parsePatotaPurchaseDate(purchaseDateStr);
  const { months: planMonths, label: planLabel, isBonificado } = getPlanDurationMonths(contact.patotaAssinatura);

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  // 1. Tempo decorrido no grupo + Tag de permanência (1, 3, 6 e 12 meses)
  let elapsedDays = 0;
  let elapsedMonths = 0;
  let elapsedText = '—';

  if (purchaseDate) {
    const purchaseStart = new Date(purchaseDate.getFullYear(), purchaseDate.getMonth(), purchaseDate.getDate());
    elapsedDays = Math.max(0, Math.floor((todayStart.getTime() - purchaseStart.getTime()) / (1000 * 60 * 60 * 24)));
    const rawMonths =
      (todayStart.getFullYear() - purchaseStart.getFullYear()) * 12 +
      (todayStart.getMonth() - purchaseStart.getMonth());
    elapsedMonths = Math.max(0, todayStart.getDate() < purchaseStart.getDate() ? rawMonths - 1 : rawMonths);

    if (elapsedMonths < 1) {
      elapsedText = `${elapsedDays} dia${elapsedDays === 1 ? '' : 's'}`;
    } else if (elapsedMonths < 12) {
      elapsedText = `${elapsedMonths} m${elapsedMonths === 1 ? 'ês' : 'eses'}`;
    } else {
      const y = Math.floor(elapsedMonths / 12);
      const m = elapsedMonths % 12;
      elapsedText = m > 0 ? `${y} ano${y > 1 ? 's' : ''} e ${m} m${m === 1 ? 'ês' : 'eses'}` : `${y} ano${y > 1 ? 's' : ''}`;
    }
  }

  let tenureTag: PatotaMilestone | null = null;
  if (purchaseDate) {
    if (elapsedMonths >= 12 || elapsedDays >= 365) {
      const anos = Math.max(1, Math.floor(elapsedMonths / 12));
      tenureTag = {
        type: '12_months',
        label: anos >= 2 ? `👑 ${anos} Anos` : '👑 12 Meses',
        badgeClass: 'bg-purple-100 text-purple-900 border border-purple-300 font-bold',
        greetingMessage: `Olá, ${apelidoOrNome}! 🎂👑 Parabéns por completar ${anos >= 2 ? `${anos} anos` : '12 meses'} conosco na Patota da Casa 6! Sua fidelidade e carinho inspiram muito o nosso trabalho.`
      };
    } else if (elapsedMonths >= 6 || elapsedDays >= 180) {
      tenureTag = {
        type: '6_months',
        label: '🌟 6 Meses',
        badgeClass: 'bg-indigo-100 text-indigo-800 border border-indigo-300 font-bold',
        greetingMessage: `Olá, ${apelidoOrNome}! 🔮 Você passou da marca de 6 meses de caminhada com a gente na Patota da Casa 6! Sou muito grata pela sua confiança.`
      };
    } else if (elapsedMonths >= 3 || elapsedDays >= 90) {
      tenureTag = {
        type: '3_months',
        label: '⭐ 3 Meses',
        badgeClass: 'bg-amber-100 text-amber-800 border border-amber-300 font-bold',
        greetingMessage: `Olá, ${apelidoOrNome}! 💫 Você já passou dos 3 meses na Patota da Casa 6! Sua presença e energia diária no nosso grupo são muito especiais.`
      };
    } else if (elapsedMonths >= 1 || elapsedDays >= 30) {
      tenureTag = {
        type: '1_month',
        label: '🎉 1 Mês',
        badgeClass: 'bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold',
        greetingMessage: `Olá, ${apelidoOrNome}! 🌟 Você completou 1 mês com a gente na Patota da Casa 6! Como você está se sentindo na nossa comunidade?`
      };
    }
  }

  // 2. Data de vencimento e contagem regressiva conforme o plano escolhido
  let expiresAtFormatted: string | null = null;
  let expiresAtMs: number | null = null;
  let daysRemaining: number | null = null;

  if (purchaseDate && planMonths !== null) {
    const expiresDate = new Date(
      purchaseDate.getFullYear(),
      purchaseDate.getMonth() + planMonths,
      purchaseDate.getDate(),
      23,
      59,
      59
    );
    expiresAtFormatted = expiresDate.toLocaleDateString('pt-BR');
    expiresAtMs = expiresDate.getTime();
    daysRemaining = Math.ceil((expiresDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  }

  // 3. Status da Assinatura (WixPay para importados / Assinado para site novo / A Vencer / Vencida / Cancelada)
  const isFromNewSite = (contact.tags || []).some((t) => {
    const norm = String(t || '').trim().toLowerCase();
    return norm === 'origem: site' || norm === 'site novo';
  });
  let statusCode: PatotaPlanStatusCode = 'comprado';
  let statusLabel = isBonificado ? 'Bonificado' : isFromNewSite ? 'Assinado' : 'WixPay';
  let statusBadgeClass = isBonificado
    ? 'bg-purple-100 text-purple-900 border border-purple-300'
    : isFromNewSite
    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
    : 'bg-sky-100 text-sky-900 border border-sky-300';

  if (contact.patotaStatus === 'Inativo') {
    statusCode = 'cancelado';
    statusLabel = 'Cancelada';
    statusBadgeClass = 'bg-rose-100 text-rose-800 border border-rose-300';
  } else if (!isBonificado && daysRemaining !== null && daysRemaining <= 0) {
    statusCode = 'vencido';
    statusLabel = 'Vencida';
    statusBadgeClass = 'bg-orange-100 text-orange-800 border border-orange-300';
  } else if (!isBonificado && daysRemaining !== null && daysRemaining <= 15) {
    statusCode = 'a_vencer';
    statusLabel = 'A Vencer';
    statusBadgeClass = 'bg-amber-100 text-amber-900 border border-amber-300';
  }

  // 4. Cronômetro da Contagem Regressiva (quando concluir, exibe "Vencido")
  let countdownText = '—';
  let countdownClass = 'text-[#22205A]';

  if (statusCode === 'cancelado') {
    countdownText = 'Vencido';
    countdownClass = 'text-rose-700 font-bold';
  } else if (isBonificado) {
    countdownText = 'Bonificado';
    countdownClass = 'text-purple-800 font-semibold';
  } else if (daysRemaining === null) {
    countdownText = 'Sem data';
    countdownClass = 'text-[#8C87A3]';
  } else if (daysRemaining <= 0) {
    countdownText = 'Vencido';
    countdownClass = 'text-rose-700 font-bold';
  } else if (daysRemaining <= 15) {
    countdownText = `Falta${daysRemaining === 1 ? '' : 'm'} ${daysRemaining} dia${daysRemaining === 1 ? '' : 's'}`;
    countdownClass = 'text-amber-800 font-bold';
  } else if (daysRemaining <= 45) {
    countdownText = `Faltam ${daysRemaining} dias`;
    countdownClass = 'text-[#22205A] font-semibold';
  } else {
    const monthsLeft = Math.floor(daysRemaining / 30);
    const remDays = daysRemaining % 30;
    countdownText =
      remDays > 0
        ? `Faltam ${monthsLeft}m e ${remDays}d`
        : `Faltam ${monthsLeft} ${monthsLeft === 1 ? 'mês' : 'meses'}`;
    countdownClass = 'text-[#22205A] font-semibold';
  }

  // 5. Estado de Acesso ao Grupo VIP: Renovar | Ingressar | No Grupo
  const wasRemovedFromGroup = contact.patotaWhatsAppStatus === 'Removido';
  let groupAccessState: PatotaGroupAccessState;
  if (statusCode === 'vencido' || statusCode === 'cancelado') {
    groupAccessState = 'renovar';
  } else if (contact.patotaWhatsAppStatus === 'Pendente' || wasRemovedFromGroup) {
    groupAccessState = 'ingressar';
  } else {
    groupAccessState = 'no_grupo';
  }

  return {
    planLabel,
    planMonths,
    isBonificado,
    purchaseDateStr,
    expiresAtFormatted,
    expiresAtMs,
    daysRemaining,
    elapsedMonths,
    elapsedDays,
    elapsedText,
    statusCode,
    statusLabel,
    statusBadgeClass,
    countdownText,
    countdownClass,
    tenureTag,
    groupAccessState,
    wasRemovedFromGroup
  };
}

const LOCAL_STORAGE_CRM_KEY = 'casa6_crm_master_contacts_v4';

// Normaliza o contato para garantir que idade e campos derivados estejam sempre frescos
export function normalizeContact(contact: any): CRMContactDetail {
  const nome = contact.nome || contact.firstName || (contact.fullName ? contact.fullName.split(' ')[0] : 'Cliente');
  const sobrenome = contact.sobrenome || contact.lastName || (contact.fullName ? contact.fullName.split(' ').slice(1).join(' ') : '');
  const fullName = contact.fullName || `${nome} ${sobrenome}`.trim();
  const apelido = contact.apelido || nome;
  const genero = (contact.genero as 'Feminino' | 'Masculino') || inferGender(nome);

  // Recalcula idade dinamicamente a partir da data de nascimento
  const dataNascimento = contact.dataNascimento || '';
  const parsedDate = parseDate(dataNascimento);
  let idade = contact.idade;
  let mesNascimento = contact.mesNascimento || '';
  let mesNumero = contact.mesNumero;
  let diaNascimento = contact.diaNascimento || '';
  let anoNascimento = contact.anoNascimento || '';

  if (parsedDate) {
    idade = calculateAge(parsedDate.day, parsedDate.month, parsedDate.year);
    mesNascimento = MONTH_NAMES[parsedDate.month - 1] || mesNascimento;
    mesNumero = parsedDate.month;
    diaNascimento = String(parsedDate.day).padStart(2, '0');
    anoNascimento = String(parsedDate.year);
  }

  const phoneInfo = cleanPhone(contact.ddd, contact.telefone || contact.whatsapp);

  // Definição das colunas solicitadas pelo usuário:
  // - clienteDesde: Data que entrou na Patota (grupo de WhatsApp)
  // - ultimaEntrega: Último cadastro / entrega
  // - cadastro: Coluna inicial que exibe o último acesso ou serviço prestado para este cliente
  const clienteDesde = contact.clienteDesde || contact.dataCadastro || '';
  const ultimaEntrega = contact.ultimaEntrega || contact.ultimoAcesso || '—';
  const cadastro = contact.cadastro || contact.ultimoAcesso || contact.dataCadastro || '—';

  let sol = contact.sol || '';
  let lua = contact.lua || '';
  let ascendente = contact.ascendente || '';
  let venus = contact.venus || '';
  let marte = contact.marte || '';
  let quiron = contact.quiron || '';
  let jupiter = contact.jupiter || '';
  let saturno = contact.saturno || '';
  let meioDoCeu = contact.meioDoCeu || '';

  if (parsedDate && (!sol || !ascendente || !venus)) {
    try {
      const astro = calculateAstroProfile(dataNascimento, contact.horarioNascimento || '12:00');
      sol = sol || astro.sol || '';
      lua = lua || astro.lua || '';
      ascendente = ascendente || astro.ascendente || '';
      venus = venus || astro.venus || '';
      marte = marte || astro.marte || '';
      quiron = quiron || astro.quiron || '';
      jupiter = jupiter || astro.jupiter || '';
      saturno = saturno || astro.saturno || '';
      meioDoCeu = meioDoCeu || astro.meioDoCeu || '';
    } catch {
      // fallback gracioso
    }
  }

  return {
    id: contact.id || `crm_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    cadastro,
    nome,
    sobrenome,
    fullName,
    apelido,
    genero,
    idade,
    ddd: contact.ddd || phoneInfo.ddd,
    telefone: contact.telefone || phoneInfo.telefone,
    whatsapp: contact.whatsapp || phoneInfo.whatsapp,
    email: (contact.email || '').toLowerCase().trim(),
    ...(contact.cpf ? { cpf: String(contact.cpf).trim() } : {}),
    ...(contact.welcomeSiteEmailSentAt ? { welcomeSiteEmailSentAt: contact.welcomeSiteEmailSentAt } : {}),
    dataNascimento,
    mesNascimento,
    mesNumero,
    diaNascimento,
    anoNascimento,
    horarioNascimento: contact.horarioNascimento || '',
    cidade: contact.cidade || contact.city || '',
    uf: (contact.uf || contact.state || '').toUpperCase(),
    sol,
    lua,
    ascendente,
    venus,
    marte,
    quiron,
    jupiter,
    saturno,
    meioDoCeu,
    patotaStatus: contact.patotaStatus || 'Não Assinante',
    patotaAssinatura: contact.patotaAssinatura || '—',
    patotaValor: contact.patotaValor || '',
    patotaWhatsAppStatus: contact.patotaWhatsAppStatus || (contact.patotaStatus === 'Ativo' ? 'Habilitado' : 'Pendente'),
    clienteDesde,
    ultimaEntrega,
    dataCadastro: clienteDesde,
    ultimoAcesso: ultimaEntrega,
    tags: Array.isArray(contact.tags) ? contact.tags : [],
    ...(Array.isArray(contact.originTags) ? { originTags: contact.originTags } : {}),
    totalInvested: Number(contact.totalInvested) || 0,
    notes: contact.notes || '',
    ...(contact.bussolaBriefings ? { bussolaBriefings: contact.bussolaBriefings } : {}),
    servicesHistory: Array.isArray(contact.servicesHistory) ? contact.servicesHistory : [],
    status: contact.status || 'ativo',
    createdAt: contact.createdAt || new Date().toISOString(),
    updatedAt: contact.updatedAt || new Date().toISOString()
  };
}

/**
 * Retorna a lista completa de contatos do CRM atualizado da Casa 6.
 */
export async function getCRMContactsList(): Promise<CRMContactDetail[]> {
  const masterInitialList = (importedContactsData as any[]).map(normalizeContact);

  // 1. Tentar Firestore se estiver conectado
  if (isFirebaseReady && db) {
    try {
      const snapshot = await getDocs(collection(db, 'crm_contatos'));
      if (!snapshot.empty && snapshot.docs.length > 0) {
        return snapshot.docs.map((d) => normalizeContact(d.data()));
      }
    } catch (err) {
      console.warn('[CRMService] Falha de conexão Firestore, usando repositório local:', err);
    }
  }

  // 2. Cache LocalStorage
  if (typeof window !== 'undefined') {
    try {
      const cached = localStorage.getItem(LOCAL_STORAGE_CRM_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map(normalizeContact);
        }
      }
      // Se não tiver cache, salva a lista mestre atualizada
      localStorage.setItem(LOCAL_STORAGE_CRM_KEY, JSON.stringify(masterInitialList));
    } catch {
      // Ignora erro de storage
    }
  }

  return masterInitialList;
}

/**
 * Escuta em tempo real (Firestore onSnapshot) os contatos do CRM compartilhados entre todos os logins
 */
export function subscribeCRMContacts(onUpdate: (contacts: CRMContactDetail[]) => void): () => void {
  // Entrega rápida inicial
  getCRMContactsList().then(onUpdate).catch(() => {});

  if (!isFirebaseReady || !db) {
    return () => {};
  }

  const unsub = onSnapshot(
    collection(db, 'crm_contatos'),
    (snapshot) => {
      if (!snapshot.empty && snapshot.docs.length > 0) {
        const list = snapshot.docs.map((d) => normalizeContact(d.data()));
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(LOCAL_STORAGE_CRM_KEY, JSON.stringify(list));
          } catch {
            // ignora quota
          }
        }
        onUpdate(list);
      }
    },
    (err) => {
      console.warn('[CRMService] Erro no listener realtime do CRM:', err);
    }
  );

  return () => unsub();
}

/**
 * Sincroniza em lotes todos os contatos para a coleção 'crm_contatos' no Firestore
 */
export async function syncAllContactsToFirestore(
  onProgress?: (current: number, total: number) => void
): Promise<{ success: boolean; totalSynced: number }> {
  const list = await getCRMContactsList();
  if (!isFirebaseReady || !db) {
    return { success: false, totalSynced: list.length };
  }

  try {
    const chunkSize = 400; // Limite seguro do batch do Firestore (máx 500)
    for (let i = 0; i < list.length; i += chunkSize) {
      const chunk = list.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      for (const item of chunk) {
        const ref = doc(db, 'crm_contatos', item.id);
        batch.set(ref, stripUndefinedDeep(item), { merge: true });
      }
      await batch.commit();
      if (onProgress) {
        onProgress(Math.min(i + chunkSize, list.length), list.length);
      }
    }
    return { success: true, totalSynced: list.length };
  } catch (err) {
    console.error('[CRMService] Erro ao sincronizar coleção Firestore:', err);
    return { success: false, totalSynced: 0 };
  }
}

/**
 * Remove recursivamente qualquer chave com valor `undefined`, pois o Firestore
 * rejeita `setDoc()` quando qualquer campo (ex: idade/mesNumero) é `undefined`.
 */
function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const clean: Record<string, any> = {};
    Object.entries(value as Record<string, any>).forEach(([k, v]) => {
      if (v !== undefined) {
        clean[k] = stripUndefinedDeep(v);
      }
    });
    return clean as T;
  }
  return value;
}

/**
 * Salva ou atualiza um contato no CRM (Firestore + Cache Local)
 * Funciona para todos os logins autorizados do painel (Bianca, Caio, Larissa, Programador).
 */
export async function saveCRMContactDetail(contact: Partial<CRMContactDetail>): Promise<CRMContactDetail> {
  const currentList = await getCRMContactsList();
  const now = new Date().toISOString();
  const id = contact.id || `crm_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const existingContact = currentList.find((c) => c.id === id);

  let astroProfile: any = {};
  if (contact.dataNascimento) {
    astroProfile = calculateAstroProfile(contact.dataNascimento, contact.horarioNascimento);
  }

  const nome = contact.nome || (contact.fullName ? contact.fullName.split(' ')[0] : 'Cliente');
  const sobrenome = contact.sobrenome || (contact.fullName ? contact.fullName.split(' ').slice(1).join(' ') : '');
  const fullName = contact.fullName || `${nome} ${sobrenome}`.trim();
  const apelido = contact.apelido || nome;
  const genero = contact.genero || inferGender(nome);

  const phoneInfo = cleanPhone(contact.ddd, contact.telefone || contact.whatsapp);

  const nowDate = new Date();
  const nowBrWithTime = `${nowDate.toLocaleDateString('pt-BR')} ${String(nowDate.getHours()).padStart(2, '0')}:${String(
    nowDate.getMinutes()
  ).padStart(2, '0')}`;
  const clienteDesde = contact.clienteDesde || contact.dataCadastro || existingContact?.clienteDesde || nowDate.toLocaleDateString('pt-BR');
  const ultimaEntrega = contact.ultimaEntrega || contact.ultimoAcesso || existingContact?.ultimaEntrega || nowDate.toLocaleDateString('pt-BR');
  const cadastro = contact.cadastro || existingContact?.cadastro || nowBrWithTime;
  const resolvedOriginTags = Array.isArray(contact.originTags)
    ? contact.originTags
    : Array.isArray(existingContact?.originTags)
    ? existingContact.originTags
    : undefined;

  const mergedContact: CRMContactDetail = {
    id,
    cadastro,
    nome,
    sobrenome,
    fullName,
    apelido,
    genero,
    ...(astroProfile.idade !== undefined
      ? { idade: astroProfile.idade }
      : contact.idade !== undefined
      ? { idade: contact.idade }
      : {}),
    ddd: contact.ddd || phoneInfo.ddd,
    telefone: contact.telefone || phoneInfo.telefone,
    whatsapp: contact.whatsapp || phoneInfo.whatsapp,
    email: (contact.email || '').toLowerCase().trim(),
    ...(contact.cpf ? { cpf: String(contact.cpf).trim() } : {}),
    ...(contact.welcomeSiteEmailSentAt ? { welcomeSiteEmailSentAt: contact.welcomeSiteEmailSentAt } : {}),
    dataNascimento: contact.dataNascimento || '',
    mesNascimento: contact.mesNascimento || astroProfile.mesNascimento || '',
    ...(contact.mesNumero !== undefined
      ? { mesNumero: contact.mesNumero }
      : astroProfile.mesNumero !== undefined
      ? { mesNumero: astroProfile.mesNumero }
      : {}),
    diaNascimento: contact.diaNascimento || astroProfile.diaNascimento || '',
    anoNascimento: contact.anoNascimento || astroProfile.anoNascimento || '',
    horarioNascimento: contact.horarioNascimento || '',
    cidade: contact.cidade || '',
    uf: (contact.uf || '').toUpperCase(),
    sol: contact.sol || astroProfile.sol || '',
    lua: contact.lua || astroProfile.lua || '',
    ascendente: contact.ascendente || astroProfile.ascendente || '',
    venus: contact.venus || astroProfile.venus || '',
    marte: contact.marte || astroProfile.marte || '',
    quiron: contact.quiron || astroProfile.quiron || '',
    jupiter: contact.jupiter || astroProfile.jupiter || '',
    saturno: contact.saturno || astroProfile.saturno || '',
    meioDoCeu: contact.meioDoCeu || astroProfile.meioDoCeu || '',
    patotaStatus: contact.patotaStatus || 'Não Assinante',
    patotaAssinatura: contact.patotaAssinatura || '—',
    patotaValor: contact.patotaValor || '',
    patotaWhatsAppStatus: contact.patotaWhatsAppStatus || (contact.patotaStatus === 'Ativo' ? 'Habilitado' : 'Pendente'),
    clienteDesde,
    ultimaEntrega,
    dataCadastro: clienteDesde,
    ultimoAcesso: ultimaEntrega,
    tags: Array.isArray(contact.tags) ? contact.tags : ['Novo Cadastro'],
    ...(resolvedOriginTags ? { originTags: resolvedOriginTags } : {}),
    totalInvested: Number(contact.totalInvested) || 0,
    notes: contact.notes || '',
    ...(contact.bussolaBriefings ? { bussolaBriefings: contact.bussolaBriefings } : {}),
    servicesHistory: Array.isArray(contact.servicesHistory) ? contact.servicesHistory : [],
    status: contact.status || 'ativo',
    createdAt: contact.createdAt || existingContact?.createdAt || now,
    updatedAt: now
  };

  const normalized = stripUndefinedDeep(normalizeContact(mergedContact));

  if (isFirebaseReady && db) {
    await setDoc(doc(db, 'crm_contatos', id), normalized, { merge: true });
  }

  const existingIndex = currentList.findIndex((c) => c.id === id);
  let updatedList: CRMContactDetail[];
  if (existingIndex >= 0) {
    updatedList = [...currentList];
    updatedList[existingIndex] = normalized;
  } else {
    updatedList = [normalized, ...currentList];
  }

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(LOCAL_STORAGE_CRM_KEY, JSON.stringify(updatedList));
    } catch {
      // Ignora erro
    }
  }

  return normalized;
}

const LOCAL_STORAGE_CRM_TRASH_KEY = 'casa6_crm_trash_v1';
const FIRESTORE_TRASH_COLLECTION = 'admin_config';
const FIRESTORE_TRASH_DOC = 'crm_trash_v1';

export interface RecoverableCRMContact {
  contact: CRMContactDetail;
  source: 'lixeira' | 'base_original' | 'bussolas' | 'mapas' | 'pedidos';
  deletedAt?: string;
}

function normalizeMatchText(value?: string): string {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

async function readCRMTrashEntries(): Promise<Array<{ contact: CRMContactDetail; deletedAt: string }>> {
  const byId = new Map<string, { contact: CRMContactDetail; deletedAt: string }>();

  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_CRM_TRASH_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          parsed.forEach((entry: any) => {
            if (entry?.contact?.id) {
              byId.set(entry.contact.id, {
                contact: normalizeContact(entry.contact),
                deletedAt: entry.deletedAt || new Date().toISOString()
              });
            }
          });
        }
      }
    } catch {
      // ignora
    }
  }

  if (isFirebaseReady && db) {
    try {
      const snap = await getDoc(doc(db, FIRESTORE_TRASH_COLLECTION, FIRESTORE_TRASH_DOC));
      if (snap.exists()) {
        const data = snap.data();
        if (Array.isArray(data?.entries)) {
          data.entries.forEach((entry: any) => {
            if (entry?.contact?.id) {
              byId.set(entry.contact.id, {
                contact: normalizeContact(entry.contact),
                deletedAt: entry.deletedAt || new Date().toISOString()
              });
            }
          });
        }
      }
    } catch (err) {
      console.warn('[CRMService] Falha ao ler lixeira no Firestore:', err);
    }
  }

  return Array.from(byId.values()).sort((a, b) => (b.deletedAt || '').localeCompare(a.deletedAt || ''));
}

async function writeCRMTrashEntries(entries: Array<{ contact: CRMContactDetail; deletedAt: string }>): Promise<void> {
  const capped = entries.slice(0, 150);

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(LOCAL_STORAGE_CRM_TRASH_KEY, JSON.stringify(capped));
    } catch {
      // ignora quota
    }
  }

  if (isFirebaseReady && db) {
    try {
      await setDoc(
        doc(db, FIRESTORE_TRASH_COLLECTION, FIRESTORE_TRASH_DOC),
        {
          entries: capped,
          updatedAt: new Date().toISOString()
        },
        { merge: true }
      );
    } catch (err) {
      console.warn('[CRMService] Falha ao salvar lixeira no Firestore:', err);
    }
  }
}

export async function deleteCRMContactDetail(id: string): Promise<void> {
  const currentList = await getCRMContactsList();
  const target = currentList.find((c) => c.id === id);

  if (target) {
    try {
      const existingTrash = await readCRMTrashEntries();
      const withoutDup = existingTrash.filter((e) => e.contact.id !== target.id);
      await writeCRMTrashEntries([
        { contact: target, deletedAt: new Date().toISOString() },
        ...withoutDup
      ]);
    } catch {
      // backup best-effort
    }
  }

  const filtered = currentList.filter((c) => c.id !== id);

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(LOCAL_STORAGE_CRM_KEY, JSON.stringify(filtered));
    } catch {
      // Ignora
    }
  }

  if (isFirebaseReady && db) {
    try {
      await deleteDoc(doc(db, 'crm_contatos', id));
    } catch (err) {
      console.warn('[CRMService] Erro ao deletar no Firestore:', err);
    }
  }
}

/**
 * Compara o CRM atual com a lixeira e com a base oficial importada para localizar
 * contatos excluídos que podem ser restaurados imediatamente.
 */
export async function getRecoverableCRMContacts(
  currentContacts?: CRMContactDetail[]
): Promise<RecoverableCRMContact[]> {
  const activeList = currentContacts || (await getCRMContactsList());
  const activeIds = new Set(activeList.map((c) => c.id));
  const activeEmails = new Set(
    activeList
      .map((c) => (c.email || '').trim().toLowerCase())
      .filter((e) => e.includes('@'))
  );
  const activeNames = new Set(
    activeList
      .map((c) => normalizeMatchText(c.fullName || `${c.nome} ${c.sobrenome}`))
      .filter((n) => n.length >= 3)
  );

  const isAlreadyActive = (candidate: CRMContactDetail) => {
    if (activeIds.has(candidate.id)) return true;
    const email = (candidate.email || '').trim().toLowerCase();
    if (email.includes('@') && activeEmails.has(email)) return true;
    const normName = normalizeMatchText(candidate.fullName || `${candidate.nome} ${candidate.sobrenome}`);
    if (normName.length >= 3 && activeNames.has(normName)) return true;
    return false;
  };

  const results: RecoverableCRMContact[] = [];
  const seenIds = new Set<string>();

  // 1. Contatos na lixeira (exclusões recentes)
  const trashEntries = await readCRMTrashEntries();
  trashEntries.forEach((entry) => {
    if (!isAlreadyActive(entry.contact) && !seenIds.has(entry.contact.id)) {
      seenIds.add(entry.contact.id);
      results.push({
        contact: entry.contact,
        source: 'lixeira',
        deletedAt: entry.deletedAt
      });
    }
  });

  // 2. Contatos da base oficial que não estão mais no CRM ativo
  const masterList = (importedContactsData as any[]).map(normalizeContact);
  masterList.forEach((contact) => {
    if (!isAlreadyActive(contact) && !seenIds.has(contact.id)) {
      seenIds.add(contact.id);
      results.push({
        contact,
        source: 'base_original'
      });
    }
  });

  // Helper para evitar duplicar candidatos por nome/e-mail entre fontes secundárias
  const seenEmails = new Set(
    results.map((r) => (r.contact.email || '').trim().toLowerCase()).filter((e) => e.includes('@'))
  );
  const seenNames = new Set(
    results
      .map((r) => normalizeMatchText(r.contact.fullName || `${r.contact.nome} ${r.contact.sobrenome}`))
      .filter((n) => n.length >= 3)
  );
  const tryPushRecovered = (
    rawPartial: Partial<CRMContactDetail>,
    source: 'bussolas' | 'mapas' | 'pedidos'
  ) => {
    const candidate = normalizeContact(rawPartial);
    const fullNameNorm = normalizeMatchText(candidate.fullName || `${candidate.nome} ${candidate.sobrenome}`);
    if (fullNameNorm.length < 3) return;
    if (isAlreadyActive(candidate)) return;
    if (seenIds.has(candidate.id)) return;
    const em = (candidate.email || '').trim().toLowerCase();
    if (em.includes('@') && seenEmails.has(em)) return;
    if (seenNames.has(fullNameNorm)) return;
    seenIds.add(candidate.id);
    if (em.includes('@')) seenEmails.add(em);
    seenNames.add(fullNameNorm);
    results.push({ contact: candidate, source });
  };

  // 3. Contatos presentes em Bússolas geradas, Mapas Natais ou Pedidos que foram apagados do CRM
  if (isFirebaseReady && db) {
    try {
      const [bussolaSnap, natalSnap, ordersSnap] = await Promise.all([
        getDocs(collection(db, 'bussola_itens')),
        getDocs(collection(db, 'natal_map_analyses')),
        getDocs(collection(db, 'orders'))
      ]);

      bussolaSnap.docs.forEach((d) => {
        const it = d.data() as any;
        if (!it?.nomeCliente) return;
        const parts = String(it.nomeCliente).trim().split(/\s+/);
        tryPushRecovered(
          {
            id: it.clienteId || `rec_buss_${d.id}`,
            nome: parts[0] || '',
            sobrenome: parts.slice(1).join(' '),
            fullName: String(it.nomeCliente).trim(),
            apelido: it.apelidoCliente || parts[0] || '',
            email: it.email || '',
            whatsapp: it.whatsapp || '',
            sol: it.sol || '',
            lua: it.lua || '',
            ascendente: it.ascendente || '',
            tags: ['Recuperado (Bússola)']
          },
          'bussolas'
        );
      });

      natalSnap.docs.forEach((d) => {
        const an = d.data() as any;
        if (!an?.clientName) return;
        const parts = String(an.clientName).trim().split(/\s+/);
        tryPushRecovered(
          {
            id: an.contactId || `rec_natal_${d.id}`,
            nome: parts[0] || '',
            sobrenome: parts.slice(1).join(' '),
            fullName: String(an.clientName).trim(),
            apelido: parts[0] || '',
            email: an.clientEmail || '',
            whatsapp: an.clientWhatsapp || '',
            tags: ['Recuperado (Mapa Natal)']
          },
          'mapas'
        );
      });

      ordersSnap.docs.forEach((d) => {
        const ord = d.data() as any;
        if (!ord?.customerName) return;
        const parts = String(ord.customerName).trim().split(/\s+/);
        const bd = ord.birthData;
        const dataNascimento =
          bd?.birthDay && bd?.birthMonth && bd?.birthYear
            ? `${String(bd.birthDay).padStart(2, '0')}/${String(bd.birthMonth).padStart(2, '0')}/${bd.birthYear}`
            : '';
        const horarioNascimento =
          bd?.birthHour && bd?.birthMinute
            ? `${String(bd.birthHour).padStart(2, '0')}:${String(bd.birthMinute).padStart(2, '0')}`
            : '';
        tryPushRecovered(
          {
            id: `rec_ord_${d.id}`,
            nome: parts[0] || '',
            sobrenome: parts.slice(1).join(' '),
            fullName: String(ord.customerName).trim(),
            apelido: parts[0] || '',
            email: ord.memberEmail || '',
            whatsapp: ord.whatsapp || '',
            dataNascimento,
            horarioNascimento,
            cidade: bd?.city || '',
            uf: bd?.state || '',
            patotaStatus: ord.serviceType === 'patota' ? 'Ativo' : 'Não Assinante',
            tags: ['Recuperado (Pedido)']
          },
          'pedidos'
        );
      });
    } catch (err) {
      console.warn('[CRMService] Falha ao escanear coleções auxiliares para recuperação:', err);
    }
  }

  return results;
}

/**
 * Restaura contatos excluídos de volta para o CRM (Firestore + localStorage)
 * e remove os restaurados da lixeira.
 */
export async function restoreDeletedCRMContacts(
  contactIds?: string[]
): Promise<{ restoredCount: number; contacts: CRMContactDetail[] }> {
  const recoverable = await getRecoverableCRMContacts();
  const idFilter = contactIds && contactIds.length > 0 ? new Set(contactIds) : null;
  const toRestore = idFilter
    ? recoverable.filter((r) => idFilter.has(r.contact.id))
    : recoverable;

  if (toRestore.length === 0) {
    return { restoredCount: 0, contacts: [] };
  }

  const now = new Date().toISOString();
  const restoredContacts = toRestore.map((r) =>
    normalizeContact({
      ...r.contact,
      updatedAt: now
    })
  );

  if (isFirebaseReady && db) {
    const chunkSize = 400;
    for (let i = 0; i < restoredContacts.length; i += chunkSize) {
      const chunk = restoredContacts.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      chunk.forEach((c) => {
        batch.set(doc(db!, 'crm_contatos', c.id), c, { merge: true });
      });
      await batch.commit();
    }
  }

  const currentList = await getCRMContactsList();
  const byId = new Map<string, CRMContactDetail>();
  currentList.forEach((c) => byId.set(c.id, c));
  restoredContacts.forEach((c) => byId.set(c.id, c));
  const mergedList = Array.from(byId.values());

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(LOCAL_STORAGE_CRM_KEY, JSON.stringify(mergedList));
    } catch {
      // ignora quota
    }
  }

  // Remove da lixeira os restaurados
  const restoredIds = new Set(restoredContacts.map((c) => c.id));
  const remainingTrash = (await readCRMTrashEntries()).filter((e) => !restoredIds.has(e.contact.id));
  await writeCRMTrashEntries(remainingTrash);

  return {
    restoredCount: restoredContacts.length,
    contacts: restoredContacts
  };
}
