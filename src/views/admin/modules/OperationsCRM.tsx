/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Módulo: Cadastros (CRM Master — Coração do Sistema)
 * Visualização Estilo Planilha Excel com 4 Sub-Abas:
 * 1. Geral (Cadastros gerais com Sol, Lua e Ascendente)
 * 2. Patota (Assinantes, Entrada, Status, Tempo no Grupo e Envio do Link VIP WhatsApp)
 * 3. Bússola (Membros da Patota > 1 ano com dados natais completos)
 * 4. Mapas Astrais (Todos os clientes com Mapa Natal gerado no motor Astro.com + Mandala Interativa)
 * Tema Claro (Light Theme)
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  Search,
  Plus,
  Send,
  Mail,
  MapPin,
  Calendar,
  Clock,
  Sparkles,
  ChevronUp,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  ChevronLeft,
  ChevronRight,
  X,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Download,
  Cake,
  Eye,
  CloudUpload,
  RefreshCw,
  Compass,
  Award,
  ExternalLink,
  Check,
  Share2,
  ShoppingBag,
  CreditCard,
  UserMinus,
  Timer,
  RotateCcw,
  Tag
} from 'lucide-react';
import {
  CRMContactDetail,
  RecoverableCRMContact,
  getCRMContactsList,
  subscribeCRMContacts,
  saveCRMContactDetail,
  deleteCRMContactDetail,
  getRecoverableCRMContacts,
  restoreDeletedCRMContacts,
  syncAllContactsToFirestore,
  calculatePatotaTenure,
  calculatePatotaSubscriptionState,
  PatotaMilestone
} from '../../../services/crmService';
import {
  BussolaItem,
  getBussolaItemsList,
  subscribeBussolaItems,
  getBussolaTypeLabel
} from '../../../services/bussolaService';
import {
  NatalMapAnalysisRecord,
  getLocalNatalAnalysesMap,
  subscribeNatalAnalyses
} from '../../../services/natalMapService';
import {
  openDirectWhatsAppWindow,
  resolveNormalizedWhatsAppPhone
} from '../../../utils/whatsappHelper';
import { getOrdersByService, getAllOrders } from '../../../services/mercadopago';
import { OrderRecord } from '../../../types';
import {
  calculateAstroProfile,
  calculateFullNatalChart,
  NatalChartData,
  ASTRO_SIGNS,
  MONTH_NAMES,
  SIGN_SYMBOLS,
  SIGN_ELEMENTS,
  inferGender,
  cleanPhone,
  parseDate
} from '../../../utils/astroEngine';
import { AstroChartMandala } from '../../../components/AstroChartMandala';
import { AstralBirthFields } from '../../../components/common/AstralBirthFields';
import { CRMBirthdaysTab } from './CRMBirthdaysTab';

type CRMTagCategory = 'bussola' | 'mapa' | 'produto' | 'manual';

interface CRMTagBadge {
  label: string;
  category: CRMTagCategory;
}

const INTERNAL_CRM_TAGS = new Set([
  'oculto patota',
  'oculto bussola',
  'oculto bússola',
  'oculto mapas',
  'oculto aniversariantes',
  'lista: patota',
  'lista: bussola',
  'lista: bússola',
  'lista: mapa natal',
  'novo cadastro',
  'patota ativa',
  'patota inativa',
  'assinante bussola',
  'assinante bússola',
  'origem: site',
  'site novo'
]);

/**
 * Identifica se o contato entrou automaticamente pelos formulários/checkout do site novo.
 * Cadastros importados da planilha ou inseridos manualmente no painel retornam false
 * e exibem o controle interativo na coluna "Tag Importação" da aba Geral.
 */
function isSiteAutomatedContact(contact: CRMContactDetail): boolean {
  const tags = contact.tags || [];
  return tags.some((t) => {
    const norm = String(t || '').trim().toLowerCase();
    return norm === 'origem: site' || norm === 'site novo';
  });
}

function normalizeMatchKey(raw?: string): string {
  return (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function formatBussolaTagLabel(item: BussolaItem): string {
  const baseLabel = getBussolaTypeLabel(item.tipo);
  const comp = (item.competencia || '').trim();
  const match = comp.match(/^(\d{4})-(\d{2})$/);
  if (match) {
    const monthIdx = parseInt(match[2], 10) - 1;
    const monthName = MONTH_NAMES[monthIdx];
    if (monthName) {
      return `${baseLabel} ${monthName}`;
    }
  }
  return baseLabel;
}

export type CRMSubTab = 'geral' | 'patota' | 'bussola' | 'mapas' | 'aniversariantes';

interface OperationsCRMProps {
  patotaOnly?: boolean;
  onOpenNatalMapForContact?: (contactId: string) => void;
}

type SortColumn =
  | 'cadastro'
  | 'nome'
  | 'sobrenome'
  | 'apelido'
  | 'genero'
  | 'idade'
  | 'whatsapp'
  | 'email'
  | 'dataNascimento'
  | 'mesNumero'
  | 'horarioNascimento'
  | 'cidade'
  | 'uf'
  | 'sol'
  | 'lua'
  | 'ascendente'
  | 'venus'
  | 'marte'
  | 'quiron'
  | 'jupiter'
  | 'saturno'
  | 'meioDoCeu'
  | 'patotaStatus'
  | 'patotaAssinatura'
  | 'clienteDesde'
  | 'ultimaEntrega'
  | 'produtos'
  | 'patotaTempo'
  | 'patotaStatusCol'
  | 'patotaGrupo'
  | 'bussolaTipo'
  | 'mapa'
  | 'pgto'
  | 'tag';

type SortOrder = 'asc' | 'desc';

export const OperationsCRM: React.FC<OperationsCRMProps> = ({
  patotaOnly = false,
  onOpenNatalMapForContact
}) => {
  const [contacts, setContacts] = useState<CRMContactDetail[]>([]);
  const [patotaOrders, setPatotaOrders] = useState<OrderRecord[]>([]);
  const [allOrders, setAllOrders] = useState<OrderRecord[]>([]);
  const [bussolaItems, setBussolaItems] = useState<BussolaItem[]>([]);
  const [natalAnalyses, setNatalAnalyses] = useState<NatalMapAnalysisRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState<{ current: number; total: number } | null>(null);

  // Recuperação de contatos excluídos & modais seguros de remoção
  const [recoverableContacts, setRecoverableContacts] = useState<RecoverableCRMContact[]>([]);
  const [isRecoveryModalOpen, setIsRecoveryModalOpen] = useState(false);
  const [selectedRecoverIds, setSelectedRecoverIds] = useState<string[]>([]);
  const [isRestoringContacts, setIsRestoringContacts] = useState(false);

  const [groupRemovalTarget, setGroupRemovalTarget] = useState<{
    contact: CRMContactDetail;
    group: 'patota' | 'bussola' | 'mapas';
  } | null>(null);
  const [isProcessingGroupRemoval, setIsProcessingGroupRemoval] = useState(false);

  const [deleteConfirmTarget, setDeleteConfirmTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [isDeletingContact, setIsDeletingContact] = useState(false);

  // Aniversariantes do mês regente (contador na guia)
  const currentMonthBirthdaysCount = useMemo(() => {
    const curMonth = new Date().getMonth() + 1;
    return contacts.filter((c) => {
      if ((c.tags || []).includes('Oculto Aniversariantes')) return false;
      if (c.mesNumero === curMonth) return true;
      const p = parseDate(c.dataNascimento);
      return p?.month === curMonth;
    }).length;
  }, [contacts]);

  // Verifica contatos excluídos recuperáveis (lixeira + base oficial)
  const refreshRecoverableContacts = async (baseList?: CRMContactDetail[]) => {
    try {
      const found = await getRecoverableCRMContacts(baseList);
      setRecoverableContacts(found);
      setSelectedRecoverIds(found.map((f) => f.contact.id));
    } catch {
      // silencioso
    }
  };

  useEffect(() => {
    if (!patotaOnly && !isLoading) {
      refreshRecoverableContacts(contacts);
    }
  }, [contacts, patotaOnly, isLoading]);

  const handleOpenRecoveryModal = async () => {
    await refreshRecoverableContacts(contacts);
    setIsRecoveryModalOpen(true);
  };

  const handleRestoreContacts = async (ids?: string[]) => {
    setIsRestoringContacts(true);
    try {
      const targetIds = ids && ids.length > 0 ? ids : selectedRecoverIds;
      const res = await restoreDeletedCRMContacts(targetIds);
      if (res.restoredCount > 0) {
        const refreshed = await getCRMContactsList();
        setContacts(refreshed);
        await refreshRecoverableContacts(refreshed);
        setNotification({
          type: 'success',
          text: `${res.restoredCount} contato(s) restaurado(s) com sucesso para o CRM Geral!`
        });
        if (targetIds.length >= recoverableContacts.length) {
          setIsRecoveryModalOpen(false);
        }
      } else {
        setNotification({
          type: 'error',
          text: 'Selecione ao menos um contato para restaurar.'
        });
      }
    } catch {
      setNotification({ type: 'error', text: 'Erro ao restaurar contatos excluídos.' });
    } finally {
      setIsRestoringContacts(false);
    }
  };

  // Confirma remoção apenas do grupo/guia (NUNCA exclui do CRM Geral)
  const handleConfirmGroupRemoval = async () => {
    if (!groupRemovalTarget) return;
    const { contact, group } = groupRemovalTarget;
    setIsProcessingGroupRemoval(true);
    try {
      let updatedPayload: CRMContactDetail = { ...contact };
      let groupLabel = 'Patota';

      const preservedOriginTags = extractImmutableOriginTags(contact);

      if (group === 'patota') {
        groupLabel = 'Patota';
        const nextTags = Array.from(
          new Set([
            ...(contact.tags || []).filter(
              (t) => t !== 'Patota Ativa' && t !== 'Patota Inativa' && t !== 'Patota' && t !== 'Lista: Patota'
            ),
            'Oculto Patota'
          ])
        );
        updatedPayload = {
          ...contact,
          patotaStatus: 'Não Assinante',
          patotaAssinatura: '—',
          patotaWhatsAppStatus: 'Removido',
          originTags: preservedOriginTags,
          tags: nextTags
        };
      } else if (group === 'bussola') {
        groupLabel = 'Bússola';
        const nextTags = Array.from(
          new Set([
            ...(contact.tags || []).filter((t) => t !== 'Assinante Bússola' && t !== 'Bússola' && t !== 'Lista: Bússola'),
            'Oculto Bússola'
          ])
        );
        updatedPayload = {
          ...contact,
          originTags: preservedOriginTags,
          tags: nextTags
        };
      } else if (group === 'mapas') {
        groupLabel = 'Mapa Natal';
        const nextTags = Array.from(
          new Set([
            ...(contact.tags || []).filter((t) => t !== 'Mapa Natal' && t !== 'Lista: Mapa Natal'),
            'Oculto Mapas'
          ])
        );
        updatedPayload = {
          ...contact,
          originTags: preservedOriginTags,
          tags: nextTags
        };
      }

      const saved = await saveCRMContactDetail(updatedPayload);
      setContacts((prev) => prev.map((c) => (c.id === saved.id ? saved : c)));
      if (selectedContact && selectedContact.id === saved.id) {
        setSelectedContact(saved);
      }
      setNotification({
        type: 'success',
        text: `"${contact.fullName}" foi removida(o) do grupo ${groupLabel} (mantida salva no CRM Geral).`
      });
      setGroupRemovalTarget(null);
    } catch {
      setNotification({ type: 'error', text: 'Erro ao remover contato do grupo.' });
    } finally {
      setIsProcessingGroupRemoval(false);
    }
  };

  // Regra oficial: Bússola Pessoal automática APENAS para Patota Ativo com assinatura Anual
  const isPatotaAnualAtivo = (c: CRMContactDetail) =>
    c.patotaStatus === 'Ativo' && String(c.patotaAssinatura || '').toLowerCase().includes('anual');

  // Preserva de forma imutável todas as tags históricas de entrada/serviço (nunca apagadas ao mexer na coluna Lista)
  const extractImmutableOriginTags = (contact: CRMContactDetail): string[] => {
    const seen = new Set<string>();
    const result: string[] = [];
    const pushTag = (raw?: string) => {
      const clean = String(raw || '').trim();
      const norm = normalizeMatchKey(clean);
      if (!norm || seen.has(norm) || INTERNAL_CRM_TAGS.has(norm)) return;
      if (norm === 'aguardando pagamento' || norm === 'pago') return;
      seen.add(norm);
      result.push(clean);
    };

    (contact.originTags || []).forEach(pushTag);
    if (contact.patotaStatus === 'Ativo' || contact.patotaStatus === 'Inativo') {
      pushTag('Patota');
    }
    if (isPatotaAnualAtivo(contact) || contact.bussolaBriefings?.pessoal) {
      pushTag('Bússola Pessoal');
    }
    if (contact.bussolaBriefings?.amorosa) pushTag('Bússola Amorosa');
    if (contact.bussolaBriefings?.profissional) pushTag('Bússola Profissional');
    if (contact.bussolaBriefings?.reconexao) pushTag('Bússola de Reconexão');
    (contact.servicesHistory || []).forEach((s) => pushTag(s.serviceName));
    (contact.tags || []).forEach((t) => {
      const clean = String(t || '').trim();
      if (
        /bússola|bussola|patota|mapa natal|mapa astral|mapa infantil|mapa solar|revolução|revolucao|pronto socorro|ps astrol|passe astrol|combo|oráculo|oraculo|box |atendimento|palestra|parceria/i.test(
          clean
        )
      ) {
        if (/^patota (ativa|inativa|astral)$/i.test(clean)) {
          pushTag('Patota');
        } else if (/^assinante b[uú]ssola$/i.test(clean)) {
          pushTag('Bússola Pessoal');
        } else {
          pushTag(clean);
        }
      }
    });

    return result;
  };

  // Controle unificado da coluna LISTA (Patota, Bússola, Mapa Natal) — independente das tags históricas da coluna Tag
  const getContactGroupTags = (contact: CRMContactDetail) => {
    const rawTags = contact.tags || [];
    const isPendingSiteOrder = rawTags.includes('Aguardando Pagamento');
    if (isPendingSiteOrder) {
      // Enquanto o pagamento estiver Pendente, o lead fica apenas no Geral (não entra ainda em Patota/Bússola/Mapa)
      return { inPatota: false, inBussola: false, inMapaNatal: false };
    }
    const inPatota =
      !rawTags.includes('Oculto Patota') &&
      (rawTags.includes('Lista: Patota') ||
        contact.patotaStatus === 'Ativo' ||
        contact.patotaStatus === 'Inativo' ||
        rawTags.includes('Patota') ||
        rawTags.includes('Patota Ativa'));
    const hasBoughtBussola = Boolean(
      rawTags.includes('Lista: Bússola') ||
        contact.bussolaBriefings?.pessoal ||
        contact.bussolaBriefings?.amorosa ||
        contact.bussolaBriefings?.profissional ||
        contact.bussolaBriefings?.reconexao ||
        rawTags.includes('Bússola') ||
        rawTags.includes('Assinante Bússola')
    );
    const inBussola =
      !rawTags.includes('Oculto Bússola') && (isPatotaAnualAtivo(contact) || hasBoughtBussola);
    const inMapaNatal =
      !rawTags.includes('Oculto Mapas') &&
      (rawTags.includes('Lista: Mapa Natal') ||
        rawTags.includes('Mapa Natal') ||
        Boolean(contact.sol && contact.ascendente && contact.dataNascimento));
    return { inPatota, inBussola, inMapaNatal };
  };

  const handleToggleGroupTag = async (
    contact: CRMContactDetail,
    tagName: 'Patota' | 'Bússola' | 'Mapa Natal',
    enable: boolean
  ) => {
    const currentTags = Array.isArray(contact.tags) ? contact.tags : [];
    const preservedOriginTags = extractImmutableOriginTags(contact);
    const todayBr = new Date().toLocaleDateString('pt-BR');
    let payload: CRMContactDetail = { ...contact, originTags: preservedOriginTags };

    if (tagName === 'Patota') {
      if (enable) {
        const prevSub = calculatePatotaSubscriptionState(contact);
        const needsFreshDate = !contact.clienteDesde || prevSub.statusCode === 'vencido' || prevSub.statusCode === 'cancelado';
        payload = {
          ...contact,
          originTags: preservedOriginTags,
          patotaStatus: 'Ativo',
          patotaAssinatura:
            contact.patotaAssinatura && contact.patotaAssinatura !== '—' ? contact.patotaAssinatura : 'Anual',
          patotaWhatsAppStatus: contact.patotaWhatsAppStatus === 'Habilitado' ? 'Habilitado' : 'Pendente',
          clienteDesde: needsFreshDate ? todayBr : contact.clienteDesde,
          tags: Array.from(
            new Set([...currentTags.filter((t) => t !== 'Oculto Patota'), 'Lista: Patota', 'Patota Ativa'])
          )
        };
      } else {
        payload = {
          ...contact,
          originTags: preservedOriginTags,
          patotaStatus: 'Não Assinante',
          tags: Array.from(
            new Set([
              ...currentTags.filter(
                (t) =>
                  t !== 'Lista: Patota' &&
                  t !== 'Patota' &&
                  t !== 'Patota Ativa' &&
                  t !== 'Patota Inativa' &&
                  t !== 'Patota Astral'
              ),
              'Oculto Patota'
            ])
          )
        };
      }
    } else if (tagName === 'Bússola') {
      if (enable) {
        payload = {
          ...contact,
          originTags: preservedOriginTags,
          tags: Array.from(
            new Set([...currentTags.filter((t) => t !== 'Oculto Bússola'), 'Lista: Bússola', 'Assinante Bússola'])
          )
        };
      } else {
        payload = {
          ...contact,
          originTags: preservedOriginTags,
          tags: Array.from(
            new Set([
              ...currentTags.filter((t) => t !== 'Lista: Bússola' && t !== 'Bússola' && t !== 'Assinante Bússola'),
              'Oculto Bússola'
            ])
          )
        };
      }
    } else if (tagName === 'Mapa Natal') {
      if (enable) {
        payload = {
          ...contact,
          originTags: preservedOriginTags,
          tags: Array.from(new Set([...currentTags.filter((t) => t !== 'Oculto Mapas'), 'Lista: Mapa Natal']))
        };
      } else {
        payload = {
          ...contact,
          originTags: preservedOriginTags,
          tags: Array.from(
            new Set([...currentTags.filter((t) => t !== 'Lista: Mapa Natal' && t !== 'Mapa Natal'), 'Oculto Mapas'])
          )
        };
      }
    }

    try {
      await saveCRMContactDetail(payload);
      setContacts((prev) => prev.map((c) => (c.id === contact.id ? { ...c, ...payload } : c)));
      setNotification({
        type: 'success',
        text: enable
          ? `${contact.fullName} incluído(a) na lista "${tagName}".`
          : `${contact.fullName} removido(a) da lista "${tagName}" (cadastro e tags de entrada preservados no Geral).`
      });
    } catch {
      setNotification({ type: 'error', text: `Erro ao atualizar lista "${tagName}".` });
    }
  };

  const handleTogglePaymentStatus = async (contact: CRMContactDetail) => {
    const currentTags = Array.isArray(contact.tags) ? contact.tags : [];
    const isPending = currentTags.includes('Aguardando Pagamento');
    const isPaid = currentTags.includes('Pago');
    const todayBr = new Date().toLocaleDateString('pt-BR');

    let updated: CRMContactDetail;
    let statusMsg: string;

    if (isPending || !isPaid) {
      const lowerTags = currentTags.map((t) => t.toLowerCase());
      const boughtPatota = lowerTags.some((t) => t.includes('patota'));
      const boughtBussola = lowerTags.some((t) => t.includes('bússola') || t.includes('bussola'));
      const boughtMapa = lowerTags.some(
        (t) =>
          t.includes('mapa') ||
          t.includes('pronto socorro') ||
          t.includes('ps astrol') ||
          t.includes('revolu') ||
          t.includes('combo') ||
          t.includes('atendimento')
      );

      const nextTags = Array.from(
        new Set([
          ...currentTags.filter(
            (t) =>
              t !== 'Aguardando Pagamento' &&
              !(boughtPatota && t === 'Oculto Patota') &&
              !(boughtBussola && t === 'Oculto Bússola') &&
              !(boughtMapa && t === 'Oculto Mapas')
          ),
          'Pago',
          ...(boughtPatota ? ['Patota', 'Patota Ativa'] : []),
          ...(boughtBussola ? ['Bússola', 'Assinante Bússola'] : []),
          ...(boughtMapa ? ['Mapa Natal'] : [])
        ])
      );

      const inferredPatotaPlan = lowerTags.some((t) => t.includes('semestral'))
        ? ('Semestral' as const)
        : lowerTags.some((t) => t.includes('trimestral'))
        ? ('Trimestral' as const)
        : ('Anual' as const);

      const preservedOriginTags = extractImmutableOriginTags({
        ...contact,
        tags: nextTags
      });

      updated = {
        ...contact,
        originTags: preservedOriginTags,
        ...(boughtPatota
          ? {
              patotaStatus: 'Ativo' as const,
              patotaAssinatura:
                contact.patotaAssinatura && contact.patotaAssinatura !== '—'
                  ? contact.patotaAssinatura
                  : inferredPatotaPlan,
              patotaWhatsAppStatus: contact.patotaWhatsAppStatus === 'Habilitado' ? 'Habilitado' : 'Pendente',
              clienteDesde: contact.clienteDesde || todayBr
            }
          : {}),
        tags: nextTags
      };
      statusMsg = `Pagamento confirmado para ${contact.fullName}! Tags e listas correspondentes ativadas automaticamente.`;
    } else {
      const nextTags = Array.from(
        new Set([...currentTags.filter((t) => t !== 'Pago'), 'Aguardando Pagamento'])
      );
      updated = { ...contact, tags: nextTags };
      statusMsg = `${contact.fullName} marcado novamente como "Pendente".`;
    }

    try {
      await saveCRMContactDetail(updated);
      setContacts((prev) => prev.map((c) => (c.id === contact.id ? updated : c)));
      setNotification({ type: 'success', text: statusMsg });
    } catch {
      setNotification({ type: 'error', text: 'Erro ao atualizar status de pagamento.' });
    }
  };

  // Adicionar ou Remover manualmente a tag/participação na Patota Astral (sem apagar o cadastro do CRM Geral!)
  const handleTogglePatotaTag = async (contact: CRMContactDetail) => {
    const isCurrentlyInPatota =
      contact.patotaStatus === 'Ativo' ||
      contact.patotaStatus === 'Inativo' ||
      (contact.tags || []).includes('Patota Ativa');

    if (isCurrentlyInPatota) {
      setGroupRemovalTarget({ contact, group: 'patota' });
      return;
    } else {
      const todayBr = new Date().toLocaleDateString('pt-BR');
      const nextTags = Array.from(new Set([...(contact.tags || []), 'Patota Ativa']));
      await saveCRMContactDetail({
        ...contact,
        patotaStatus: 'Ativo',
        patotaAssinatura: contact.patotaAssinatura && contact.patotaAssinatura !== '—' ? contact.patotaAssinatura : 'Anual',
        patotaWhatsAppStatus: 'Pendente',
        clienteDesde: contact.clienteDesde || todayBr,
        tags: nextTags
      });
      setNotification({
        type: 'success',
        text: `"${contact.fullName}" adicionada(o) manualmente à Patota Astral!`
      });
    }
    const updated = await getCRMContactsList();
    setContacts(updated);
  };

  // Sub-Aba Ativa: se patotaOnly (Larissa), fixa em Patota / Compras Patota
  const [activeSubTab, setActiveSubTab] = useState<CRMSubTab>(patotaOnly ? 'patota' : 'geral');

  // Relógio ao vivo (1s) exclusivamente para o cronômetro regressivo da aba Patota
  const [liveNowMs, setLiveNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    if (activeSubTab !== 'patota') return;
    setLiveNowMs(Date.now());
    const id = window.setInterval(() => setLiveNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeSubTab]);

  const formatPatotaLiveCountdown = (
    expiresAtMs: number | null,
    expiresAtFormatted: string | null,
    isBonificado: boolean,
    statusCode: string
  ): { main: string; sub: string; expired: boolean } => {
    if (isBonificado) {
      return { main: 'Bonificado', sub: 'Sem vencimento', expired: false };
    }
    if (statusCode === 'cancelado') {
      return { main: 'Cancelado', sub: 'Vencido', expired: true };
    }
    if (!expiresAtMs) {
      return { main: '—', sub: '', expired: false };
    }
    const diffMs = expiresAtMs - liveNowMs;
    const absSec = Math.floor(Math.abs(diffMs) / 1000);
    const days = Math.floor(absSec / 86400);
    const hours = Math.floor((absSec % 86400) / 3600);
    const mins = Math.floor((absSec % 3600) / 60);
    const secs = absSec % 60;
    const hh = String(hours).padStart(2, '0');
    const mm = String(mins).padStart(2, '0');
    const ss = String(secs).padStart(2, '0');

    if (diffMs > 0) {
      return {
        main: `${days}d ${hh}:${mm}:${ss}`,
        sub: expiresAtFormatted ? `vence ${expiresAtFormatted}` : 'restantes',
        expired: false
      };
    }
    return {
      main: `-${days}d ${hh}:${mm}:${ss}`,
      sub: expiresAtFormatted ? `Vencido em ${expiresAtFormatted}` : 'Vencido',
      expired: true
    };
  };

  // Filtros
  const [searchQuery, setSearchQuery] = useState('');
  const [genderFilter, setGenderFilter] = useState<'all' | 'Feminino' | 'Masculino'>('all');
  const [patotaFilter, setPatotaFilter] = useState<string>('all');
  const [patotaMilestoneFilter, setPatotaMilestoneFilter] = useState<string>('all');
  const [patotaWhatsAppFilter, setPatotaWhatsAppFilter] = useState<string>('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [sunSignFilter, setSunSignFilter] = useState<string>('all');
  const [stateFilter, setStateFilter] = useState<string>('all');
  const [selectedTagFilters, setSelectedTagFilters] = useState<string[]>([]);
  const [tagFilterMode, setTagFilterMode] = useState<'all' | 'any'>('all');

  // Ordenação padrão: ordem alfabética (A → Z pelo Nome) em todas as abas
  const [sortColumn, setSortColumn] = useState<SortColumn>('nome');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');

  // Paginação Excel
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  // Gaveta Lateral (Prontuário Cósmico)
  const [selectedContact, setSelectedContact] = useState<CRMContactDetail | null>(null);

  // Modal de Visualização da Mandala Astrológica Completa (Astro.com)
  const [mandalaContact, setMandalaContact] = useState<CRMContactDetail | null>(null);

  // Modal Novo / Editar
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<Partial<CRMContactDetail> | null>(null);

  // Notificação
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadContacts = async () => {
    setIsLoading(true);
    try {
      const [list, ordersPatota, ordersAll] = await Promise.all([
        getCRMContactsList(),
        getOrdersByService('patota'),
        getAllOrders()
      ]);
      setContacts(list);
      setPatotaOrders(ordersPatota);
      setAllOrders(ordersAll);
      setBussolaItems(getBussolaItemsList());
      setNatalAnalyses(Object.values(getLocalNatalAnalysesMap()));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadContacts();
    const unsubContacts = subscribeCRMContacts((liveContacts) => {
      setContacts(liveContacts);
      setIsLoading(false);
    });
    const unsubBussolas = subscribeBussolaItems((liveItems) => {
      setBussolaItems(liveItems);
    });
    const unsubNatals = subscribeNatalAnalyses((liveAnalysesMap) => {
      setNatalAnalyses(Object.values(liveAnalysesMap));
    });
    return () => {
      unsubContacts();
      unsubBussolas();
      unsubNatals();
    };
  }, []);

  useEffect(() => {
    if (patotaOnly && activeSubTab !== 'patota') {
      setActiveSubTab('patota');
    }
  }, [patotaOnly, activeSubTab]);

  // Sincronização em lote para a coleção Firestore
  const handleSyncFirestore = async () => {
    setIsSyncing(true);
    setNotification(null);
    try {
      const res = await syncAllContactsToFirestore((current, total) => {
        setSyncProgress({ current, total });
      });

      if (res.success) {
        setNotification({
          type: 'success',
          text: `Sucesso! Todos os ${res.totalSynced} cadastros foram sincronizados na coleção 'crm_contatos' do Firestore!`
        });
      } else {
        setNotification({
          type: 'success',
          text: `Base de ${contacts.length} cadastros ativa no repositório local e pronta para uso.`
        });
      }
    } catch (err: any) {
      setNotification({
        type: 'error',
        text: err?.message || 'Erro ao sincronizar com Firestore.'
      });
    } finally {
      setIsSyncing(false);
      setSyncProgress(null);
    }
  };

  // Extrair estados únicos para filtro
  const uniqueStates = useMemo(() => {
    const states = contacts
      .map((c) => c.uf?.trim())
      .filter((uf): uf is string => Boolean(uf && uf.length === 2));
    return Array.from(new Set(states)).sort();
  }, [contacts]);

  const currentMonthNumber = useMemo(() => new Date().getMonth() + 1, []);

  // Métricas rápidas globais — 100% sincronizadas com as tags de grupo, status Vigente/Renovar e acesso ao grupo
  const metrics = useMemo(() => {
    const total = contacts.length;
    const patotaMembers = contacts.filter((c) => getContactGroupTags(c).inPatota);
    const patotaTotal = patotaMembers.length;

    const patotaAtivos = patotaMembers.filter((c) => {
      if (c.patotaStatus !== 'Ativo') return false;
      const sub = calculatePatotaSubscriptionState(c);
      return sub.statusCode !== 'vencido' && sub.statusCode !== 'cancelado' && sub.groupAccessState !== 'renovar';
    }).length;

    const patotaNoGrupo = patotaMembers.filter((c) => {
      const sub = calculatePatotaSubscriptionState(c);
      return sub.groupAccessState === 'no_grupo';
    }).length;

    const patotaInativos = patotaTotal - patotaAtivos;
    const patotaPendentesLink = patotaMembers.filter(
      (c) => calculatePatotaSubscriptionState(c).groupAccessState === 'ingressar'
    ).length;
    const patotaAlertas = patotaMembers.filter((c) => {
      if (c.patotaStatus !== 'Ativo') return false;
      return Boolean(calculatePatotaSubscriptionState(c).tenureTag);
    }).length;

    // Bússola:
    // - bussolaElegiveis: ativos que estão na lista / recebem Bússola
    // - bussolaCanalTotal: total de pessoas que entraram pelo canal Bússola (histórico + ativos)
    const bussolaMembers = contacts.filter((c) => getContactGroupTags(c).inBussola);
    const bussolaElegiveis = bussolaMembers.length;
    const bussolaCanalTotal = contacts.filter((c) => {
      if (getContactGroupTags(c).inBussola) return true;
      const allTags = [...(c.originTags || []), ...(c.tags || [])];
      return (
        Boolean(
          c.bussolaBriefings?.pessoal ||
            c.bussolaBriefings?.amorosa ||
            c.bussolaBriefings?.profissional ||
            c.bussolaBriefings?.reconexao
        ) ||
        allTags.some((t) => /b[uú]ssola/i.test(String(t || '')) && !/oculto/i.test(String(t || '')))
      );
    }).length;

    // Contagem por tipo de Bússola
    let bussolaPessoalCount = 0;
    let bussolaAmorosaCount = 0;
    let bussolaProfissionalCount = 0;
    let bussolaReconexaoCount = 0;
    bussolaMembers.forEach((c) => {
      const tagsLower = (c.tags || []).map((t) => t.toLowerCase());
      const hasAmorosa = Boolean(c.bussolaBriefings?.amorosa) || tagsLower.some((t) => t.includes('amorosa'));
      const hasProfissional = Boolean(c.bussolaBriefings?.profissional) || tagsLower.some((t) => t.includes('profissional'));
      const hasReconexao = Boolean(c.bussolaBriefings?.reconexao) || tagsLower.some((t) => t.includes('reconex'));
      const hasPessoal =
        isPatotaAnualAtivo(c) ||
        Boolean(c.bussolaBriefings?.pessoal) ||
        tagsLower.some((t) => t.includes('pessoal')) ||
        (!hasAmorosa && !hasProfissional && !hasReconexao);
      if (hasPessoal) bussolaPessoalCount++;
      if (hasAmorosa) bussolaAmorosaCount++;
      if (hasProfissional) bussolaProfissionalCount++;
      if (hasReconexao) bussolaReconexaoCount++;
    });

    // Mapa Natal: exatamente quem está visível na aba Mapa Natal
    const comMapaCalculado = contacts.filter((c) => getContactGroupTags(c).inMapaNatal).length;

    const aniversariantesMes = contacts.filter(
      (c) =>
        !c.tags?.includes('Oculto Aniversariantes') &&
        (c.mesNumero === currentMonthNumber ||
          c.mesNascimento?.toLowerCase().includes(MONTH_NAMES[currentMonthNumber - 1]?.toLowerCase()))
    ).length;

    return {
      total,
      patotaTotal,
      patotaAtivos,
      patotaNoGrupo,
      patotaInativos,
      patotaPendentesLink,
      patotaAlertas,
      bussolaCanalTotal,
      bussolaElegiveis,
      bussolaPessoalCount,
      bussolaAmorosaCount,
      bussolaProfissionalCount,
      bussolaReconexaoCount,
      comMapaCalculado,
      aniversariantesMes
    };
  }, [contacts, currentMonthNumber]);

  // Agregação completa de Tags por contato (Bússolas geradas por tipo + mês, Mapas Natais gerados, Produtos contratados e tags manuais)
  const { contactTagsMap, availableTags } = useMemo(() => {
    const map = new Map<string, CRMTagBadge[]>();
    const tagFrequency = new Map<string, { label: string; category: CRMTagCategory; count: number }>();

    // Pré-indexação para cruzamento ultrarrápido
    const bussolasByClientId = new Map<string, BussolaItem[]>();
    const bussolasByEmail = new Map<string, BussolaItem[]>();
    const bussolasByName = new Map<string, BussolaItem[]>();
    bussolaItems.forEach((it) => {
      if (it.clienteId) {
        const arr = bussolasByClientId.get(it.clienteId) || [];
        arr.push(it);
        bussolasByClientId.set(it.clienteId, arr);
      }
      const em = normalizeMatchKey(it.email);
      if (em) {
        const arr = bussolasByEmail.get(em) || [];
        arr.push(it);
        bussolasByEmail.set(em, arr);
      }
      const nm = normalizeMatchKey(it.nomeCliente);
      if (nm) {
        const arr = bussolasByName.get(nm) || [];
        arr.push(it);
        bussolasByName.set(nm, arr);
      }
    });

    const natalsByContactId = new Map<string, NatalMapAnalysisRecord[]>();
    const natalsByEmail = new Map<string, NatalMapAnalysisRecord[]>();
    const natalsByName = new Map<string, NatalMapAnalysisRecord[]>();
    natalAnalyses.forEach((an) => {
      if (an.contactId) {
        const arr = natalsByContactId.get(an.contactId) || [];
        arr.push(an);
        natalsByContactId.set(an.contactId, arr);
      }
      const em = normalizeMatchKey(an.clientEmail);
      if (em) {
        const arr = natalsByEmail.get(em) || [];
        arr.push(an);
        natalsByEmail.set(em, arr);
      }
      const nm = normalizeMatchKey(an.clientName);
      if (nm) {
        const arr = natalsByName.get(nm) || [];
        arr.push(an);
        natalsByName.set(nm, arr);
      }
    });

    const ordersByEmail = new Map<string, OrderRecord[]>();
    const ordersByPhone = new Map<string, OrderRecord[]>();
    const ordersByName = new Map<string, OrderRecord[]>();
    allOrders.forEach((ord) => {
      const em = normalizeMatchKey(ord.memberEmail);
      if (em) {
        const arr = ordersByEmail.get(em) || [];
        arr.push(ord);
        ordersByEmail.set(em, arr);
      }
      const ph = (ord.whatsapp || '').replace(/\D/g, '').slice(-10);
      if (ph.length >= 8) {
        const arr = ordersByPhone.get(ph) || [];
        arr.push(ord);
        ordersByPhone.set(ph, arr);
      }
      const nm = normalizeMatchKey(ord.customerName);
      if (nm) {
        const arr = ordersByName.get(nm) || [];
        arr.push(ord);
        ordersByName.set(nm, arr);
      }
    });

    contacts.forEach((contact) => {
      const seen = new Set<string>();
      const tagsList: CRMTagBadge[] = [];
      const addTag = (rawLabel: string, category: CRMTagCategory) => {
        const label = (rawLabel || '').trim();
        if (!label) return;
        const norm = normalizeMatchKey(label);
        if (!norm || seen.has(norm)) return;
        seen.add(norm);
        tagsList.push({ label, category });
      };

      const emailKey = normalizeMatchKey(contact.email);
      const nameKey = normalizeMatchKey(contact.fullName || `${contact.nome} ${contact.sobrenome}`);
      const phoneKey = (contact.whatsapp || contact.telefone || '').replace(/\D/g, '').slice(-10);

      // 0. Tags históricas imutáveis de entrada/serviço (planilha importada + cadastros manuais + contratações)
      // NUNCA são removidas ao alterar a coluna Lista — sempre visíveis na coluna Tag e no "Filtrar por Tags"
      (contact.originTags || []).forEach((origTag) => {
        const clean = String(origTag || '').trim();
        const norm = normalizeMatchKey(clean);
        if (!norm || INTERNAL_CRM_TAGS.has(norm) || norm === 'aguardando pagamento' || norm === 'pago') return;
        addTag(clean, /bússola|bussola/i.test(clean) ? 'bussola' : /mapa/i.test(clean) ? 'mapa' : 'produto');
      });

      // 1. Bússolas geradas: só exibe para quem é Patota Ativo Anual (Pessoal) ou adquiriu/preencheu briefing daquele tipo
      const matchedBussolas = new Map<string, BussolaItem>();
      [
        ...(bussolasByClientId.get(contact.id) || []),
        ...(emailKey ? bussolasByEmail.get(emailKey) || [] : []),
        ...(nameKey ? bussolasByName.get(nameKey) || [] : [])
      ].forEach((b) => matchedBussolas.set(b.id, b));

      Array.from(matchedBussolas.values())
        .sort((a, b) => (a.competencia || '').localeCompare(b.competencia || ''))
        .forEach((item) => {
          const isAllowedPessoal =
            item.tipo === 'pessoal' &&
            (isPatotaAnualAtivo(contact) || Boolean(contact.bussolaBriefings?.pessoal));
          const isAllowedOther =
            item.tipo !== 'pessoal' && Boolean((contact.bussolaBriefings as any)?.[item.tipo]);
          if (isAllowedPessoal || isAllowedOther) {
            addTag(formatBussolaTagLabel(item), 'bussola');
          }
        });

      // 2. Mapas Natais gerados
      const hasGeneratedNatal =
        (natalsByContactId.get(contact.id)?.length || 0) > 0 ||
        (emailKey ? (natalsByEmail.get(emailKey)?.length || 0) > 0 : false) ||
        (nameKey ? (natalsByName.get(nameKey)?.length || 0) > 0 : false);
      if (hasGeneratedNatal) {
        addTag('Mapa Natal Gerado', 'mapa');
      }

      // 3. Produtos contratados (Pedidos + Histórico de Serviços + Assinaturas ativas)
      const matchedOrders = new Map<string, OrderRecord>();
      [
        ...(emailKey ? ordersByEmail.get(emailKey) || [] : []),
        ...(phoneKey.length >= 8 ? ordersByPhone.get(phoneKey) || [] : []),
        ...(nameKey ? ordersByName.get(nameKey) || [] : [])
      ].forEach((o) => matchedOrders.set(o.id, o));

      matchedOrders.forEach((ord) => {
        if (ord.itemTitle) {
          addTag(ord.itemTitle, 'produto');
        }
      });

      (contact.servicesHistory || []).forEach((srv) => {
        if (srv.serviceName) {
          addTag(srv.serviceName, 'produto');
        }
      });

      // 1. Bússola Pessoal automática APENAS para Patota Ativo Anual; demais apenas se tiver compra/briefing
      if (isPatotaAnualAtivo(contact) && !(contact.tags || []).includes('Oculto Bússola')) {
        addTag('Bússola Pessoal', 'bussola');
      }
      if (contact.bussolaBriefings?.pessoal) addTag('Bússola Pessoal', 'bussola');
      if (contact.bussolaBriefings?.amorosa) addTag('Bússola Amorosa', 'bussola');
      if (contact.bussolaBriefings?.profissional) addTag('Bússola Profissional', 'bussola');
      if (contact.bussolaBriefings?.reconexao) addTag('Bússola de Reconexão', 'bussola');

      if (contact.patotaStatus === 'Ativo') {
        addTag('Patota', 'produto');
      }

      // 4. Filtra apenas tags de produtos/serviços/origens reais (Patota, Bússolas, Atendimentos/Mapa Natal, Palestras, Parcerias)
      (contact.tags || []).forEach((t) => {
        const clean = String(t || '').trim();
        const norm = normalizeMatchKey(clean);
        if (!norm || INTERNAL_CRM_TAGS.has(norm)) return;
        if (/^sol em /i.test(clean) || /^lua em /i.test(clean) || /^asc/i.test(clean)) return;
        if (/^[A-Z]{2}$/.test(clean)) return; // UF (SP, RJ, SC...)
        if (/bússola|bussola/i.test(clean) && !isPatotaAnualAtivo(contact) && !contact.bussolaBriefings && !isSiteAutomatedContact(contact)) {
          return;
        }
        const isProductTag =
          /bússola|bussola|patota|mapa natal|mapa astral|mapa infantil|mapa solar|revolução|revolucao|pronto socorro|ps astrol|passe astrol[oó]gico|combo|oráculo|oraculo|box|atendimento|palestra|parceria/i.test(
            clean
          );
        if (isProductTag) {
          addTag(clean, /bússola|bussola/i.test(clean) ? 'bussola' : /mapa/i.test(clean) ? 'mapa' : 'produto');
        }
      });

      map.set(contact.id, tagsList);

      tagsList.forEach((tag) => {
        const norm = normalizeMatchKey(tag.label);
        const existing = tagFrequency.get(norm);
        if (existing) {
          existing.count += 1;
        } else {
          tagFrequency.set(norm, { label: tag.label, category: tag.category, count: 1 });
        }
      });
    });

    const categoryRank: Record<CRMTagCategory, number> = {
      bussola: 0,
      mapa: 1,
      produto: 2,
      manual: 3
    };

    const sortedAvailable = Array.from(tagFrequency.values()).sort((a, b) => {
      if (categoryRank[a.category] !== categoryRank[b.category]) {
        return categoryRank[a.category] - categoryRank[b.category];
      }
      return a.label.localeCompare(b.label, 'pt-BR');
    });

    return { contactTagsMap: map, availableTags: sortedAvailable };
  }, [contacts, bussolaItems, natalAnalyses, allOrders]);

  const handleToggleTagFilter = (tagLabel: string) => {
    setSelectedTagFilters((prev) =>
      prev.includes(tagLabel) ? prev.filter((t) => t !== tagLabel) : [...prev, tagLabel]
    );
  };

  // Filtragem contextual por Sub-Aba
  const filteredContacts = useMemo(() => {
    return contacts.filter((contact) => {
      // 1. Sub-Aba: Patota
      if (activeSubTab === 'patota') {
        if (!getContactGroupTags(contact).inPatota) return false;

        const subState = calculatePatotaSubscriptionState(contact);

        if (patotaFilter !== 'all') {
          if (patotaFilter === 'Ativo') {
            if (contact.patotaStatus !== 'Ativo') return false;
          } else if (patotaFilter === 'Inativo') {
            if (contact.patotaStatus !== 'Inativo') return false;
          } else if (subState.statusCode !== patotaFilter) {
            return false;
          }
        }

        if (patotaMilestoneFilter !== 'all') {
          if (patotaMilestoneFilter === 'com_marcos') {
            if (!subState.tenureTag) return false;
          } else if (subState.tenureTag?.type !== patotaMilestoneFilter) {
            return false;
          }
        }

        if (patotaWhatsAppFilter !== 'all') {
          if (subState.groupAccessState !== patotaWhatsAppFilter) return false;
        }
      }

      // 2. Sub-Aba: Bússola (mesma regra exata do contador/badge)
      if (activeSubTab === 'bussola') {
        if (!getContactGroupTags(contact).inBussola) return false;
      }

      // 3. Sub-Aba: Mapa Natal (mesma regra exata do contador/badge)
      if (activeSubTab === 'mapas') {
        if (!getContactGroupTags(contact).inMapaNatal) return false;
      }

      // Busca textual genérica (inclui tags do contato)
      const q = searchQuery.toLowerCase().trim();
      if (q) {
        const contactTags = contactTagsMap.get(contact.id) || [];
        const matchText =
          contact.nome.toLowerCase().includes(q) ||
          contact.sobrenome.toLowerCase().includes(q) ||
          contact.fullName.toLowerCase().includes(q) ||
          contact.apelido.toLowerCase().includes(q) ||
          contact.email.toLowerCase().includes(q) ||
          contact.whatsapp.includes(q) ||
          contact.cidade.toLowerCase().includes(q) ||
          contact.uf.toLowerCase().includes(q) ||
          contact.sol.toLowerCase().includes(q) ||
          contact.lua.toLowerCase().includes(q) ||
          contact.ascendente.toLowerCase().includes(q) ||
          contact.patotaStatus.toLowerCase().includes(q) ||
          contactTags.some((t) => t.label.toLowerCase().includes(q));

        if (!matchText) return false;
      }

      if (genderFilter !== 'all' && contact.genero !== genderFilter) return false;

      // Filtro de Mês de Nascimento (funciona em todas as abas)
      if (monthFilter !== 'all') {
        const targetMonthNum = parseInt(monthFilter, 10);
        if (contact.mesNumero !== targetMonthNum && contact.mesNascimento !== MONTH_NAMES[targetMonthNum - 1]) {
          return false;
        }
      }

      // Filtro de Patota na aba Geral
      if (activeSubTab === 'geral' && patotaFilter !== 'all' && contact.patotaStatus !== patotaFilter) {
        return false;
      }

      // Filtro por Tags na aba Geral (Bússolas geradas, Mapas Natais, Produtos contratados)
      if (activeSubTab === 'geral' && selectedTagFilters.length > 0) {
        const contactTagNorms = new Set(
          (contactTagsMap.get(contact.id) || []).map((t) => normalizeMatchKey(t.label))
        );
        const matchesTags =
          tagFilterMode === 'all'
            ? selectedTagFilters.every((sel) => contactTagNorms.has(normalizeMatchKey(sel)))
            : selectedTagFilters.some((sel) => contactTagNorms.has(normalizeMatchKey(sel)));
        if (!matchesTags) return false;
      }

      if (sunSignFilter !== 'all' && contact.sol !== sunSignFilter) return false;
      if (stateFilter !== 'all' && contact.uf !== stateFilter) return false;

      return true;
    });
  }, [
    contacts,
    contactTagsMap,
    activeSubTab,
    searchQuery,
    genderFilter,
    patotaFilter,
    patotaMilestoneFilter,
    patotaWhatsAppFilter,
    monthFilter,
    sunSignFilter,
    stateFilter,
    selectedTagFilters,
    tagFilterMode
  ]);

  const getCadastroDateTime = (c: CRMContactDetail): { dateText: string; timeText: string; sortTs: number } => {
    const rawCadastro = String(c.cadastro || '').trim();
    const embeddedMatch = rawCadastro.match(/^(\d{2}\/\d{2}\/\d{4})\s*(?:às\s*)?(\d{1,2}:\d{2})/);
    if (embeddedMatch) {
      const dateText = embeddedMatch[1];
      const timeText = embeddedMatch[2].padStart(5, '0');
      const parsed = parseDate(dateText);
      const [hh, mm] = timeText.split(':').map(Number);
      const sortTs = parsed ? new Date(parsed.year, parsed.month - 1, parsed.day, hh || 0, mm || 0).getTime() : 0;
      return { dateText, timeText, sortTs };
    }

    const dateText = rawCadastro || '14/03/2026';
    const parsed = parseDate(dateText);
    const isoCandidates = [c.updatedAt, c.createdAt].filter(
      (v): v is string => typeof v === 'string' && v.includes('T')
    );

    let timeText = '';
    let sortTs = parsed ? new Date(parsed.year, parsed.month - 1, parsed.day).getTime() : 0;

    for (const iso of isoCandidates) {
      const dt = new Date(iso);
      if (isNaN(dt.getTime())) continue;
      const isoDateBr = dt.toLocaleDateString('pt-BR');
      const isoTimeBr = dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      if (!rawCadastro || isoDateBr === dateText) {
        timeText = isoTimeBr;
        sortTs = dt.getTime();
        break;
      }
      if (!timeText) {
        timeText = isoTimeBr;
        if (parsed) {
          sortTs = new Date(parsed.year, parsed.month - 1, parsed.day, dt.getHours(), dt.getMinutes()).getTime();
        }
      }
    }

    return { dateText, timeText, sortTs };
  };

  const sortedContacts = useMemo(() => {
    const getSortValue = (c: CRMContactDetail): string | number => {
      if (sortColumn === 'produtos') {
        return (contactTagsMap.get(c.id) || []).map((t) => t.label).join(', ');
      }
      if (sortColumn === 'patotaTempo') {
        const sub = calculatePatotaSubscriptionState(c);
        return sub.elapsedDays || 0;
      }
      if (sortColumn === 'patotaStatusCol') {
        const sub = calculatePatotaSubscriptionState(c);
        return sub.statusCode === 'vencido' || sub.statusCode === 'cancelado' ? 'Renovar' : 'Vigente';
      }
      if (sortColumn === 'patotaGrupo') {
        const sub = calculatePatotaSubscriptionState(c);
        if (sub.statusCode === 'vencido' || sub.statusCode === 'cancelado') return 'Remover do Grupo';
        return sub.groupAccessState === 'ingressar' ? 'Enviar Link do Grupo' : 'No Grupo';
      }
      if (sortColumn === 'bussolaTipo') {
        const tags = (contactTagsMap.get(c.id) || []).map((t) => t.label).join(' ');
        return tags || (c.patotaStatus === 'Ativo' ? 'Pessoal' : '');
      }
      if (sortColumn === 'mapa') {
        return c.dataNascimento ? 1 : 0;
      }
      if (sortColumn === 'pgto') {
        const rawTags = c.tags || [];
        if (rawTags.includes('Aguardando Pagamento')) return 0;
        if (rawTags.includes('Pago')) return 1;
        return 2;
      }
      if (sortColumn === 'tag') {
        const m = getContactGroupTags(c);
        return [m.inPatota ? 'Patota' : '', m.inBussola ? 'Bússola' : '', m.inMapaNatal ? 'Mapa Natal' : '']
          .filter(Boolean)
          .join(', ');
      }
      if (sortColumn === 'cadastro') {
        return getCadastroDateTime(c).sortTs;
      }
      if (sortColumn === 'dataNascimento' || sortColumn === 'clienteDesde') {
        const parsed = parseDate(String(c[sortColumn] || ''));
        if (parsed) return parsed.year * 10000 + parsed.month * 100 + parsed.day;
      }
      return (c as any)[sortColumn] ?? '';
    };

    return [...filteredContacts].sort((a, b) => {
      let comparison = 0;
      const valA = getSortValue(a);
      const valB = getSortValue(b);

      if (valA === undefined || valA === null || valA === '') return 1;
      if (valB === undefined || valB === null || valB === '') return -1;

      if (typeof valA === 'number' && typeof valB === 'number') {
        comparison = valA - valB;
      } else {
        comparison = String(valA).localeCompare(String(valB), 'pt-BR', { numeric: true });
      }

      return sortOrder === 'asc' ? comparison : -comparison;
    });
  }, [filteredContacts, sortColumn, sortOrder, contactTagsMap]);

  const totalPages = Math.ceil(sortedContacts.length / pageSize) || 1;
  const paginatedContacts = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedContacts.slice(start, start + pageSize);
  }, [sortedContacts, currentPage, pageSize]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    activeSubTab,
    searchQuery,
    genderFilter,
    patotaFilter,
    patotaMilestoneFilter,
    patotaWhatsAppFilter,
    monthFilter,
    sunSignFilter,
    stateFilter,
    selectedTagFilters,
    tagFilterMode,
    pageSize
  ]);

  const toggleSort = (column: SortColumn) => {
    if (sortColumn === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortOrder('asc');
    }
  };

  // Ação ao clicar no selo da coluna Acesso Grupo VIP (Ingressar / No Grupo / Renovar)
  const handleToggleWhatsAppAccess = async (contact: CRMContactDetail) => {
    const subState = calculatePatotaSubscriptionState(contact);

    if (subState.groupAccessState === 'renovar') {
      const confirmed = window.confirm(
        `Registrar a renovação do plano (${subState.planLabel}) de "${contact.fullName}" a partir de hoje?`
      );
      if (!confirmed) return;

      const todayStr = new Date().toLocaleDateString('pt-BR');
      const nextWaStatus: 'Pendente' | 'Habilitado' = subState.wasRemovedFromGroup ? 'Pendente' : 'Habilitado';
      try {
        const updated: CRMContactDetail = {
          ...contact,
          patotaStatus: 'Ativo',
          clienteDesde: todayStr,
          patotaWhatsAppStatus: nextWaStatus
        };
        await saveCRMContactDetail(updated);
        setContacts((prev) => prev.map((c) => (c.id === contact.id ? updated : c)));
        setNotification({
          type: 'success',
          text: `Plano de "${contact.nome}" renovado a partir de ${todayStr} (${nextWaStatus === 'Pendente' ? 'pronto para Ingressar' : 'No Grupo'}).`
        });
      } catch {
        setNotification({ type: 'error', text: 'Erro ao registrar renovação da assinatura.' });
      }
      return;
    }

    const newStatus: 'Pendente' | 'Habilitado' =
      subState.groupAccessState === 'no_grupo' ? 'Pendente' : 'Habilitado';

    try {
      const updated: CRMContactDetail = {
        ...contact,
        patotaWhatsAppStatus: newStatus
      };
      await saveCRMContactDetail(updated);
      setContacts((prev) => prev.map((c) => (c.id === contact.id ? { ...c, patotaWhatsAppStatus: newStatus } : c)));
      setNotification({
        type: 'success',
        text: `Acesso ao grupo VIP de "${contact.nome}" alterado para "${newStatus === 'Habilitado' ? 'No Grupo' : 'Ingressar'}".`
      });
    } catch {
      setNotification({ type: 'error', text: 'Erro ao atualizar status de acesso ao grupo.' });
    }
  };

  // Ação do botão "Remover do Grupo" na Patota (usa modal com confirmação segura, nunca exclui do CRM Geral)
  const handleRemoveFromPatotaGroup = (contact: CRMContactDetail) => {
    setGroupRemovalTarget({ contact, group: 'patota' });
  };

  // Disparo do Link Oficial da Patota no WhatsApp com marcação automática de Habilitado
  const handleSendPatotaGroupLink = async (contact: CRMContactDetail) => {
    const cleanDigits = (contact.whatsapp || '').replace(/\D/g, '');
    if (!cleanDigits) {
      alert('Número de WhatsApp não informado para este cadastro.');
      return;
    }

    const groupInviteUrl = 'https://chat.whatsapp.com/invite/patota-astral-casa6-oficial';
    const phoneWithCountry = resolveNormalizedWhatsAppPhone([contact.whatsapp, contact.telefone], contact.ddd);
    if (!phoneWithCountry) {
      alert('Número de WhatsApp não informado para este cadastro.');
      return;
    }
    const greeting = `Olá, ${contact.apelido || contact.nome}! ✨\n\nQue alegria ter você com a gente na Patota Astral da Casa 6!\n\nSegue o seu link oficial e exclusivo para você acessar o nosso grupo VIP no WhatsApp:\n👉 ${groupInviteUrl}\n\nQualquer dúvida, conte sempre comigo! Um abraço com muito carinho da Bianca Tófoli 💛`;

    openDirectWhatsAppWindow(phoneWithCountry, greeting);

    // Marca automaticamente como Habilitado
    try {
      const updated: CRMContactDetail = {
        ...contact,
        patotaWhatsAppStatus: 'Habilitado'
      };
      await saveCRMContactDetail(updated);
      setContacts((prev) => prev.map((c) => (c.id === contact.id ? { ...c, patotaWhatsAppStatus: 'Habilitado' } : c)));
    } catch {
      // ignore
    }
  };

  // Exportação dinâmica de CSV conforme a aba ativa
  const handleExportCSV = () => {
    let headers: string[] = [];
    let rows: (string | number)[][] = [];

    if (activeSubTab === 'patota') {
      headers = [
        'Cadastro',
        'Nome',
        'Sobrenome',
        'Apelido',
        'Gênero',
        'WhatsApp',
        'E-mail',
        'Data de Nascimento',
        'Assinatura',
        'Vigência',
        'Plano',
        'Contagem',
        'Status',
        'Grupo'
      ];
      rows = sortedContacts.map((c) => {
        const sub = calculatePatotaSubscriptionState(c);
        const accessLabel =
          sub.groupAccessState === 'renovar'
            ? 'Renovar'
            : sub.groupAccessState === 'ingressar'
            ? 'Ingressar'
            : 'No Grupo';
        return [
          c.cadastro,
          c.nome,
          c.sobrenome,
          c.apelido,
          c.genero,
          c.whatsapp,
          c.email,
          c.dataNascimento,
          sub.statusLabel,
          sub.purchaseDateStr,
          sub.planLabel,
          sub.countdownText,
          sub.tenureTag?.label || '—',
          accessLabel
        ];
      });
    } else if (activeSubTab === 'bussola' || activeSubTab === 'mapas') {
      headers = [
        'Cadastro',
        'Nome',
        'Sobrenome',
        'Apelido',
        'Gênero',
        'Data de Nascimento',
        'Horário de Nascimento',
        'Cidade',
        'UF',
        'Sol',
        'Lua',
        'Ascendente',
        'Vênus',
        'Marte',
        'Quíron',
        'Júpiter',
        'Saturno',
        'Meio do Céu'
      ];
      rows = sortedContacts.map((c) => [
        c.cadastro,
        c.nome,
        c.sobrenome,
        c.apelido,
        c.genero,
        c.dataNascimento,
        c.horarioNascimento,
        c.cidade,
        c.uf,
        c.sol,
        c.lua,
        c.ascendente,
        c.venus,
        c.marte,
        c.quiron,
        c.jupiter,
        c.saturno,
        c.meioDoCeu
      ]);
    } else {
      // Aba Geral: Sol, Lua, Ascendente + Tags (Bússolas, Mapas e Produtos)
      headers = [
        'Cadastro',
        'Nome',
        'Sobrenome',
        'Apelido',
        'Gênero',
        'Idade',
        'WhatsApp',
        'E-mail',
        'Data Nascimento',
        'Horário Nascimento',
        'Cidade',
        'UF',
        'Sol',
        'Lua',
        'Ascendente',
        'Tags (Bússolas / Mapas / Produtos)'
      ];
      rows = sortedContacts.map((c) => [
        c.cadastro,
        c.nome,
        c.sobrenome,
        c.apelido,
        c.genero,
        c.idade ?? '',
        c.whatsapp,
        c.email,
        c.dataNascimento,
        c.horarioNascimento,
        c.cidade,
        c.uf,
        c.sol,
        c.lua,
        c.ascendente,
        (contactTagsMap.get(c.id) || []).map((t) => t.label).join(' | ')
      ]);
    }

    const csvContent = [
      headers.map((h) => `"${h}"`).join(';'),
      ...rows.map((row) => row.map((val) => `"${String(val || '').replace(/"/g, '""')}"`).join(';'))
    ].join('\r\n');

    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().split('T')[0];
    link.setAttribute('href', url);
    link.setAttribute('download', `casa6_crm_${activeSubTab}_${dateStamp}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setNotification({
      type: 'success',
      text: `Exportação da aba "${activeSubTab.toUpperCase()}" concluída! ${sortedContacts.length} contatos exportados para Excel.`
    });
  };

  const handleOpenWhatsApp = (whatsapp: string, apelidoOrNome: string, customGreeting?: string) => {
    const phoneWithCountry = resolveNormalizedWhatsAppPhone([whatsapp]);
    if (!phoneWithCountry) {
      alert('Número de WhatsApp não informado para este cadastro.');
      return;
    }
    const greeting =
      customGreeting ||
      `Olá, ${apelidoOrNome || 'querida(o)'}! ✨ Aqui é a Bianca Tófoli da Casa 6. Tudo bem com você?`;
    openDirectWhatsAppWindow(phoneWithCountry, greeting);
  };

  const handleOpenNewModal = () => {
    setEditingContact({
      id: '',
      cadastro: new Date().toLocaleDateString('pt-BR'),
      nome: '',
      sobrenome: '',
      fullName: '',
      apelido: '',
      genero: 'Feminino',
      ddd: '',
      telefone: '',
      whatsapp: '',
      email: '',
      dataNascimento: '',
      horarioNascimento: '',
      cidade: '',
      uf: 'SP',
      sol: '',
      lua: '',
      ascendente: '',
      venus: '',
      marte: '',
      quiron: '',
      jupiter: '',
      saturno: '',
      meioDoCeu: '',
      patotaStatus: activeSubTab === 'patota' ? 'Ativo' : 'Não Assinante',
      patotaAssinatura: '—',
      patotaWhatsAppStatus: 'Pendente',
      clienteDesde: new Date().toLocaleDateString('pt-BR'),
      ultimaEntrega: new Date().toLocaleDateString('pt-BR'),
      notes: ''
    });
    setIsModalOpen(true);
  };

  const handleEditContact = (contact: CRMContactDetail) => {
    setEditingContact({ ...contact });
    setIsModalOpen(true);
  };

  const handleModalBirthChange = (dataNasc: string, horaNasc: string) => {
    if (!editingContact) return;
    const astro = calculateAstroProfile(dataNasc, horaNasc, editingContact.cidade || 'São Paulo', editingContact.uf || 'SP');
    setEditingContact({
      ...editingContact,
      dataNascimento: dataNasc,
      horarioNascimento: horaNasc,
      idade: astro.idade,
      mesNascimento: astro.mesNascimento,
      mesNumero: astro.mesNumero,
      sol: astro.sol || editingContact.sol || '',
      ascendente: astro.ascendente || editingContact.ascendente || '',
      lua: astro.lua || editingContact.lua || '',
      venus: astro.venus || editingContact.venus || '',
      marte: astro.marte || editingContact.marte || '',
      quiron: astro.quiron || editingContact.quiron || '',
      jupiter: astro.jupiter || editingContact.jupiter || '',
      saturno: astro.saturno || editingContact.saturno || '',
      meioDoCeu: astro.meioDoCeu || editingContact.meioDoCeu || ''
    });
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingContact) return;

    try {
      const saved = await saveCRMContactDetail(editingContact);
      setNotification({
        type: 'success',
        text: `Cadastro de "${saved.fullName}" gravado com sucesso no CRM da Casa 6!`
      });
      setIsModalOpen(false);
      setEditingContact(null);
      await loadContacts();
      if (selectedContact && selectedContact.id === saved.id) {
        setSelectedContact(saved);
      }
    } catch (err: any) {
      setNotification({ type: 'error', text: err?.message || 'Erro ao gravar contato no banco.' });
    }
  };

  const handleDeleteContact = (id: string, name: string) => {
    // Regra de segurança: exclusão definitiva permitida APENAS na guia principal CRM Geral
    if (activeSubTab !== 'geral' || patotaOnly) return;
    setDeleteConfirmTarget({ id, name });
  };

  const handleConfirmDeleteContact = async () => {
    if (!deleteConfirmTarget || activeSubTab !== 'geral' || patotaOnly) return;
    setIsDeletingContact(true);
    try {
      await deleteCRMContactDetail(deleteConfirmTarget.id);
      setNotification({
        type: 'success',
        text: `Contato "${deleteConfirmTarget.name}" excluído do CRM (uma cópia foi arquivada em "Recuperar Excluídos").`
      });
      if (selectedContact && selectedContact.id === deleteConfirmTarget.id) {
        setSelectedContact(null);
      }
      setDeleteConfirmTarget(null);
      await loadContacts();
    } catch {
      setNotification({ type: 'error', text: 'Erro ao remover contato.' });
    } finally {
      setIsDeletingContact(false);
    }
  };

  // Mapa Natal Completo calculado para o Modal de Visualização da Mandala
  const activeMandalaChartData: NatalChartData | null = useMemo(() => {
    if (!mandalaContact || !mandalaContact.dataNascimento) return null;
    return calculateFullNatalChart(
      mandalaContact.fullName,
      mandalaContact.dataNascimento,
      mandalaContact.horarioNascimento || '12:00',
      mandalaContact.cidade || 'São Paulo',
      mandalaContact.uf || 'SP'
    );
  }, [mandalaContact]);

  return (
    <div className="space-y-6 animate-fadeIn text-[#22205A] relative">
      {/* Cabeçalho do Módulo */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-[#E5E0D8] pb-4">
        <div>
          <div className="flex items-center gap-2 text-[#D99426] text-xs font-bold uppercase tracking-widest">
            <Users className="h-4 w-4" />
            <span>{patotaOnly ? 'Patota Astral • Gestão de Membros & Compras' : 'Operações • CRM Geral'}</span>
          </div>
          <h2 className="text-2xl font-heading font-black text-[#22205A] mt-1">
            {activeSubTab === 'geral' && `Planilha Geral (${filteredContacts.length} de ${contacts.length})`}
            {activeSubTab === 'patota' && 'Assinantes da Patota'}
            {activeSubTab === 'bussola' && `Bússola Astral (${filteredContacts.length} membros elegíveis)`}
            {activeSubTab === 'mapas' && `Mapa Natal (${filteredContacts.length} mapas)`}
          </h2>
          <p className="text-xs sm:text-sm text-[#68638C]">
            {activeSubTab === 'geral' && (
              <>Visualização limpa com coluna inicial <strong>Cadastro</strong>, <strong>Sol ☉, Lua ☽, Ascendente</strong> e controle rápido de <strong>Tags</strong>.</>
            )}
            {activeSubTab === 'patota' && (
              <>Gestão simplificada da Patota: <strong>Assinatura</strong>, <strong>Vigência</strong>, <strong>Tempo</strong> corrido, <strong>Status</strong>, <strong>Grupo</strong> e <strong>Tag</strong>.</>
            )}
            {activeSubTab === 'bussola' && (
              <>Membros ativos da Patota com mais de <strong>1 ano de jornada</strong> e dados de nascimento completos (data, horário, cidade e UF).</>
            )}
            {activeSubTab === 'mapas' && (
              <>Todos os cadastros com Mapa Natal calculado pelo motor autônomo <strong>Astro.com</strong> com visualizador de Mandala.</>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Recuperar Contatos Excluídos (CRM Geral) */}
          {!patotaOnly && (
            <button
              onClick={handleOpenRecoveryModal}
              title="Verificar e restaurar contatos excluídos do CRM"
              className={`py-2.5 px-4 rounded-xl border font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-xs transition-all cursor-pointer ${
                recoverableContacts.length > 0
                  ? 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900'
                  : 'bg-white hover:bg-[#FAF8F5] border-[#DCD6CC] text-[#554F70]'
              }`}
            >
              <RotateCcw className="h-4 w-4 text-[#D99426]" />
              <span>
                Recuperar Excluídos
                {recoverableContacts.length > 0 ? ` (${recoverableContacts.length})` : ''}
              </span>
            </button>
          )}

          {/* Sincronização em Massa com Firestore (Oculto para acesso restrito Patota) */}
          {!patotaOnly && (
            <button
              onClick={handleSyncFirestore}
              disabled={isSyncing}
              title="Sincronizar todos os contatos com a coleção 'crm_contatos' no Firestore"
              className="py-2.5 px-4 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-[#22205A] font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-xs transition-all cursor-pointer disabled:opacity-50"
            >
              <CloudUpload className={`h-4 w-4 text-[#7C3AED] ${isSyncing ? 'animate-bounce' : ''}`} />
              <span>
                {isSyncing
                  ? syncProgress
                    ? `Sincronizando ${syncProgress.current}/${syncProgress.total}...`
                    : 'Sincronizando...'
                  : `Sincronizar Firestore (${contacts.length})`}
              </span>
            </button>
          )}

          <button
            onClick={handleExportCSV}
            title={`Exportar dados da aba ${activeSubTab.toUpperCase()} para Excel (.csv com UTF-8)`}
            className="py-2.5 px-4 rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#DCD6CC] text-[#22205A] font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-xs transition-all cursor-pointer"
          >
            <Download className="h-4 w-4 text-emerald-600" />
            <span>Exportar Excel ({activeSubTab.toUpperCase()})</span>
          </button>

          <button
            onClick={handleOpenNewModal}
            className="py-2.5 px-4 rounded-xl bg-[#22205A] hover:bg-[#1B1948] text-[#F0B55E] font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-xs transition-all cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Novo Cadastro</span>
          </button>
        </div>
      </div>

      {notification && (
        <div
          className={`p-4 rounded-xl flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold transition-all ${
            notification.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {notification.type === 'success' ? (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="h-5 w-5 shrink-0 text-red-600" />
            )}
            <span>{notification.text}</span>
          </div>
          <button onClick={() => setNotification(null)} className="text-[#68638C] hover:text-[#22205A]">
            ✕
          </button>
        </div>
      )}

      {/* NAVEGAÇÃO DAS SUB-ABAS */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 bg-[#FAF8F5] p-2 rounded-2xl border border-[#E5E0D8]">
        <div className="flex flex-wrap items-center gap-2">
          {/* Sub-Aba 1: Geral (Oculta para acesso exclusivo Patota) */}
          {!patotaOnly && (
            <button
              onClick={() => setActiveSubTab('geral')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-heading font-bold text-xs transition-all cursor-pointer ${
                activeSubTab === 'geral'
                  ? 'bg-[#22205A] text-[#FAF8F5] shadow-sm'
                  : 'bg-white text-[#554F70] hover:bg-[#F3EFEA] border border-[#E5E0D8]'
              }`}
            >
              <Users className="h-4 w-4" />
              <span>Geral</span>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                  activeSubTab === 'geral' ? 'bg-[#F0B55E] text-[#22205A]' : 'bg-[#EFECE6] text-[#68638C]'
                }`}
              >
                {contacts.length}
              </span>
            </button>
          )}

          {/* Sub-Aba 2: Patota (Cadastrados & Contatos) */}
          <button
            onClick={() => setActiveSubTab('patota')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-heading font-bold text-xs transition-all cursor-pointer ${
              activeSubTab === 'patota'
                ? 'bg-[#D99426] text-white shadow-sm'
                : 'bg-white text-[#554F70] hover:bg-[#F3EFEA] border border-[#E5E0D8]'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span>{patotaOnly ? 'Cadastrados & Contatos (Patota)' : 'Patota'}</span>
            <span
              title={`${metrics.patotaTotal} cadastrados na Patota · ${metrics.patotaNoGrupo} no grupo`}
              className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                activeSubTab === 'patota' ? 'bg-[#22205A] text-[#FAF8F5]' : 'bg-[#EFECE6] text-[#68638C]'
              }`}
            >
              {metrics.patotaTotal}/{metrics.patotaNoGrupo}
            </span>
            {metrics.patotaPendentesLink > 0 && (
              <span className="flex items-center gap-0.5 text-[10px] bg-emerald-600 text-white font-bold px-1.5 py-0.5 rounded-full">
                Link: {metrics.patotaPendentesLink}
              </span>
            )}
          </button>

          {/* Sub-Aba 3: Bússola (Oculta para acesso exclusivo Patota) */}
          {!patotaOnly && (
            <button
              onClick={() => setActiveSubTab('bussola')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-heading font-bold text-xs transition-all cursor-pointer ${
                activeSubTab === 'bussola'
                  ? 'bg-[#4B3B82] text-[#FAF8F5] shadow-sm'
                  : 'bg-white text-[#554F70] hover:bg-[#F3EFEA] border border-[#E5E0D8]'
              }`}
            >
              <Compass className="h-4 w-4" />
              <span>Bússola</span>
              <span
                title={`${metrics.bussolaCanalTotal} entraram pelo canal Bússola · ${metrics.bussolaElegiveis} ativos recebendo Bússola`}
                className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                  activeSubTab === 'bussola' ? 'bg-[#D99426] text-white' : 'bg-[#EFECE6] text-[#68638C]'
                }`}
              >
                {metrics.bussolaCanalTotal}/{metrics.bussolaElegiveis}
              </span>
            </button>
          )}

          {/* Sub-Aba 4: Mapa Natal (Oculta para acesso exclusivo Patota) */}
          {!patotaOnly && (
            <button
              onClick={() => setActiveSubTab('mapas')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-heading font-bold text-xs transition-all cursor-pointer ${
                activeSubTab === 'mapas'
                  ? 'bg-[#1E1B4B] text-[#F0B55E] shadow-sm'
                  : 'bg-white text-[#554F70] hover:bg-[#F3EFEA] border border-[#E5E0D8]'
              }`}
            >
              <Eye className="h-4 w-4 text-[#F0B55E]" />
              <span>Mapa Natal</span>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                  activeSubTab === 'mapas' ? 'bg-[#F0B55E] text-[#1E1B4B]' : 'bg-[#EFECE6] text-[#68638C]'
                }`}
              >
                {metrics.comMapaCalculado}
              </span>
            </button>
          )}

          {/* Sub-Aba 5: Aniversariantes do Mês */}
          {!patotaOnly && (
            <button
              onClick={() => setActiveSubTab('aniversariantes')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-heading font-bold text-xs transition-all cursor-pointer ${
                activeSubTab === 'aniversariantes'
                  ? 'bg-[#D99426] text-white shadow-sm'
                  : 'bg-white text-[#554F70] hover:bg-[#F3EFEA] border border-[#E5E0D8]'
              }`}
            >
              <Cake className={`h-4 w-4 ${activeSubTab === 'aniversariantes' ? 'text-white' : 'text-[#D99426]'}`} />
              <span>Aniversariantes</span>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                  activeSubTab === 'aniversariantes' ? 'bg-[#22205A] text-[#F0B55E]' : 'bg-[#EFECE6] text-[#68638C]'
                }`}
              >
                {currentMonthBirthdaysCount}
              </span>
            </button>
          )}
        </div>

        {/* Informação contextual */}
        <div className="text-[11px] text-[#68638C] px-2">
          {activeSubTab === 'geral' && (
            <span>Base de todos os clientes com visualização limpa de Sol, Lua e Ascendente.</span>
          )}
          {activeSubTab === 'patota' && (
            <span className="font-semibold text-[#22205A]">
              Compras no site ativam o cliente aqui. Controle vigência, contagem e acesso ao grupo VIP!
            </span>
          )}
          {activeSubTab === 'bussola' && (
            <span>Membros da Patota há mais de 1 ano com nascimento, horário e cidade preenchidos.</span>
          )}
          {activeSubTab === 'mapas' && (
            <span>Motor nativo Astro.com: clique na ação para abrir a Mandala Astrológica oficial.</span>
          )}
          {activeSubTab === 'aniversariantes' && (
            <span>Aniversariantes do mês regente (ou qualquer mês) com envio manual de WhatsApp e modelos salvos.</span>
          )}
        </div>
      </div>

      {activeSubTab === 'aniversariantes' ? (
        <CRMBirthdaysTab
          contacts={contacts}
          onOpenNatalMapForContact={onOpenNatalMapForContact}
          onContactUpdated={(updated) => {
            setContacts((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
          }}
        />
      ) : (
      <>

      {/* Cards de Métricas em Destaque */}
      {patotaOnly ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#68638C] uppercase tracking-wider">Total Patota</span>
              <div className="p-2 rounded-xl bg-[#FAF8F5] text-[#22205A]">
                <Users className="h-4 w-4" />
              </div>
            </div>
            <div className="text-2xl font-heading font-black text-[#22205A] mt-2">
              {metrics.patotaTotal.toLocaleString('pt-BR')}
            </div>
            <div className="text-[11px] text-[#8C87A3] mt-1">Cadastrados no grupo VIP</div>
          </div>

          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#68638C] uppercase tracking-wider">Patota Ativos</span>
              <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                <Sparkles className="h-4 w-4" />
              </div>
            </div>
            <div className="text-2xl font-heading font-black text-emerald-600 mt-2">
              {metrics.patotaAtivos.toLocaleString('pt-BR')}
            </div>
            <div className="text-[11px] text-[#8C87A3] mt-1">
              {metrics.patotaInativos} inativos
            </div>
          </div>

          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#68638C] uppercase tracking-wider">Link WhatsApp</span>
              <div className="p-2 rounded-xl bg-amber-50 text-[#D99426]">
                <Send className="h-4 w-4 text-[#D99426]" />
              </div>
            </div>
            <div className="text-2xl font-heading font-black text-[#D99426] mt-2">
              {metrics.patotaPendentesLink.toLocaleString('pt-BR')}
            </div>
            <div className="text-[11px] text-[#8C87A3] mt-1">Pendentes de envio do link VIP</div>
          </div>

          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#68638C] uppercase tracking-wider">Compras Site</span>
              <div className="p-2 rounded-xl bg-purple-50 text-[#7C3AED]">
                <ShoppingBag className="h-4 w-4 text-[#7C3AED]" />
              </div>
            </div>
            <div className="text-2xl font-heading font-black text-[#7C3AED] mt-2">
              {patotaOrders.length.toLocaleString('pt-BR')}
            </div>
            <div className="text-[11px] text-[#8C87A3] mt-1">Pedidos da Patota registrados</div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#68638C] uppercase tracking-wider">Total Geral</span>
              <div className="p-2 rounded-xl bg-[#FAF8F5] text-[#22205A]">
                <Users className="h-4 w-4" />
              </div>
            </div>
            <div className="text-2xl font-heading font-black text-[#22205A] mt-2">
              {metrics.total.toLocaleString('pt-BR')}
            </div>
            <div className="text-[11px] text-[#8C87A3] mt-1">100% ativos no banco CRM</div>
          </div>

          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#68638C] uppercase tracking-wider">Patota Ativos</span>
              <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                <Sparkles className="h-4 w-4" />
              </div>
            </div>
            <div className="text-2xl font-heading font-black text-emerald-600 mt-2">
              {metrics.patotaAtivos.toLocaleString('pt-BR')}
            </div>
            <div className="text-[11px] text-[#8C87A3] mt-1">
              <span>{metrics.patotaNoGrupo} no grupo</span>
              {metrics.patotaPendentesLink > 0 && (
                <span className="text-amber-700 font-bold"> · {metrics.patotaPendentesLink} pendentes</span>
              )}
            </div>
          </div>

          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#68638C] uppercase tracking-wider">Bússola</span>
              <div className="p-2 rounded-xl bg-purple-50 text-[#7C3AED]">
                <Compass className="h-4 w-4 text-[#7C3AED]" />
              </div>
            </div>
            <div className="text-2xl font-heading font-black text-[#7C3AED] mt-2">
              {metrics.bussolaElegiveis.toLocaleString('pt-BR')}
            </div>
            <div className="text-[10px] text-[#8C87A3] mt-1 truncate" title={`Pessoal: ${metrics.bussolaPessoalCount} | Amorosa: ${metrics.bussolaAmorosaCount} | Profissional: ${metrics.bussolaProfissionalCount} | Reconexão: ${metrics.bussolaReconexaoCount}`}>
              Pessoal: <strong>{metrics.bussolaPessoalCount}</strong>
              {metrics.bussolaAmorosaCount > 0 ? ` · Amor: ${metrics.bussolaAmorosaCount}` : ''}
              {metrics.bussolaProfissionalCount > 0 ? ` · Prof: ${metrics.bussolaProfissionalCount}` : ''}
              {metrics.bussolaReconexaoCount > 0 ? ` · Recon: ${metrics.bussolaReconexaoCount}` : ''}
            </div>
          </div>

          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#68638C] uppercase tracking-wider">Mapas Gerados</span>
              <div className="p-2 rounded-xl bg-amber-50 text-[#D99426]">
                <Eye className="h-4 w-4 text-[#D99426]" />
              </div>
            </div>
            <div className="text-2xl font-heading font-black text-[#D99426] mt-2">
              {metrics.comMapaCalculado.toLocaleString('pt-BR')}
            </div>
            <div className="text-[11px] text-[#8C87A3] mt-1">Motor Astro.com (Swiss Ephemeris)</div>
          </div>
        </div>
      )}

      {/* Barra de Filtros Avançados */}
      <div className="bg-white border border-[#E5E0D8] rounded-2xl p-4 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[260px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#68638C]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por nome, sobrenome, apelido, whatsapp, e-mail, cidade ou signo..."
              className="w-full pl-9 pr-4 py-2 bg-[#FAF8F5] border border-[#DCD6CC] focus:border-[#F0B55E] rounded-xl text-[#22205A] text-xs placeholder:text-[#8C87A3] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {/* Gênero */}
            <div className="flex items-center gap-1.5">
              <span className="text-[#68638C] font-semibold text-[11px]">Gênero:</span>
              <select
                value={genderFilter}
                onChange={(e) => setGenderFilter(e.target.value as any)}
                className="bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg px-2.5 py-1.5 text-[#22205A] text-xs focus:outline-none"
              >
                <option value="all">Todos</option>
                <option value="Feminino">Feminino</option>
                <option value="Masculino">Masculino</option>
              </select>
            </div>

            {/* Filtros da Aba Patota */}
            {activeSubTab === 'patota' && (
              <>
                <div className="flex items-center gap-1.5">
                  <span className="text-[#68638C] font-semibold text-[11px]">Assinatura:</span>
                  <select
                    value={patotaFilter}
                    onChange={(e) => setPatotaFilter(e.target.value)}
                    className="bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg px-2.5 py-1.5 text-[#22205A] text-xs focus:outline-none"
                  >
                    <option value="all">Todas</option>
                    <option value="comprado">WixPay / Ativa</option>
                    <option value="a_vencer">A Vencer (≤ 15 dias)</option>
                    <option value="vencido">Vencida</option>
                    <option value="cancelado">Cancelada</option>
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[#D99426] font-bold text-[11px]">Status:</span>
                  <select
                    value={patotaMilestoneFilter}
                    onChange={(e) => setPatotaMilestoneFilter(e.target.value)}
                    className="bg-[#FAF6EE] border border-[#E2D8C7] rounded-lg px-2.5 py-1.5 text-[#22205A] text-xs font-semibold focus:outline-none"
                  >
                    <option value="all">Todos os Membros</option>
                    <option value="com_marcos">Com Tag (1m+)</option>
                    <option value="1_month">🎉 1 Mês</option>
                    <option value="3_months">⭐ 3 Meses</option>
                    <option value="6_months">🌟 6 Meses</option>
                    <option value="12_months">👑 12 Meses+</option>
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-emerald-700 font-bold text-[11px]">Grupo:</span>
                  <select
                    value={patotaWhatsAppFilter}
                    onChange={(e) => setPatotaWhatsAppFilter(e.target.value)}
                    className="bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 text-emerald-900 text-xs font-semibold focus:outline-none"
                  >
                    <option value="all">Todos</option>
                    <option value="ingressar">Ingressar</option>
                    <option value="no_grupo">No Grupo</option>
                    <option value="renovar">Renovar</option>
                  </select>
                </div>
              </>
            )}

            {/* Filtro por Mês de Nascimento */}
            <div className="flex items-center gap-1.5">
              <span className="text-[#68638C] font-semibold text-[11px]">Mês Nasc.:</span>
              <select
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg px-2.5 py-1.5 text-[#22205A] text-xs focus:outline-none"
              >
                <option value="all">Todos os Meses</option>
                {MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={String(idx + 1)}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            {/* Signo Solar */}
            <div className="flex items-center gap-1.5">
              <span className="text-[#68638C] font-semibold text-[11px]">Signo Solar:</span>
              <select
                value={sunSignFilter}
                onChange={(e) => setSunSignFilter(e.target.value)}
                className="bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg px-2.5 py-1.5 text-[#22205A] text-xs focus:outline-none"
              >
                <option value="all">Todos os Signos</option>
                {ASTRO_SIGNS.map((sign) => (
                  <option key={sign} value={sign}>
                    {SIGN_SYMBOLS[sign]} {sign}
                  </option>
                ))}
              </select>
            </div>

            {/* UF */}
            <div className="flex items-center gap-1.5">
              <span className="text-[#68638C] font-semibold text-[11px]">UF:</span>
              <select
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value)}
                className="bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg px-2.5 py-1.5 text-[#22205A] text-xs focus:outline-none"
              >
                <option value="all">Todas</option>
                {uniqueStates.map((uf) => (
                  <option key={uf} value={uf}>
                    {uf}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Barra de Filtro por Tags (Bússolas Geradas, Mapas Natais e Produtos Contratados) — CRM Geral */}
        {activeSubTab === 'geral' && (
          <div className="pt-3 border-t border-[#EFECE6] flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-[#22205A] font-bold text-[11px] uppercase tracking-wider">
                <Tag className="h-3.5 w-3.5 text-[#D99426]" />
                <span>Filtrar por Tags:</span>
              </div>

              <select
                value=""
                onChange={(e) => {
                  const val = e.target.value;
                  if (val && !selectedTagFilters.includes(val)) {
                    setSelectedTagFilters((prev) => [...prev, val]);
                  }
                }}
                className="bg-[#FAF8F5] border border-[#DCD6CC] focus:border-[#D99426] rounded-lg px-3 py-1.5 text-[#22205A] text-xs font-medium focus:outline-none min-w-[230px]"
              >
                <option value="">
                  {availableTags.length > 0
                    ? `+ Adicionar tag ao filtro (${availableTags.length} disponíveis)`
                    : 'Nenhuma tag registrada ainda'}
                </option>
                {availableTags.some((t) => t.category === 'bussola') && (
                  <optgroup label="Bússolas Geradas">
                    {availableTags
                      .filter((t) => t.category === 'bussola' && !selectedTagFilters.includes(t.label))
                      .map((t) => (
                        <option key={`opt-b-${t.label}`} value={t.label}>
                          {t.label} ({t.count})
                        </option>
                      ))}
                  </optgroup>
                )}
                {availableTags.some((t) => t.category === 'mapa') && (
                  <optgroup label="Mapas Natais">
                    {availableTags
                      .filter((t) => t.category === 'mapa' && !selectedTagFilters.includes(t.label))
                      .map((t) => (
                        <option key={`opt-m-${t.label}`} value={t.label}>
                          {t.label} ({t.count})
                        </option>
                      ))}
                  </optgroup>
                )}
                {availableTags.some((t) => t.category === 'produto') && (
                  <optgroup label="Produtos Contratados">
                    {availableTags
                      .filter((t) => t.category === 'produto' && !selectedTagFilters.includes(t.label))
                      .map((t) => (
                        <option key={`opt-p-${t.label}`} value={t.label}>
                          {t.label} ({t.count})
                        </option>
                      ))}
                  </optgroup>
                )}
                {availableTags.some((t) => t.category === 'manual') && (
                  <optgroup label="Outras Tags">
                    {availableTags
                      .filter((t) => t.category === 'manual' && !selectedTagFilters.includes(t.label))
                      .map((t) => (
                        <option key={`opt-u-${t.label}`} value={t.label}>
                          {t.label} ({t.count})
                        </option>
                      ))}
                  </optgroup>
                )}
              </select>

              {selectedTagFilters.length > 1 && (
                <div className="inline-flex items-center rounded-lg border border-[#DCD6CC] bg-[#FAF8F5] p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setTagFilterMode('all')}
                    className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                      tagFilterMode === 'all' ? 'bg-[#22205A] text-[#F0B55E]' : 'text-[#68638C] hover:text-[#22205A]'
                    }`}
                    title="Mostrar apenas pessoas que possuem TODAS as tags selecionadas"
                  >
                    Todas (E)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTagFilterMode('any')}
                    className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                      tagFilterMode === 'any' ? 'bg-[#22205A] text-[#F0B55E]' : 'text-[#68638C] hover:text-[#22205A]'
                    }`}
                    title="Mostrar pessoas que possuem QUALQUER uma das tags selecionadas"
                  >
                    Qualquer (OU)
                  </button>
                </div>
              )}

              {selectedTagFilters.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedTagFilters([])}
                  className="text-[11px] font-bold text-rose-700 hover:text-rose-900 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                >
                  Limpar tags ({selectedTagFilters.length})
                </button>
              )}

              <span className="text-[11px] text-[#8C87A3] ml-auto">
                Dica: clique em qualquer tag na planilha para filtrar na hora.
              </span>
            </div>

            {selectedTagFilters.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {selectedTagFilters.map((tagLabel) => (
                  <span
                    key={`active-tag-${tagLabel}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#22205A] text-[#FAF8F5] text-[11px] font-bold shadow-xs"
                  >
                    <Tag className="h-3 w-3 text-[#F0B55E]" />
                    <span>{tagLabel}</span>
                    <button
                      type="button"
                      onClick={() => handleToggleTagFilter(tagLabel)}
                      title={`Remover filtro "${tagLabel}"`}
                      className="text-[#F0B55E] hover:text-white cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* PLANILHA EXCEL ADAPTATIVA CONFORME A SUB-ABA ATIVA */}
      <div className="bg-white border border-[#E5E0D8] rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto max-h-[700px] relative scrollbar-thin">
          <table className="w-full text-left text-[11px] text-[#554F70] border-collapse">
            {/* Header Sticky */}
            <thead className="bg-[#FAF8F5] text-[#22205A] font-bold uppercase tracking-wider text-[10px] sticky top-0 z-20 shadow-xs border-b border-[#DCD6CC]">
              <tr>
                {/* 1. COLUNA INICIAL: CADASTRO (rola normalmente para travar no Nome) */}
                <th
                  onClick={() => toggleSort('cadastro')}
                  className="py-2.5 px-2 border-r border-[#EAE5DC] cursor-pointer bg-[#F5F0E6] hover:bg-[#EFE7D8] transition-colors whitespace-nowrap min-w-[92px]"
                >
                  <div className="flex items-center justify-between gap-1 text-[#22205A]">
                    <span className="font-heading font-black">Cadastro</span>
                    {sortColumn === 'cadastro' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                  </div>
                </th>

                {/* 2. Nome (TRAVADA na esquerda ao arrastar para o lado) */}
                <th
                  onClick={() => toggleSort('nome')}
                  className="py-2.5 px-2 border-r border-[#DCD6CC] cursor-pointer bg-[#FAF6EE] hover:bg-[#EFE7D8] transition-colors whitespace-nowrap min-w-[95px] sticky left-0 z-30 shadow-[2px_0_6px_-2px_rgba(34,32,90,0.12)]"
                >
                  <div className="flex items-center justify-between gap-1 text-[#22205A]">
                    <span className="font-heading font-black">Nome</span>
                    {sortColumn === 'nome' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                  </div>
                </th>

                {/* 3. Sobrenome */}
                <th
                  onClick={() => toggleSort('sobrenome')}
                  className="py-2.5 px-2 border-r border-[#EAE5DC] cursor-pointer hover:bg-[#F3EFEA] transition-colors whitespace-nowrap min-w-[95px]"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span>Sobrenome</span>
                    {sortColumn === 'sobrenome' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                  </div>
                </th>

                {/* 4. Apelido */}
                <th
                  onClick={() => toggleSort('apelido')}
                  className="py-2.5 px-2 border-r border-[#EAE5DC] cursor-pointer hover:bg-[#F3EFEA] transition-colors whitespace-nowrap min-w-[75px]"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span>Apelido</span>
                    {sortColumn === 'apelido' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                  </div>
                </th>

                {/* 5. Gênero */}
                <th
                  onClick={() => toggleSort('genero')}
                  className="py-2.5 px-2 border-r border-[#EAE5DC] cursor-pointer hover:bg-[#F3EFEA] transition-colors whitespace-nowrap min-w-[68px]"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span>Gênero</span>
                    {sortColumn === 'genero' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                  </div>
                </th>

                {/* ============================================================ */}
                {/* COLUNAS DA ABA 1: GERAL (APENAS SOL, LUA E ASCENDENTE)       */}
                {/* ============================================================ */}
                {activeSubTab === 'geral' && (
                  <>
                    <th
                      onClick={() => toggleSort('idade')}
                      className="py-2.5 px-1.5 border-r border-[#EAE5DC] cursor-pointer hover:bg-[#F3EFEA] transition-colors whitespace-nowrap min-w-[54px] text-center"
                    >
                      <div className="flex items-center justify-center gap-0.5">
                        <span>Idade</span>
                        {sortColumn === 'idade' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                      </div>
                    </th>

                    <th
                      onClick={() => toggleSort('whatsapp')}
                      className="py-2.5 px-2 border-r border-[#EAE5DC] cursor-pointer hover:bg-[#F3EFEA] transition-colors whitespace-nowrap min-w-[125px]"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span>WhatsApp</span>
                        {sortColumn === 'whatsapp' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                      </div>
                    </th>

                    <th
                      onClick={() => toggleSort('email')}
                      className="py-2.5 px-2 border-r border-[#EAE5DC] cursor-pointer hover:bg-[#F3EFEA] transition-colors whitespace-nowrap min-w-[130px]"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span>E-mail</span>
                        {sortColumn === 'email' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                      </div>
                    </th>

                    <th
                      onClick={() => toggleSort('dataNascimento')}
                      className="py-2.5 px-2 border-r border-[#EAE5DC] cursor-pointer hover:bg-[#F3EFEA] transition-colors whitespace-nowrap min-w-[82px]"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span>Nasc.</span>
                        {sortColumn === 'dataNascimento' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                      </div>
                    </th>

                    <th
                      onClick={() => toggleSort('horarioNascimento')}
                      className="py-2.5 px-1.5 border-r border-[#EAE5DC] cursor-pointer hover:bg-[#F3EFEA] transition-colors whitespace-nowrap min-w-[54px] text-center"
                    >
                      <div className="flex items-center justify-center gap-0.5">
                        <span>Hora</span>
                        {sortColumn === 'horarioNascimento' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                      </div>
                    </th>

                    <th
                      onClick={() => toggleSort('cidade')}
                      className="py-2.5 px-2 border-r border-[#EAE5DC] cursor-pointer hover:bg-[#F3EFEA] transition-colors whitespace-nowrap min-w-[90px]"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span>Cidade</span>
                        {sortColumn === 'cidade' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                      </div>
                    </th>

                    <th
                      onClick={() => toggleSort('uf')}
                      className="py-2.5 px-1.5 border-r border-[#EAE5DC] cursor-pointer hover:bg-[#F3EFEA] transition-colors whitespace-nowrap min-w-[40px] text-center"
                    >
                      <div className="flex items-center justify-center gap-0.5">
                        <span>UF</span>
                        {sortColumn === 'uf' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                      </div>
                    </th>

                    {/* Na Geral: apenas Sol, Lua e Ascendente (compacto) */}
                    <th onClick={() => toggleSort('sol')} className="py-2.5 px-2 border-r border-[#EAE5DC] cursor-pointer hover:bg-[#F3EFEA] whitespace-nowrap min-w-[85px]">
                      <div className="flex items-center justify-between gap-1">
                        <span>Sol ☉</span>
                        {sortColumn === 'sol' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                      </div>
                    </th>

                    <th onClick={() => toggleSort('lua')} className="py-2.5 px-2 border-r border-[#EAE5DC] cursor-pointer hover:bg-[#F3EFEA] whitespace-nowrap min-w-[85px]">
                      <div className="flex items-center justify-between gap-1">
                        <span>Lua ☽</span>
                        {sortColumn === 'lua' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                      </div>
                    </th>

                    <th onClick={() => toggleSort('ascendente')} className="py-2.5 px-2 border-r border-[#EAE5DC] cursor-pointer hover:bg-[#F3EFEA] whitespace-nowrap min-w-[92px]">
                      <div className="flex items-center justify-between gap-1">
                        <span>ASC</span>
                        {sortColumn === 'ascendente' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                      </div>
                    </th>

                    <th
                      onClick={() => toggleSort('pgto')}
                      className="py-2.5 px-2 border-r border-[#EAE5DC] bg-[#FDFBF7] cursor-pointer hover:bg-[#F3EFEA] whitespace-nowrap min-w-[82px] text-center"
                    >
                      <div className="flex items-center justify-center gap-1 text-[#22205A]">
                        <span>PGTO</span>
                        {sortColumn === 'pgto' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                      </div>
                    </th>

                    <th
                      onClick={() => toggleSort('produtos')}
                      className="py-2.5 px-2 border-r border-[#EAE5DC] bg-[#FAF6EE] cursor-pointer hover:bg-[#F3EFEA] whitespace-nowrap min-w-[130px]"
                    >
                      <div className="flex items-center justify-between gap-1 text-[#22205A]">
                        <div className="flex items-center gap-1">
                          <Tag className="h-3 w-3 text-[#D99426]" />
                          <span>Tag</span>
                        </div>
                        {sortColumn === 'produtos' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                      </div>
                    </th>

                    {!patotaOnly && (
                      <th
                        onClick={() => toggleSort('tag')}
                        className="py-2.5 px-2 border-r border-[#EAE5DC] bg-[#F7F4EE] cursor-pointer hover:bg-[#EFECE6] whitespace-nowrap min-w-[140px]"
                      >
                        <div className="flex items-center justify-between gap-1 text-[#22205A]">
                          <div className="flex items-center gap-1">
                            <Sparkles className="h-3 w-3 text-[#D99426]" />
                            <span>Lista</span>
                          </div>
                          {sortColumn === 'tag' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                        </div>
                      </th>
                    )}
                  </>
                )}

                {/* ============================================================ */}
                {/* COLUNAS DA ABA 2: PATOTA (COMPACTAS)                         */}
                {/* ============================================================ */}
                {activeSubTab === 'patota' && (
                  <>
                    <th
                      onClick={() => toggleSort('whatsapp')}
                      className="py-2.5 px-2 border-r border-[#EAE5DC] cursor-pointer hover:bg-[#F3EFEA] whitespace-nowrap min-w-[115px]"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span>WhatsApp</span>
                        {sortColumn === 'whatsapp' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                      </div>
                    </th>

                    <th
                      onClick={() => toggleSort('email')}
                      className="py-2.5 px-2 border-r border-[#EAE5DC] cursor-pointer hover:bg-[#F3EFEA] whitespace-nowrap min-w-[130px]"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span>E-mail</span>
                        {sortColumn === 'email' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                      </div>
                    </th>

                    <th
                      onClick={() => toggleSort('dataNascimento')}
                      className="py-2.5 px-2 border-r border-[#EAE5DC] cursor-pointer hover:bg-[#F3EFEA] whitespace-nowrap min-w-[82px]"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span>Nasc.</span>
                        {sortColumn === 'dataNascimento' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                      </div>
                    </th>

                    {/* Assinatura (WixPay / Assinado / A Vencer / Vencida / Cancelada) */}
                    <th
                      onClick={() => toggleSort('patotaStatus')}
                      className="py-2.5 px-2 border-r border-[#EAE5DC] cursor-pointer hover:bg-[#F3EFEA] whitespace-nowrap min-w-[85px]"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span>Assinatura</span>
                        {sortColumn === 'patotaStatus' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                      </div>
                    </th>

                    {/* Vigência (Data de assinatura/cadastro + Plano) */}
                    <th
                      onClick={() => toggleSort('clienteDesde')}
                      className="py-2.5 px-2 border-r border-[#EAE5DC] cursor-pointer hover:bg-[#F3EFEA] whitespace-nowrap min-w-[98px]"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span>Vigência</span>
                        {sortColumn === 'clienteDesde' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                      </div>
                    </th>

                    {/* Tempo (Cronômetro regressivo ao vivo) */}
                    <th
                      onClick={() => toggleSort('patotaTempo')}
                      className="py-2.5 px-2 border-r border-[#EAE5DC] bg-amber-50/70 cursor-pointer hover:bg-amber-100/70 whitespace-nowrap min-w-[125px]"
                    >
                      <div className="flex items-center justify-between gap-1 text-[#22205A]">
                        <div className="flex items-center gap-1">
                          <Timer className="h-3 w-3 text-[#D99426]" />
                          <span>Tempo</span>
                        </div>
                        {sortColumn === 'patotaTempo' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                      </div>
                    </th>

                    {/* Status (Vigente ou Renovar) */}
                    <th
                      onClick={() => toggleSort('patotaStatusCol')}
                      className="py-2.5 px-2 border-r border-[#EAE5DC] bg-purple-50/50 cursor-pointer hover:bg-purple-100/60 whitespace-nowrap min-w-[84px] text-center"
                    >
                      <div className="flex items-center justify-center gap-1 text-[#22205A]">
                        <Award className="h-3 w-3 text-[#7C3AED]" />
                        <span>Status</span>
                        {sortColumn === 'patotaStatusCol' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                      </div>
                    </th>

                    {/* Grupo (Controle manual: Enviar Link do Grupo / No Grupo / Remover do Grupo) */}
                    <th
                      onClick={() => toggleSort('patotaGrupo')}
                      className="py-2.5 px-2 border-r border-[#EAE5DC] bg-emerald-50/70 cursor-pointer hover:bg-emerald-100/70 whitespace-nowrap min-w-[115px] text-center"
                    >
                      <div className="flex items-center justify-center gap-1 text-emerald-900">
                        <Send className="h-3 w-3 text-emerald-700" />
                        <span>Grupo</span>
                        {sortColumn === 'patotaGrupo' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                      </div>
                    </th>
                  </>
                )}

                {/* ============================================================ */}
                {/* COLUNAS DA ABA 3: BÚSSOLA & ABA 4: MAPA NATAL (COMPACTAS)    */}
                {/* ============================================================ */}
                {(activeSubTab === 'bussola' || activeSubTab === 'mapas') && (
                  <>
                    <th
                      onClick={() => toggleSort('dataNascimento')}
                      className="py-2.5 px-2 border-r border-[#EAE5DC] cursor-pointer hover:bg-[#F3EFEA] whitespace-nowrap min-w-[86px]"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span>Nasc.</span>
                        {sortColumn === 'dataNascimento' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                      </div>
                    </th>

                    <th
                      onClick={() => toggleSort('horarioNascimento')}
                      className="py-2.5 px-1.5 border-r border-[#EAE5DC] cursor-pointer hover:bg-[#F3EFEA] whitespace-nowrap min-w-[58px] text-center"
                    >
                      <div className="flex items-center justify-center gap-0.5">
                        <span>Hora</span>
                        {sortColumn === 'horarioNascimento' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                      </div>
                    </th>

                    <th
                      onClick={() => toggleSort('cidade')}
                      className="py-2.5 px-2 border-r border-[#EAE5DC] cursor-pointer hover:bg-[#F3EFEA] whitespace-nowrap min-w-[95px]"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span>Cidade</span>
                        {sortColumn === 'cidade' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                      </div>
                    </th>

                    <th
                      onClick={() => toggleSort('uf')}
                      className="py-2.5 px-1.5 border-r border-[#EAE5DC] cursor-pointer hover:bg-[#F3EFEA] whitespace-nowrap min-w-[42px] text-center"
                    >
                      <div className="flex items-center justify-center gap-0.5">
                        <span>UF</span>
                        {sortColumn === 'uf' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                      </div>
                    </th>

                    {activeSubTab === 'bussola' && (
                      <th
                        onClick={() => toggleSort('bussolaTipo')}
                        className="py-2.5 px-2 border-r border-[#EAE5DC] bg-indigo-50/50 cursor-pointer hover:bg-indigo-100/60 whitespace-nowrap min-w-[130px]"
                      >
                        <div className="flex items-center justify-between gap-1 text-[#22205A]">
                          <div className="flex items-center gap-1">
                            <Compass className="h-3 w-3 text-indigo-600" />
                            <span>Bússola</span>
                          </div>
                          {sortColumn === 'bussolaTipo' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                        </div>
                      </th>
                    )}

                    {activeSubTab === 'mapas' && (
                      <th
                        onClick={() => toggleSort('mapa')}
                        className="py-2.5 px-2 border-r border-[#EAE5DC] bg-purple-50/40 cursor-pointer hover:bg-purple-100/60 whitespace-nowrap min-w-[95px] text-center"
                      >
                        <div className="flex items-center justify-center gap-1 text-[#22205A]">
                          <Compass className="h-3 w-3 text-[#D99426]" />
                          <span>Mapa</span>
                          {sortColumn === 'mapa' && (sortOrder === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                        </div>
                      </th>
                    )}
                  </>
                )}

                {/* Coluna Fixa: Ações */}
                <th className="py-2.5 px-2 text-right sticky right-0 bg-[#FAF8F5] z-10 shadow-xs whitespace-nowrap min-w-[74px]">
                  Ações
                </th>
              </tr>
            </thead>

            {/* Linhas de Dados */}
            <tbody className="divide-y divide-[#EAE5DC]">
              {paginatedContacts.map((contact) => {
                const patotaSub = calculatePatotaSubscriptionState(contact);
                const cadastroInfo = getCadastroDateTime(contact);

                return (
                  <tr
                    key={contact.id}
                    onClick={() => setSelectedContact(contact)}
                    className={`hover:bg-[#FAF8F5] transition-colors cursor-pointer group ${
                      selectedContact?.id === contact.id ? 'bg-[#F5F2EB]' : ''
                    }`}
                  >
                    {/* 1. COLUNA INICIAL: CADASTRO (DATA + HORÁRIO — rola para deixar o Nome fixo) */}
                    <td className="py-2 px-2 border-r border-[#EAE5DC] font-mono text-[10px] font-bold text-[#22205A] bg-[#FAF6EE]/60 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/80 border border-[#E2D8C7]">
                        <span className="text-[#22205A]">{cadastroInfo.dateText}</span>
                        {cadastroInfo.timeText && (
                          <span className="text-[9px] font-semibold text-[#D99426] border-l border-[#E2D8C7] pl-1">
                            {cadastroInfo.timeText}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* 2. Nome (TRAVADO na esquerda ao arrastar para o lado) */}
                    <td className="py-2 px-2 border-r border-[#DCD6CC] font-bold text-[#22205A] bg-[#FAF6EE] group-hover:bg-[#F3EDE0] sticky left-0 z-10 shadow-[2px_0_6px_-2px_rgba(34,32,90,0.12)] whitespace-nowrap">
                      <span>{contact.nome}</span>
                    </td>

                    {/* 3. Sobrenome */}
                    <td className="py-2 px-2 border-r border-[#EAE5DC] text-[#443F64] max-w-[120px] truncate" title={contact.sobrenome}>
                      {contact.sobrenome || '—'}
                    </td>

                    {/* 4. Apelido */}
                    <td className="py-2 px-2 border-r border-[#EAE5DC] font-medium text-[#D99426] max-w-[90px] truncate">
                      {contact.apelido || contact.nome}
                    </td>

                    {/* 5. Gênero */}
                    <td className="py-2 px-1.5 border-r border-[#EAE5DC]">
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                          contact.genero === 'Feminino'
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : 'bg-blue-50 text-blue-700 border border-blue-200'
                        }`}
                      >
                        {contact.genero === 'Feminino' ? 'Fem' : 'Masc'}
                      </span>
                    </td>

                    {/* ============================================================ */}
                    {/* LINHAS: ABA GERAL (COMPACTAS — SOL, LUA E ASCENDENTE)        */}
                    {/* ============================================================ */}
                    {activeSubTab === 'geral' && (
                      <>
                        <td className="py-2 px-1.5 border-r border-[#EAE5DC] text-center font-bold text-[#22205A] whitespace-nowrap">
                          {contact.idade !== undefined ? `${contact.idade}a` : '—'}
                        </td>

                        <td className="py-2 px-2 border-r border-[#EAE5DC] font-mono whitespace-nowrap">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[#22205A] text-[10px]">{contact.whatsapp || '—'}</span>
                            {contact.whatsapp && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenWhatsApp(contact.whatsapp, contact.apelido || contact.nome);
                                }}
                                title="Abrir WhatsApp com mensagem"
                                className="p-0.5 rounded bg-emerald-100 text-emerald-800 hover:bg-emerald-600 hover:text-white transition-colors cursor-pointer shrink-0"
                              >
                                <Send className="h-2.5 w-2.5" />
                              </button>
                            )}
                          </div>
                        </td>

                        <td className="py-2 px-2 border-r border-[#EAE5DC] text-[10px] text-[#68638C] truncate max-w-[135px]" title={contact.email}>
                          {contact.email || '—'}
                        </td>

                        <td className="py-2 px-2 border-r border-[#EAE5DC] whitespace-nowrap text-[10px]">
                          {contact.dataNascimento || '—'}
                        </td>

                        <td className="py-2 px-1.5 border-r border-[#EAE5DC] text-center font-mono text-[10px]">
                          {contact.horarioNascimento || '—'}
                        </td>

                        <td className="py-2 px-2 border-r border-[#EAE5DC] truncate max-w-[95px] text-[10px]" title={contact.cidade}>
                          {contact.cidade || '—'}
                        </td>

                        <td className="py-2 px-1.5 border-r border-[#EAE5DC] text-center font-bold text-[#22205A] text-[10px]">
                          {contact.uf || '—'}
                        </td>

                        <td className="py-2.5 px-3 border-r border-[#EAE5DC]">
                          {contact.sol ? (
                            <span className="font-semibold text-[#22205A] flex items-center gap-1">
                              <span>{SIGN_SYMBOLS[contact.sol] || '☉'}</span>
                              <span>{contact.sol}</span>
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>

                        <td className="py-2.5 px-3 border-r border-[#EAE5DC]">
                          {contact.lua ? (
                            <span className="font-medium text-[#443F64] flex items-center gap-1">
                              <span>{SIGN_SYMBOLS[contact.lua] || '☽'}</span>
                              <span>{contact.lua}</span>
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>

                        <td className="py-2.5 px-3 border-r border-[#EAE5DC]">
                          {contact.ascendente ? (
                            <span className="font-medium text-[#443F64] flex items-center gap-1">
                              <span className="text-[10px] font-bold text-[#D99426]">ASC</span>
                              <span>{contact.ascendente}</span>
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>

                        {/* Coluna PGTO (Pendente ⏳ / Pago ✓ — ao confirmar pagamento ativa tag e listas Patota/Bússola) */}
                        <td
                          className="py-1.5 px-2.5 border-r border-[#EAE5DC] text-center whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {(() => {
                            const rawTags = contact.tags || [];
                            const isPendingPay = rawTags.includes('Aguardando Pagamento');
                            const isPaidTag = rawTags.includes('Pago');
                            if (!isPendingPay && !isPaidTag) {
                              return <span className="text-[#8C87A3] text-[11px]">—</span>;
                            }
                            return (
                              <button
                                type="button"
                                onClick={() => handleTogglePaymentStatus(contact)}
                                title={
                                  isPendingPay
                                    ? 'Clique para confirmar pagamento (muda para Pago e ativa serviço/listas)'
                                    : 'Pago — clique para voltar para Pendente'
                                }
                                className={`!min-h-0 inline-flex items-center gap-1 px-2 py-[2px] rounded-full text-[9px] leading-tight font-extrabold border whitespace-nowrap transition-all cursor-pointer ${
                                  isPendingPay
                                    ? 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-emerald-100 hover:text-emerald-800 hover:border-emerald-300'
                                    : 'bg-emerald-100 text-emerald-800 border-emerald-300 hover:opacity-80'
                                }`}
                              >
                                <span>{isPendingPay ? '⏳ Pendente' : '✓ Pago'}</span>
                              </button>
                            );
                          })()}
                        </td>

                        {/* Coluna Tag (Apenas produto/serviço contratado — fica ativa após pagamento confirmado) */}
                        <td className="py-1.5 px-2.5 border-r border-[#EAE5DC] max-w-[260px]">
                          {(() => {
                            const rawTags = contact.tags || [];
                            const isPendingPay = rawTags.includes('Aguardando Pagamento');
                            const cTags = (contactTagsMap.get(contact.id) || []).filter(
                              (t) => t.label !== 'Aguardando Pagamento' && t.label !== 'Pago'
                            );
                            if (cTags.length === 0) {
                              return <span className="text-[#8C87A3]">—</span>;
                            }
                            return (
                              <div className="flex flex-wrap gap-1">
                                {cTags.map((tag) => {
                                  const isSelected = selectedTagFilters.includes(tag.label);
                                  const activeColorClass =
                                    tag.category === 'bussola'
                                      ? 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'
                                      : tag.category === 'mapa'
                                      ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                                      : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100';
                                  const colorClass = isPendingPay
                                    ? 'bg-slate-50 text-slate-400 border-dashed border-slate-300 opacity-75'
                                    : activeColorClass;
                                  return (
                                    <button
                                      key={`${contact.id}-tag-${tag.label}`}
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleToggleTagFilter(tag.label);
                                      }}
                                      title={
                                        isPendingPay
                                          ? `${tag.label} (aguardando confirmação na coluna PGTO para ativar)`
                                          : isSelected
                                          ? `Clique para remover "${tag.label}" do filtro`
                                          : `Clique para filtrar pessoas com "${tag.label}"`
                                      }
                                      className={`!min-h-0 inline-flex items-center px-1.5 py-[1px] rounded-full text-[9px] leading-tight font-bold border whitespace-nowrap transition-all cursor-pointer ${
                                        isSelected
                                          ? 'bg-[#22205A] text-[#F0B55E] border-[#22205A] ring-1 ring-[#F0B55E]'
                                          : colorClass
                                      }`}
                                    >
                                      <span>{tag.label}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            );
                          })()}
                        </td>

                        {/* Coluna Tag Importação (Somente na aba Geral: controle manual de Patota/Bússola/Mapa Natal para importados e manuais; automático para formulários do site novo) */}
                        {!patotaOnly && (
                          <td
                            className="py-1.5 px-2.5 border-r border-[#EAE5DC] bg-[#FCFAF7]"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {isSiteAutomatedContact(contact) ? (
                              <span
                                title="Cadastro vindo dos formulários do site novo — as abas são controladas automaticamente pelo serviço contratado."
                                className="!min-h-0 inline-flex items-center gap-1 px-2 py-[2px] rounded-full text-[9px] leading-tight font-bold bg-slate-100 text-slate-600 border border-slate-200 whitespace-nowrap"
                              >
                                Automático (Site)
                              </span>
                            ) : (
                              (() => {
                                const membership = getContactGroupTags(contact);
                                const tagConfigs: Array<{
                                  key: 'Patota' | 'Bússola' | 'Mapa Natal';
                                  active: boolean;
                                  activeClass: string;
                                }> = [
                                  {
                                    key: 'Patota',
                                    active: membership.inPatota,
                                    activeClass: 'bg-amber-100 text-amber-900 border-amber-300'
                                  },
                                  {
                                    key: 'Bússola',
                                    active: membership.inBussola,
                                    activeClass: 'bg-indigo-100 text-indigo-900 border-indigo-300'
                                  },
                                  {
                                    key: 'Mapa Natal',
                                    active: membership.inMapaNatal,
                                    activeClass: 'bg-purple-100 text-purple-900 border-purple-300'
                                  }
                                ];
                                return (
                                  <div className="flex flex-wrap items-center gap-1 min-w-[160px]">
                                    {tagConfigs.map((tg) => (
                                      <button
                                        key={tg.key}
                                        type="button"
                                        onClick={() => handleToggleGroupTag(contact, tg.key, !tg.active)}
                                        title={
                                          tg.active
                                            ? `Clique para remover da aba ${tg.key} (mantém no Geral)`
                                            : `Clique para incluir na aba ${tg.key}`
                                        }
                                        className={`!min-h-0 inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded-full text-[9px] leading-tight font-bold border transition-all cursor-pointer whitespace-nowrap ${
                                          tg.active
                                            ? `${tg.activeClass} hover:opacity-80`
                                            : 'bg-white text-[#9D98B3] border-dashed border-[#D8D2C6] hover:border-[#22205A] hover:text-[#22205A]'
                                        }`}
                                      >
                                        <span>{tg.active ? tg.key : `+ ${tg.key}`}</span>
                                        {tg.active && <span className="text-[9px] leading-none opacity-75">×</span>}
                                      </button>
                                    ))}
                                  </div>
                                );
                              })()
                            )}
                          </td>
                        )}
                      </>
                    )}

                    {/* ============================================================ */}
                    {/* LINHAS: ABA PATOTA                                           */}
                    {/* ============================================================ */}
                    {activeSubTab === 'patota' && (
                      <>
                        <td className="py-2.5 px-3 border-r border-[#EAE5DC] font-mono">
                          <span className="text-[#22205A] font-semibold">{contact.whatsapp || '—'}</span>
                        </td>

                        <td className="py-2.5 px-3 border-r border-[#EAE5DC] text-[11px] text-[#68638C] truncate max-w-[190px]" title={contact.email}>
                          {contact.email || '—'}
                        </td>

                        <td className="py-2.5 px-3 border-r border-[#EAE5DC] whitespace-nowrap">
                          {contact.dataNascimento || '—'}
                        </td>

                        {/* Assinatura: Assinado / A Vencer / Vencida / Cancelada */}
                        <td className="py-2.5 px-3 border-r border-[#EAE5DC] whitespace-nowrap">
                          <span
                            className={`inline-flex items-center text-[10px] font-bold px-2.5 py-0.5 rounded-full ${patotaSub.statusBadgeClass}`}
                          >
                            {patotaSub.statusLabel}
                          </span>
                        </td>

                        {/* Vigência (Data de assinatura/cadastro + Plano escolhido) */}
                        <td className="py-2.5 px-3 border-r border-[#EAE5DC] whitespace-nowrap">
                          <div className="flex flex-col gap-0.5">
                            <span className="font-mono font-semibold text-[#22205A]">
                              {patotaSub.purchaseDateStr}
                            </span>
                            <span className="text-[10px] font-semibold text-[#8C87A3]">
                              Plano {patotaSub.planLabel}
                            </span>
                          </div>
                        </td>

                        {/* Tempo (Cronômetro regressivo ao vivo em dias, horas, minutos e segundos) */}
                        <td className="py-2.5 px-3 border-r border-[#EAE5DC] bg-amber-50/20 whitespace-nowrap">
                          {(() => {
                            const live = formatPatotaLiveCountdown(
                              patotaSub.expiresAtMs,
                              patotaSub.expiresAtFormatted,
                              patotaSub.isBonificado,
                              patotaSub.statusCode
                            );
                            const isExpired =
                              live.expired ||
                              patotaSub.statusCode === 'vencido' ||
                              patotaSub.statusCode === 'cancelado';
                            return (
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`h-2 w-2 rounded-full shrink-0 ${
                                    isExpired
                                      ? 'bg-rose-500'
                                      : patotaSub.isBonificado
                                      ? 'bg-purple-500'
                                      : 'bg-emerald-500 animate-pulse'
                                  }`}
                                />
                                <Timer
                                  className={`h-3.5 w-3.5 shrink-0 ${
                                    isExpired ? 'text-rose-600' : 'text-[#22205A]'
                                  }`}
                                />
                                <div className="flex flex-col">
                                  <span
                                    className={`font-mono text-xs font-bold tabular-nums whitespace-nowrap ${
                                      isExpired ? 'text-rose-700' : 'text-[#22205A]'
                                    }`}
                                  >
                                    {live.main}
                                  </span>
                                  {live.sub && (
                                    <span
                                      className={`text-[10px] font-semibold whitespace-nowrap ${
                                        isExpired ? 'text-rose-600' : 'text-[#8C87A3]'
                                      }`}
                                    >
                                      {live.sub}
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })()}
                        </td>

                        {/* Status: Vigente ou Renovar (compacto igual Assinatura) */}
                        <td className="py-2 px-2.5 border-r border-[#EAE5DC] bg-purple-50/20 text-center whitespace-nowrap">
                          {patotaSub.statusCode === 'vencido' || patotaSub.statusCode === 'cancelado' ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleWhatsAppAccess(contact);
                              }}
                              title="Plano vencido. Clique para registrar a renovação"
                              className="!min-h-0 inline-flex items-center gap-1 text-[10px] leading-tight font-bold px-2.5 py-0.5 rounded-full cursor-pointer transition-all bg-rose-100 text-rose-800 border border-rose-300 hover:bg-rose-200"
                            >
                              <RefreshCw className="h-2.5 w-2.5 text-rose-700" />
                              <span>Renovar</span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] leading-tight font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                              <Check className="h-2.5 w-2.5 text-emerald-600" />
                              <span>Vigente</span>
                            </span>
                          )}
                        </td>

                        {/* Grupo (Controle manual compacto igual Assinatura: Enviar Link do Grupo | No Grupo | Remover do Grupo) */}
                        <td className="py-2 px-2.5 border-r border-[#EAE5DC] text-center bg-emerald-50/20 whitespace-nowrap">
                          {patotaSub.statusCode === 'vencido' || patotaSub.statusCode === 'cancelado' ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveFromPatotaGroup(contact);
                              }}
                              title="Plano vencido: clique para marcar remoção do Grupo VIP"
                              className="!min-h-0 inline-flex items-center gap-1 text-[10px] leading-tight font-bold px-2.5 py-0.5 rounded-full cursor-pointer transition-all bg-rose-600 hover:bg-rose-700 text-white shadow-2xs whitespace-nowrap"
                            >
                              <UserMinus className="h-2.5 w-2.5" />
                              <span>Remover do Grupo</span>
                            </button>
                          ) : patotaSub.groupAccessState === 'ingressar' ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSendPatotaGroupLink(contact);
                              }}
                              title="Enviar Link VIP no WhatsApp e marcar como No Grupo"
                              className="!min-h-0 inline-flex items-center gap-1 text-[10px] leading-tight font-bold px-2.5 py-0.5 rounded-full cursor-pointer transition-all bg-amber-500 hover:bg-amber-600 text-white shadow-2xs whitespace-nowrap"
                            >
                              <Send className="h-2.5 w-2.5" />
                              <span>Enviar Link do Grupo</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleWhatsAppAccess(contact);
                              }}
                              title="Membro está no grupo VIP. Clique se precisar alterar para pendente"
                              className="!min-h-0 inline-flex items-center gap-1 text-[10px] leading-tight font-bold px-2.5 py-0.5 rounded-full cursor-pointer transition-all bg-emerald-100 text-emerald-800 border border-emerald-300 hover:bg-emerald-200 whitespace-nowrap"
                            >
                              <Check className="h-2.5 w-2.5 text-emerald-700" />
                              <span>No Grupo</span>
                            </button>
                          )}
                        </td>
                      </>
                    )}

                    {/* ============================================================ */}
                    {/* LINHAS: ABA BÚSSOLA & ABA MAPAS ASTRAIS                       */}
                    {/* ============================================================ */}
                    {(activeSubTab === 'bussola' || activeSubTab === 'mapas') && (
                      <>
                        <td className="py-2.5 px-3 border-r border-[#EAE5DC] whitespace-nowrap">
                          {contact.dataNascimento || '—'}
                        </td>

                        <td className="py-2.5 px-3 border-r border-[#EAE5DC] text-center font-mono text-[11px]">
                          {contact.horarioNascimento || '—'}
                        </td>

                        <td className="py-2.5 px-3 border-r border-[#EAE5DC] truncate max-w-[130px]">
                          {contact.cidade || '—'}
                        </td>

                        <td className="py-2.5 px-3 border-r border-[#EAE5DC] text-center font-bold text-[#22205A]">
                          {contact.uf || '—'}
                        </td>

                        {activeSubTab === 'bussola' && (
                          <td className="py-2 px-2.5 border-r border-[#EAE5DC] bg-indigo-50/20">
                            {(() => {
                              const types = new Set<string>();
                              const allCTags = contactTagsMap.get(contact.id) || [];
                              allCTags.forEach((t) => {
                                const low = t.label.toLowerCase();
                                if (low.includes('pessoal')) types.add('Pessoal');
                                if (low.includes('amorosa')) types.add('Amorosa');
                                if (low.includes('profissional')) types.add('Profissional');
                                if (low.includes('reconex')) types.add('Reconexão');
                              });
                              if (contact.bussolaBriefings?.pessoal) types.add('Pessoal');
                              if (contact.bussolaBriefings?.amorosa) types.add('Amorosa');
                              if (contact.bussolaBriefings?.profissional) types.add('Profissional');
                              if (contact.bussolaBriefings?.reconexao) types.add('Reconexão');
                              // Patota com assinatura anual ganha Bússola Pessoal automaticamente
                              if (
                                contact.patotaStatus === 'Ativo' &&
                                (String(contact.patotaAssinatura || '').toLowerCase().includes('anual') ||
                                  patotaSub.planLabel.toLowerCase().includes('anual'))
                              ) {
                                types.add('Pessoal');
                              }
                              if (types.size === 0) types.add('Pessoal');

                              const badgeStyle: Record<string, string> = {
                                Pessoal: 'bg-indigo-50 text-indigo-800 border-indigo-200',
                                Amorosa: 'bg-rose-50 text-rose-800 border-rose-200',
                                Profissional: 'bg-amber-50 text-amber-900 border-amber-200',
                                Reconexão: 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              };

                              return (
                                <div className="flex flex-wrap gap-1">
                                  {Array.from(types).map((tp) => (
                                    <span
                                      key={tp}
                                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] leading-tight font-bold border whitespace-nowrap ${
                                        badgeStyle[tp] || 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                      }`}
                                    >
                                      {tp}
                                    </span>
                                  ))}
                                </div>
                              );
                            })()}
                          </td>
                        )}

                        {activeSubTab === 'mapas' && (
                          <td
                            className="py-2 px-2.5 border-r border-[#EAE5DC] bg-purple-50/20 text-center whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {contact.dataNascimento ? (
                              <button
                                type="button"
                                onClick={() => setMandalaContact(contact)}
                                title="Abrir Mandala do Mapa Natal"
                                className="!min-h-0 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] leading-tight font-bold cursor-pointer transition-all bg-[#22205A] hover:bg-[#1B1948] text-[#F0B55E] shadow-2xs whitespace-nowrap"
                              >
                                <Compass className="h-2.5 w-2.5 text-[#F0B55E]" />
                                <span>Ver Mapa</span>
                              </button>
                            ) : (
                              <span className="text-[11px] text-[#8C87A3]">—</span>
                            )}
                          </td>
                        )}
                      </>
                    )}

                    {/* Coluna Fixa: Ações (Limpa e objetiva — apenas ícones) */}
                    <td className="py-2.5 px-3 text-right sticky right-0 bg-[#FAF8F5] group-hover:bg-[#F5F2EB] z-10 shadow-xs">
                      <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>

                        <button
                          onClick={() => setSelectedContact(contact)}
                          title="Abrir Prontuário Cósmico"
                          className="p-1 text-[#D99426] hover:text-[#22205A] rounded hover:bg-white"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>

                        <button
                          onClick={() => handleEditContact(contact)}
                          title="Editar Cadastro"
                          className="p-1 text-[#554F70] hover:text-[#22205A] rounded hover:bg-white"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>

                        {/* Excluir definitivamente: PERMITIDO SOMENTE NA GUIA PRINCIPAL (CRM GERAL) */}
                        {activeSubTab === 'geral' && !patotaOnly && (
                          <button
                            onClick={() => handleDeleteContact(contact.id, contact.fullName)}
                            title="Excluir Cadastro do CRM Geral"
                            className="p-1 text-red-500 hover:text-red-700 rounded hover:bg-white cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {paginatedContacts.length === 0 && (
                <tr>
                  <td colSpan={24} className="py-8 text-center text-xs text-[#8C87A3]">
                    Nenhum cadastro encontrado nesta aba com os filtros aplicados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Rodapé da Tabela: Paginação Excel */}
        <div className="bg-[#FAF8F5] border-t border-[#E5E0D8] p-3 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#68638C]">
          <div className="flex items-center gap-3">
            <span>
              Exibindo <strong>{(currentPage - 1) * pageSize + 1}</strong> a{' '}
              <strong>{Math.min(currentPage * pageSize, sortedContacts.length)}</strong> de{' '}
              <strong>{sortedContacts.length}</strong> contatos na aba <strong>{activeSubTab.toUpperCase()}</strong>
            </span>

            <div className="flex items-center gap-1.5 border-l border-[#DCD6CC] pl-3">
              <span>Linhas por página:</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="bg-white border border-[#DCD6CC] rounded px-2 py-1 text-xs text-[#22205A] focus:outline-none"
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={250}>250</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setCurrentPage(1)}
              disabled={currentPage === 1}
              title="Primeira página"
              className="p-1.5 rounded-lg border border-[#DCD6CC] bg-white disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#F3EFEA] text-[#22205A]"
            >
              <ChevronsLeft className="h-4 w-4" />
            </button>

            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              title="Página anterior"
              className="p-1.5 rounded-lg border border-[#DCD6CC] bg-white disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#F3EFEA] text-[#22205A]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <span className="px-3 font-semibold text-[#22205A]">
              Página {currentPage} de {totalPages}
            </span>

            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              title="Próxima página"
              className="p-1.5 rounded-lg border border-[#DCD6CC] bg-white disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#F3EFEA] text-[#22205A]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            <button
              onClick={() => setCurrentPage(totalPages)}
              disabled={currentPage === totalPages}
              title="Última página"
              className="p-1.5 rounded-lg border border-[#DCD6CC] bg-white disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#F3EFEA] text-[#22205A]"
            >
              <ChevronsRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
      </>
      )}

      {/* MODAL DE MANDALA E MAPA ASTRAL COMPLETO (MOTOR ASTRO.COM) */}
      {mandalaContact && activeMandalaChartData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white border border-[#E5E0D8] rounded-3xl w-full max-w-5xl p-6 space-y-6 shadow-2xl max-h-[92vh] overflow-y-auto">
            {/* Header da Modal */}
            <div className="flex items-center justify-between border-b border-[#F0EBE1] pb-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-[#D99426] uppercase tracking-wider">
                  <Compass className="h-4 w-4" />
                  <span>Motor Nativo Astro.com &bull; Swiss Ephemeris Placidus</span>
                </div>
                <h3 className="font-heading text-2xl font-black text-[#22205A] mt-0.5">
                  Mapa Astral de {mandalaContact.fullName}
                </h3>
                <p className="text-xs text-[#68638C]">
                  {mandalaContact.dataNascimento} às {mandalaContact.horarioNascimento || '12:00'} &bull; {mandalaContact.cidade} - {mandalaContact.uf} ({activeMandalaChartData.universalTime})
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const greeting = `Olá, ${mandalaContact.apelido || mandalaContact.nome}! ✨ Aqui está o resumo do seu mapa astral na Casa 6:\n\n` +
                      `☉ Sol em ${activeMandalaChartData.sunSign}\n` +
                      `☽ Lua em ${activeMandalaChartData.moonSign}\n` +
                      `🧭 Ascendente em ${activeMandalaChartData.ascendantSign}\n` +
                      `⭐ Meio do Céu em ${activeMandalaChartData.midheavenSign}\n\n` +
                      `Um abraço cósmico da Bianca Tófoli! 🪐`;
                    handleOpenWhatsApp(mandalaContact.whatsapp, mandalaContact.apelido || mandalaContact.nome, greeting);
                  }}
                  className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Enviar no WhatsApp</span>
                </button>

                <button
                  onClick={() => setMandalaContact(null)}
                  className="p-2 text-[#68638C] hover:text-[#22205A] rounded-xl hover:bg-[#FAF8F5] transition-colors"
                >
                  <X className="h-6 w-6" />
                </button>
              </div>
            </div>

            {/* Grid: Mandala Astrológica à Esquerda + Posições e Interpretações à Direita */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Coluna da Esquerda: Roda do Zodíaco Astrodienst */}
              <div className="lg:col-span-7 flex flex-col items-center justify-center p-4 bg-[#FAF8F5] rounded-2xl border border-[#EAE5DC]">
                <AstroChartMandala chartData={activeMandalaChartData} />
                <span className="text-[10px] text-[#8C87A3] mt-2">
                  Mandala oficial estilo Astrodienst (Astro.com) com 12 casas Placidus e orbes suíços.
                </span>
              </div>

              {/* Coluna da Direita: Posições Planetárias, Aspectos e Interpretação */}
              <div className="lg:col-span-5 space-y-4">
                {/* Destaque da Tríade */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-center">
                    <span className="text-[10px] font-bold uppercase text-rose-800">Sol ☉</span>
                    <div className="font-heading font-black text-sm text-[#22205A] mt-0.5">
                      {activeMandalaChartData.sunSign}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-center">
                    <span className="text-[10px] font-bold uppercase text-blue-800">Lua ☽</span>
                    <div className="font-heading font-black text-sm text-[#22205A] mt-0.5">
                      {activeMandalaChartData.moonSign}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-center">
                    <span className="text-[10px] font-bold uppercase text-amber-800">Ascendente</span>
                    <div className="font-heading font-black text-sm text-[#22205A] mt-0.5">
                      {activeMandalaChartData.ascendantSign}
                    </div>
                  </div>
                </div>

                {/* Tabela dos 13 Corpos Celestes */}
                <div className="bg-[#FAF8F5] p-3 rounded-xl border border-[#EAE5DC] space-y-2 text-xs">
                  <div className="flex items-center justify-between border-b border-[#EAE5DC] pb-1.5 font-bold text-[#22205A]">
                    <span>Planeta / Ponto</span>
                    <span>Signo & Grau</span>
                    <span>Casa</span>
                  </div>

                  <div className="space-y-1 max-h-48 overflow-y-auto scrollbar-thin pr-1 text-[11px]">
                    {activeMandalaChartData.planets.map((planet) => (
                      <div key={planet.id} className="flex items-center justify-between py-0.5 border-b border-[#F0EBE1] text-[#443F64]">
                        <span className="font-semibold text-[#22205A] flex items-center gap-1">
                          <span>{planet.symbol}</span>
                          <span>{planet.name}</span>
                        </span>
                        <span>
                          {planet.sign} {planet.signDegree}°{String(planet.signMinute).padStart(2, '0')}'
                        </span>
                        <span className="font-bold text-[#D99426]">Casa {planet.house}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Balanço dos 4 Elementos */}
                <div className="p-3 bg-[#FAF8F5] rounded-xl border border-[#EAE5DC] space-y-2 text-xs">
                  <span className="font-bold text-[#22205A] uppercase text-[11px] block">
                    Balanço dos 4 Elementos
                  </span>
                  <div className="grid grid-cols-4 gap-2 text-center text-[10px] font-bold">
                    <div className="p-1.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg">
                      Fogo: {activeMandalaChartData.elementsBalance.fogo.percentage}%
                    </div>
                    <div className="p-1.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg">
                      Terra: {activeMandalaChartData.elementsBalance.terra.percentage}%
                    </div>
                    <div className="p-1.5 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg">
                      Ar: {activeMandalaChartData.elementsBalance.ar.percentage}%
                    </div>
                    <div className="p-1.5 bg-blue-50 border border-blue-200 text-blue-800 rounded-lg">
                      Água: {activeMandalaChartData.elementsBalance.agua.percentage}%
                    </div>
                  </div>
                </div>

                {/* Interpretação Acolhedora da Bianca Tófoli */}
                <div className="p-3.5 bg-purple-50/70 rounded-xl border border-purple-200 text-xs space-y-2">
                  <span className="font-bold text-[#7C3AED] uppercase tracking-wider text-[11px] flex items-center gap-1">
                    <Sparkles className="h-3.5 w-3.5" />
                    Essência Solar & Alma
                  </span>
                  <p className="text-[#322A5E] leading-relaxed text-[11px]">
                    {activeMandalaChartData.interpretations.essence}
                  </p>
                  <p className="text-[#322A5E] leading-relaxed text-[11px] pt-1 border-t border-purple-200/50">
                    {activeMandalaChartData.interpretations.emotions}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ABA LATERAL CLARA (PRONTUÁRIO CÓSMICO / CRM) */}
      {selectedContact && (
        <div className="fixed inset-y-0 right-0 z-50 w-full max-w-lg bg-white border-l border-[#E5E0D8] shadow-2xl p-6 overflow-y-auto space-y-5 animate-slideLeft">
          <div className="flex items-center justify-between border-b border-[#F0EBE1] pb-3">
            <div>
              <span className="text-[10px] text-[#D99426] font-bold uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="h-3 w-3" /> Prontuário Cósmico / CRM
              </span>
              <h3 className="font-heading text-xl font-black text-[#22205A]">{selectedContact.fullName}</h3>
              <p className="text-xs text-[#68638C]">
                Cadastro: <strong>{selectedContact.cadastro}</strong> &bull; Gênero: {selectedContact.genero}
              </p>
            </div>
            <button
              onClick={() => setSelectedContact(null)}
              className="p-2 text-[#68638C] hover:text-[#22205A] rounded-lg hover:bg-[#FAF8F5] transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Dados de Contato e WhatsApp */}
          <div className="bg-[#FAF8F5] p-4 rounded-xl border border-[#EAE5DC] space-y-2.5 text-xs">
            <h4 className="font-bold text-[#22205A] uppercase tracking-wider text-[11px]">
              Dados de Contato & Localização
            </h4>
            <div className="space-y-1.5 text-[#554F70]">
              <div className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-[#D99426]" />
                <span>{selectedContact.email || 'E-mail não informado'}</span>
              </div>
              <div className="flex items-center gap-2">
                <Send className="h-3.5 w-3.5 text-emerald-600" />
                <span className="font-mono">{selectedContact.whatsapp || 'WhatsApp não informado'}</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-[#D99426]" />
                <span>
                  {selectedContact.cidade ? `${selectedContact.cidade} - ${selectedContact.uf}` : 'Localização não informada'}
                </span>
              </div>
            </div>

            <button
              onClick={() => handleOpenWhatsApp(selectedContact.whatsapp, selectedContact.apelido || selectedContact.nome)}
              className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs uppercase flex items-center justify-center gap-2 transition-all mt-2 cursor-pointer shadow-xs"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Chamar {selectedContact.apelido || selectedContact.nome} no WhatsApp</span>
            </button>
          </div>

          {/* Tags de Bússolas, Mapas Natais e Produtos Contratados */}
          {(() => {
            const drawerTags = contactTagsMap.get(selectedContact.id) || [];
            return (
              <div className="bg-[#FAF8F5] p-4 rounded-xl border border-[#EAE5DC] space-y-2 text-xs">
                <h4 className="font-bold text-[#22205A] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5 text-[#D99426]" />
                  <span>Tags (Bússolas · Mapas · Produtos)</span>
                </h4>
                {drawerTags.length === 0 ? (
                  <p className="text-[#8C87A3] text-[11px]">
                    Nenhuma Bússola, Mapa Natal ou produto registrado ainda para este cadastro.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {drawerTags.map((tag) => {
                      const colorClass =
                        tag.category === 'bussola'
                          ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                          : tag.category === 'mapa'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : tag.category === 'produto'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-slate-100 text-slate-700 border-slate-200';
                      return (
                        <span
                          key={`drawer-tag-${tag.label}`}
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold border ${colorClass}`}
                        >
                          {tag.label}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Dados Natais & Astrologia */}
          <div className="bg-[#FAF8F5] p-4 rounded-xl border border-[#EAE5DC] space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-[#EAE5DC] pb-2">
              <h4 className="font-bold text-[#22205A] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[#D99426]" />
                Mapa Natal & Pontos Cósmicos (Astro.com)
              </h4>
              <span className="text-[11px] font-bold text-[#D99426]">
                {selectedContact.idade !== undefined ? `${selectedContact.idade} anos` : 'Idade a calcular'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[#554F70]">
              <div><strong>Nascimento:</strong> {selectedContact.dataNascimento || '—'}</div>
              <div><strong>Horário:</strong> {selectedContact.horarioNascimento || '—'}</div>
              <div><strong>Entrada (Patota):</strong> {selectedContact.clienteDesde || '—'}</div>
              <div><strong>Última Entrega:</strong> {selectedContact.ultimaEntrega || '—'}</div>
            </div>

            {/* Grid dos Signos */}
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#EAE5DC]">
              <div className="p-2 rounded-lg bg-white border border-[#EAE5DC] text-center">
                <div className="text-[10px] text-[#68638C] font-bold uppercase">Sol ☉</div>
                <div className="font-bold text-xs text-[#22205A] mt-0.5">{selectedContact.sol || '—'}</div>
              </div>
              <div className="p-2 rounded-lg bg-white border border-[#EAE5DC] text-center">
                <div className="text-[10px] text-[#68638C] font-bold uppercase">Lua ☽</div>
                <div className="font-bold text-xs text-[#22205A] mt-0.5">{selectedContact.lua || '—'}</div>
              </div>
              <div className="p-2 rounded-lg bg-white border border-[#EAE5DC] text-center">
                <div className="text-[10px] text-[#68638C] font-bold uppercase">Ascendente</div>
                <div className="font-bold text-xs text-[#22205A] mt-0.5">{selectedContact.ascendente || '—'}</div>
              </div>
              <div className="p-2 rounded-lg bg-white border border-[#EAE5DC] text-center">
                <div className="text-[10px] text-[#68638C] font-bold uppercase">Vênus ♀</div>
                <div className="font-bold text-xs text-[#22205A] mt-0.5">{selectedContact.venus || '—'}</div>
              </div>
              <div className="p-2 rounded-lg bg-white border border-[#EAE5DC] text-center">
                <div className="text-[10px] text-[#68638C] font-bold uppercase">Marte ♂</div>
                <div className="font-bold text-xs text-[#22205A] mt-0.5">{selectedContact.marte || '—'}</div>
              </div>
              <div className="p-2 rounded-lg bg-white border border-[#EAE5DC] text-center">
                <div className="text-[10px] text-[#68638C] font-bold uppercase">Quíron</div>
                <div className="font-bold text-xs text-[#22205A] mt-0.5">{selectedContact.quiron || '—'}</div>
              </div>
            </div>

            {selectedContact.dataNascimento && (
              <button
                onClick={() => setMandalaContact(selectedContact)}
                className="w-full mt-2 py-2 px-3 rounded-xl bg-[#22205A] text-[#F0B55E] font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-[#1B1948] transition-colors shadow-xs"
              >
                <Compass className="h-3.5 w-3.5 text-[#F0B55E]" />
                <span>Abrir Mandala Astrológica Oficial</span>
              </button>
            )}
          </div>

          {/* Patota Astral & Assinatura com Cálculo de Tempo */}
          <div className="bg-[#FAF8F5] p-4 rounded-xl border border-[#EAE5DC] space-y-2 text-xs">
            <h4 className="font-bold text-[#22205A] uppercase tracking-wider text-[11px] flex items-center justify-between">
              <span>Comunidade Patota Astral</span>
              {(() => {
                const tenure = calculatePatotaTenure(selectedContact.clienteDesde, selectedContact.apelido || selectedContact.nome);
                return tenure.milestone ? (
                  <span className={`text-[10px] px-2 py-0.5 rounded-full ${tenure.milestone.badgeClass}`}>
                    {tenure.milestone.label}
                  </span>
                ) : null;
              })()}
            </h4>
            <div className="flex items-center justify-between">
              <span className="text-[#68638C]">Status Atual:</span>
              <span
                className={`font-bold px-2.5 py-0.5 rounded-full text-xs ${
                  selectedContact.patotaStatus === 'Ativo'
                    ? 'bg-emerald-100 text-emerald-800'
                    : selectedContact.patotaStatus === 'Inativo'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-gray-100 text-gray-700'
                }`}
              >
                {selectedContact.patotaStatus}
              </span>
            </div>
            <div className="flex items-center justify-between text-[#554F70]">
              <span>Plano de Assinatura:</span>
              <strong className="text-[#22205A]">{selectedContact.patotaAssinatura}</strong>
            </div>
            <div className="flex items-center justify-between text-[#554F70]">
              <span>Entrada no Grupo:</span>
              <span className="font-mono">{selectedContact.clienteDesde}</span>
            </div>
            <div className="flex items-center justify-between text-[#554F70]">
              <span>Tempo de Permanência:</span>
              <span className="font-bold text-[#D99426]">
                {calculatePatotaTenure(selectedContact.clienteDesde, selectedContact.apelido || selectedContact.nome).formattedText}
              </span>
            </div>
            <div className="flex items-center justify-between text-[#554F70] pt-1 border-t border-[#EAE5DC]">
              <span>Acesso ao WhatsApp:</span>
              <span className="font-bold text-emerald-700">
                {selectedContact.patotaWhatsAppStatus || (selectedContact.patotaStatus === 'Ativo' ? 'Habilitado' : 'Pendente')}
              </span>
            </div>
          </div>

          {/* Anotações da Bianca */}
          <div className="space-y-1.5">
            <h4 className="font-bold text-[#22205A] uppercase tracking-wider text-xs">
              Anotações & Insights da Bianca
            </h4>
            <div className="p-3 bg-[#FAF8F5] rounded-xl border border-[#EAE5DC] text-xs text-[#22205A] leading-relaxed whitespace-pre-wrap">
              {selectedContact.notes || 'Sem anotações registradas.'}
            </div>
          </div>

          <div className="pt-3 border-t border-[#F0EBE1] flex gap-2">
            <button
              onClick={() => handleEditContact(selectedContact)}
              className="flex-1 py-2.5 rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#DCD6CC] text-[#22205A] font-bold text-xs uppercase cursor-pointer"
            >
              Editar Dados
            </button>
            {activeSubTab === 'geral' && !patotaOnly ? (
              <button
                onClick={() => handleDeleteContact(selectedContact.id, selectedContact.fullName)}
                className="py-2.5 px-4 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs uppercase cursor-pointer"
              >
                Excluir
              </button>
            ) : (activeSubTab === 'patota' || activeSubTab === 'bussola' || activeSubTab === 'mapas') ? (
              <button
                onClick={() => setGroupRemovalTarget({ contact: selectedContact, group: activeSubTab })}
                className="py-2.5 px-4 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs uppercase flex items-center gap-1.5 cursor-pointer"
              >
                <UserMinus className="h-3.5 w-3.5" />
                <span>Remover do grupo</span>
              </button>
            ) : null}
          </div>
        </div>
      )}

      {/* MODAL NOVO / EDITAR CADASTRO */}
      {isModalOpen && editingContact && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white border border-[#E5E0D8] rounded-2xl w-full max-w-2xl p-6 space-y-5 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#F0EBE1] pb-3">
              <h3 className="font-heading text-lg font-bold text-[#22205A] flex items-center gap-2">
                <Users className="h-5 w-5 text-[#D99426]" />
                {editingContact.id ? 'Editar Cadastro no CRM' : 'Novo Cadastro no CRM'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-[#68638C] hover:text-[#22205A] text-lg font-bold">
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveContact} className="space-y-4">
              {/* Coluna Inicial: Cadastro (Último acesso / serviço) */}
              <div className="p-3 bg-[#FAF6EE] rounded-xl border border-[#E2D8C7] space-y-1">
                <label className="text-xs font-bold text-[#22205A]">
                  Data de Cadastro / Último Acesso e Serviço Prestado *
                </label>
                <input
                  type="text"
                  required
                  value={editingContact.cadastro || ''}
                  onChange={(e) => setEditingContact({ ...editingContact, cadastro: e.target.value })}
                  placeholder="Ex: 14/03/2026"
                  className="w-full px-3 py-2 bg-white border border-[#DCD6CC] rounded-lg text-xs text-[#22205A] focus:outline-none focus:border-[#D99426]"
                />
                <span className="text-[10px] text-[#68638C]">
                  Esta é a primeira coluna do CRM, que indica a data do último serviço ou atendimento prestado.
                </span>
              </div>

              {/* Nome e Sobrenome */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#22205A]">Nome *</label>
                  <input
                    type="text"
                    required
                    value={editingContact.nome || ''}
                    onChange={(e) =>
                      setEditingContact({
                        ...editingContact,
                        nome: e.target.value,
                        fullName: `${e.target.value} ${editingContact.sobrenome || ''}`.trim()
                      })
                    }
                    placeholder="Primeiro nome"
                    className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg text-xs text-[#22205A] focus:outline-none focus:border-[#F0B55E]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#22205A]">Sobrenome *</label>
                  <input
                    type="text"
                    required
                    value={editingContact.sobrenome || ''}
                    onChange={(e) =>
                      setEditingContact({
                        ...editingContact,
                        sobrenome: e.target.value,
                        fullName: `${editingContact.nome || ''} ${e.target.value}`.trim()
                      })
                    }
                    placeholder="Sobrenome completo"
                    className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg text-xs text-[#22205A] focus:outline-none focus:border-[#F0B55E]"
                  />
                </div>
              </div>

              {/* Apelido e Gênero */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#22205A]">Apelido (Para mensagens personalizadas)</label>
                  <input
                    type="text"
                    value={editingContact.apelido || ''}
                    onChange={(e) => setEditingContact({ ...editingContact, apelido: e.target.value })}
                    placeholder="Ex: Ade, Mari, Cacá"
                    className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg text-xs text-[#22205A] focus:outline-none focus:border-[#F0B55E]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#22205A]">Gênero</label>
                  <select
                    value={editingContact.genero || 'Feminino'}
                    onChange={(e) => setEditingContact({ ...editingContact, genero: e.target.value as any })}
                    className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg text-xs text-[#22205A] focus:outline-none focus:border-[#F0B55E]"
                  >
                    <option value="Feminino">Feminino</option>
                    <option value="Masculino">Masculino</option>
                  </select>
                </div>
              </div>

              {/* WhatsApp e E-mail */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#22205A]">WhatsApp (com DDD) *</label>
                  <input
                    type="text"
                    required
                    value={editingContact.whatsapp || ''}
                    onChange={(e) => setEditingContact({ ...editingContact, whatsapp: e.target.value })}
                    placeholder="Ex: (11) 98765-4321"
                    className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg text-xs text-[#22205A] focus:outline-none focus:border-[#F0B55E]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#22205A]">E-mail</label>
                  <input
                    type="email"
                    value={editingContact.email || ''}
                    onChange={(e) => setEditingContact({ ...editingContact, email: e.target.value })}
                    placeholder="cliente@email.com"
                    className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg text-xs text-[#22205A] focus:outline-none focus:border-[#F0B55E]"
                  />
                </div>
              </div>

              {/* Nascimento e Horário com Cálculo Astro.com Automático */}
              <div className="p-3 bg-purple-50/50 rounded-xl border border-purple-100 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#7C3AED]">
                  <Sparkles className="h-4 w-4" />
                  <span>Cálculo Automático de Idade & Mapa Natal (Astro.com)</span>
                </div>

                {(() => {
                  const dateParts = (editingContact.dataNascimento || '').split('/');
                  const bDay = dateParts[0] || '';
                  const bMonth = dateParts[1] || '';
                  const bYear = dateParts[2] || '';
                  const timeParts = (editingContact.horarioNascimento || '').split(':');
                  const bHour = timeParts[0] || '';
                  const bMinute = timeParts[1] || '';
                  return (
                    <AstralBirthFields
                      birthDay={bDay}
                      birthMonth={bMonth}
                      birthYear={bYear}
                      birthHour={bHour}
                      birthMinute={bMinute}
                      birthState={editingContact.uf || ''}
                      birthCity={editingContact.cidade || ''}
                      required={false}
                      compact
                      inputClassName="w-full px-2.5 py-2 bg-white border border-[#DCD6CC] rounded-lg text-xs text-[#22205A] focus:outline-none focus:border-[#7C3AED]"
                      onChange={(patch) => {
                        const nextDay = patch.birthDay !== undefined ? patch.birthDay : bDay;
                        const nextMonth = patch.birthMonth !== undefined ? patch.birthMonth : bMonth;
                        const nextYear = patch.birthYear !== undefined ? patch.birthYear : bYear;
                        const nextDate =
                          patch.birthDay !== undefined || patch.birthMonth !== undefined || patch.birthYear !== undefined
                            ? `${nextDay}/${nextMonth}/${nextYear}`
                            : editingContact.dataNascimento || '';
                        const nextHour = patch.birthHour !== undefined ? patch.birthHour : bHour;
                        const nextMin = patch.birthMinute !== undefined ? patch.birthMinute : bMinute;
                        const nextTime =
                          patch.birthHour !== undefined || patch.birthMinute !== undefined
                            ? `${nextHour || '12'}:${nextMin || '00'}`
                            : editingContact.horarioNascimento || '';
                        const nextUf = patch.birthState !== undefined ? patch.birthState : editingContact.uf || '';
                        const nextCity = patch.birthCity !== undefined ? patch.birthCity : editingContact.cidade || '';

                        if (nextDate !== (editingContact.dataNascimento || '') || nextTime !== (editingContact.horarioNascimento || '')) {
                          handleModalBirthChange(nextDate, nextTime);
                        }
                        if (patch.birthState !== undefined || patch.birthCity !== undefined) {
                          setEditingContact((prev) =>
                            prev ? { ...prev, uf: nextUf, cidade: nextCity } : prev
                          );
                        }
                      }}
                    />
                  );
                })()}

                {editingContact.idade !== undefined && (
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#22205A] pt-1">
                    <span>Idade: <strong>{editingContact.idade} anos</strong></span>
                    <span>Sol: <strong>{editingContact.sol || '—'}</strong></span>
                    <span>Lua: <strong>{editingContact.lua || '—'}</strong></span>
                    <span>Ascendente: <strong>{editingContact.ascendente || '—'}</strong></span>
                  </div>
                )}
              </div>

              {/* Patota Astral & Entrada */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#22205A]">Status Patota</label>
                  <select
                    value={editingContact.patotaStatus || 'Não Assinante'}
                    onChange={(e) => setEditingContact({ ...editingContact, patotaStatus: e.target.value as any })}
                    className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg text-xs text-[#22205A] focus:outline-none focus:border-[#F0B55E]"
                  >
                    <option value="Ativo">Ativo (Comprou)</option>
                    <option value="Inativo">Cancelado / Inativo</option>
                    <option value="Não Assinante">Não Assinante</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#22205A]">Plano Patota</label>
                  <select
                    value={editingContact.patotaAssinatura || '—'}
                    onChange={(e) => setEditingContact({ ...editingContact, patotaAssinatura: e.target.value as any })}
                    className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg text-xs text-[#22205A] focus:outline-none focus:border-[#F0B55E]"
                  >
                    <option value="—">—</option>
                    <option value="Mensal">Mensal</option>
                    <option value="Trimestral">Trimestral</option>
                    <option value="Semestral">Semestral</option>
                    <option value="Anual">Anual</option>
                    <option value="Bonificado">Bonificado</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#22205A]">Data da Compra</label>
                  <input
                    type="text"
                    value={editingContact.clienteDesde || ''}
                    onChange={(e) => setEditingContact({ ...editingContact, clienteDesde: e.target.value })}
                    placeholder="Ex: 27/02/2025"
                    className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg text-xs text-[#22205A] focus:outline-none focus:border-[#F0B55E]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#22205A]">Última Entrega</label>
                  <input
                    type="text"
                    value={editingContact.ultimaEntrega || ''}
                    onChange={(e) => setEditingContact({ ...editingContact, ultimaEntrega: e.target.value })}
                    placeholder="Ex: 14/03/2026"
                    className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg text-xs text-[#22205A] focus:outline-none focus:border-[#F0B55E]"
                  />
                </div>
              </div>

              {/* Anotações */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#22205A]">Anotações / Histórico</label>
                <textarea
                  rows={3}
                  value={editingContact.notes || ''}
                  onChange={(e) => setEditingContact({ ...editingContact, notes: e.target.value })}
                  placeholder="Informações adicionais sobre atendimentos, mapa e preferências do cliente..."
                  className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg text-xs text-[#22205A] focus:outline-none focus:border-[#F0B55E]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#F0EBE1]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#DCD6CC] bg-white text-[#554F70] text-xs font-bold hover:bg-[#FAF8F5]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#22205A] text-[#F0B55E] text-xs font-bold uppercase tracking-wider hover:bg-[#1B1948]"
                >
                  Salvar Cadastro
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMAÇÃO: REMOVER DO GRUPO (NUNCA EXCLUI DO CRM GERAL) */}
      {groupRemovalTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white border border-[#E5E0D8] rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600 shrink-0">
                <UserMinus className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3 className="font-heading text-base font-black text-[#22205A]">
                  Realmente deseja remover essa pessoa desse grupo?
                </h3>
                <p className="text-xs text-[#68638C] leading-relaxed">
                  <strong>{groupRemovalTarget.contact.fullName}</strong> será removida(o) apenas da guia{' '}
                  <strong>
                    {groupRemovalTarget.group === 'patota'
                      ? 'Patota'
                      : groupRemovalTarget.group === 'bussola'
                      ? 'Bússola'
                      : 'Mapa Astral'}
                  </strong>
                  . O cadastro completo continuará salvo normalmente no <strong>CRM Geral</strong>.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#F0EBE1]">
              <button
                type="button"
                disabled={isProcessingGroupRemoval}
                onClick={() => setGroupRemovalTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#DCD6CC] bg-white hover:bg-[#FAF8F5] text-xs font-bold text-[#554F70] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isProcessingGroupRemoval}
                onClick={handleConfirmGroupRemoval}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {isProcessingGroupRemoval ? 'Removendo...' : 'Sim, remover do grupo'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMAÇÃO: EXCLUSÃO DEFINITIVA (SOMENTE CRM GERAL) */}
      {deleteConfirmTarget && activeSubTab === 'geral' && !patotaOnly && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white border border-[#E5E0D8] rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-red-50 text-red-600 shrink-0">
                <Trash2 className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3 className="font-heading text-base font-black text-[#22205A]">
                  Excluir cadastro do CRM Geral?
                </h3>
                <p className="text-xs text-[#68638C] leading-relaxed">
                  Deseja excluir <strong>{deleteConfirmTarget.name}</strong> da base principal do CRM? Uma cópia de
                  segurança ficará disponível em <strong>Recuperar Excluídos</strong> caso precise restaurar depois.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#F0EBE1]">
              <button
                type="button"
                disabled={isDeletingContact}
                onClick={() => setDeleteConfirmTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#DCD6CC] bg-white hover:bg-[#FAF8F5] text-xs font-bold text-[#554F70] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeletingContact}
                onClick={handleConfirmDeleteContact}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {isDeletingContact ? 'Excluindo...' : 'Sim, excluir cadastro'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: RECUPERAR CONTATOS EXCLUÍDOS */}
      {isRecoveryModalOpen && !patotaOnly && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white border border-[#E5E0D8] rounded-2xl w-full max-w-2xl p-6 space-y-4 shadow-2xl max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-[#F0EBE1] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-50 text-[#D99426]">
                  <RotateCcw className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-heading text-lg font-black text-[#22205A]">
                    Recuperar Contatos Excluídos ({recoverableContacts.length})
                  </h3>
                  <p className="text-xs text-[#68638C]">
                    Compara o CRM atual com a lixeira recente e com a base original cadastrada.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsRecoveryModalOpen(false)}
                className="text-[#68638C] hover:text-[#22205A] text-lg font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {recoverableContacts.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
                <p className="text-sm font-bold text-[#22205A]">
                  Nenhum contato ausente encontrado na lixeira ou na base original!
                </p>
                <p className="text-xs text-[#68638C] max-w-md mx-auto">
                  Todos os registros da base oficial estão ativos no CRM. A partir de agora, qualquer exclusão futura
                  também fica salva automaticamente aqui para restauração em 1 clique.
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between text-xs bg-[#FAF8F5] border border-[#E5E0D8] rounded-xl px-3.5 py-2.5">
                  <span className="text-[#554F70] font-semibold">
                    {selectedRecoverIds.length} de {recoverableContacts.length} selecionado(s) para restaurar
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedRecoverIds.length === recoverableContacts.length) {
                        setSelectedRecoverIds([]);
                      } else {
                        setSelectedRecoverIds(recoverableContacts.map((r) => r.contact.id));
                      }
                    }}
                    className="text-[#22205A] font-bold underline cursor-pointer"
                  >
                    {selectedRecoverIds.length === recoverableContacts.length ? 'Desmarcar todos' : 'Selecionar todos'}
                  </button>
                </div>

                <div className="overflow-y-auto flex-1 divide-y divide-[#F0EBE1] border border-[#E5E0D8] rounded-xl">
                  {recoverableContacts.map(({ contact, source, deletedAt }) => {
                    const checked = selectedRecoverIds.includes(contact.id);
                    return (
                      <div
                        key={contact.id}
                        className="p-3.5 flex items-center justify-between gap-3 hover:bg-[#FAF8F5] transition-colors"
                      >
                        <label className="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedRecoverIds((prev) => Array.from(new Set([...prev, contact.id])));
                              } else {
                                setSelectedRecoverIds((prev) => prev.filter((id) => id !== contact.id));
                              }
                            }}
                            className="mt-1 accent-[#22205A]"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-xs text-[#22205A] truncate">{contact.fullName}</span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  source === 'lixeira'
                                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                                }`}
                              >
                                {source === 'lixeira'
                                  ? 'Excluído recentemente'
                                  : source === 'base_original'
                                  ? 'Base original CRM'
                                  : source === 'bussolas'
                                  ? 'Registro de Bússola'
                                  : source === 'mapas'
                                  ? 'Registro de Mapa Natal'
                                  : 'Registro de Pedido'}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#68638C] mt-0.5 truncate">
                              {contact.email || 'Sem e-mail'} · {contact.whatsapp || 'Sem WhatsApp'}
                              {contact.sol ? ` · Sol em ${contact.sol}` : ''}
                              {deletedAt ? ` · Excluído em ${new Date(deletedAt).toLocaleDateString('pt-BR')}` : ''}
                            </div>
                          </div>
                        </label>
                        <button
                          type="button"
                          disabled={isRestoringContacts}
                          onClick={() => handleRestoreContacts([contact.id])}
                          className="px-3 py-1.5 rounded-lg bg-[#22205A] hover:bg-[#1B1948] text-[#F0B55E] text-[11px] font-bold shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          Restaurar
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#F0EBE1]">
                  <button
                    type="button"
                    disabled={isRestoringContacts}
                    onClick={() => setIsRecoveryModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl border border-[#DCD6CC] bg-white hover:bg-[#FAF8F5] text-xs font-bold text-[#554F70] cursor-pointer"
                  >
                    Fechar
                  </button>
                  <button
                    type="button"
                    disabled={isRestoringContacts || selectedRecoverIds.length === 0}
                    onClick={() => handleRestoreContacts()}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>
                      {isRestoringContacts
                        ? 'Restaurando...'
                        : `Restaurar Selecionados (${selectedRecoverIds.length})`}
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
