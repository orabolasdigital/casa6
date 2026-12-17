/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Módulo: Calculadora Astral (Mapa Natal em 3 Etapas + Central da Bússola)
 *
 * Fluxo Sequencial Oficial do Mapa Natal (apenas clientes cadastrados no CRM):
 *   1. Mapa do Cliente (CRM): Seleção obrigatória no CRM + Mandala, Planetas & Casas, Matriz de Aspectos e Interpretações
 *   2. Análise da Bianca: Colar resumo da reunião + Calculadora formatadora em Índice & Checkpoints editáveis
 *   3. Mapa para Envio: Documento completo formatado (Mapa + Análise da Bianca) com envio automático por E-mail e PDF por WhatsApp
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Compass,
  Sparkles,
  Send,
  Mail,
  Download,
  User,
  Search,
  Calendar,
  Clock,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Layers,
  FileText,
  PieChart,
  Flame,
  Globe2,
  Wind,
  Droplet,
  BookOpen,
  ArrowRight,
  Plus,
  Trash2,
  Check,
  ListChecks,
  Wand2,
  Eye,
  UserPlus,
  Tag,
  Save
} from 'lucide-react';
import { CRMContactDetail, subscribeCRMContacts } from '../../../services/crmService';
import {
  ASTRO_SIGNS,
  calculateFullNatalChart,
  NatalChartData,
  PlanetPosition,
  SIGN_SYMBOLS,
  ELEMENT_COLORS
} from '../../../utils/astroEngine';
import {
  BiancaLibraryItem,
  NatalAspectEntry,
  NatalCheckpointSection,
  NatalHouseOverride,
  NatalInterpretationEntry,
  NatalMapAnalysisRecord,
  NatalPlanetOverride,
  applyNatalOverrides,
  buildDefaultAspectEntries,
  buildDefaultCosmicEntries,
  deleteBiancaLibraryItem,
  downloadNatalMapPDF,
  formatBiancaNotesToCheckpoints,
  generateNatalMapPdfFile,
  saveBiancaLibraryItem,
  saveNatalAnalysisRecord,
  sendNatalMapByEmail,
  sendNatalMapByWhatsApp,
  subscribeBiancaNatalLibrary,
  subscribeNatalAnalyses
} from '../../../services/natalMapService';
import { AstroChartMandala } from '../../../components/AstroChartMandala';
import { BussolaEngineManager } from './BussolaEngineManager';
import { AvulsoClientModal } from '../../../components/admin/AvulsoClientModal';
import {
  EmailDispatchCandidate,
  EmailDispatchConfirmModal,
  EmailDispatchResultSummary
} from '../../../components/admin/EmailDispatchConfirmModal';

type CalculatorMainTab = 'mapa_natal' | 'bussola';
type NatalWorkflowStep = 'mapa_crm' | 'analise_bianca' | 'mapa_envio';
type NatalTechnicalSubTab = 'mandala' | 'planetas' | 'aspectos' | 'interpretacoes';

export const OperationsCalculator: React.FC<{
  initialContactId?: string;
  initialMainTab?: CalculatorMainTab;
}> = ({ initialContactId, initialMainTab }) => {
  const [contacts, setContacts] = useState<CRMContactDetail[]>([]);
  const [selectedContactId, setSelectedContactId] = useState<string>(initialContactId || '');
  const [crmSearch, setCrmSearch] = useState<string>('');

  const [mainTab, setMainTab] = useState<CalculatorMainTab>(initialMainTab || 'mapa_natal');
  const [natalStep, setNatalStep] = useState<NatalWorkflowStep>('mapa_crm');
  const [natalTechTab, setNatalTechTab] = useState<NatalTechnicalSubTab>('mandala');

  // Mapa Astral Calculado exclusivamente a partir do cliente selecionado no CRM
  const [chartData, setChartData] = useState<NatalChartData | null>(null);
  const [selectedPlanetDetail, setSelectedPlanetDetail] = useState<PlanetPosition | null>(null);

  // Análises salvas no Firestore (tempo real entre todos os logins)
  const [analysesMap, setAnalysesMap] = useState<Record<string, NatalMapAnalysisRecord>>({});

  // Estado editável da Etapa 2 (Análise da Bianca)
  const [rawMeetingNotes, setRawMeetingNotes] = useState<string>('');
  const [checkpoints, setCheckpoints] = useState<NatalCheckpointSection[]>([]);
  const [closingMessage, setClosingMessage] = useState<string>(
    'Que este mapa seja um guia vivo de lucidez, acolhimento e direção para cada escolha da sua jornada.'
  );
  const [isSavingAnalysis, setIsSavingAnalysis] = useState<boolean>(false);
  const [isSendingEmail, setIsSendingEmail] = useState<boolean>(false);

  // Notificações e Modais
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [emailDispatchModal, setEmailDispatchModal] = useState<{
    open: boolean;
    title: string;
    subtitle?: string;
    contactIds: string[];
    initialSelectedIds?: string[];
    initialMode?: 'choose' | 'select';
  } | null>(null);
  const [avulsoModalOpen, setAvulsoModalOpen] = useState<boolean>(false);
  const [customPlanets, setCustomPlanets] = useState<Record<string, NatalPlanetOverride>>({});
  const [customHouses, setCustomHouses] = useState<Record<string, NatalHouseOverride>>({});
  const [customInterpretations, setCustomInterpretations] = useState<Record<string, string>>({});
  const [customAspects, setCustomAspects] = useState<NatalAspectEntry[] | undefined>(undefined);
  const [customCosmicEntries, setCustomCosmicEntries] = useState<NatalInterpretationEntry[] | undefined>(undefined);
  const [biancaLibrary, setBiancaLibrary] = useState<BiancaLibraryItem[]>([]);
  const [isSavingInterpretation, setIsSavingInterpretation] = useState<boolean>(false);
  const [isSavingChartOverrides, setIsSavingChartOverrides] = useState<boolean>(false);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string>('');
  const [isGeneratingPdfPreview, setIsGeneratingPdfPreview] = useState<boolean>(false);

  // Assinaturas em tempo real: CRM + Análises de Mapa Natal
  useEffect(() => {
    const unsubContacts = subscribeCRMContacts((list) => {
      const sorted = [...list].sort((a, b) =>
        (a.fullName || a.nome || '').localeCompare(b.fullName || b.nome || '', 'pt-BR')
      );
      setContacts(sorted);
      setSelectedContactId((prevId) => {
        if (prevId && sorted.some((c) => c.id === prevId)) return prevId;
        const withBirth = sorted.find((c) => Boolean(c.dataNascimento));
        return (withBirth || sorted[0])?.id || '';
      });
    });

    const unsubAnalyses = subscribeNatalAnalyses((map) => {
      setAnalysesMap(map);
    });

    const unsubLibrary = subscribeBiancaNatalLibrary((items) => {
      setBiancaLibrary(items);
    });

    return () => {
      unsubContacts();
      unsubAnalyses();
      unsubLibrary();
    };
  }, []);

  // Lista filtrada pela busca do CRM
  const filteredContacts = useMemo(() => {
    const q = crmSearch.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter((c) => {
      return (
        (c.fullName || '').toLowerCase().includes(q) ||
        (c.nome || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.whatsapp || '').includes(q) ||
        (c.cidade || '').toLowerCase().includes(q)
      );
    });
  }, [contacts, crmSearch]);

  const currentContact = useMemo(
    () => contacts.find((c) => c.id === selectedContactId) || null,
    [contacts, selectedContactId]
  );

  // Recalcula o Mapa Natal sempre que o cliente selecionado ou seus dados de nascimento mudarem
  useEffect(() => {
    if (!currentContact) {
      setChartData(null);
      return;
    }

    const calculated = calculateFullNatalChart(
      currentContact.fullName || currentContact.nome || 'Cliente CRM',
      currentContact.dataNascimento || '15/05/1992',
      currentContact.horarioNascimento || '12:00',
      currentContact.cidade || 'São Paulo',
      currentContact.uf || 'SP'
    );
    setChartData(calculated);
    setSelectedPlanetDetail(calculated.planets[0] || null);
  }, [
    currentContact?.id,
    currentContact?.fullName,
    currentContact?.nome,
    currentContact?.dataNascimento,
    currentContact?.horarioNascimento,
    currentContact?.cidade,
    currentContact?.uf
  ]);

  // Carrega a Análise salva da Bianca apenas quando trocar o cliente selecionado
  useEffect(() => {
    if (!currentContact) return;
    const saved = analysesMap[currentContact.id];
    if (saved) {
      setRawMeetingNotes(saved.rawMeetingNotes || '');
      setCheckpoints(saved.checkpoints || []);
      setCustomPlanets(saved.customPlanets || {});
      setCustomHouses(saved.customHouses || {});
      setCustomInterpretations(saved.customInterpretations || {});
      setCustomAspects(saved.customAspects);
      setCustomCosmicEntries(saved.customCosmicEntries);
      setClosingMessage(
        saved.closingMessage ||
          'Que este mapa seja um guia vivo de lucidez, acolhimento e direção para cada escolha da sua jornada.'
      );
    } else {
      setRawMeetingNotes('');
      setCheckpoints([]);
      setCustomPlanets({});
      setCustomHouses({});
      setCustomInterpretations({});
      setCustomAspects(undefined);
      setCustomCosmicEntries(undefined);
      setClosingMessage(
        'Que este mapa seja um guia vivo de lucidez, acolhimento e direção para cada escolha da sua jornada.'
      );
    }
  }, [currentContact?.id]);

  // Objeto consolidado da análise atual (usado na Etapa 2 e Etapa 3)
  const activeAnalysisRecord = useMemo<NatalMapAnalysisRecord | null>(() => {
    if (!currentContact) return null;
    const saved = analysesMap[currentContact.id];
    return {
      id: currentContact.id,
      contactId: currentContact.id,
      clientName: currentContact.fullName || currentContact.nome,
      clientEmail: currentContact.email || '',
      clientWhatsapp: currentContact.whatsapp || '',
      rawMeetingNotes,
      checkpoints,
      customPlanets,
      customHouses,
      customInterpretations,
      ...(customAspects !== undefined ? { customAspects } : {}),
      ...(customCosmicEntries !== undefined ? { customCosmicEntries } : {}),
      closingMessage,
      sentEmailAt: saved?.sentEmailAt,
      sentWhatsappAt: saved?.sentWhatsappAt,
      updatedAt: saved?.updatedAt || new Date().toISOString()
    };
  }, [
    currentContact,
    analysesMap,
    rawMeetingNotes,
    checkpoints,
    customPlanets,
    customHouses,
    customInterpretations,
    customAspects,
    customCosmicEntries,
    closingMessage
  ]);

  // Mapa Natal efetivo com todas as edições da Bianca aplicadas (Planetas, 12 Casas e Interpretações)
  const effectiveChartData = useMemo<NatalChartData | null>(() => {
    if (!chartData) return null;
    return applyNatalOverrides(chartData, activeAnalysisRecord);
  }, [chartData, activeAnalysisRecord]);

  // Prévia Oficial da Etapa 3: gera o PRÓPRIO ARQUIVO PDF OFICIAL (100% idêntico ao Download, WhatsApp, E-mail e Área de Membros!)
  useEffect(() => {
    if (natalStep !== 'mapa_envio' || !effectiveChartData) return;
    let cancelled = false;
    let createdUrl = '';
    setIsGeneratingPdfPreview(true);
    generateNatalMapPdfFile(effectiveChartData, activeAnalysisRecord)
      .then((res) => {
        if (cancelled) return;
        createdUrl = URL.createObjectURL(res.blob);
        setPdfPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return createdUrl;
        });
      })
      .catch(() => {
        if (!cancelled) setPdfPreviewUrl('');
      })
      .finally(() => {
        if (!cancelled) setIsGeneratingPdfPreview(false);
      });
    return () => {
      cancelled = true;
    };
  }, [natalStep, effectiveChartData, activeAnalysisRecord]);

  const handleSelectContact = (id: string) => {
    setSelectedContactId(id);
    const found = contacts.find((c) => c.id === id);
    if (found) {
      setNotification({
        type: 'success',
        text: `Cliente "${found.fullName || found.nome}" carregado do CRM e Mapa Natal calculado.`
      });
    }
  };

  // Calculadora da Etapa 2: transforma as anotações da Bianca em Índice + Checkpoints estruturados
  const handleFormatToCheckpoints = () => {
    if (!rawMeetingNotes.trim()) {
      setNotification({
        type: 'error',
        text: 'Cole primeiro o texto com o resumo e anotações da reunião da Bianca antes de formatar.'
      });
      return;
    }

    const formatted = formatBiancaNotesToCheckpoints(rawMeetingNotes, chartData);
    setCheckpoints(formatted);
    setNotification({
      type: 'success',
      text: `Anotações formatadas com sucesso em ${formatted.length} checkpoint(s) com índice! Você pode editar qualquer ponto abaixo antes de salvar.`
    });
  };

  const handleSaveAnalysis = async (advanceToDelivery = false) => {
    if (!currentContact || !activeAnalysisRecord) {
      setNotification({ type: 'error', text: 'Selecione um cliente do CRM na Etapa 1.' });
      return;
    }

    let finalCheckpoints = checkpoints;
    if (finalCheckpoints.length === 0 && rawMeetingNotes.trim()) {
      finalCheckpoints = formatBiancaNotesToCheckpoints(rawMeetingNotes, chartData);
      setCheckpoints(finalCheckpoints);
    }

    setIsSavingAnalysis(true);
    try {
      const saved = await saveNatalAnalysisRecord({
        ...activeAnalysisRecord,
        checkpoints: finalCheckpoints
      });
      setAnalysesMap((prev) => ({ ...prev, [saved.contactId]: saved }));
      setNotification({
        type: 'success',
        text: `Análise da Bianca para "${currentContact.fullName || currentContact.nome}" salva em tempo real (${finalCheckpoints.length} checkpoint(s))!`
      });
      if (advanceToDelivery) {
        setNatalStep('mapa_envio');
        // TRAVA DE SEGURANÇA: nunca dispara automaticamente — pergunta se deseja enviar agora, selecionar alguns ou não enviar
        const allReadyIds = Array.from(
          new Set([currentContact.id, ...Object.keys(analysesMap)])
        );
        setEmailDispatchModal({
          open: true,
          title: `Mapa Natal Pronto! Deseja disparar por e-mail agora?`,
          subtitle: `Dossiê de "${currentContact.fullName || currentContact.nome}" salvo com sucesso. Nenhum e-mail foi disparado automaticamente.`,
          contactIds: allReadyIds,
          initialSelectedIds: [currentContact.id],
          initialMode: allReadyIds.length > 1 ? 'select' : 'choose'
        });
      }
    } finally {
      setIsSavingAnalysis(false);
    }
  };

  const handleAddCheckpoint = () => {
    setCheckpoints((prev) => [
      ...prev,
      {
        id: `cp_${Date.now()}`,
        order: prev.length + 1,
        title: 'Novo Ponto da Análise',
        items: ['Descreva aqui o direcionamento deste checkpoint...']
      }
    ]);
  };

  const handleUpdateCheckpointTitle = (idx: number, title: string) => {
    setCheckpoints((prev) => prev.map((cp, i) => (i === idx ? { ...cp, title } : cp)));
  };

  const handleUpdateCheckpointItems = (idx: number, multilineText: string) => {
    const items = multilineText
      .split('\n')
      .map((l) => l.replace(/^\s*[-•*]\s*/, '').trim())
      .filter(Boolean);
    setCheckpoints((prev) => prev.map((cp, i) => (i === idx ? { ...cp, items } : cp)));
  };

  const handleRemoveCheckpoint = (idx: number) => {
    setCheckpoints((prev) =>
      prev
        .filter((_, i) => i !== idx)
        .map((cp, newIdx) => ({ ...cp, order: newIdx + 1 }))
    );
  };

  const buildResolvedAnalysisRecord = (): NatalMapAnalysisRecord | null => {
    if (!activeAnalysisRecord) return null;
    if (activeAnalysisRecord.checkpoints.length === 0 && activeAnalysisRecord.rawMeetingNotes.trim()) {
      const autoFormatted = formatBiancaNotesToCheckpoints(activeAnalysisRecord.rawMeetingNotes, chartData);
      setCheckpoints(autoFormatted);
      return { ...activeAnalysisRecord, checkpoints: autoFormatted };
    }
    return activeAnalysisRecord;
  };

  const handleDownloadOfficialPDF = async () => {
    if (!chartData) return;
    const resolvedAnalysis = buildResolvedAnalysisRecord();
    if (resolvedAnalysis) {
      const persisted = await saveNatalAnalysisRecord(resolvedAnalysis);
      setAnalysesMap((prev) => ({ ...prev, [persisted.contactId]: persisted }));
    }
    const fileName = await downloadNatalMapPDF(chartData, resolvedAnalysis);
    setNotification({
      type: 'success',
      text: `Arquivo PDF "${fileName}" gerado com Mandala, Resumo e Checkpoints da Bianca!`
    });
  };

  const openNatalEmailDispatchModal = async (scope: 'current' | 'all_saved') => {
    if (!currentContact || !chartData) return;
    const resolvedAnalysis = buildResolvedAnalysisRecord();
    if (resolvedAnalysis) {
      const persisted = await saveNatalAnalysisRecord(resolvedAnalysis);
      setAnalysesMap((prev) => ({ ...prev, [persisted.contactId]: persisted }));
    }

    if (scope === 'all_saved') {
      const allReadyIds = Array.from(new Set([currentContact.id, ...Object.keys(analysesMap)]));
      setEmailDispatchModal({
        open: true,
        title: `Disparar Mapas Natais por E-mail (${allReadyIds.length} prontos)`,
        subtitle: 'Escolha enviar para todos os clientes com Mapa Natal salvo, selecionar alguns ou cancelar.',
        contactIds: allReadyIds,
        initialMode: 'choose'
      });
      return;
    }

    setEmailDispatchModal({
      open: true,
      title: `Confirmar Disparo de E-mail — Mapa Natal`,
      subtitle: `Destinatário: ${currentContact.fullName || currentContact.nome}. Nenhum e-mail é enviado sem sua confirmação.`,
      contactIds: [currentContact.id],
      initialSelectedIds: [currentContact.id],
      initialMode: 'choose'
    });
  };

  const executeNatalEmailDispatch = async (
    selectedIds: string[],
    onProgress: (done: number, total: number, currentName?: string) => void
  ): Promise<EmailDispatchResultSummary> => {
    if (selectedIds.length === 0) {
      return { sent: 0, scheduledForNextDays: 0, rejected: 0, failed: 0, message: 'Nenhum cliente selecionado.' };
    }

    setIsSendingEmail(true);
    let sent = 0;
    let scheduledForNextDays = 0;
    let rejected = 0;
    let failed = 0;
    const details: NonNullable<EmailDispatchResultSummary['details']> = [];

    try {
      for (let i = 0; i < selectedIds.length; i++) {
        const contactId = selectedIds[i];
        const targetContact = contacts.find((c) => c.id === contactId);
        if (!targetContact) continue;

        onProgress(i + 1, selectedIds.length, targetContact.fullName || targetContact.nome);

        const isCurrent = currentContact?.id === targetContact.id;
        const targetChart: NatalChartData =
          isCurrent && chartData
            ? chartData
            : calculateFullNatalChart(
                targetContact.fullName || targetContact.nome || 'Cliente CRM',
                targetContact.dataNascimento || '15/05/1992',
                targetContact.horarioNascimento || '12:00',
                targetContact.cidade || 'São Paulo',
                targetContact.uf || 'SP'
              );

        const savedAnalysis: NatalMapAnalysisRecord =
          (isCurrent ? buildResolvedAnalysisRecord() : analysesMap[targetContact.id]) || {
            id: targetContact.id,
            contactId: targetContact.id,
            clientName: targetContact.fullName || targetContact.nome,
            clientEmail: targetContact.email || '',
            clientWhatsapp: targetContact.whatsapp || targetContact.telefone || '',
            rawMeetingNotes: '',
            checkpoints: [],
            closingMessage,
            updatedAt: new Date().toISOString()
          };

        const persisted = await saveNatalAnalysisRecord(savedAnalysis);
        const res = await sendNatalMapByEmail({
          contact: targetContact,
          chartData: targetChart,
          analysis: persisted
        });

        if (res.updatedRecord) {
          setAnalysesMap((prev) => ({ ...prev, [res.updatedRecord!.contactId]: res.updatedRecord! }));
        }

        if (res.ok) {
          if (res.message.toLowerCase().includes('agendado')) {
            scheduledForNextDays++;
            details.push({
              name: targetContact.fullName || targetContact.nome,
              email: targetContact.email || '',
              status: 'queued',
              error: res.message
            });
          } else {
            sent++;
            details.push({
              name: targetContact.fullName || targetContact.nome,
              email: targetContact.email || '',
              status: 'sent'
            });
          }
        } else {
          const isRej = res.message.toLowerCase().includes('rejeitado') || res.message.toLowerCase().includes('inválido');
          if (isRej) rejected++;
          else failed++;
          details.push({
            name: targetContact.fullName || targetContact.nome,
            email: targetContact.email || '',
            status: isRej ? 'rejected' : 'failed',
            error: res.message
          });
        }
      }

      const parts: string[] = [];
      if (sent > 0) parts.push(`${sent} Mapa(s) Natal(is) enviado(s) por e-mail`);
      if (scheduledForNextDays > 0) parts.push(`${scheduledForNextDays} agendado(s) para o próximo dia`);
      if (rejected > 0) parts.push(`${rejected} rejeitado(s)`);
      if (failed > 0) parts.push(`${failed} com falha`);

      const summaryMsg = parts.length > 0 ? `Disparo finalizado: ${parts.join(' • ')}.` : 'Nenhum envio realizado.';
      setNotification({
        type: rejected > 0 || failed > 0 ? 'error' : 'success',
        text: summaryMsg
      });

      return {
        sent,
        scheduledForNextDays,
        rejected,
        failed,
        message: summaryMsg,
        details
      };
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handleDeliverWhatsApp = async () => {
    if (!currentContact || !chartData) return;
    const resolvedAnalysis = buildResolvedAnalysisRecord();
    if (!resolvedAnalysis) return;
    const persisted = await saveNatalAnalysisRecord(resolvedAnalysis);
    const res = await sendNatalMapByWhatsApp({
      contact: currentContact,
      chartData,
      analysis: persisted
    });
    if (res.mode === 'missing_phone') {
      setNotification({
        type: 'error',
        text: `Nenhum número de WhatsApp válido encontrado no cadastro de "${currentContact.fullName || currentContact.nome}". Cadastre o telefone no CRM antes de enviar o PDF.`
      });
      return;
    }
    setAnalysesMap((prev) => ({ ...prev, [res.record.contactId]: res.record }));
    setNotification({
      type: 'success',
      text: `Arquivo PDF "${res.fileName}" baixado e WhatsApp Web de "${currentContact.fullName || currentContact.nome}" aberto! Basta anexar o PDF na conversa.`
    });
  };

  const savedAnalysesCount = Object.keys(analysesMap).length;

  return (
    <div className="space-y-6 animate-fadeIn text-[#22205A]">
      {/* 2 ABAS PRINCIPAIS: MAPA NATAL E BÚSSOLA */}
      <div className="flex border-b border-[#E5E0D8] gap-2 pb-px">
        <button
          onClick={() => setMainTab('mapa_natal')}
          className={`py-3 px-6 text-xs sm:text-sm font-heading font-black uppercase tracking-wider rounded-t-2xl transition-all cursor-pointer flex items-center gap-2.5 border-t border-l border-r ${
            mainTab === 'mapa_natal'
              ? 'bg-white text-[#22205A] border-[#E5E0D8] border-b-white -mb-px shadow-xs'
              : 'text-[#68638C] hover:text-[#22205A] border-transparent hover:bg-white/50'
          }`}
        >
          <Sparkles className="h-4 w-4 text-[#D99426]" />
          <span>Mapa Natal</span>
        </button>

        <button
          onClick={() => setMainTab('bussola')}
          className={`py-3 px-6 text-xs sm:text-sm font-heading font-black uppercase tracking-wider rounded-t-2xl transition-all cursor-pointer flex items-center gap-2.5 border-t border-l border-r ${
            mainTab === 'bussola'
              ? 'bg-white text-[#22205A] border-[#E5E0D8] border-b-white -mb-px shadow-xs'
              : 'text-[#68638C] hover:text-[#22205A] border-transparent hover:bg-white/50'
          }`}
        >
          <Compass className="h-4 w-4 text-[#D99426]" />
          <span>Bússolas</span>
        </button>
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
          <button onClick={() => setNotification(null)} className="text-[#68638C] hover:text-[#22205A] cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* =========================================================================
          ABA 1: MAPA NATAL (FLUXO SEQUENCIAL EM 3 ETAPAS — EXCLUSIVO CLIENTES CRM)
          ========================================================================= */}
      {mainTab === 'mapa_natal' && (
        <div className="space-y-6">
          {/* Cabeçalho da Central de Mapa Natal */}
          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-[#22205A] text-[#F0B55E]">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-heading font-black text-base sm:text-lg text-[#22205A]">
                  Central de Mapa Natal (CRM & Geração Avulsa)
                </h2>
                <p className="text-xs text-[#68638C]">
                  Fluxo em 3 passos: 1. Mapa do Cliente (CRM ou Avulso) &rarr; 2. Análise da Bianca &rarr; 3. Mapa para Envio
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {currentContact && (
                <div className="flex flex-wrap items-center gap-2 text-xs bg-[#FAF8F5] border border-[#E5DEC9] rounded-xl px-3.5 py-2">
                  <User className="h-4 w-4 text-[#D99426] shrink-0" />
                  <span className="font-bold text-[#22205A]">{currentContact.fullName || currentContact.nome}</span>
                  {currentContact.tags?.includes('Avulso') && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold uppercase">
                      <Tag className="h-2.5 w-2.5" /> Avulso
                    </span>
                  )}
                  {chartData && (
                    <span className="text-[11px] text-[#68638C]">
                      &bull; ☉ {chartData.sunSign} &bull; ☽ {chartData.moonSign} &bull; ASC {chartData.ascendantSign}
                    </span>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setAvulsoModalOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-[#22205A] hover:bg-[#1B1948] text-[#F0B55E] text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>+ Cadastro Avulso</span>
              </button>
            </div>
          </div>

          {/* SUB-NAVEGAÇÃO SEQUENCIAL EM 3 ETAPAS (ESPELHADA NO PADRÃO DA BÚSSOLA) */}
          <div className="flex border-b border-[#E5E0D8] gap-1 overflow-x-auto pb-px">
            <button
              onClick={() => setNatalStep('mapa_crm')}
              className={`py-2.5 px-4 text-xs font-bold uppercase tracking-wider rounded-t-xl transition-all cursor-pointer flex items-center gap-2 border-t border-l border-r shrink-0 ${
                natalStep === 'mapa_crm'
                  ? 'bg-white text-[#22205A] border-[#E5E0D8] border-b-white -mb-px shadow-xs'
                  : 'text-[#68638C] hover:text-[#22205A] border-transparent'
              }`}
            >
              <User className="h-3.5 w-3.5 text-[#D99426]" />
              <span>1. Mapa do Cliente (CRM)</span>
            </button>

            <button
              onClick={() => setNatalStep('analise_bianca')}
              className={`py-2.5 px-4 text-xs font-bold uppercase tracking-wider rounded-t-xl transition-all cursor-pointer flex items-center gap-2 border-t border-l border-r shrink-0 ${
                natalStep === 'analise_bianca'
                  ? 'bg-white text-[#22205A] border-[#E5E0D8] border-b-white -mb-px shadow-xs'
                  : 'text-[#68638C] hover:text-[#22205A] border-transparent'
              }`}
            >
              <ListChecks className="h-3.5 w-3.5 text-[#D99426]" />
              <span>2. Análise da Bianca ({checkpoints.length})</span>
            </button>

            <button
              onClick={() => setNatalStep('mapa_envio')}
              className={`py-2.5 px-4 text-xs font-bold uppercase tracking-wider rounded-t-xl transition-all cursor-pointer flex items-center gap-2 border-t border-l border-r shrink-0 ${
                natalStep === 'mapa_envio'
                  ? 'bg-white text-[#22205A] border-[#E5E0D8] border-b-white -mb-px shadow-xs'
                  : 'text-[#68638C] hover:text-[#22205A] border-transparent'
              }`}
            >
              <Send className="h-3.5 w-3.5 text-[#D99426]" />
              <span>3. Mapa para Envio ({savedAnalysesCount})</span>
            </button>
          </div>

          {/* =================================================================
              ETAPA 1: SELEÇÃO EXCLUSIVA DE CLIENTE DO CRM + MAPA ASTRAL TÉCNICO
              ================================================================= */}
          {natalStep === 'mapa_crm' && (
            <div className="space-y-6">
              {/* Cartão de Seleção Exclusiva de Cliente do CRM (Sem consulta avulsa) */}
              <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 shadow-xs space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#F0EBE1] pb-3">
                  <div>
                    <div className="flex items-center gap-2 text-[#D99426] text-[11px] font-bold uppercase tracking-widest">
                      <User className="h-3.5 w-3.5" />
                      <span>Etapa 1 &bull; Seleção Obrigatória de Cliente do CRM</span>
                    </div>
                    <h3 className="font-heading font-black text-base text-[#22205A] mt-0.5">
                      Selecione o Cadastro do Cliente
                    </h3>
                    <p className="text-xs text-[#68638C]">
                      Apenas clientes cadastrados no CRM podem gerar Mapa Natal. Para um novo cliente, cadastre primeiro em <strong>Operações → Cadastros</strong>.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={!currentContact}
                    onClick={() => setNatalStep('analise_bianca')}
                    className="py-2.5 px-4 rounded-xl bg-[#22205A] hover:bg-[#1B1948] disabled:opacity-45 text-[#F0B55E] font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-xs cursor-pointer self-start lg:self-auto"
                  >
                    <span>Avançar para 2. Análise da Bianca</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Busca + Seletor CRM */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="md:col-span-5 relative">
                    <Search className="h-4 w-4 text-[#68638C] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={crmSearch}
                      onChange={(e) => setCrmSearch(e.target.value)}
                      placeholder="Filtrar cliente do CRM por nome, e-mail, WhatsApp ou cidade..."
                      className="w-full pl-9 pr-3 py-2.5 bg-[#FAF8F5] border border-[#DCD6CC] focus:border-[#F0B55E] rounded-xl text-xs text-[#22205A] focus:outline-none"
                    />
                  </div>

                  <div className="md:col-span-7">
                    <select
                      value={selectedContactId}
                      onChange={(e) => handleSelectContact(e.target.value)}
                      className="w-full bg-[#FAF8F5] border border-[#DCD6CC] focus:border-[#F0B55E] rounded-xl px-3 py-2.5 text-[#22205A] text-xs font-semibold focus:outline-none"
                    >
                      <option value="">
                        Selecione um cliente do CRM ({filteredContacts.length} disponível{filteredContacts.length === 1 ? '' : 'is'})...
                      </option>
                      {filteredContacts.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.fullName || c.nome} {c.dataNascimento ? `• ${c.dataNascimento}` : '• sem data nasc.'} {c.cidade ? `(${c.cidade}/${c.uf || ''})` : ''}
                          {analysesMap[c.id] ? ' ✓ Análise Salva' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Ficha Somente-Leitura dos Dados Natais oficiais do CRM */}
                {currentContact && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-2 border-t border-[#F0EBE1] text-xs">
                    <div className="bg-[#FAF8F5] border border-[#EAE5DC] rounded-xl px-3 py-2">
                      <span className="text-[10px] font-bold uppercase text-[#8C87A3] block">Cliente</span>
                      <strong className="text-[#22205A] truncate block">{currentContact.fullName || currentContact.nome}</strong>
                    </div>
                    <div className="bg-[#FAF8F5] border border-[#EAE5DC] rounded-xl px-3 py-2">
                      <span className="text-[10px] font-bold uppercase text-[#8C87A3] flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-[#D99426]" /> Nascimento
                      </span>
                      <strong className="text-[#22205A] font-mono">{currentContact.dataNascimento || 'Não informado'}</strong>
                    </div>
                    <div className="bg-[#FAF8F5] border border-[#EAE5DC] rounded-xl px-3 py-2">
                      <span className="text-[10px] font-bold uppercase text-[#8C87A3] flex items-center gap-1">
                        <Clock className="h-3 w-3 text-[#D99426]" /> Horário
                      </span>
                      <strong className="text-[#22205A] font-mono">{currentContact.horarioNascimento || '12:00 (padrão)'}</strong>
                    </div>
                    <div className="bg-[#FAF8F5] border border-[#EAE5DC] rounded-xl px-3 py-2">
                      <span className="text-[10px] font-bold uppercase text-[#8C87A3] flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-[#D99426]" /> Cidade / UF
                      </span>
                      <strong className="text-[#22205A] truncate block">
                        {currentContact.cidade || 'São Paulo'} {currentContact.uf ? `- ${currentContact.uf}` : ''}
                      </strong>
                    </div>
                    <div className="bg-[#FAF8F5] border border-[#EAE5DC] rounded-xl px-3 py-2">
                      <span className="text-[10px] font-bold uppercase text-[#8C87A3] block">E-mail (CRM)</span>
                      <strong className="text-[#22205A] truncate block" title={currentContact.email}>
                        {currentContact.email || '—'}
                      </strong>
                    </div>
                    <div className="bg-[#FAF8F5] border border-[#EAE5DC] rounded-xl px-3 py-2">
                      <span className="text-[10px] font-bold uppercase text-[#8C87A3] block">WhatsApp (CRM)</span>
                      <strong className="text-[#22205A] font-mono truncate block">{currentContact.whatsapp || '—'}</strong>
                    </div>
                  </div>
                )}
              </div>

              {/* Vistas Técnicas do Mapa Natal do Cliente Selecionado */}
              {chartData && (
                <div className="space-y-5">
                  <div className="flex border-b border-[#E5E0D8] gap-1 overflow-x-auto pb-px">
                    <button
                      onClick={() => setNatalTechTab('mandala')}
                      className={`py-2 px-4 text-xs font-bold uppercase tracking-wider rounded-t-xl transition-all cursor-pointer flex items-center gap-2 border-t border-l border-r shrink-0 ${
                        natalTechTab === 'mandala'
                          ? 'bg-white text-[#22205A] border-[#E5E0D8] border-b-white -mb-px shadow-xs'
                          : 'text-[#68638C] hover:text-[#22205A] border-transparent'
                      }`}
                    >
                      <Compass className="h-3.5 w-3.5 text-[#D99426]" />
                      <span>Mandala &amp; Síntese</span>
                    </button>

                    <button
                      onClick={() => setNatalTechTab('planetas')}
                      className={`py-2 px-4 text-xs font-bold uppercase tracking-wider rounded-t-xl transition-all cursor-pointer flex items-center gap-2 border-t border-l border-r shrink-0 ${
                        natalTechTab === 'planetas'
                          ? 'bg-white text-[#22205A] border-[#E5E0D8] border-b-white -mb-px shadow-xs'
                          : 'text-[#68638C] hover:text-[#22205A] border-transparent'
                      }`}
                    >
                      <Layers className="h-3.5 w-3.5 text-[#D99426]" />
                      <span>Planetas &amp; Casas</span>
                    </button>

                    <button
                      onClick={() => setNatalTechTab('aspectos')}
                      className={`py-2 px-4 text-xs font-bold uppercase tracking-wider rounded-t-xl transition-all cursor-pointer flex items-center gap-2 border-t border-l border-r shrink-0 ${
                        natalTechTab === 'aspectos'
                          ? 'bg-white text-[#22205A] border-[#E5E0D8] border-b-white -mb-px shadow-xs'
                          : 'text-[#68638C] hover:text-[#22205A] border-transparent'
                      }`}
                    >
                      <PieChart className="h-3.5 w-3.5 text-[#D99426]" />
                      <span>Matriz de Aspectos</span>
                    </button>

                    <button
                      onClick={() => setNatalTechTab('interpretacoes')}
                      className={`py-2 px-4 text-xs font-bold uppercase tracking-wider rounded-t-xl transition-all cursor-pointer flex items-center gap-2 border-t border-l border-r shrink-0 ${
                        natalTechTab === 'interpretacoes'
                          ? 'bg-white text-[#22205A] border-[#E5E0D8] border-b-white -mb-px shadow-xs'
                          : 'text-[#68638C] hover:text-[#22205A] border-transparent'
                      }`}
                    >
                      <BookOpen className="h-3.5 w-3.5 text-[#D99426]" />
                      <span>Interpretações Cósmicas</span>
                    </button>
                  </div>

                  {/* Vista 1: Mandala & Síntese */}
                  {natalTechTab === 'mandala' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                      <div className="lg:col-span-7 bg-white border border-[#E5E0D8] rounded-2xl p-6 shadow-xs flex flex-col items-center">
                        <div className="w-full flex items-center justify-between border-b border-[#F0EBE1] pb-3 mb-4">
                          <div>
                            <h3 className="font-heading font-black text-lg text-[#22205A]">
                              Roda Astrológica &amp; Mandala Geocêntrica
                            </h3>
                            <p className="text-xs text-[#68638C]">
                              {chartData.clientName} &bull; {chartData.birthDateStr} às {chartData.birthTimeStr} ({chartData.city} - {chartData.state})
                            </p>
                          </div>
                          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#FAF8F5] border border-[#DCD6CC] text-[#22205A]">
                            {chartData.age !== undefined ? `${chartData.age} anos` : 'Mapa Natal'}
                          </span>
                        </div>

                        <AstroChartMandala
                          chartData={chartData}
                          onSelectPlanet={(planet) => setSelectedPlanetDetail(planet)}
                        />
                      </div>

                      <div className="lg:col-span-5 space-y-4">
                        <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 shadow-xs space-y-3">
                          <h4 className="font-heading font-bold text-xs uppercase tracking-wider text-[#D99426] flex items-center gap-1.5 border-b border-[#F0EBE1] pb-2">
                            <Sparkles className="h-3.5 w-3.5" />
                            Tríade Principal (O Big 3 Cósmico)
                          </h4>

                          <div className="grid grid-cols-3 gap-2">
                            <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EAE5DC] text-center">
                              <span className="text-[10px] text-[#68638C] font-bold uppercase">Sol ☉</span>
                              <div className="font-heading font-bold text-sm text-[#22205A] mt-0.5">{chartData.sunSign}</div>
                              <div className="text-[10px] text-[#D99426] font-medium">Identidade</div>
                            </div>

                            <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EAE5DC] text-center">
                              <span className="text-[10px] text-[#68638C] font-bold uppercase">Lua ☽</span>
                              <div className="font-heading font-bold text-sm text-[#22205A] mt-0.5">{chartData.moonSign}</div>
                              <div className="text-[10px] text-[#D99426] font-medium">Emoções</div>
                            </div>

                            <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EAE5DC] text-center">
                              <span className="text-[10px] text-[#68638C] font-bold uppercase">Ascendente</span>
                              <div className="font-heading font-bold text-sm text-[#22205A] mt-0.5">{chartData.ascendantSign}</div>
                              <div className="text-[10px] text-[#D99426] font-medium">Expressão</div>
                            </div>
                          </div>

                          <div className="p-3 rounded-xl bg-purple-50/50 border border-purple-100 text-xs text-[#22205A] leading-relaxed">
                            <strong>Meio do Céu:</strong> {chartData.midheavenSign} &bull; {chartData.interpretations.vocation}
                          </div>
                        </div>

                        <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 shadow-xs space-y-3">
                          <div className="flex items-center justify-between border-b border-[#F0EBE1] pb-2">
                            <h4 className="font-heading font-bold text-xs uppercase tracking-wider text-[#22205A] flex items-center gap-1.5">
                              <Flame className="h-3.5 w-3.5 text-rose-500" />
                              Distribuição dos 4 Elementos
                            </h4>
                            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                              Dominante: {chartData.elementsBalance.dominant}
                            </span>
                          </div>

                          <div className="space-y-2.5 text-xs">
                            <div className="space-y-1">
                              <div className="flex justify-between font-semibold">
                                <span className="flex items-center gap-1 text-rose-600"><Flame className="h-3.5 w-3.5" /> Fogo</span>
                                <span>{chartData.elementsBalance.fogo.percentage}%</span>
                              </div>
                              <div className="w-full bg-[#FAF8F5] rounded-full h-2 border border-[#EAE5DC] overflow-hidden">
                                <div className="bg-rose-500 h-2 rounded-full" style={{ width: `${chartData.elementsBalance.fogo.percentage}%` }} />
                              </div>
                            </div>

                            <div className="space-y-1">
                              <div className="flex justify-between font-semibold">
                                <span className="flex items-center gap-1 text-emerald-700"><Globe2 className="h-3.5 w-3.5" /> Terra</span>
                                <span>{chartData.elementsBalance.terra.percentage}%</span>
                              </div>
                              <div className="w-full bg-[#FAF8F5] rounded-full h-2 border border-[#EAE5DC] overflow-hidden">
                                <div className="bg-emerald-600 h-2 rounded-full" style={{ width: `${chartData.elementsBalance.terra.percentage}%` }} />
                              </div>
                            </div>

                            <div className="space-y-1">
                              <div className="flex justify-between font-semibold">
                                <span className="flex items-center gap-1 text-amber-700"><Wind className="h-3.5 w-3.5" /> Ar</span>
                                <span>{chartData.elementsBalance.ar.percentage}%</span>
                              </div>
                              <div className="w-full bg-[#FAF8F5] rounded-full h-2 border border-[#EAE5DC] overflow-hidden">
                                <div className="bg-amber-500 h-2 rounded-full" style={{ width: `${chartData.elementsBalance.ar.percentage}%` }} />
                              </div>
                            </div>

                            <div className="space-y-1">
                              <div className="flex justify-between font-semibold">
                                <span className="flex items-center gap-1 text-blue-700"><Droplet className="h-3.5 w-3.5" /> Água</span>
                                <span>{chartData.elementsBalance.agua.percentage}%</span>
                              </div>
                              <div className="w-full bg-[#FAF8F5] rounded-full h-2 border border-[#EAE5DC] overflow-hidden">
                                <div className="bg-blue-500 h-2 rounded-full" style={{ width: `${chartData.elementsBalance.agua.percentage}%` }} />
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 shadow-xs space-y-3">
                          <div className="flex items-center justify-between border-b border-[#F0EBE1] pb-2">
                            <h4 className="font-heading font-bold text-xs uppercase tracking-wider text-[#22205A]">
                              Ritmos / Modalidades
                            </h4>
                            <span className="text-[11px] font-bold text-[#D99426]">{chartData.modalitiesBalance.dominant}</span>
                          </div>
                          <div className="grid grid-cols-3 gap-2 text-center text-xs">
                            <div className="p-2.5 rounded-xl bg-[#FAF8F5] border border-[#EAE5DC]">
                              <div className="text-[10px] text-[#68638C] font-bold">CARDINAL</div>
                              <div className="text-base font-bold text-[#22205A] mt-0.5">{chartData.modalitiesBalance.cardinal.percentage}%</div>
                            </div>
                            <div className="p-2.5 rounded-xl bg-[#FAF8F5] border border-[#EAE5DC]">
                              <div className="text-[10px] text-[#68638C] font-bold">FIXO</div>
                              <div className="text-base font-bold text-[#22205A] mt-0.5">{chartData.modalitiesBalance.fixo.percentage}%</div>
                            </div>
                            <div className="p-2.5 rounded-xl bg-[#FAF8F5] border border-[#EAE5DC]">
                              <div className="text-[10px] text-[#68638C] font-bold">MUTÁVEL</div>
                              <div className="text-base font-bold text-[#22205A] mt-0.5">{chartData.modalitiesBalance.mutavel.percentage}%</div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Vista 2: Planetas & Casas (100% editáveis pela Bianca — salva no Mapa Oficial) */}
                  {natalTechTab === 'planetas' && effectiveChartData && (() => {
                    const hasChartOverrides =
                      Object.keys(customPlanets).length > 0 || Object.keys(customHouses).length > 0;

                    const handleSaveChartOverrides = async () => {
                      if (!activeAnalysisRecord) return;
                      setIsSavingChartOverrides(true);
                      try {
                        const persisted = await saveNatalAnalysisRecord({
                          ...activeAnalysisRecord,
                          customPlanets,
                          customHouses
                        });
                        setAnalysesMap((prev) => ({ ...prev, [persisted.contactId]: persisted }));
                        setNotification({
                          type: 'success',
                          text: 'Alterações de Planetas e 12 Casas salvas! O PDF Oficial (Prévia, E-mail, WhatsApp e Área de Membros) já está atualizado.'
                        });
                      } catch {
                        setNotification({
                          type: 'error',
                          text: 'Erro ao salvar edições de Planetas e Casas.'
                        });
                      } finally {
                        setIsSavingChartOverrides(false);
                      }
                    };

                    const handleResetChartOverrides = async () => {
                      setCustomPlanets({});
                      setCustomHouses({});
                      if (activeAnalysisRecord) {
                        const persisted = await saveNatalAnalysisRecord({
                          ...activeAnalysisRecord,
                          customPlanets: {},
                          customHouses: {}
                        });
                        setAnalysesMap((prev) => ({ ...prev, [persisted.contactId]: persisted }));
                      }
                      setNotification({
                        type: 'success',
                        text: 'Cálculo original de Planetas e Casas restaurado.'
                      });
                    };

                    return (
                      <div className="space-y-4">
                        <div className="bg-[#FAF6EE] border border-[#E2D8C7] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                          <div className="text-xs text-[#22205A]">
                            <strong>Edição Direta de Planetas &amp; 12 Casas:</strong> ajuste qualquer signo, grau, minuto, casa ou movimento retrógrado e salve para travar no PDF padrão único.
                          </div>
                          <div className="flex items-center gap-2">
                            {hasChartOverrides && (
                              <button
                                type="button"
                                onClick={handleResetChartOverrides}
                                className="py-2 px-3 rounded-xl bg-white hover:bg-rose-50 border border-rose-200 text-rose-700 font-bold text-[11px] cursor-pointer"
                              >
                                Restaurar Cálculo Original
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isSavingChartOverrides}
                              onClick={handleSaveChartOverrides}
                              className="py-2 px-4 rounded-xl bg-[#22205A] hover:bg-[#1B1948] text-[#F0B55E] font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                            >
                              <Save className="h-3.5 w-3.5" />
                              <span>{isSavingChartOverrides ? 'Salvando...' : 'Salvar Planetas & Casas'}</span>
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                          <div className="lg:col-span-8 bg-white border border-[#E5E0D8] rounded-2xl overflow-hidden shadow-xs">
                            <div className="p-4 bg-[#FAF8F5] border-b border-[#E5E0D8] flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <Layers className="h-4 w-4 text-[#D99426]" />
                                <h3 className="font-heading font-bold text-sm text-[#22205A]">
                                  Posições Planetárias &amp; Corpos Celestes (Editável)
                                </h3>
                              </div>
                              <span className="text-xs text-[#68638C]">Placidus &bull; {effectiveChartData.planets.length} corpos</span>
                            </div>
                            <div className="overflow-x-auto">
                              <table className="w-full text-left text-xs text-[#554F70]">
                                <thead className="bg-[#FAF8F5] border-b border-[#EAE5DC] text-[#22205A] font-bold uppercase text-[10px]">
                                  <tr>
                                    <th className="py-2.5 px-2.5">Planeta</th>
                                    <th className="py-2.5 px-2">Signo</th>
                                    <th className="py-2.5 px-2">Grau / Min</th>
                                    <th className="py-2.5 px-2 text-center">Casa</th>
                                    <th className="py-2.5 px-2">Elemento</th>
                                    <th className="py-2.5 px-2">Movimento</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[#EAE5DC]">
                                  {effectiveChartData.planets.map((planet) => (
                                    <tr
                                      key={planet.id}
                                      onClick={() => setSelectedPlanetDetail(planet)}
                                      className={`hover:bg-[#FAF8F5] ${
                                        selectedPlanetDetail?.id === planet.id ? 'bg-[#F5F2EB]' : ''
                                      }`}
                                    >
                                      <td className="py-2 px-2.5 font-bold text-[#22205A] flex items-center gap-1.5 whitespace-nowrap">
                                        <span className="w-6 h-6 rounded-lg bg-[#22205A] text-[#F0B55E] flex items-center justify-center text-xs shrink-0">
                                          {planet.symbol}
                                        </span>
                                        <span>{planet.name}</span>
                                      </td>
                                      <td className="py-2 px-2" onClick={(e) => e.stopPropagation()}>
                                        <select
                                          value={planet.sign}
                                          onChange={(e) =>
                                            setCustomPlanets((prev) => ({
                                              ...prev,
                                              [planet.id]: { ...prev[planet.id], sign: e.target.value }
                                            }))
                                          }
                                          className="bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg px-2 py-1 text-xs font-semibold text-[#22205A]"
                                        >
                                          {ASTRO_SIGNS.map((s) => (
                                            <option key={s} value={s}>
                                              {SIGN_SYMBOLS[s]} {s}
                                            </option>
                                          ))}
                                        </select>
                                      </td>
                                      <td className="py-2 px-2 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                        <div className="inline-flex items-center gap-1 font-mono">
                                          <input
                                            type="number"
                                            min={0}
                                            max={29}
                                            value={planet.signDegree}
                                            onChange={(e) =>
                                              setCustomPlanets((prev) => ({
                                                ...prev,
                                                [planet.id]: { ...prev[planet.id], signDegree: Number(e.target.value) }
                                              }))
                                            }
                                            className="w-11 bg-[#FAF8F5] border border-[#DCD6CC] rounded-md px-1.5 py-0.5 text-center text-xs text-[#22205A]"
                                          />
                                          <span>°</span>
                                          <input
                                            type="number"
                                            min={0}
                                            max={59}
                                            value={planet.signMinute}
                                            onChange={(e) =>
                                              setCustomPlanets((prev) => ({
                                                ...prev,
                                                [planet.id]: { ...prev[planet.id], signMinute: Number(e.target.value) }
                                              }))
                                            }
                                            className="w-11 bg-[#FAF8F5] border border-[#DCD6CC] rounded-md px-1.5 py-0.5 text-center text-xs text-[#22205A]"
                                          />
                                          <span>&apos;</span>
                                        </div>
                                      </td>
                                      <td className="py-2 px-2 text-center" onClick={(e) => e.stopPropagation()}>
                                        <select
                                          value={planet.house}
                                          onChange={(e) =>
                                            setCustomPlanets((prev) => ({
                                              ...prev,
                                              [planet.id]: { ...prev[planet.id], house: Number(e.target.value) }
                                            }))
                                          }
                                          className="bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg px-2 py-1 text-xs font-bold text-[#D99426]"
                                        >
                                          {Array.from({ length: 12 }, (_, idx) => idx + 1).map((hNum) => (
                                            <option key={hNum} value={hNum}>
                                              Casa {hNum}
                                            </option>
                                          ))}
                                        </select>
                                      </td>
                                      <td className="py-2 px-2">
                                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${ELEMENT_COLORS[planet.element].bg}`}>
                                          {planet.element}
                                        </span>
                                      </td>
                                      <td className="py-2 px-2" onClick={(e) => e.stopPropagation()}>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setCustomPlanets((prev) => ({
                                              ...prev,
                                              [planet.id]: { ...prev[planet.id], isRetrograde: !planet.isRetrograde }
                                            }))
                                          }
                                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full cursor-pointer ${
                                            planet.isRetrograde
                                              ? 'bg-red-100 text-red-700 border border-red-200'
                                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                          }`}
                                        >
                                          {planet.isRetrograde ? 'Retrógrado' : 'Direto'}
                                        </button>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>

                          <div className="lg:col-span-4 bg-white border border-[#E5E0D8] rounded-2xl overflow-hidden shadow-xs">
                            <div className="p-4 bg-[#FAF8F5] border-b border-[#E5E0D8]">
                              <h3 className="font-heading font-bold text-sm text-[#22205A]">Cúspides das 12 Casas (Editável)</h3>
                            </div>
                            <table className="w-full text-left text-xs text-[#554F70]">
                              <tbody className="divide-y divide-[#EAE5DC]">
                                {effectiveChartData.houses.map((house) => (
                                  <tr key={house.houseNumber} className="hover:bg-[#FAF8F5]">
                                    <td className="py-1.5 px-2.5 font-bold text-[#22205A] whitespace-nowrap">
                                      <span className="text-[#D99426] font-serif mr-1">{house.roman}</span>
                                      <span className="text-[10px] text-[#68638C]">
                                        {house.houseNumber === 1 ? '(ASC)' : house.houseNumber === 10 ? '(MC)' : ''}
                                      </span>
                                    </td>
                                    <td className="py-1.5 px-1.5">
                                      <select
                                        value={house.sign}
                                        onChange={(e) =>
                                          setCustomHouses((prev) => ({
                                            ...prev,
                                            [String(house.houseNumber)]: {
                                              ...prev[String(house.houseNumber)],
                                              sign: e.target.value
                                            }
                                          }))
                                        }
                                        className="bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg px-1.5 py-0.5 text-[11px] font-semibold text-[#22205A]"
                                      >
                                        {ASTRO_SIGNS.map((s) => (
                                          <option key={s} value={s}>
                                            {SIGN_SYMBOLS[s]} {s}
                                          </option>
                                        ))}
                                      </select>
                                    </td>
                                    <td className="py-1.5 px-2 text-right font-mono whitespace-nowrap">
                                      <div className="inline-flex items-center gap-0.5">
                                        <input
                                          type="number"
                                          min={0}
                                          max={29}
                                          value={house.degree}
                                          onChange={(e) =>
                                            setCustomHouses((prev) => ({
                                              ...prev,
                                              [String(house.houseNumber)]: {
                                                ...prev[String(house.houseNumber)],
                                                degree: Number(e.target.value)
                                              }
                                            }))
                                          }
                                          className="w-10 bg-[#FAF8F5] border border-[#DCD6CC] rounded px-1 py-0.5 text-center text-[11px] text-[#22205A]"
                                        />
                                        <span>°</span>
                                        <input
                                          type="number"
                                          min={0}
                                          max={59}
                                          value={house.minute}
                                          onChange={(e) =>
                                            setCustomHouses((prev) => ({
                                              ...prev,
                                              [String(house.houseNumber)]: {
                                                ...prev[String(house.houseNumber)],
                                                minute: Number(e.target.value)
                                              }
                                            }))
                                          }
                                          className="w-10 bg-[#FAF8F5] border border-[#DCD6CC] rounded px-1 py-0.5 text-center text-[11px] text-[#22205A]"
                                        />
                                        <span>&apos;</span>
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Vista 3: Matriz de Aspectos */}
                  {natalTechTab === 'aspectos' && (
                    <div className="bg-white border border-[#E5E0D8] rounded-2xl p-6 shadow-xs space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F0EBE1] pb-3">
                        <h3 className="font-heading font-black text-base text-[#22205A]">
                          Matriz &amp; Aspectos Planetários ({chartData.aspects.length})
                        </h3>
                        <div className="flex items-center gap-3 text-xs">
                          <span className="flex items-center gap-1 font-semibold text-emerald-700">
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Harmônicos
                          </span>
                          <span className="flex items-center gap-1 font-semibold text-red-700">
                            <span className="w-2.5 h-2.5 rounded-full bg-red-500" /> Desafios
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {chartData.aspects.map((aspect, idx) => (
                          <div
                            key={idx}
                            className={`p-3.5 rounded-xl border text-xs flex items-center justify-between ${
                              aspect.isHarmonious ? 'bg-emerald-50/40 border-emerald-200' : 'bg-red-50/40 border-red-200'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <span
                                className="w-7 h-7 rounded-lg text-white font-bold flex items-center justify-center text-sm"
                                style={{ backgroundColor: aspect.color }}
                              >
                                {aspect.symbol}
                              </span>
                              <div>
                                <div className="font-bold text-[#22205A]">
                                  {aspect.planet1} {aspect.type} {aspect.planet2}
                                </div>
                                <div className="text-[10px] text-[#68638C]">
                                  Orbe: {aspect.orb}° ({aspect.angle}°)
                                </div>
                              </div>
                            </div>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                aspect.isHarmonious ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {aspect.isHarmonious ? 'Fluido' : 'Desafio'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Vista 4: Interpretações Cósmicas */}
                  {natalTechTab === 'interpretacoes' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                      <div className="lg:col-span-4 bg-white border border-[#E5E0D8] rounded-2xl p-4 shadow-xs space-y-1">
                        <h4 className="font-heading font-bold text-xs uppercase tracking-wider text-[#D99426] border-b border-[#F0EBE1] pb-2 mb-2">
                          Planetas &amp; Posicionamentos
                        </h4>
                        {chartData.planets.map((planet) => (
                          <button
                            key={planet.id}
                            onClick={() => setSelectedPlanetDetail(planet)}
                            className={`w-full text-left p-2.5 rounded-xl text-xs transition-colors flex items-center justify-between cursor-pointer ${
                              selectedPlanetDetail?.id === planet.id
                                ? 'bg-[#22205A] text-[#F0B55E] font-bold'
                                : 'hover:bg-[#FAF8F5] text-[#554F70]'
                            }`}
                          >
                            <span>
                              {planet.symbol} {planet.name} em {planet.sign}
                            </span>
                            <span className="text-[10px] opacity-80">Casa {planet.house}</span>
                          </button>
                        ))}
                      </div>

                      <div className="lg:col-span-8 bg-white border border-[#E5E0D8] rounded-2xl p-6 shadow-xs space-y-4">
                        {selectedPlanetDetail && (() => {
                          const hasCustomText = Boolean(
                            customInterpretations[selectedPlanetDetail.id] &&
                              customInterpretations[selectedPlanetDetail.id].trim().length > 0
                          );
                          const currentInterpText = hasCustomText
                            ? customInterpretations[selectedPlanetDetail.id]
                            : selectedPlanetDetail.interpretation;

                          const handleSaveInterpretation = async () => {
                            if (!activeAnalysisRecord) return;
                            setIsSavingInterpretation(true);
                            try {
                              const persisted = await saveNatalAnalysisRecord({
                                ...activeAnalysisRecord,
                                customInterpretations
                              });
                              setAnalysesMap((prev) => ({ ...prev, [persisted.contactId]: persisted }));
                              setNotification({
                                type: 'success',
                                text: `Interpretação de ${selectedPlanetDetail.name} salva! Já será usada na Prévia, PDF, WhatsApp e E-mail.`
                              });
                            } catch {
                              setNotification({
                                type: 'error',
                                text: 'Não foi possível salvar a edição agora. Tente novamente.'
                              });
                            } finally {
                              setIsSavingInterpretation(false);
                            }
                          };

                          const handleResetInterpretation = async () => {
                            const nextMap = { ...customInterpretations };
                            delete nextMap[selectedPlanetDetail.id];
                            setCustomInterpretations(nextMap);
                            if (activeAnalysisRecord) {
                              const persisted = await saveNatalAnalysisRecord({
                                ...activeAnalysisRecord,
                                customInterpretations: nextMap
                              });
                              setAnalysesMap((prev) => ({ ...prev, [persisted.contactId]: persisted }));
                            }
                            setNotification({
                              type: 'success',
                              text: `Texto padrão de ${selectedPlanetDetail.name} restaurado.`
                            });
                          };

                          return (
                            <>
                              <div className="border-b border-[#F0EBE1] pb-3 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h3 className="font-heading font-black text-lg text-[#22205A]">
                                    {selectedPlanetDetail.symbol} {selectedPlanetDetail.name} em {selectedPlanetDetail.sign} (Casa {selectedPlanetDetail.house})
                                  </h3>
                                  {hasCustomText && (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                                      Editado pela Bianca
                                    </span>
                                  )}
                                </div>
                                <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${ELEMENT_COLORS[selectedPlanetDetail.element].bg}`}>
                                  {selectedPlanetDetail.element}
                                </span>
                              </div>

                              <div className="space-y-2">
                                <label className="text-[11px] font-bold text-[#68638C] flex items-center justify-between flex-wrap gap-1">
                                  <span>Texto da Interpretação Cósmica (editável — reflete no PDF, E-mail e WhatsApp)</span>
                                  {hasCustomText && (
                                    <button
                                      type="button"
                                      onClick={handleResetInterpretation}
                                      className="text-[11px] text-rose-700 hover:underline font-semibold cursor-pointer"
                                    >
                                      Restaurar texto padrão
                                    </button>
                                  )}
                                </label>
                                <textarea
                                  rows={7}
                                  value={currentInterpText}
                                  onChange={(e) =>
                                    setCustomInterpretations((prev) => ({
                                      ...prev,
                                      [selectedPlanetDetail.id]: e.target.value
                                    }))
                                  }
                                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] focus:border-[#F0B55E] rounded-xl p-3.5 text-xs sm:text-sm text-[#22205A] leading-relaxed resize-y focus:outline-none"
                                />
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    disabled={isSavingInterpretation}
                                    onClick={handleSaveInterpretation}
                                    className="py-2 px-4 rounded-xl bg-[#22205A] hover:bg-[#1B1948] text-[#F0B55E] font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                                  >
                                    <Save className="h-3.5 w-3.5" />
                                    <span>{isSavingInterpretation ? 'Salvando...' : 'Salvar Edição no Mapa'}</span>
                                  </button>
                                </div>
                              </div>
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* =================================================================
              ETAPA 2: ANÁLISE DA BIANCA (RESUMO INICIAL + BLOCO 1 MATRIZ DE ASPECTOS + BLOCO 2 INTERPRETAÇÕES CÓSMICAS)
              ================================================================= */}
          {natalStep === 'analise_bianca' && effectiveChartData && (() => {
            const activeAspects: NatalAspectEntry[] =
              customAspects !== undefined ? customAspects : buildDefaultAspectEntries(effectiveChartData);
            const activeCosmics: NatalInterpretationEntry[] =
              customCosmicEntries !== undefined
                ? customCosmicEntries
                : buildDefaultCosmicEntries(effectiveChartData, activeAnalysisRecord);

            const aspectLibrary = biancaLibrary.filter((b) => b.category === 'aspecto');
            const cosmicLibrary = biancaLibrary.filter((b) => b.category === 'interpretacao');

            const handleSaveToLibrary = async (
              category: 'aspecto' | 'interpretacao',
              title: string,
              text: string,
              isHarmonious?: boolean
            ) => {
              if (!title.trim() || !text.trim()) {
                setNotification({ type: 'error', text: 'Preencha título e texto antes de salvar no Banco da Bianca.' });
                return;
              }
              const updated = await saveBiancaLibraryItem({ category, title, text, isHarmonious });
              setBiancaLibrary(updated);
              setNotification({
                type: 'success',
                text: `"${title}" salvo no Banco da Bianca! Já pode ser reutilizado em qualquer cliente.`
              });
            };

            return (
              <div className="space-y-6">
                <div className="bg-white border border-[#E5E0D8] rounded-2xl p-6 shadow-xs space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F0EBE1] pb-4">
                    <div>
                      <div className="flex items-center gap-2 text-[#D99426] text-xs font-bold uppercase tracking-widest">
                        <ListChecks className="h-4 w-4" />
                        <span>Etapa 2 &bull; Devolutiva Unificada da Bianca (Sem Repetição no PDF)</span>
                      </div>
                      <h3 className="font-heading font-black text-xl text-[#22205A] mt-1">
                        Análise da Bianca {currentContact ? `— ${currentContact.fullName || currentContact.nome}` : ''}
                      </h3>
                      <p className="text-xs text-[#68638C]">
                        O que você escrever, editar, adicionar ou remover abaixo em <strong>Resumo Inicial</strong>, <strong>Matriz de Aspectos</strong> e <strong>Interpretações Cósmicas</strong> é exatamente o que vai para o PDF único (Download, E-mail, WhatsApp e Área de Membros).
                      </p>
                    </div>
                  </div>

                  {/* Campo 1: Resumo Inicial */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#22205A] flex items-center justify-between flex-wrap gap-1">
                      <span>Resumo Inicial</span>
                      <span className="text-[11px] text-[#D99426]">
                        Abertura personalizada da leitura da Bianca (aparece logo no início do PDF).
                      </span>
                    </label>
                    <textarea
                      rows={5}
                      value={rawMeetingNotes}
                      onChange={(e) => setRawMeetingNotes(e.target.value)}
                      placeholder="Escreva aqui o resumo inicial e as palavras de abertura da sua análise para este cliente..."
                      className="w-full bg-[#FAF8F5] border border-[#DCD6CC] focus:border-[#F0B55E] rounded-xl p-3.5 text-xs text-[#22205A] leading-relaxed resize-y focus:outline-none"
                    />
                  </div>

                  {/* BLOCO 1: MATRIZ DE ASPECTOS (ANÁLISE DA BIANCA + BANCO DE DADOS) */}
                  <div className="space-y-4 pt-4 border-t border-[#F0EBE1]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-heading font-black text-sm text-[#22205A]">
                          Bloco 1 &bull; Matriz de Aspectos ({activeAspects.length})
                        </h4>
                        <p className="text-[11px] text-[#68638C]">
                          Edite os textos puxados do mapa, remova o que não quiser no PDF, adicione novos ou insira do Banco da Bianca.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {aspectLibrary.length > 0 && (
                          <select
                            value=""
                            onChange={(e) => {
                              const libItem = aspectLibrary.find((x) => x.id === e.target.value);
                              if (!libItem) return;
                              setCustomAspects([
                                ...activeAspects,
                                {
                                  id: `asp_lib_${Date.now()}`,
                                  title: libItem.title,
                                  subtitle: libItem.isHarmonious === false ? 'Aspecto de Desafio' : 'Aspecto Fluido',
                                  isHarmonious: libItem.isHarmonious !== false,
                                  text: libItem.text
                                }
                              ]);
                            }}
                            className="py-1.5 px-2.5 rounded-xl bg-amber-50 border border-amber-300 text-[#22205A] font-bold text-xs cursor-pointer"
                          >
                            <option value="">+ Inserir do Banco ({aspectLibrary.length})</option>
                            {aspectLibrary.map((lib) => (
                              <option key={lib.id} value={lib.id}>
                                {lib.title}
                              </option>
                            ))}
                          </select>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setCustomAspects([
                              ...activeAspects,
                              {
                                id: `asp_custom_${Date.now()}`,
                                title: 'Novo Aspecto (ex: Sol Trígono Lua)',
                                subtitle: 'Aspecto Fluido',
                                isHarmonious: true,
                                text: ''
                              }
                            ])
                          }
                          className="py-1.5 px-3 rounded-xl bg-[#FAF8F5] hover:bg-[#F0EBE1] border border-[#DCD6CC] text-[#22205A] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5 text-[#D99426]" />
                          <span>Adicionar Aspecto</span>
                        </button>
                        {customAspects !== undefined && (
                          <button
                            type="button"
                            onClick={() => setCustomAspects(undefined)}
                            className="py-1.5 px-2.5 rounded-xl bg-white hover:bg-rose-50 border border-rose-200 text-rose-700 font-bold text-[11px] cursor-pointer"
                          >
                            Restaurar do Mapa
                          </button>
                        )}
                      </div>
                    </div>

                    {activeAspects.length === 0 ? (
                      <div className="p-6 rounded-2xl border border-dashed border-[#DCD6CC] bg-[#FAF8F5]/60 text-center text-xs text-[#68638C]">
                        Nenhum aspecto selecionado para este PDF. Clique em <strong>Adicionar Aspecto</strong> ou <strong>Restaurar do Mapa</strong>.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                        {activeAspects.map((asp, idx) => (
                          <div
                            key={asp.id}
                            className="rounded-2xl border border-[#E5DEC9] bg-[#FAF8F5] p-3.5 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  const next = [...activeAspects];
                                  const nextHarm = asp.isHarmonious === false;
                                  next[idx] = {
                                    ...asp,
                                    isHarmonious: nextHarm,
                                    subtitle: nextHarm ? 'Aspecto Fluido' : 'Aspecto de Desafio'
                                  };
                                  setCustomAspects(next);
                                }}
                                className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full cursor-pointer ${
                                  asp.isHarmonious === false
                                    ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                    : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                }`}
                                title="Clique para alternar entre Fluido e Desafio"
                              >
                                {asp.isHarmonious === false ? 'Desafio' : 'Fluido'}
                              </button>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleSaveToLibrary('aspecto', asp.title, asp.text, asp.isHarmonious)}
                                  className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-white hover:bg-amber-50 border border-[#DCD6CC] text-[#22205A] cursor-pointer"
                                  title="Salvar este aspecto no Banco da Bianca para reutilizar depois"
                                >
                                  Salvar no Banco
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setCustomAspects(activeAspects.filter((_, i) => i !== idx))}
                                  className="p-1 text-rose-500 hover:text-rose-700 cursor-pointer"
                                  title="Remover este aspecto do PDF"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            <input
                              type="text"
                              value={asp.title}
                              onChange={(e) => {
                                const next = [...activeAspects];
                                next[idx] = { ...asp, title: e.target.value };
                                setCustomAspects(next);
                              }}
                              placeholder="Título do aspecto (ex: Sol Trígono Lua)"
                              className="w-full bg-white border border-[#DCD6CC] rounded-xl px-3 py-1.5 text-xs font-bold text-[#22205A]"
                            />

                            <textarea
                              rows={3}
                              value={asp.text}
                              onChange={(e) => {
                                const next = [...activeAspects];
                                next[idx] = { ...asp, text: e.target.value };
                                setCustomAspects(next);
                              }}
                              placeholder="Análise da Bianca para este aspecto..."
                              className="w-full bg-white border border-[#DCD6CC] rounded-xl p-2.5 text-xs text-[#3E385D] leading-relaxed"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* BLOCO 2: INTERPRETAÇÕES CÓSMICAS (ANÁLISE DA BIANCA + BANCO DE DADOS) */}
                  <div className="space-y-4 pt-4 border-t border-[#F0EBE1]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-heading font-black text-sm text-[#22205A]">
                          Bloco 2 &bull; Interpretações Cósmicas ({activeCosmics.length})
                        </h4>
                        <p className="text-[11px] text-[#68638C]">
                          Reescreva com as palavras da Bianca, remova posicionamentos ou adicione novos blocos (também com Banco da Bianca).
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {cosmicLibrary.length > 0 && (
                          <select
                            value=""
                            onChange={(e) => {
                              const libItem = cosmicLibrary.find((x) => x.id === e.target.value);
                              if (!libItem) return;
                              setCustomCosmicEntries([
                                ...activeCosmics,
                                {
                                  id: `cosmic_lib_${Date.now()}`,
                                  title: libItem.title,
                                  text: libItem.text
                                }
                              ]);
                            }}
                            className="py-1.5 px-2.5 rounded-xl bg-amber-50 border border-amber-300 text-[#22205A] font-bold text-xs cursor-pointer"
                          >
                            <option value="">+ Inserir do Banco ({cosmicLibrary.length})</option>
                            {cosmicLibrary.map((lib) => (
                              <option key={lib.id} value={lib.id}>
                                {lib.title}
                              </option>
                            ))}
                          </select>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setCustomCosmicEntries([
                              ...activeCosmics,
                              {
                                id: `cosmic_custom_${Date.now()}`,
                                title: 'Nova Interpretação (ex: Vênus em Touro · Casa 7)',
                                text: ''
                              }
                            ])
                          }
                          className="py-1.5 px-3 rounded-xl bg-[#FAF8F5] hover:bg-[#F0EBE1] border border-[#DCD6CC] text-[#22205A] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5 text-[#D99426]" />
                          <span>Adicionar Interpretação</span>
                        </button>
                        {customCosmicEntries !== undefined && (
                          <button
                            type="button"
                            onClick={() => setCustomCosmicEntries(undefined)}
                            className="py-1.5 px-2.5 rounded-xl bg-white hover:bg-rose-50 border border-rose-200 text-rose-700 font-bold text-[11px] cursor-pointer"
                          >
                            Restaurar do Mapa
                          </button>
                        )}
                      </div>
                    </div>

                    {activeCosmics.length === 0 ? (
                      <div className="p-6 rounded-2xl border border-dashed border-[#DCD6CC] bg-[#FAF8F5]/60 text-center text-xs text-[#68638C]">
                        Nenhuma interpretação selecionada para este PDF. Clique em <strong>Adicionar Interpretação</strong> ou <strong>Restaurar do Mapa</strong>.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                        {activeCosmics.map((entry, idx) => (
                          <div
                            key={entry.id}
                            className="rounded-2xl border border-[#E5DEC9] bg-[#FAF8F5] p-3.5 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#22205A] text-[#F0B55E]">
                                Interpretação {String(idx + 1).padStart(2, '0')}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleSaveToLibrary('interpretacao', entry.title, entry.text)}
                                  className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-white hover:bg-amber-50 border border-[#DCD6CC] text-[#22205A] cursor-pointer"
                                  title="Salvar este texto no Banco da Bianca para reutilizar depois"
                                >
                                  Salvar no Banco
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setCustomCosmicEntries(activeCosmics.filter((_, i) => i !== idx))}
                                  className="p-1 text-rose-500 hover:text-rose-700 cursor-pointer"
                                  title="Remover esta interpretação do PDF"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            <input
                              type="text"
                              value={entry.title}
                              onChange={(e) => {
                                const next = [...activeCosmics];
                                next[idx] = { ...entry, title: e.target.value };
                                setCustomCosmicEntries(next);
                              }}
                              placeholder="Título (ex: Sol em Áries — Casa 9)"
                              className="w-full bg-white border border-[#DCD6CC] rounded-xl px-3 py-1.5 text-xs font-bold text-[#22205A]"
                            />

                            <textarea
                              rows={4}
                              value={entry.text}
                              onChange={(e) => {
                                const next = [...activeCosmics];
                                next[idx] = { ...entry, text: e.target.value };
                                setCustomCosmicEntries(next);
                              }}
                              placeholder="Interpretação personalizada da Bianca..."
                              className="w-full bg-white border border-[#DCD6CC] rounded-xl p-2.5 text-xs text-[#3E385D] leading-relaxed"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Banco de Modelos Salvos da Bianca (gerenciamento rápido) */}
                  {biancaLibrary.length > 0 && (
                    <div className="p-3.5 rounded-2xl bg-[#FAF6EE] border border-[#E2D8C7] space-y-2">
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#B87314]">
                        Banco da Bianca Salvo no Firestore ({biancaLibrary.length} modelo{biancaLibrary.length === 1 ? '' : 's'})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {biancaLibrary.map((lib) => (
                          <span
                            key={lib.id}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-[#DCD6CC] text-[10px] font-bold text-[#22205A]"
                          >
                            <span className="text-[#D99426]">{lib.category === 'aspecto' ? 'Aspecto:' : 'Interp.:'}</span>
                            <span>{lib.title}</span>
                            <button
                              type="button"
                              onClick={async () => {
                                const updated = await deleteBiancaLibraryItem(lib.id);
                                setBiancaLibrary(updated);
                              }}
                              title="Excluir do Banco da Bianca"
                              className="text-rose-500 hover:text-rose-700 cursor-pointer"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Mensagem de Fechamento da Bianca */}
                  <div className="space-y-1 pt-2 border-t border-[#F0EBE1]">
                    <label className="text-xs font-bold text-[#22205A]">Mensagem Final / Assinatura Personalizada</label>
                    <input
                      type="text"
                      value={closingMessage}
                      onChange={(e) => setClosingMessage(e.target.value)}
                      className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 text-xs text-[#22205A]"
                    />
                  </div>

                  {/* Ações da Etapa 2 */}
                  <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-[#F0EBE1]">
                    <button
                      type="button"
                      disabled={isSavingAnalysis}
                      onClick={() => handleSaveAnalysis(false)}
                      className="py-3 px-5 rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#22205A] text-[#22205A] font-bold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <Check className="h-4 w-4" />
                      <span>{isSavingAnalysis ? 'Salvando...' : 'Salvar Análise da Bianca'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isSavingAnalysis}
                      onClick={() => handleSaveAnalysis(true)}
                      className="py-3 px-6 rounded-xl bg-[#22205A] hover:bg-[#1B1948] text-[#F0B55E] font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
                    >
                      <span>Salvar e Ir para 3. Mapa para Envio</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* =================================================================
              ETAPA 3: MAPA PARA ENVIO (DOCUMENTO COMPLETO + E-MAIL + PDF WHATSAPP)
              ================================================================= */}
          {natalStep === 'mapa_envio' && chartData && currentContact && (
            <div className="space-y-5">
              {/* Painel de Entrega Oficial (Estilo Bússolas para Envio) */}
              <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 shadow-xs space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-[#D99426] text-xs font-bold uppercase tracking-widest">
                      <FileText className="h-4 w-4" />
                      <span>Etapa 3 &bull; Dossiê Completo Pronto para Entrega</span>
                    </div>
                    <h3 className="font-heading font-black text-xl text-[#22205A] mt-0.5">
                      Mapa para Envio — {currentContact.fullName || currentContact.nome}
                    </h3>
                    <p className="text-xs text-[#68638C]">
                      PDF único padronizado contendo: Resumo Inicial, Mandala &amp; Síntese, Planetas &amp; Casas, Matriz de Aspectos e Interpretações Cósmicas da Bianca (sem repetições).
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleDownloadOfficialPDF}
                      className="py-2.5 px-4 rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#DCD6CC] text-[#22205A] font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-xs cursor-pointer"
                    >
                      <Download className="h-4 w-4 text-[#D99426]" />
                      <span>Baixar PDF Formatado</span>
                    </button>

                    <button
                      type="button"
                      disabled={isSendingEmail}
                      onClick={() => openNatalEmailDispatchModal('current')}
                      className="py-2.5 px-4 rounded-xl bg-[#22205A] hover:bg-[#1B1948] disabled:opacity-50 text-[#F0B55E] font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-sm cursor-pointer"
                    >
                      <Mail className="h-4 w-4" />
                      <span>{isSendingEmail ? 'Enviando E-mail...' : 'Disparar E-mail (Confirmar)'}</span>
                    </button>

                    {savedAnalysesCount > 0 && (
                      <button
                        type="button"
                        disabled={isSendingEmail}
                        onClick={() => openNatalEmailDispatchModal('all_saved')}
                        className="py-2.5 px-4 rounded-xl bg-[#FAF8F5] hover:bg-[#F0EBE1] border border-[#22205A]/25 text-[#22205A] font-bold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                      >
                        <Mail className="h-4 w-4 text-[#D99426]" />
                        <span>Disparar em Lote ({Math.max(1, savedAnalysesCount)})</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleDeliverWhatsApp}
                      className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-sm cursor-pointer"
                    >
                      <Send className="h-4 w-4" />
                      <span>Enviar PDF no WhatsApp</span>
                    </button>
                  </div>
                </div>

                {/* Status de Destinatário e Histórico de Entregas */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#F0EBE1] text-xs">
                  <div className="flex flex-wrap items-center gap-3 text-[#554F70]">
                    <span>
                      <strong>E-mail:</strong> {currentContact.email || 'Não cadastrado'}
                    </span>
                    <span>
                      <strong>WhatsApp:</strong> {currentContact.whatsapp || currentContact.telefone || 'Não cadastrado'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {activeAnalysisRecord?.sentEmailAt && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[11px]">
                        <CheckCircle2 className="h-3.5 w-3.5" /> E-mail enviado em {activeAnalysisRecord.sentEmailAt}
                      </span>
                    )}
                    {activeAnalysisRecord?.sentWhatsappAt && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[11px]">
                        <CheckCircle2 className="h-3.5 w-3.5" /> WhatsApp enviado em {activeAnalysisRecord.sentWhatsappAt}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setNatalStep('analise_bianca')}
                      className="text-[11px] font-bold text-[#22205A] hover:text-[#D99426] underline cursor-pointer"
                    >
                      Editar Análise da Bianca
                    </button>
                  </div>
                </div>
              </div>

              {/* Prévia Oficial do PRÓPRIO PDF PADRÃO ÚNICO (idêntico ao Download, E-mail, WhatsApp e Área de Membros) */}
              <div className="bg-white border border-[#E5E0D8] rounded-2xl overflow-hidden shadow-xs">
                <div className="px-4 py-3 bg-[#FAF8F5] border-b border-[#E5E0D8] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#22205A]">
                    <Eye className="h-4 w-4 text-[#D99426]" />
                    <span>PDF Oficial Padrão Único (idêntico em Download, E-mail, WhatsApp e Área de Membros)</span>
                  </div>
                  {pdfPreviewUrl && (
                    <a
                      href={pdfPreviewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-bold text-[#22205A] hover:text-[#D99426] underline"
                    >
                      Abrir PDF em Nova Aba
                    </a>
                  )}
                </div>

                {isGeneratingPdfPreview ? (
                  <div className="py-20 text-center text-xs text-[#68638C] font-semibold">
                    Renderizando PDF Oficial Padrão Casa 6...
                  </div>
                ) : pdfPreviewUrl ? (
                  <iframe
                    title="PDF Oficial Padrão Mapa Natal Casa 6"
                    src={pdfPreviewUrl}
                    className="w-full min-h-[960px] bg-[#FAF8F5] border-0"
                  />
                ) : (
                  <div className="py-16 text-center text-xs text-[#68638C]">
                    Clique em <strong>Baixar PDF Formatado</strong> acima para visualizar o documento oficial.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          ABA 2: CENTRAL DA LINHA BÚSSOLAS (PESSOAL, AMOROSA, PROFISSIONAL E RECONEXÃO)
          ========================================================================= */}
      {mainTab === 'bussola' && <BussolaEngineManager />}

      {/* Modal de Cadastro & Mapa Natal Avulso (salva no CRM com tag Avulso) */}
      <AvulsoClientModal
        isOpen={avulsoModalOpen}
        onClose={() => setAvulsoModalOpen(false)}
        mode="mapa_natal"
        onCreated={(savedContact, opts) => {
          setContacts((prev) => {
            const exists = prev.some((c) => c.id === savedContact.id);
            const next = exists ? prev.map((c) => (c.id === savedContact.id ? savedContact : c)) : [savedContact, ...prev];
            return next.sort((a, b) => (a.fullName || a.nome || '').localeCompare(b.fullName || b.nome || '', 'pt-BR'));
          });
          setSelectedContactId(savedContact.id);
          setNatalStep('mapa_crm');
          const actionMsg =
            opts?.actionType === 'reused'
              ? `Cadastro existente de "${savedContact.fullName}" utilizado sem alterações e Mapa Natal gerado na hora!`
              : opts?.actionType === 'updated'
              ? `Cadastro de "${savedContact.fullName}" atualizado no CRM e Mapa Natal gerado na hora!`
              : `Cadastro avulso "${savedContact.fullName}" salvo no banco CRM com tag Avulso e Mapa Natal gerado na hora!`;
          setNotification({
            type: 'success',
            text: actionMsg
          });
        }}
      />

      {/* Modal de Confirmação & Trava de Disparo de E-mails (Mapa Natal: Todos / Selecionados / Nenhum) */}
      {emailDispatchModal && (
        <EmailDispatchConfirmModal
          open={emailDispatchModal.open}
          onClose={() => setEmailDispatchModal(null)}
          title={emailDispatchModal.title}
          subtitle={emailDispatchModal.subtitle}
          recipients={emailDispatchModal.contactIds
            .map((cid) => contacts.find((c) => c.id === cid))
            .filter((c): c is CRMContactDetail => Boolean(c))
            .map<EmailDispatchCandidate>((c) => {
              const rec = analysesMap[c.id];
              const signosSummary =
                c.sol || c.lua || c.ascendente
                  ? `Sol ${c.sol || '—'} • Lua ${c.lua || '—'} • ASC ${c.ascendente || '—'}`
                  : 'Mapa Natal Salvo';
              return {
                id: c.id,
                name: c.fullName || c.nome,
                email: c.email || rec?.clientEmail || '',
                subtitle: signosSummary,
                alreadySentAt: rec?.sentEmailAt,
                hasValidEmail: Boolean(
                  (c.email || rec?.clientEmail) &&
                    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((c.email || rec?.clientEmail || '').trim())
                )
              };
            })}
          initialSelectedIds={emailDispatchModal.initialSelectedIds}
          initialMode={emailDispatchModal.initialMode}
          onConfirmDispatch={(selectedIds, onProgress) =>
            executeNatalEmailDispatch(selectedIds, onProgress)
          }
        />
      )}
    </div>
  );
};
