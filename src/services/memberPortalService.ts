/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Serviço da Área de Membros (/membros)
 * - Autenticação: Login = E-mail cadastrado | Senha = CPF cadastrado
 * - Cadastro Avulso sincronizado diretamente com o CRM (crm_contatos) e Calculadoras Astrais
 * - Atualização de Cadastro em tempo real com recálculo do Mapa Astral
 * - Controle de Liberação de Conteúdo:
 *    * Todos os cadastrados têm acesso completo à sua Bússola Pessoal
 *    * Bússolas Amorosa, Profissional, Reconexão e Mapa Natal Completo são liberados apenas após compra
 */

import { OrderRecord } from '../types';
import {
  CRMContactDetail,
  getCRMContactsList,
  saveCRMContactDetail
} from './crmService';
import {
  getAllOrders,
  getOrdersByMember,
  validateCPF
} from './mercadopago';
import {
  AstrologicalTransitMonth,
  BussolaItem,
  BussolaType,
  generateBussolaContentForClient,
  getBussolaTransitosList,
  saveBussolaItem
} from './bussolaService';
import { calculateAstroProfile, cleanPhone, inferGender } from '../utils/astroEngine';

export function cleanCPF(raw?: string): string {
  return (raw || '').replace(/\D/g, '').slice(0, 11);
}

export function formatCPF(raw?: string): string {
  const digits = cleanCPF(raw);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
}

export function formatWhatsAppMask(raw?: string): string {
  const digits = (raw || '').replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export interface MemberAuthResult {
  ok: boolean;
  contact?: CRMContactDetail;
  orders?: OrderRecord[];
  firstAccessLinked?: boolean;
  error?: string;
}

export interface AvulsoRegistrationInput {
  firstName: string;
  lastName: string;
  email: string;
  whatsapp: string;
  cpf: string;
  birthDay: string;
  birthMonth: string;
  birthYear: string;
  birthHour: string;
  birthMinute: string;
  city: string;
  state: string;
}

export interface MemberProfileUpdateInput {
  nome: string;
  sobrenome: string;
  apelido?: string;
  email: string;
  whatsapp: string;
  cpf: string;
  birthDay: string;
  birthMonth: string;
  birthYear: string;
  birthHour: string;
  birthMinute: string;
  cidade: string;
  uf: string;
}

export interface MemberAccessEntitlements {
  unlockedBussolas: Record<BussolaType, boolean>;
  unlockedMapaNatal: boolean;
  purchasedServices: string[];
}

function normalizeText(value?: string): string {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Busca todos os pedidos pertencentes ao membro por e-mail ou CPF.
 */
export async function fetchMemberOrders(email: string, cpf?: string): Promise<OrderRecord[]> {
  const normalizedEmail = (email || '').trim().toLowerCase();
  const cpfDigits = cleanCPF(cpf);

  try {
    const [directOrders, allOrders] = await Promise.all([
      cpfDigits.length === 11 ? getOrdersByMember(normalizedEmail, cpfDigits) : Promise.resolve([]),
      getAllOrders()
    ]);

    const byId = new Map<string, OrderRecord>();
    [...directOrders, ...allOrders].forEach((ord) => {
      const ordEmail = (ord.memberEmail || '').trim().toLowerCase();
      const ordCpf = cleanCPF(ord.memberCpf);
      const emailMatch = normalizedEmail && ordEmail === normalizedEmail;
      const cpfMatch = cpfDigits.length === 11 && ordCpf === cpfDigits;
      if (emailMatch || cpfMatch) {
        byId.set(ord.id, ord);
      }
    });

    return Array.from(byId.values()).sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || '')
    );
  } catch (err) {
    console.warn('[MemberPortal] Falha ao buscar pedidos do membro:', err);
    return [];
  }
}

/**
 * Autentica o membro usando Login = E-mail cadastrado e Senha = CPF cadastrado.
 * - Se o e-mail existir no CRM e já tiver CPF salvo (ou pedido com CPF), exige igualdade exata do CPF.
 * - Se o e-mail existir no CRM legado ainda sem CPF vinculado, valida o CPF pela Receita Federal,
 *   salva no CRM para os próximos acessos e libera a entrada imediatamente.
 */
export async function authenticateMemberByEmailAndCpf(
  rawEmail: string,
  rawCpf: string
): Promise<MemberAuthResult> {
  const email = (rawEmail || '').trim().toLowerCase();
  const cpfDigits = cleanCPF(rawCpf);

  if (!email || !email.includes('@')) {
    return { ok: false, error: 'Informe um e-mail válido para entrar.' };
  }

  if (cpfDigits.length !== 11 || !validateCPF(cpfDigits)) {
    return {
      ok: false,
      error: 'Informe um CPF válido (11 dígitos). Sua senha de acesso é sempre o seu CPF.'
    };
  }

  const formattedCpf = formatCPF(cpfDigits);
  const contacts = await getCRMContactsList();
  const matchedContact = contacts.find(
    (c) => (c.email || '').trim().toLowerCase() === email
  );

  // Busca também pedidos para verificar CPF de compras anteriores
  const allOrders = await getAllOrders();
  const emailOrders = allOrders.filter(
    (o) => (o.memberEmail || '').trim().toLowerCase() === email
  );
  const orderWithCpf = emailOrders.find((o) => cleanCPF(o.memberCpf).length === 11);

  if (!matchedContact && emailOrders.length === 0) {
    return {
      ok: false,
      error:
        'E-mail não encontrado em nossa base. Clique em "Criar Cadastro" ao lado para criar seu acesso gratuito agora mesmo.'
    };
  }

  // Caso exista pedido mas ainda não exista registro no CRM, cria o perfil sincronizado no CRM
  if (!matchedContact && emailOrders.length > 0) {
    const latestOrder = emailOrders[0];
    const storedOrderCpf = cleanCPF(orderWithCpf?.memberCpf);
    if (storedOrderCpf && storedOrderCpf !== cpfDigits) {
      return {
        ok: false,
        error: 'O CPF informado não confere com o CPF cadastrado para este e-mail.'
      };
    }

    const parts = (latestOrder.customerName || 'Membro Casa 6').trim().split(/\s+/);
    const nome = parts[0] || 'Membro';
    const sobrenome = parts.slice(1).join(' ');
    const bData = latestOrder.birthData;
    const dataNascimento =
      bData?.birthDay && bData?.birthMonth && bData?.birthYear
        ? `${String(bData.birthDay).padStart(2, '0')}/${String(bData.birthMonth).padStart(2, '0')}/${bData.birthYear}`
        : '';
    const horarioNascimento =
      bData?.birthHour ? `${String(bData.birthHour).padStart(2, '0')}:${String(bData.birthMinute || '00').padStart(2, '0')}` : '';

    const createdContact = await saveCRMContactDetail({
      nome,
      sobrenome,
      fullName: latestOrder.customerName || `${nome} ${sobrenome}`.trim(),
      email,
      cpf: formattedCpf,
      whatsapp: latestOrder.whatsapp || '',
      dataNascimento,
      horarioNascimento,
      cidade: bData?.city || '',
      uf: bData?.state || 'SP',
      tags: ['Área de Membros'],
      ultimoAcesso: new Date().toLocaleDateString('pt-BR')
    });

    const orders = await fetchMemberOrders(email, cpfDigits);
    return { ok: true, contact: createdContact, orders };
  }

  // Contato encontrado no CRM
  const existingCpf = cleanCPF(matchedContact!.cpf || orderWithCpf?.memberCpf);

  if (existingCpf && existingCpf !== cpfDigits) {
    return {
      ok: false,
      error: 'O CPF informado não confere com a senha cadastrada para este e-mail.'
    };
  }

  let finalContact = matchedContact!;
  let firstAccessLinked = false;

  // Vincula CPF no primeiro acesso de contatos legados do CRM que ainda não tinham CPF salvo
  if (!cleanCPF(matchedContact!.cpf)) {
    firstAccessLinked = true;
    const mergedTags = Array.from(new Set([...(matchedContact!.tags || []), 'Área de Membros']));
    finalContact = await saveCRMContactDetail({
      ...matchedContact!,
      cpf: formattedCpf,
      tags: mergedTags,
      ultimoAcesso: new Date().toLocaleDateString('pt-BR')
    });
  } else {
    // Atualiza data do último acesso
    finalContact = await saveCRMContactDetail({
      ...matchedContact!,
      ultimoAcesso: new Date().toLocaleDateString('pt-BR')
    });
  }

  const orders = await fetchMemberOrders(email, cpfDigits);
  return {
    ok: true,
    contact: finalContact,
    orders,
    firstAccessLinked
  };
}

/**
 * Cadastro avulso na Área de Membros:
 * Salva diretamente no CRM (crm_contatos), calcula o mapa natal completo,
 * gera a Bússola Pessoal inicial e autentica o membro.
 */
export async function registerAvulsoMember(
  input: AvulsoRegistrationInput
): Promise<MemberAuthResult> {
  const nome = input.firstName.trim();
  const sobrenome = input.lastName.trim();
  const email = input.email.trim().toLowerCase();
  const whatsappRaw = input.whatsapp.trim();
  const cpfDigits = cleanCPF(input.cpf);
  const day = input.birthDay.trim().padStart(2, '0');
  const month = input.birthMonth.trim().padStart(2, '0');
  const year = input.birthYear.trim();
  const hour = (input.birthHour || '12').trim().padStart(2, '0');
  const minute = (input.birthMinute || '00').trim().padStart(2, '0');
  const cidade = input.city.trim();
  const uf = input.state.trim().toUpperCase();

  if (!nome || !sobrenome) {
    return { ok: false, error: 'Informe seu Nome e Sobrenome completos.' };
  }
  if (!email || !email.includes('@')) {
    return { ok: false, error: 'Informe um endereço de e-mail válido.' };
  }
  if (whatsappRaw.replace(/\D/g, '').length < 10) {
    return { ok: false, error: 'Informe seu WhatsApp com DDD.' };
  }
  if (cpfDigits.length !== 11 || !validateCPF(cpfDigits)) {
    return { ok: false, error: 'Informe um CPF válido (11 dígitos). Ele será a sua senha de acesso.' };
  }

  const dayNum = Number(day);
  const monthNum = Number(month);
  const yearNum = Number(year);
  if (
    !dayNum || dayNum < 1 || dayNum > 31 ||
    !monthNum || monthNum < 1 || monthNum > 12 ||
    !yearNum || yearNum < 1910 || yearNum > new Date().getFullYear()
  ) {
    return { ok: false, error: 'Informe uma data de nascimento válida (Dia, Mês e Ano).' };
  }

  const hourNum = Number(hour);
  const minNum = Number(minute);
  if (
    Number.isNaN(hourNum) || hourNum < 0 || hourNum > 23 ||
    Number.isNaN(minNum) || minNum < 0 || minNum > 59
  ) {
    return { ok: false, error: 'Informe um horário de nascimento válido (Hora 00-23 e Minuto 00-59).' };
  }

  if (!cidade || uf.length < 2) {
    return { ok: false, error: 'Informe a Cidade e o Estado (UF) onde você nasceu.' };
  }

  const contacts = await getCRMContactsList();
  const existing = contacts.find((c) => (c.email || '').trim().toLowerCase() === email);

  if (existing && cleanCPF(existing.cpf) && cleanCPF(existing.cpf) !== cpfDigits) {
    return {
      ok: false,
      error:
        'Este e-mail já possui cadastro com outro CPF. Use a aba "Entrar" com seu e-mail e CPF cadastrado.'
    };
  }

  const dataNascimento = `${day}/${month}/${year}`;
  const horarioNascimento = `${hour}:${minute}`;
  const phoneInfo = cleanPhone('', whatsappRaw);
  const astro = calculateAstroProfile(dataNascimento, horarioNascimento);
  const formattedCpf = formatCPF(cpfDigits);

  const mergedTags = Array.from(
    new Set([
      ...(existing?.tags || []),
      'Área de Membros',
      'Cadastro Avulso Site'
    ])
  );

  const savedContact = await saveCRMContactDetail({
    ...(existing || {}),
    id: existing?.id,
    nome,
    sobrenome,
    fullName: `${nome} ${sobrenome}`.trim(),
    apelido: existing?.apelido || nome,
    genero: existing?.genero || inferGender(nome),
    email,
    cpf: formattedCpf,
    ddd: phoneInfo.ddd,
    telefone: phoneInfo.telefone,
    whatsapp: phoneInfo.whatsapp || whatsappRaw,
    dataNascimento,
    diaNascimento: day,
    mesNumero: monthNum,
    anoNascimento: year,
    horarioNascimento,
    cidade,
    uf,
    sol: astro.sol,
    lua: astro.lua,
    ascendente: astro.ascendente,
    venus: astro.venus,
    marte: astro.marte,
    quiron: astro.quiron,
    jupiter: astro.jupiter,
    saturno: astro.saturno,
    meioDoCeu: astro.meioDoCeu,
    tags: mergedTags,
    clienteDesde: existing?.clienteDesde || new Date().toLocaleDateString('pt-BR'),
    ultimoAcesso: new Date().toLocaleDateString('pt-BR')
  });

  // Gera e salva imediatamente a Bússola Pessoal do mês atual para ficar sincronizada no banco
  try {
    const transits = getBussolaTransitosList();
    const activeTransit = transits[0];
    if (activeTransit) {
      const generatedPessoal = generateBussolaContentForClient(
        savedContact,
        activeTransit,
        'pessoal'
      );
      saveBussolaItem(generatedPessoal);
    }
  } catch (err) {
    console.warn('[MemberPortal] Aviso ao gerar Bússola Pessoal inicial:', err);
  }

  const orders = await fetchMemberOrders(email, cpfDigits);
  return {
    ok: true,
    contact: savedContact,
    orders
  };
}

/**
 * Atualiza o cadastro do membro no CRM (Firestore + localStorage) e recalcula o perfil astral.
 */
export async function updateMemberProfile(
  currentContact: CRMContactDetail,
  patch: MemberProfileUpdateInput
): Promise<{ ok: boolean; contact?: CRMContactDetail; error?: string }> {
  const nome = patch.nome.trim();
  const sobrenome = patch.sobrenome.trim();
  const email = patch.email.trim().toLowerCase();
  const cpfDigits = cleanCPF(patch.cpf);

  if (!nome || !sobrenome) {
    return { ok: false, error: 'Nome e Sobrenome são obrigatórios.' };
  }
  if (!email || !email.includes('@')) {
    return { ok: false, error: 'Informe um e-mail válido.' };
  }
  if (cpfDigits.length !== 11 || !validateCPF(cpfDigits)) {
    return { ok: false, error: 'Informe um CPF válido (11 dígitos).' };
  }

  const day = patch.birthDay.trim().padStart(2, '0');
  const month = patch.birthMonth.trim().padStart(2, '0');
  const year = patch.birthYear.trim();
  const hour = (patch.birthHour || '12').trim().padStart(2, '0');
  const minute = (patch.birthMinute || '00').trim().padStart(2, '0');

  const dataNascimento = day && month && year ? `${day}/${month}/${year}` : currentContact.dataNascimento;
  const horarioNascimento = `${hour}:${minute}`;
  const phoneInfo = cleanPhone('', patch.whatsapp);

  // Recalcula signos sempre que data/hora mudarem
  const astro = dataNascimento ? calculateAstroProfile(dataNascimento, horarioNascimento) : null;

  const updated = await saveCRMContactDetail({
    ...currentContact,
    nome,
    sobrenome,
    fullName: `${nome} ${sobrenome}`.trim(),
    apelido: (patch.apelido || '').trim() || nome,
    email,
    cpf: formatCPF(cpfDigits),
    ddd: phoneInfo.ddd || currentContact.ddd,
    telefone: phoneInfo.telefone || currentContact.telefone,
    whatsapp: phoneInfo.whatsapp || patch.whatsapp.trim(),
    dataNascimento,
    diaNascimento: day || currentContact.diaNascimento,
    mesNumero: Number(month) || currentContact.mesNumero,
    anoNascimento: year || currentContact.anoNascimento,
    horarioNascimento,
    cidade: patch.cidade.trim(),
    uf: patch.uf.trim().toUpperCase(),
    sol: astro?.sol || currentContact.sol,
    lua: astro?.lua || currentContact.lua,
    ascendente: astro?.ascendente || currentContact.ascendente,
    venus: astro?.venus || currentContact.venus,
    marte: astro?.marte || currentContact.marte,
    quiron: astro?.quiron || currentContact.quiron,
    jupiter: astro?.jupiter || currentContact.jupiter,
    saturno: astro?.saturno || currentContact.saturno,
    meioDoCeu: astro?.meioDoCeu || currentContact.meioDoCeu,
    ultimoAcesso: new Date().toLocaleDateString('pt-BR')
  });

  return { ok: true, contact: updated };
}

/**
 * Regras oficiais de liberação da Área de Membros Casa 6:
 * - Bússola Pessoal: LIBERADA para todos os cadastros ativos no banco de dados.
 * - Bússola Amorosa, Profissional e Reconexão: LIBERADAS apenas se o cliente tiver compra registrada.
 * - Mapa Natal Completo (Mandala + Leitura da Bianca): LIBERADO apenas se o cliente tiver compra de Mapa Natal ou Combo.
 */
export function resolveMemberAccessEntitlements(
  contact: CRMContactDetail | null,
  orders: OrderRecord[]
): MemberAccessEntitlements {
  const unlockedBussolas: Record<BussolaType, boolean> = {
    pessoal: true, // Sempre liberada para quem está cadastrado
    amorosa: false,
    profissional: false,
    reconexao: false
  };
  let unlockedMapaNatal = false;
  const purchasedServices: string[] = [];

  const paidOrders = (orders || []).filter(
    (o) => !o.status || o.status === 'approved'
  );

  const inspectTitle = (rawTitle?: string) => {
    const t = normalizeText(rawTitle);
    if (!t) return;
    if (t.includes('amoros')) unlockedBussolas.amorosa = true;
    if (t.includes('profission')) unlockedBussolas.profissional = true;
    if (t.includes('reconex') || t.includes('matern')) unlockedBussolas.reconexao = true;
    if (t.includes('mapa natal') || t.includes('combo') || t.includes('mapa astral')) {
      unlockedMapaNatal = true;
    }
  };

  paidOrders.forEach((order) => {
    if (order.itemTitle) {
      purchasedServices.push(order.itemTitle);
      inspectTitle(order.itemTitle);
    }
  });

  (contact?.servicesHistory || []).forEach((srv) => {
    if ((srv.amount || 0) > 0 && srv.serviceName) {
      purchasedServices.push(srv.serviceName);
      inspectTitle(srv.serviceName);
    }
  });

  return {
    unlockedBussolas,
    unlockedMapaNatal,
    purchasedServices: Array.from(new Set(purchasedServices))
  };
}

/**
 * Gera uma prévia (Bússola ao vivo) sincronizada com o motor oficial quando o cliente ainda não
 * possui um item salvo daquele tipo na coleção bussola_itens.
 */
export function buildLiveBussolaForMember(
  contact: CRMContactDetail,
  tipo: BussolaType,
  transits?: AstrologicalTransitMonth[]
): BussolaItem | null {
  try {
    const list = transits && transits.length > 0 ? transits : getBussolaTransitosList();
    const activeTransit = list[0];
    if (!activeTransit) return null;
    return generateBussolaContentForClient(contact, activeTransit, tipo);
  } catch {
    return null;
  }
}

/**
 * Extrai o início do texto para exibição como prévia (teaser) de conteúdos bloqueados.
 */
export function extractTeaserSnippet(text?: string, maxLength = 210): string {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (clean.length <= maxLength) return clean;
  const sliced = clean.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).trim()}...`;
}
