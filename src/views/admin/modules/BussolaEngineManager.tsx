/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Módulo: Central da Linha Bússola (Pessoal, Amorosa e Profissional)
 * Fluxo Sequencial Oficial:
 *   1. Análise da Bianca (Ano, Mês, Interpretação Oficial e Datas/Ingressos)
 *   2. Gerador das Bússolas (Gera a Base de Textos Mensais a partir da Análise da Bianca + Edição completa por item)
 *   3. Bússolas para Envio (Fila final com Edição, Preview Mobile, Download PDF, WhatsApp e E-mail)
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Compass,
  Heart,
  Briefcase,
  Sparkles,
  Calendar,
  Send,
  Mail,
  Download,
  Eye,
  Edit3,
  CheckCircle2,
  AlertCircle,
  Plus,
  RefreshCw,
  Search,
  FileText,
  ShieldCheck,
  Check,
  ArrowRight,
  X,
  Leaf,
  ClipboardList,
  ChevronDown,
  ChevronUp,
  UserPlus,
  Tag
} from 'lucide-react';
import {
  BussolaType,
  BussolaItem,
  AstrologicalTransitMonth,
  getBussolaTypeLabel,
  getBussolaTransitosList,
  saveBussolaTransit,
  subscribeBussolaTransitos,
  getBussolaItemsList,
  saveBussolaItem,
  saveBussolaItemsBatch,
  subscribeBussolaItems,
  generateBussolaBatch,
  generateBussolaContentForClient,
  validateBussolaItem,
  generateBussolaPdfFile,
  downloadBussolaPDF,
  downloadProfissionalOnepageMobilePdf,
  buildProfissionalCruzamentoV3,
  ProfissionalCruzamentoV3,
  sendBussolaViaWhatsApp,
  sendBussolaPdfViaWhatsApp,
  sendBussolaViaEmail,
  renderBussolaMobileHTML
} from '../../../services/bussolaService';
import { CRMContactDetail, subscribeCRMContacts } from '../../../services/crmService';
import { BUSSOLA_GUIDELINES } from '../../../services/bussolaBriefingService';
import { BussolaBriefingQuizModal } from '../../../components/bussola/BussolaBriefingQuizModal';
import { AvulsoClientModal } from '../../../components/admin/AvulsoClientModal';
import {
  EmailDispatchCandidate,
  EmailDispatchConfirmModal,
  EmailDispatchResultSummary
} from '../../../components/admin/EmailDispatchConfirmModal';
import { getEmailAutomationSettings } from '../../../services/adminConfigService';
import {
  buildBussolaEmailHighlightHtml,
  enqueueAndDispatchEmails,
  resolveActiveSmtpCredentials
} from '../../../services/emailAutomationService';

const MONTH_NAMES_PT: Record<number, string> = {
  1: 'Janeiro',
  2: 'Fevereiro',
  3: 'Março',
  4: 'Abril',
  5: 'Maio',
  6: 'Junho',
  7: 'Julho',
  8: 'Agosto',
  9: 'Setembro',
  10: 'Outubro',
  11: 'Novembro',
  12: 'Dezembro'
};

function formatCompetenciaLabel(comp: string): string {
  const [mmStr, yyyyStr] = comp.split('/');
  const mm = parseInt(mmStr, 10);
  const monthName = MONTH_NAMES_PT[mm];
  return monthName && yyyyStr ? `${comp} (${monthName} ${yyyyStr})` : comp;
}

export const BussolaEngineManager: React.FC = () => {
  // 1. Tipo de Bússola ativo
  const [selectedBussolaType, setSelectedBussolaType] = useState<BussolaType>('pessoal');

  // 2. Sub-aba interna (Fluxo sequencial: 1. Análise da Bianca → 2. Gerador das Bússolas → 3. Bússolas para Envio)
  const [activeSubTab, setActiveSubTab] = useState<'analise_bianca' | 'gerador_bussolas' | 'bussolas_envio'>(
    'analise_bianca'
  );

  // 3. Competência ativa (mês/ano)
  const [competencia, setCompetencia] = useState<string>('11/2026');

  // 4. Dados (Sincronizados em Tempo Real via Firestore entre todos os logins)
  const [transitosList, setTransitosList] = useState<AstrologicalTransitMonth[]>([]);
  const [allBussolaItems, setAllBussolaItems] = useState<BussolaItem[]>([]);
  const [contacts, setContacts] = useState<CRMContactDetail[]>([]);
  const [isRealtimeSynced, setIsRealtimeSynced] = useState<boolean>(false);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  // Evita sobrescrever o texto enquanto o usuário digita na Etapa 1
  const isTransitFormDirtyRef = useRef<boolean>(false);

  // Itens filtrados pelo tipo de Bússola selecionado
  const bussolaItems = useMemo(() => {
    return allBussolaItems.filter((item) => (item.tipo || 'pessoal') === selectedBussolaType);
  }, [allBussolaItems, selectedBussolaType]);

  // Filtros
  const [searchGerador, setSearchGerador] = useState<string>('');
  const [showAllCompetenciasGerador, setShowAllCompetenciasGerador] = useState<boolean>(false);
  const [searchEnvio, setSearchEnvio] = useState<string>('');
  const [filterStatusEnvio, setFilterStatusEnvio] = useState<string>('all');

  // 5. Modais de Ação (disponíveis nas Abas 2 e 3)
  const [editingItem, setEditingItem] = useState<BussolaItem | null>(null);
  const [previewItem, setPreviewItem] = useState<BussolaItem | null>(null);
  const [whatsappChoiceItem, setWhatsappChoiceItem] = useState<BussolaItem | null>(null);
  const [isGeneratingPdfShare, setIsGeneratingPdfShare] = useState<boolean>(false);
  const [briefingContactModal, setBriefingContactModal] = useState<CRMContactDetail | null>(null);
  const [cruzamentoModalData, setCruzamentoModalData] = useState<{
    item: BussolaItem;
    cruzamento: ProfissionalCruzamentoV3;
  } | null>(null);
  const [showGuidelinesPanel, setShowGuidelinesPanel] = useState<boolean>(false);
  const [avulsoBussolaModalOpen, setAvulsoBussolaModalOpen] = useState<boolean>(false);
  const [emailDispatchModal, setEmailDispatchModal] = useState<{
    open: boolean;
    title: string;
    subtitle?: string;
    items: BussolaItem[];
    initialSelectedIds?: string[];
    initialMode?: 'choose' | 'select';
  } | null>(null);

  const activeSpec = BUSSOLA_GUIDELINES[selectedBussolaType];
  const findContactForItem = (item: BussolaItem) =>
    contacts.find(
      (c) =>
        (item.clienteId && c.id === item.clienteId) ||
        (item.email && c.email && c.email.toLowerCase() === item.email.toLowerCase()) ||
        c.fullName.toLowerCase() === item.nomeCliente.toLowerCase()
    );

  // 6. Formulário da Etapa 1 — Análise da Bianca
  const [editingTransit, setEditingTransit] = useState<AstrologicalTransitMonth>({
    ano: 2026,
    mes: 11,
    competencia: '11/2026',
    interpretacaoMes: '',
    primeiraQuinzena: '',
    segundaQuinzena: '',
    aspectosRaw: ''
  });

  // Notificações
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Extrai Primeira e Segunda Quinzena de qualquer registro (novo ou legado)
  const mapTransitToForm = (transit: AstrologicalTransitMonth): AstrologicalTransitMonth => {
    const primeira = (transit.primeiraQuinzena || transit.interpretacaoMes || '').trim();
    const rawSegunda = (transit.segundaQuinzena || '').trim();
    const fallbackSegunda =
      !rawSegunda &&
      transit.aspectosRaw &&
      transit.aspectosRaw.trim() !== primeira &&
      !transit.aspectosRaw.includes('PRIMEIRA QUINZENA:')
        ? transit.aspectosRaw.trim()
        : rawSegunda;

    return {
      ano: transit.ano,
      mes: transit.mes,
      competencia: transit.competencia,
      interpretacaoMes: transit.interpretacaoMes || primeira,
      primeiraQuinzena: primeira,
      segundaQuinzena: fallbackSegunda,
      aspectosRaw: transit.aspectosRaw || ''
    };
  };

  // Assinaturas em tempo real (Firestore onSnapshot) compartilhadas entre todos os logins
  useEffect(() => {
    const unsubTransitos = subscribeBussolaTransitos(
      (list) => setTransitosList(list),
      (synced) => setIsRealtimeSynced((prev) => prev || synced)
    );
    const unsubItems = subscribeBussolaItems(
      (list) => setAllBussolaItems(list),
      (synced) => setIsRealtimeSynced(synced)
    );
    const unsubContacts = subscribeCRMContacts((list) => {
      setContacts(list);
    });

    return () => {
      unsubTransitos();
      unsubItems();
      unsubContacts();
    };
  }, []);

  // Sincroniza o formulário da Etapa 1 com a competência ativa quando não há rascunho não-salvo
  useEffect(() => {
    if (isTransitFormDirtyRef.current || transitosList.length === 0) return;
    const currentTransit = transitosList.find((t) => t.competencia === competencia) || transitosList[0];
    if (currentTransit) {
      setEditingTransit(mapTransitToForm(currentTransit));
    }
  }, [transitosList, competencia]);

  // Todas as competências disponíveis (dinâmicas: análises da Bianca + itens salvos + padrões)
  const availableCompetencias = useMemo(() => {
    const set = new Set<string>(['11/2026', '12/2026', '01/2027', '02/2027', '03/2027']);
    transitosList.forEach((t) => {
      if (t.competencia) set.add(t.competencia);
    });
    bussolaItems.forEach((b) => {
      if (b.competencia) set.add(b.competencia);
    });
    if (competencia) set.add(competencia);

    return Array.from(set).sort((a, b) => {
      const [mA, yA] = a.split('/').map((n) => parseInt(n, 10) || 0);
      const [mB, yB] = b.split('/').map((n) => parseInt(n, 10) || 0);
      if (yA !== yB) return yA - yB;
      return mA - mB;
    });
  }, [transitosList, bussolaItems, competencia]);

  // Análise oficial da Bianca para a competência ativa
  const activeBiancaAnalysis = useMemo(() => {
    return transitosList.find((t) => t.competencia === competencia) || null;
  }, [transitosList, competencia]);

  const hasValidBiancaAnalysis = useMemo(() => {
    if (!activeBiancaAnalysis) return false;
    const text = [
      activeBiancaAnalysis.primeiraQuinzena || '',
      activeBiancaAnalysis.segundaQuinzena || '',
      activeBiancaAnalysis.interpretacaoMes || '',
      activeBiancaAnalysis.aspectosRaw || ''
    ]
      .join(' ')
      .trim();
    return text.length >= 10;
  }, [activeBiancaAnalysis]);

  // Regra Oficial de Elegibilidade da Bússola:
  // - Bússola Pessoal automática APENAS para membros ativos da Patota com assinatura Anual (ou briefing explícito)
  // - Demais Bússolas (Amorosa, Profissional, Reconexão) apenas para quem preencheu briefing / adquiriu aquele tipo
  const assinantesContatos = useMemo(() => {
    return contacts.filter((c) => {
      if ((c.tags || []).includes('Oculto Bússola')) return false;
      const isPatotaAnualAtivo =
        c.patotaStatus === 'Ativo' && String(c.patotaAssinatura || '').toLowerCase().includes('anual');

      if (selectedBussolaType === 'pessoal') {
        return isPatotaAnualAtivo || Boolean(c.bussolaBriefings?.pessoal);
      }
      if (selectedBussolaType === 'amorosa') {
        return Boolean(c.bussolaBriefings?.amorosa);
      }
      if (selectedBussolaType === 'profissional') {
        return Boolean(c.bussolaBriefings?.profissional);
      }
      if (selectedBussolaType === 'reconexao') {
        return Boolean(c.bussolaBriefings?.reconexao);
      }
      return false;
    });
  }, [contacts, selectedBussolaType]);

  // Itens da competência atual (base para Aba 2 e Aba 3)
  const competenciaItems = useMemo(() => {
    return bussolaItems.filter((item) => item.competencia === competencia && item.tipo === selectedBussolaType);
  }, [bussolaItems, competencia, selectedBussolaType]);

  // Lista filtrada para a Etapa 2 (Gerador das Bússolas / Base de Textos Mensais editável)
  const geradorVisibleItems = useMemo(() => {
    return bussolaItems.filter((item) => {
      if (item.tipo !== selectedBussolaType) return false;
      if (!showAllCompetenciasGerador && item.competencia !== competencia) return false;
      if (searchGerador.trim()) {
        const q = searchGerador.toLowerCase();
        const matchName = item.nomeCliente.toLowerCase().includes(q);
        const matchNick = item.apelidoCliente.toLowerCase().includes(q);
        const matchWord = (item.palavraOrdem || '').toLowerCase().includes(q);
        const matchFoco = (item.focoMensal || '').toLowerCase().includes(q);
        if (!matchName && !matchNick && !matchWord && !matchFoco) return false;
      }
      return true;
    });
  }, [bussolaItems, selectedBussolaType, showAllCompetenciasGerador, competencia, searchGerador]);

  // Lista filtrada para a Etapa 3 (Bússolas para Envio)
  const envioVisibleItems = useMemo(() => {
    return competenciaItems.filter((item) => {
      if (searchEnvio.trim()) {
        const q = searchEnvio.toLowerCase();
        const n = item.nomeCliente.toLowerCase();
        const a = item.apelidoCliente.toLowerCase();
        if (!n.includes(q) && !a.includes(q)) return false;
      }
      if (filterStatusEnvio === 'entregue') {
        return Boolean(item.dataEnvioWhatsapp || item.dataEnvioEmail);
      }
      if (filterStatusEnvio === 'pronto') {
        return !item.dataEnvioWhatsapp && !item.dataEnvioEmail && item.gerarStatus === 'gerado';
      }
      if (filterStatusEnvio === 'pendente') {
        return item.gerarStatus === 'pendente';
      }
      if (filterStatusEnvio === 'avulso') {
        const mc = contacts.find((c) => c.id === item.clienteId);
        return Boolean(item.isAvulso || item.origem === 'avulso' || mc?.tags?.includes('Avulso'));
      }
      return true;
    });
  }, [competenciaItems, searchEnvio, filterStatusEnvio]);

  // Salvar Análise da Bianca (Etapa 1)
  const persistBiancaAnalysis = (advanceToGenerator = false) => {
    const mesClamped = Math.min(12, Math.max(1, Number(editingTransit.mes) || 1));
    const anoClean = Number(editingTransit.ano) || new Date().getFullYear();
    const comp = `${String(mesClamped).padStart(2, '0')}/${anoClean}`;
    const primeira = (editingTransit.primeiraQuinzena || '').trim();
    const segunda = (editingTransit.segundaQuinzena || '').trim();
    const combinedText = [primeira, segunda].filter(Boolean).join('\n\n');

    if (combinedText.length < 10) {
      setNotification({
        type: 'error',
        text: 'Preencha a Primeira Quinzena (e/ou Segunda Quinzena) da Análise da Bianca antes de salvar (mínimo 10 caracteres).'
      });
      return;
    }

    const formattedAspectos = [
      primeira ? `PRIMEIRA QUINZENA:\n\n${primeira}` : '',
      segunda ? `SEGUNDA QUINZENA:\n\n${segunda}` : ''
    ]
      .filter(Boolean)
      .join('\n\n');

    const payload: AstrologicalTransitMonth = {
      ano: anoClean,
      mes: mesClamped,
      competencia: comp,
      primeiraQuinzena: primeira,
      segundaQuinzena: segunda,
      interpretacaoMes: combinedText,
      aspectosRaw: formattedAspectos
    };

    const updatedTransitos = saveBussolaTransit(payload);
    isTransitFormDirtyRef.current = false;
    setTransitosList(updatedTransitos);
    setCompetencia(comp);
    setEditingTransit(mapTransitToForm(payload));
    setNotification({
      type: 'success',
      text: `Análise da Bianca para ${comp} salva e sincronizada em tempo real com todos os logins!`
    });

    if (advanceToGenerator) {
      setActiveSubTab('gerador_bussolas');
    }
  };

  const handleSaveTransitForm = (e: React.FormEvent) => {
    e.preventDefault();
    persistBiancaAnalysis(false);
  };

  // Preparar formulário para cadastrar uma nova competência (novo mês/ano)
  const handleStartNewAnalysis = () => {
    const nextMonth = editingTransit.mes >= 12 ? 1 : editingTransit.mes + 1;
    const nextYear = editingTransit.mes >= 12 ? editingTransit.ano + 1 : editingTransit.ano;
    const nextComp = `${String(nextMonth).padStart(2, '0')}/${nextYear}`;
    isTransitFormDirtyRef.current = true;
    setEditingTransit({
      ano: nextYear,
      mes: nextMonth,
      competencia: nextComp,
      interpretacaoMes: '',
      primeiraQuinzena: '',
      segundaQuinzena: '',
      aspectosRaw: ''
    });
    setNotification({
      type: 'success',
      text: `Novo rascunho iniciado para ${nextComp}. Preencha a Primeira e a Segunda Quinzena e clique em Salvar.`
    });
  };

  // Etapa 2: Gerar a Base de Bússolas (Pessoal exige Análise da Bianca; Amorosa/Profissional/Reconexão usam suas Fichas Técnicas e Quizzes!)
  const handleGenerateFromBiancaAnalysis = async () => {
    const isPersonalMonthly = selectedBussolaType === 'pessoal';
    if (isPersonalMonthly && (!activeBiancaAnalysis || !hasValidBiancaAnalysis)) {
      setNotification({
        type: 'error',
        text: `Cadastre e salve primeiro a Análise da Bianca para ${competencia} na aba "1. Análise da Bianca" antes de gerar a Bússola Pessoal.`
      });
      setActiveSubTab('analise_bianca');
      return;
    }

    const [mmStr, yyyyStr] = competencia.split('/');
    const transitToUse: AstrologicalTransitMonth = activeBiancaAnalysis || {
      ano: parseInt(yyyyStr, 10) || new Date().getFullYear(),
      mes: parseInt(mmStr, 10) || new Date().getMonth() + 1,
      competencia,
      interpretacaoMes: 'Geração baseada na Ficha Técnica oficial e Briefing personalizado do CRM.',
      primeiraQuinzena: '',
      segundaQuinzena: '',
      aspectosRaw: ''
    };

    const targetContacts = assinantesContatos.length > 0 ? assinantesContatos : contacts.slice(0, 42);
    if (targetContacts.length === 0) {
      setNotification({
        type: 'error',
        text: 'Nenhum cadastro encontrado no CRM para gerar as bússolas.'
      });
      return;
    }

    setIsGenerating(true);
    try {
      const batchItems = generateBussolaBatch(targetContacts, transitToUse, selectedBussolaType);
      let validCount = 0;

      batchItems.forEach((generated, idx) => {
        const check = validateBussolaItem(generated, targetContacts[idx]);
        if (check.isValid) validCount++;
      });

      const mergedAll = await saveBussolaItemsBatch(batchItems);
      setAllBussolaItems(mergedAll);
      setShowAllCompetenciasGerador(false);

      // TRAVA DE SEGURANÇA: Nenhum e-mail é disparado automaticamente ao gerar Bússolas!
      // Abre a etapa explícita de confirmação perguntando se deseja enviar para todos, selecionar alguns ou não enviar nenhum.
      setNotification({
        type: 'success',
        text: `${batchItems.length} Bússolas (${selectedBussolaType.toUpperCase()}) geradas para ${competencia} e salvas com sucesso (${validCount}/${batchItems.length} validadas). Nenhum e-mail foi disparado automaticamente — escolha abaixo se deseja enviar agora.`
      });

      setEmailDispatchModal({
        open: true,
        title: `${batchItems.length} Bússola(s) Gerada(s)! Deseja disparar os e-mails agora?`,
        subtitle: `${getBussolaTypeLabel(selectedBussolaType)} • Competência ${competencia}. Escolha se deseja enviar para todos, selecionar alguns clientes ou não enviar nenhum agora.`,
        items: batchItems,
        initialMode: 'choose'
      });
    } finally {
      setIsGenerating(false);
    }
  };

  // Validação ao vivo do item em edição (7 Diretrizes)
  const editingValidation = useMemo(() => {
    if (!editingItem) return null;
    const matchedContact = contacts.find((c) => c.id === editingItem.clienteId);
    return validateBussolaItem(editingItem, matchedContact);
  }, [editingItem, contacts]);

  // Salvar Edição do Item (funciona igualmente nas Abas 2 e 3)
  const handleSaveEditedItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    const matchedContact = contacts.find((c) => c.id === editingItem.clienteId);
    const validation = validateBussolaItem(editingItem, matchedContact);
    if (!validation.isValid) {
      setNotification({
        type: 'error',
        text: `Ajuste os pontos pendentes antes de gravar: ${validation.errors[0]}`
      });
      return;
    }
    saveBussolaItem(editingItem);
    setAllBussolaItems(getBussolaItemsList());
    setEditingItem(null);
    setNotification({
      type: 'success',
      text: `Textos da Bússola de ${editingItem.nomeCliente} validados (7/7 diretrizes) e sincronizados em tempo real!`
    });
  };

  // Abre o seletor de formato de envio no WhatsApp (Arquivo PDF ou Texto Corrido)
  const handleSendWhatsApp = (item: BussolaItem) => {
    setWhatsappChoiceItem(item);
  };

  const handleConfirmWhatsAppText = () => {
    if (!whatsappChoiceItem) return;
    const target = whatsappChoiceItem;
    const matched = findContactForItem(target);
    const res = sendBussolaViaWhatsApp(target, matched);
    if (!res.ok) {
      setNotification({
        type: 'error',
        text: `Nenhum número de WhatsApp válido encontrado no cadastro de ${target.nomeCliente}. Cadastre o telefone no CRM antes de enviar.`
      });
      return;
    }
    setAllBussolaItems(getBussolaItemsList());
    setWhatsappChoiceItem(null);
    setNotification({
      type: 'success',
      text: `WhatsApp direto de ${target.nomeCliente} aberto com o texto completo da Bússola!`
    });
  };

  const handleConfirmWhatsAppPdf = async () => {
    if (!whatsappChoiceItem) return;
    const target = whatsappChoiceItem;
    const matched = findContactForItem(target);
    setIsGeneratingPdfShare(true);
    try {
      const res = await sendBussolaPdfViaWhatsApp(target, matched);
      if (res.mode === 'missing_phone') {
        setNotification({
          type: 'error',
          text: `Nenhum número de WhatsApp válido encontrado no cadastro de ${target.nomeCliente}. Cadastre o telefone no CRM antes de enviar o PDF.`
        });
        return;
      }
      setAllBussolaItems(getBussolaItemsList());
      setWhatsappChoiceItem(null);
      setNotification({
        type: 'success',
        text: `Arquivo PDF "${res.fileName}" baixado e conversa direta no WhatsApp de ${target.nomeCliente} aberta! Basta anexar o PDF na conversa.`
      });
    } catch {
      setNotification({
        type: 'error',
        text: 'Erro ao gerar o arquivo PDF para envio no WhatsApp.'
      });
    } finally {
      setIsGeneratingPdfShare(false);
    }
  };

  // Abre o modal de confirmação segura para 1 item (evita disparo acidental em 1 clique)
  const handleSendEmail = (item: BussolaItem) => {
    setEmailDispatchModal({
      open: true,
      title: `Confirmar Disparo de E-mail — ${item.nomeCliente}`,
      subtitle: `${getBussolaTypeLabel(item.tipo)} • Competência ${item.competencia}. Confirme antes de disparar o PDF Mobile por e-mail.`,
      items: [item],
      initialSelectedIds: [item.id],
      initialMode: 'choose'
    });
  };

  // Abre o modal de disparo em lote (Todos ou Selecionados) para uma lista de bússolas
  const handleOpenBatchEmailDispatch = (itemsPool: BussolaItem[], mode: 'choose' | 'select' = 'choose') => {
    if (itemsPool.length === 0) {
      setNotification({
        type: 'error',
        text: 'Nenhuma Bússola disponível nesta competência para disparar por e-mail.'
      });
      return;
    }
    setEmailDispatchModal({
      open: true,
      title: `Disparar E-mails das Bússolas (${competencia})`,
      subtitle: `${getBussolaTypeLabel(selectedBussolaType)} • ${itemsPool.length} bússola(s) pronta(s). Escolha enviar para todos, selecionar alguns ou cancelar.`,
      items: itemsPool,
      initialMode: mode
    });
  };

  // Executa o disparo real SOMENTE para os IDs explicitamente confirmados no modal
  const executeBussolaEmailDispatch = async (
    itemsPool: BussolaItem[],
    selectedIds: string[],
    onProgress: (done: number, total: number, currentName?: string) => void
  ): Promise<EmailDispatchResultSummary> => {
    const selectedSet = new Set(selectedIds);
    const targets = itemsPool.filter((it) => selectedSet.has(it.id));
    if (targets.length === 0) {
      return { sent: 0, scheduledForNextDays: 0, rejected: 0, failed: 0, message: 'Nenhum destinatário selecionado.' };
    }

    const emailSettings = await getEmailAutomationSettings();
    const isBulk = targets.length > 1;
    const creds = resolveActiveSmtpCredentials(emailSettings, isBulk);

    // Fallback manual (mailto + download PDF) apenas quando for 1 cliente e SMTP não estiver configurado
    if (!creds.isConfigured) {
      if (targets.length === 1) {
        const single = targets[0];
        const matched = findContactForItem(single);
        onProgress(1, 1, single.nomeCliente);
        await sendBussolaViaEmail(single, matched);
        setAllBussolaItems(getBussolaItemsList());
        return {
          sent: 0,
          scheduledForNextDays: 0,
          rejected: 0,
          failed: 0,
          pendingToday: 1,
          message: `SMTP não configurado ainda. O PDF Mobile de ${single.nomeCliente} foi baixado e o aplicativo de e-mail foi aberto. Para envios diretos pelo painel, configure a Senha de App em Operações > Fluxo de E-mails.`
        };
      }
      return {
        sent: 0,
        scheduledForNextDays: 0,
        rejected: 0,
        failed: targets.length,
        message: 'A Senha de Aplicativo Google ainda não está configurada. Acesse Operações > Fluxo de E-mails > Configurações para ativar o disparo direto.'
      };
    }

    let sent = 0;
    let scheduledForNextDays = 0;
    let rejected = 0;
    let failed = 0;
    let pendingToday = 0;
    const sentItemsToMark: BussolaItem[] = [];
    const details: NonNullable<EmailDispatchResultSummary['details']> = [];
    const todayBr = new Date().toLocaleDateString('pt-BR');

    for (let i = 0; i < targets.length; i++) {
      const item = targets[i];
      onProgress(i + 1, targets.length, item.nomeCliente);

      const matched = findContactForItem(item);
      const tipoLabel = getBussolaTypeLabel(item.tipo);
      let attachments: Array<{ filename: string; contentBase64: string; contentType?: string }> | undefined;
      try {
        const pdf = await generateBussolaPdfFile(item, matched);
        attachments = [
          {
            filename: pdf.fileName,
            contentBase64: pdf.base64,
            contentType: 'application/pdf'
          }
        ];
      } catch (pdfErr) {
        console.warn('[BussolaEngineManager] Falha ao gerar PDF Mobile para anexo:', pdfErr);
      }

      const res = await enqueueAndDispatchEmails(
        [
          {
            templateId: 'entrega_bussola',
            to: item.email || '',
            recipientName: item.nomeCliente,
            variables: {
              nome: item.apelidoCliente || item.nomeCliente,
              servico: tipoLabel,
              competencia: item.competencia,
              link: 'https://casa6.com.br/membros'
            },
            extraHighlightHtml: buildBussolaEmailHighlightHtml(item),
            attachments,
            metadata: { bussolaId: item.id, competencia: item.competencia, tipo: item.tipo }
          }
        ],
        { isBulk, settingsOverride: emailSettings }
      );

      sent += res.sentNow;
      scheduledForNextDays += res.scheduledForNextDays;
      rejected += res.rejected;
      failed += res.failed;
      pendingToday += res.pendingToday;

      if (res.sentNow > 0) {
        sentItemsToMark.push({ ...item, dataEnvioEmail: todayBr });
      }

      const firstRes = res.itemResults?.[0];
      const resolvedStatus: 'sent' | 'queued' | 'rejected' | 'failed' =
        firstRes?.status && firstRes.status !== 'sending'
          ? firstRes.status
          : res.sentNow > 0
          ? 'sent'
          : res.rejected > 0
          ? 'rejected'
          : res.scheduledForNextDays > 0 || res.pendingToday > 0
          ? 'queued'
          : 'failed';
      details.push({
        name: item.nomeCliente,
        email: item.email || '',
        status: resolvedStatus,
        error: firstRes?.error
      });
    }

    if (sentItemsToMark.length > 0) {
      const afterSend = await saveBussolaItemsBatch(sentItemsToMark);
      setAllBussolaItems(afterSend);
    }

    const parts: string[] = [];
    if (sent > 0) parts.push(`${sent} enviado(s) com PDF Mobile anexado via ${creds.user}`);
    if (scheduledForNextDays > 0) parts.push(`${scheduledForNextDays} agendado(s) para o próximo dia (limite diário)`);
    if (rejected > 0) parts.push(`${rejected} rejeitado(s)`);
    if (failed > 0) parts.push(`${failed} com falha`);

    const summaryMsg = parts.length > 0 ? `Disparo finalizado: ${parts.join(' • ')}.` : 'Nenhum e-mail processado.';
    setNotification({
      type: rejected > 0 || failed > 0 ? 'error' : 'success',
      text: summaryMsg
    });

    return {
      sent,
      scheduledForNextDays,
      rejected,
      failed,
      pendingToday,
      message: summaryMsg,
      details
    };
  };

  return (
    <div className="space-y-6 animate-fadeIn text-[#22205A]">
      {/* SELETOR DE TOPO: AS 3 BÚSSOLAS */}
      <div className="bg-white border border-[#E5E0D8] rounded-2xl p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-[#22205A] text-[#F0B55E]">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-heading font-black text-base text-[#22205A]">
                  Central da Linha Bússola da Casa 6
                </h3>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                    isRealtimeSynced
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isRealtimeSynced ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                    }`}
                  />
                  <span>{isRealtimeSynced ? 'Tempo Real Ativo' : 'Sincronizando...'}</span>
                </span>
              </div>
              <p className="text-xs text-[#68638C]">
                Fluxo em 3 passos: Análise da Bianca &rarr; Gerador das Bússolas &rarr; Bússolas para Envio
              </p>
            </div>
          </div>

          {/* Abas das 4 Bússolas */}
          <div className="flex flex-wrap items-center gap-1.5 bg-[#FAF8F5] p-1.5 rounded-xl border border-[#DCD6CC]">
            <button
              onClick={() => setSelectedBussolaType('pessoal')}
              className={`px-3 py-2 rounded-lg text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer ${
                selectedBussolaType === 'pessoal'
                  ? 'bg-[#22205A] text-[#F0B55E] shadow-xs'
                  : 'text-[#68638C] hover:text-[#22205A]'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Pessoal</span>
            </button>

            <button
              onClick={() => setSelectedBussolaType('amorosa')}
              className={`px-3 py-2 rounded-lg text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer ${
                selectedBussolaType === 'amorosa'
                  ? 'bg-[#22205A] text-[#F0B55E] shadow-xs'
                  : 'text-[#68638C] hover:text-[#22205A]'
              }`}
            >
              <Heart className="h-3.5 w-3.5 text-rose-500" />
              <span>Amorosa</span>
            </button>

            <button
              onClick={() => setSelectedBussolaType('profissional')}
              className={`px-3 py-2 rounded-lg text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer ${
                selectedBussolaType === 'profissional'
                  ? 'bg-[#22205A] text-[#F0B55E] shadow-xs'
                  : 'text-[#68638C] hover:text-[#22205A]'
              }`}
            >
              <Briefcase className="h-3.5 w-3.5 text-blue-500" />
              <span>Profissional</span>
            </button>

            <button
              onClick={() => setSelectedBussolaType('reconexao')}
              className={`px-3 py-2 rounded-lg text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer ${
                selectedBussolaType === 'reconexao'
                  ? 'bg-[#22205A] text-[#F0B55E] shadow-xs'
                  : 'text-[#68638C] hover:text-[#22205A]'
              }`}
            >
              <Leaf className="h-3.5 w-3.5 text-emerald-500" />
              <span>Reconexão</span>
            </button>

            <button
              type="button"
              onClick={() => setAvulsoBussolaModalOpen(true)}
              className="px-3.5 py-2 rounded-lg text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 bg-[#F0B55E] hover:bg-[#E0A44B] text-[#1E1B4B] shadow-xs transition-all cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>+ Bússola Avulsa</span>
            </button>
          </div>
        </div>

        {/* Barra de Diretrizes Oficiais da Bússola Selecionada */}
        <div className="mt-3 pt-3 border-t border-[#E5E0D8]/80">
          <button
            type="button"
            onClick={() => setShowGuidelinesPanel((prev) => !prev)}
            className="w-full flex items-center justify-between gap-3 text-left cursor-pointer group"
          >
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2.5 py-0.5 rounded-full bg-[#F4EFE6] border border-[#E5E0D8] font-bold text-[#22205A]">
                {activeSpec.versaoFicha}
              </span>
              <span className="text-[#68638C] font-medium">
                {activeSpec.paginas}
              </span>
              <div className="flex items-center gap-1 ml-1">
                {activeSpec.paleta.map((cor) => (
                  <span
                    key={cor.hex}
                    title={`${cor.nome} (${cor.hex})`}
                    style={{ backgroundColor: cor.hex }}
                    className="w-3.5 h-3.5 rounded-full border border-black/15 inline-block"
                  />
                ))}
              </div>
            </div>
            <span className="text-[11px] font-bold text-[#D99426] flex items-center gap-1 shrink-0">
              <span>{showGuidelinesPanel ? 'Ocultar Diretrizes' : 'Ver Diretrizes Oficiais'}</span>
              {showGuidelinesPanel ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </span>
          </button>

          {showGuidelinesPanel && (
            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl bg-[#FAF8F5] border border-[#E5E0D8] text-xs">
              <div className="space-y-1.5">
                <h4 className="font-bold text-[#22205A] uppercase tracking-wider text-[11px]">
                  Estrutura das Páginas ({activeSpec.nomeOficial})
                </h4>
                <ul className="space-y-1 text-[#423C7B]">
                  {activeSpec.pilaresOuSecoes.map((p, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-[#D99426] font-bold">•</span>
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="space-y-1.5">
                <h4 className="font-bold text-[#22205A] uppercase tracking-wider text-[11px]">
                  Regras Editoriais & Cruzamento com Quiz do CRM
                </h4>
                <ul className="space-y-1 text-[#423C7B]">
                  {activeSpec.regrasChave.map((r, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-emerald-600 font-bold">✓</span>
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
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
          <button onClick={() => setNotification(null)} className="text-[#68638C] hover:text-[#22205A] cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* SUB-NAVEGAÇÃO SEQUENCIAL OFICIAL: 1. ANÁLISE DA BIANCA → 2. GERADOR DAS BÚSSOLAS → 3. BÚSSOLAS PARA ENVIO */}
      <div className="flex border-b border-[#E5E0D8] gap-1 overflow-x-auto pb-px">
        <button
          onClick={() => setActiveSubTab('analise_bianca')}
          className={`py-2.5 px-4 text-xs font-bold uppercase tracking-wider rounded-t-xl transition-all cursor-pointer flex items-center gap-2 border-t border-l border-r shrink-0 ${
            activeSubTab === 'analise_bianca'
              ? 'bg-white text-[#22205A] border-[#E5E0D8] border-b-white -mb-px shadow-xs'
              : 'text-[#68638C] hover:text-[#22205A] border-transparent'
          }`}
        >
          <Calendar className="h-3.5 w-3.5 text-[#D99426]" />
          <span>1. Análise da Bianca</span>
        </button>

        <button
          onClick={() => setActiveSubTab('gerador_bussolas')}
          className={`py-2.5 px-4 text-xs font-bold uppercase tracking-wider rounded-t-xl transition-all cursor-pointer flex items-center gap-2 border-t border-l border-r shrink-0 ${
            activeSubTab === 'gerador_bussolas'
              ? 'bg-white text-[#22205A] border-[#E5E0D8] border-b-white -mb-px shadow-xs'
              : 'text-[#68638C] hover:text-[#22205A] border-transparent'
          }`}
        >
          <FileText className="h-3.5 w-3.5 text-[#D99426]" />
          <span>2. Gerador das Bússolas ({competenciaItems.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('bussolas_envio')}
          className={`py-2.5 px-4 text-xs font-bold uppercase tracking-wider rounded-t-xl transition-all cursor-pointer flex items-center gap-2 border-t border-l border-r shrink-0 ${
            activeSubTab === 'bussolas_envio'
              ? 'bg-white text-[#22205A] border-[#E5E0D8] border-b-white -mb-px shadow-xs'
              : 'text-[#68638C] hover:text-[#22205A] border-transparent'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 text-[#D99426]" />
          <span>3. Bússolas para Envio ({competenciaItems.length})</span>
        </button>
      </div>

      {/* =========================================================================
          SUB-ABA 1: ANÁLISE DA BIANCA (FONTE OBRIGATÓRIA DO MÊS/ANO E TRÂNSITOS)
          ========================================================================= */}
      {activeSubTab === 'analise_bianca' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-6 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#F0EBE1] pb-4 gap-3">
              <div>
                <div className="flex items-center gap-2 text-[#D99426] text-xs font-bold uppercase tracking-widest">
                  <Calendar className="h-4 w-4" />
                  <span>Etapa 1 &bull; Entrada Obrigatória do Céu do Mês</span>
                </div>
                <h3 className="font-heading font-black text-xl text-[#22205A] mt-1">
                  Análise da Bianca
                </h3>
                <p className="text-xs text-[#68638C]">
                  Insira o ano, o mês e as interpretações astrológicas da Bianca. Estes dados alimentam obrigatoriamente a Etapa 2 (Gerador das Bússolas) e a Etapa 3 (Bússolas para Envio).
                </p>
              </div>

              {/* Seletor de Análise Salva + Botão Novo Mês */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-[#68638C] font-semibold">Salvas:</span>
                <select
                  value={
                    transitosList.some((t) => t.competencia === editingTransit.competencia)
                      ? editingTransit.competencia
                      : ''
                  }
                  onChange={(e) => {
                    const found = transitosList.find((t) => t.competencia === e.target.value);
                    if (found) {
                      isTransitFormDirtyRef.current = false;
                      setCompetencia(found.competencia);
                      setEditingTransit(mapTransitToForm(found));
                    }
                  }}
                  className="bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 text-xs font-bold text-[#22205A]"
                >
                  {!transitosList.some((t) => t.competencia === editingTransit.competencia) && (
                    <option value="">Nova ({editingTransit.competencia})</option>
                  )}
                  {transitosList.map((t) => (
                    <option key={t.competencia} value={t.competencia}>
                      {formatCompetenciaLabel(t.competencia)}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={handleStartNewAnalysis}
                  className="px-3 py-2 rounded-xl bg-[#FAF8F5] hover:bg-[#F0EBE1] border border-[#DCD6CC] text-[#22205A] font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Plus className="h-3.5 w-3.5 text-[#D99426]" />
                  <span>Novo Mês</span>
                </button>
              </div>
            </div>

            <form onSubmit={handleSaveTransitForm} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#22205A]">Ano *</label>
                  <input
                    type="number"
                    required
                    min={2024}
                    max={2035}
                    value={editingTransit.ano}
                    onChange={(e) => {
                      isTransitFormDirtyRef.current = true;
                      const nextAno = parseInt(e.target.value, 10) || 2026;
                      setEditingTransit({
                        ...editingTransit,
                        ano: nextAno,
                        competencia: `${String(editingTransit.mes).padStart(2, '0')}/${nextAno}`
                      });
                    }}
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] focus:border-[#F0B55E] rounded-xl px-3 py-2 text-xs text-[#22205A] font-semibold"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#22205A]">Mês (1 a 12) *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={12}
                    value={editingTransit.mes}
                    onChange={(e) => {
                      isTransitFormDirtyRef.current = true;
                      const nextMes = parseInt(e.target.value, 10) || 1;
                      setEditingTransit({
                        ...editingTransit,
                        mes: nextMes,
                        competencia: `${String(Math.min(12, Math.max(1, nextMes))).padStart(2, '0')}/${editingTransit.ano}`
                      });
                    }}
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] focus:border-[#F0B55E] rounded-xl px-3 py-2 text-xs text-[#22205A] font-semibold"
                  />
                </div>
              </div>

              {/* Primeira Quinzena */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#22205A] flex items-center justify-between flex-wrap gap-1">
                  <span>Primeira Quinzena *</span>
                  <span className="text-[11px] text-[#D99426]">
                    Trânsitos, lunações e interpretações da 1ª quinzena
                  </span>
                </label>
                <textarea
                  rows={6}
                  required
                  placeholder="Insira as datas, trânsitos, ingressos planetários e orientações da primeira quinzena do mês..."
                  value={editingTransit.primeiraQuinzena || ''}
                  onChange={(e) => {
                    isTransitFormDirtyRef.current = true;
                    setEditingTransit({ ...editingTransit, primeiraQuinzena: e.target.value });
                  }}
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] focus:border-[#F0B55E] rounded-xl p-3 text-xs text-[#22205A] leading-relaxed resize-y"
                />
              </div>

              {/* Segunda Quinzena */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#22205A] flex items-center justify-between flex-wrap gap-1">
                  <span>Segunda Quinzena</span>
                  <span className="text-[11px] text-[#D99426]">
                    Trânsitos, lunações e interpretações da 2ª quinzena
                  </span>
                </label>
                <textarea
                  rows={6}
                  placeholder="Insira as datas, trânsitos, ingressos planetários e orientações da segunda quinzena do mês..."
                  value={editingTransit.segundaQuinzena || ''}
                  onChange={(e) => {
                    isTransitFormDirtyRef.current = true;
                    setEditingTransit({ ...editingTransit, segundaQuinzena: e.target.value });
                  }}
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] focus:border-[#F0B55E] rounded-xl p-3 text-xs text-[#22205A] leading-relaxed resize-y"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-[#F0EBE1]">
                <button
                  type="submit"
                  className="py-3 px-5 rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#22205A] text-[#22205A] font-bold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-all"
                >
                  <Check className="h-4 w-4" />
                  <span>Salvar Análise da Bianca</span>
                </button>

                <button
                  type="button"
                  onClick={() => persistBiancaAnalysis(true)}
                  className="py-3 px-6 rounded-xl bg-[#22205A] hover:bg-[#1B1948] text-[#F0B55E] font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-sm cursor-pointer transition-all"
                >
                  <span>Salvar e Ir para Gerador das Bússolas</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          SUB-ABA 2: GERADOR DAS BÚSSOLAS (BASE DE TEXTOS MENSAIS GERADA & EDITÁVEL)
          ========================================================================= */}
      {activeSubTab === 'gerador_bussolas' && (
        <div className="space-y-6">
          {/* Painel de Vínculo Obrigatório com a Etapa 1 (Análise da Bianca) + Ação de Gerar */}
          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#68638C] uppercase block">
                    Competência (Análise da Bianca):
                  </label>
                  <select
                    value={competencia}
                    onChange={(e) => {
                      isTransitFormDirtyRef.current = false;
                      setCompetencia(e.target.value);
                    }}
                    className="bg-[#FAF8F5] border border-[#DCD6CC] focus:border-[#F0B55E] rounded-xl px-3 py-2 text-xs font-bold text-[#22205A]"
                  >
                    {availableCompetencias.map((comp) => (
                      <option key={comp} value={comp}>
                        {formatCompetenciaLabel(comp)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 pt-3 sm:pt-0">
                  <div className="px-3 py-1.5 rounded-xl bg-purple-50 border border-purple-200 text-xs">
                    <span className="text-[10px] text-purple-700 font-bold uppercase block">Assinantes CRM</span>
                    <strong className="text-purple-900 font-black text-sm">{assinantesContatos.length}</strong>
                  </div>

                  <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                    <span className="text-[10px] text-emerald-700 font-bold uppercase block">Textos no Mês</span>
                    <strong className="text-emerald-900 font-black text-sm">{competenciaItems.length}</strong>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={handleGenerateFromBiancaAnalysis}
                  disabled={!hasValidBiancaAnalysis || isGenerating}
                  className="py-3 px-5 rounded-xl bg-gradient-to-r from-[#22205A] to-[#161438] hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed text-[#F0B55E] font-heading font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md cursor-pointer transition-all"
                >
                  <RefreshCw className={`h-4 w-4 text-[#F0B55E] ${isGenerating ? 'animate-spin' : ''}`} />
                  <span>
                    {isGenerating
                      ? 'Gerando e sincronizando na nuvem...'
                      : `Gerar Bússolas (${selectedBussolaType.toUpperCase()}) com a Análise`}
                  </span>
                </button>

                {competenciaItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveSubTab('bussolas_envio')}
                    className="py-3 px-4 rounded-xl bg-[#F0B55E] hover:bg-[#e5a84c] text-[#22205A] font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-xs cursor-pointer transition-all"
                  >
                    <span>Ir para Bússolas para Envio</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Resumo da Análise da Bianca Conectada (Etapa 1 → Etapa 2) */}
            {hasValidBiancaAnalysis && activeBiancaAnalysis ? (
              <div className="rounded-xl bg-[#FAF8F5] border border-[#E5DEC9] p-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-wider text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    <span>Análise da Bianca ativa para {formatCompetenciaLabel(activeBiancaAnalysis.competencia)}</span>
                  </div>
                  <p className="text-xs text-[#423C7B] line-clamp-2 leading-relaxed">
                    {activeBiancaAnalysis.interpretacaoMes || activeBiancaAnalysis.aspectosRaw}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSubTab('analise_bianca')}
                  className="shrink-0 text-[11px] font-bold text-[#22205A] hover:text-[#D99426] underline cursor-pointer"
                >
                  Editar Análise da Bianca
                </button>
              </div>
            ) : (
              <div className="rounded-xl bg-amber-50 border border-amber-300 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-xs text-amber-900">
                  <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block">Análise da Bianca obrigatória para {competencia}</strong>
                    <span>
                      Antes de gerar os textos mensais de {competencia}, preencha e salve a leitura astrológica na aba <strong>1. Análise da Bianca</strong>.
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const [mmStr, yyStr] = competencia.split('/');
                    setEditingTransit({
                      ano: parseInt(yyStr, 10) || 2026,
                      mes: parseInt(mmStr, 10) || 11,
                      competencia,
                      interpretacaoMes: '',
                      primeiraQuinzena: '',
                      segundaQuinzena: '',
                      aspectosRaw: ''
                    });
                    setActiveSubTab('analise_bianca');
                  }}
                  className="shrink-0 px-4 py-2 rounded-xl bg-[#22205A] text-[#F0B55E] font-bold text-xs uppercase tracking-wider cursor-pointer"
                >
                  Preencher Análise
                </button>
              </div>
            )}

            {/* Busca e filtro de visualização */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#F0EBE1] pt-3">
              <div className="relative flex-1 max-w-md">
                <Search className="h-3.5 w-3.5 text-[#68638C] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Buscar cliente, apelido, palavra de ordem ou trecho do texto..."
                  value={searchGerador}
                  onChange={(e) => setSearchGerador(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl text-xs text-[#22205A] focus:outline-none focus:border-[#F0B55E]"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[#68638C] font-semibold cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showAllCompetenciasGerador}
                  onChange={(e) => setShowAllCompetenciasGerador(e.target.checked)}
                  className="rounded border-[#DCD6CC] accent-[#22205A]"
                />
                <span>Mostrar também meses anteriores salvos ({bussolaItems.length})</span>
              </label>
            </div>
          </div>

          {/* Base de Textos Mensais Gerados — Cada Item Totalmente Editável */}
          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F0EBE1] pb-3">
              <div>
                <h4 className="font-heading font-black text-base text-[#22205A]">
                  Base de Textos Mensais Gerados ({geradorVisibleItems.length} registros)
                </h4>
                <p className="text-xs text-[#68638C]">
                  Revise e edite individualmente qualquer texto gerado. Nenhum e-mail é enviado sem a sua confirmação.
                </p>
              </div>
              {geradorVisibleItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleOpenBatchEmailDispatch(geradorVisibleItems, 'choose')}
                  className="shrink-0 py-2.5 px-4 rounded-xl bg-[#22205A] hover:bg-[#1B1948] text-[#F0B55E] font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-sm cursor-pointer transition-all"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>Disparar E-mails (Todos ou Selecionados)</span>
                </button>
              )}
            </div>

            {geradorVisibleItems.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <FileText className="h-10 w-10 text-[#D99426] mx-auto opacity-45" />
                <p className="text-sm font-semibold text-[#22205A]">
                  Nenhum texto gerado ainda para {competencia} ({selectedBussolaType}).
                </p>
                <p className="text-xs text-[#68638C] max-w-md mx-auto">
                  Clique em <strong>"Gerar Bússolas com a Análise"</strong> acima para criar automaticamente a base de textos mensais personalizada com base na Análise da Bianca.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {geradorVisibleItems.map((item) => {
                  const matchedContact = contacts.find((c) => c.id === item.clienteId);
                  const audit = validateBussolaItem(item, matchedContact);
                  return (
                    <div
                      key={item.id}
                      className="p-4 rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] hover:border-[#F0B55E]/70 transition-colors space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="text-sm font-heading text-[#22205A]">{item.nomeCliente}</strong>
                          <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-white border border-[#DCD6CC] text-[#68638C]">
                            {item.competencia}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-100 text-purple-900">
                            ☀️ {item.sol} | 🏹 {item.ascendente} | 🌙 {item.lua}
                          </span>
                          {item.casaAtivada && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-purple-200 text-purple-900">
                              Casa {item.casaAtivada}
                            </span>
                          )}
                          <span className="text-[11px] font-serif italic font-bold text-[#D99426]">
                            {item.palavraOrdem}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            title={audit.isValid ? 'Todas as 7 diretrizes validadas' : audit.errors.join(' | ')}
                            className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              audit.isValid
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            <ShieldCheck className="h-3 w-3" />
                            <span>{audit.passedCount}/{audit.totalRules} OK</span>
                          </span>

                          <button
                            type="button"
                            onClick={() => setPreviewItem(item)}
                            className="px-2.5 py-1.5 rounded-lg bg-white border border-[#DCD6CC] hover:bg-[#F0EBE1] text-[#22205A] font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Visualizar</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setEditingItem(item)}
                            className="px-3 py-1.5 rounded-lg bg-[#22205A] hover:bg-[#1B1948] text-[#F0B55E] font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>Editar</span>
                          </button>
                        </div>
                      </div>

                      <p className="text-xs text-[#423C7B] leading-relaxed">
                        {item.focoMensal || item.focoPrimeiraQuinzena}
                      </p>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1 text-[11px] text-[#68638C]">
                        <div className="bg-white/80 rounded-lg px-3 py-1.5 border border-[#EAE4DA]">
                          <strong className="text-[#22205A]">Dias Astrais:</strong> {item.diasAstrais}
                        </div>
                        <div className="bg-white/80 rounded-lg px-3 py-1.5 border border-[#EAE4DA]">
                          <strong className="text-[#22205A]">Dias de Atenção:</strong> {item.diasAtencao}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          SUB-ABA 3: BÚSSOLAS PARA ENVIO (FILA FINAL COM EDIÇÃO, PDF, WHATSAPP E E-MAIL)
          ========================================================================= */}
      {activeSubTab === 'bussolas_envio' && (
        <div className="space-y-6">
          {/* Barra de Controle da Fila de Envio */}
          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#68638C] uppercase block">
                    Mês de Competência:
                  </label>
                  <select
                    value={competencia}
                    onChange={(e) => {
                      isTransitFormDirtyRef.current = false;
                      setCompetencia(e.target.value);
                    }}
                    className="bg-[#FAF8F5] border border-[#DCD6CC] focus:border-[#F0B55E] rounded-xl px-3 py-2 text-xs font-bold text-[#22205A]"
                  >
                    {availableCompetencias.map((comp) => (
                      <option key={comp} value={comp}>
                        {formatCompetenciaLabel(comp)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 pt-3 sm:pt-0">
                  <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                    <span className="text-[10px] text-emerald-700 font-bold uppercase block">Prontas p/ Envio</span>
                    <strong className="text-emerald-900 font-black text-sm">{competenciaItems.length}</strong>
                  </div>

                  <div className="px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-xs">
                    <span className="text-[10px] text-blue-700 font-bold uppercase block">Já Entregues</span>
                    <strong className="text-blue-900 font-black text-sm">
                      {competenciaItems.filter((i) => i.dataEnvioWhatsapp || i.dataEnvioEmail).length}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
                <button
                  type="button"
                  disabled={competenciaItems.length === 0}
                  onClick={() => handleOpenBatchEmailDispatch(competenciaItems, 'choose')}
                  className="py-2.5 px-4 rounded-xl bg-[#22205A] hover:bg-[#1B1948] disabled:opacity-45 text-[#F0B55E] font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-sm cursor-pointer transition-all"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>Disparar E-mails (Todos ou Selecionados)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSubTab('gerador_bussolas')}
                  className="py-2.5 px-4 rounded-xl bg-[#FAF8F5] hover:bg-[#F0EBE1] border border-[#DCD6CC] text-[#22205A] font-bold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-all"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[#D99426]" />
                  <span>Voltar ao Gerador</span>
                </button>
              </div>
            </div>

            {/* Filtros e Busca */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#F0EBE1] pt-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="h-3.5 w-3.5 text-[#68638C] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Buscar por nome ou apelido..."
                  value={searchEnvio}
                  onChange={(e) => setSearchEnvio(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl text-xs text-[#22205A] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-[#68638C] font-semibold">Status:</span>
                <select
                  value={filterStatusEnvio}
                  onChange={(e) => setFilterStatusEnvio(e.target.value)}
                  className="bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-2.5 py-1.5 text-xs text-[#22205A]"
                >
                  <option value="all">Todos</option>
                  <option value="avulso">Apenas Avulsos</option>
                  <option value="pronto">Prontos</option>
                  <option value="entregue">Entregues</option>
                  <option value="pendente">Pendentes</option>
                </select>
              </div>
            </div>
          </div>

          {/* Tabela Final de Bússolas para Envio */}
          <div className="bg-white border border-[#E5E0D8] rounded-2xl shadow-xs overflow-hidden">
            <div className="p-4 border-b border-[#F0EBE1] flex flex-wrap items-center justify-between gap-2 bg-[#FAF8F5]">
              <h4 className="font-heading font-bold text-xs uppercase tracking-wider text-[#22205A]">
                Bússolas para Envio ({envioVisibleItems.length})
              </h4>
              <span className="text-[11px] text-[#68638C]">
                Competência: <strong className="text-[#22205A]">{competencia}</strong>
                {hasValidBiancaAnalysis ? ' • Gerada pela Análise da Bianca' : ''}
              </span>
            </div>

            {envioVisibleItems.length === 0 ? (
              <div className="p-12 text-center space-y-3">
                <Compass className="h-10 w-10 text-[#D99426] mx-auto opacity-40" />
                <p className="text-xs sm:text-sm font-semibold text-[#22205A]">
                  Nenhuma bússola pronta para envio em {competencia} ({selectedBussolaType}).
                </p>
                <p className="text-xs text-[#68638C] max-w-md mx-auto">
                  Vá até a etapa <strong>2. Gerador das Bússolas</strong> para gerar os textos a partir da Análise da Bianca e liberá-los aqui para PDF, WhatsApp e E-mail.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveSubTab('gerador_bussolas')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#22205A] text-[#F0B55E] font-bold text-xs uppercase tracking-wider cursor-pointer"
                >
                  <span>Ir para 2. Gerador das Bússolas</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E0D8] bg-[#FAF8F5] text-[#68638C] uppercase text-[10px] font-bold">
                      <th className="py-3 px-3">Cliente</th>
                      <th className="py-3 px-3">Tríade Natal</th>
                      <th className="py-3 px-3">Casa do Mês</th>
                      <th className="py-3 px-3">Palavra de Ordem</th>
                      <th className="py-3 px-3">Calibragem (7 Regras)</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3 text-right">Ações (Editar &amp; Enviar)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EBE1]">
                    {envioVisibleItems.map((item) => {
                      const matchedContact = contacts.find((c) => c.id === item.clienteId);
                      const audit = validateBussolaItem(item, matchedContact);
                      return (
                        <tr key={item.id} className="hover:bg-[#FAF8F5] transition-colors">
                          <td className="py-3 px-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-[#22205A]">{item.nomeCliente}</span>
                              {(item.isAvulso || item.origem === 'avulso' || matchedContact?.tags?.includes('Avulso')) && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[9px] font-extrabold uppercase">
                                  <Tag className="h-2.5 w-2.5" /> Avulso
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#68638C]">
                              Apelido: {item.apelidoCliente}
                              {item.generoCalibrado ? ` • ${item.generoCalibrado}` : ''}
                              {item.idadeCalibrada ? ` • ${item.idadeCalibrada}a` : ''}
                            </div>
                          </td>

                          <td className="py-3 px-3">
                            <div className="flex items-center gap-1.5 font-medium text-[#22205A]">
                              <span className="text-[10px] bg-[#FAF8F5] border border-[#DCD6CC] px-1.5 py-0.5 rounded">
                                ☀️ {item.sol}
                              </span>
                              <span className="text-[10px] bg-[#FAF8F5] border border-[#DCD6CC] px-1.5 py-0.5 rounded">
                                🏹 {item.ascendente}
                              </span>
                              <span className="text-[10px] bg-[#FAF8F5] border border-[#DCD6CC] px-1.5 py-0.5 rounded">
                                🌙 {item.lua}
                              </span>
                            </div>
                          </td>

                          <td className="py-3 px-3">
                            <span className="font-bold text-[#22205A] bg-purple-50 text-purple-900 border border-purple-200 px-2 py-0.5 rounded-full text-[10px]">
                              Casa {item.casaAtivada || '—'}
                            </span>
                          </td>

                          <td className="py-3 px-3">
                            <span className="font-serif italic font-bold text-[#D99426]">
                              {item.palavraOrdem}
                            </span>
                          </td>

                          <td className="py-3 px-3">
                            <span
                              title={audit.isValid ? 'Todas as 7 diretrizes validadas' : audit.errors.join(' | ')}
                              className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                audit.isValid
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              <ShieldCheck className="h-3 w-3" />
                              <span>{audit.passedCount}/{audit.totalRules} OK</span>
                            </span>
                          </td>

                          <td className="py-3 px-3">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                item.dataEnvioWhatsapp || item.dataEnvioEmail
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {item.dataEnvioWhatsapp || item.dataEnvioEmail ? 'Entregue' : 'Pronto'}
                            </span>
                          </td>

                          <td className="py-3 px-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Visualizar Mobile */}
                              <button
                                onClick={() => setPreviewItem(item)}
                                title="Visualizar Layout Mobile da Casa 6"
                                className="p-1.5 rounded-lg bg-white border border-[#DCD6CC] hover:bg-[#FAF8F5] text-[#22205A] cursor-pointer"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>

                              {/* Editar Textos */}
                              <button
                                onClick={() => setEditingItem(item)}
                                title="Editar Textos da Bússola"
                                className="p-1.5 rounded-lg bg-white border border-[#DCD6CC] hover:bg-[#FAF8F5] text-[#22205A] cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5 text-[#D99426]" />
                              </button>

                              {/* Quiz / Briefing do Cliente no CRM */}
                              {(() => {
                                const matched = findContactForItem(item);
                                const hasBriefing = Boolean(
                                  matched?.bussolaBriefings?.[item.tipo] || item.briefingSnapshot
                                );
                                return matched ? (
                                  <button
                                    onClick={() => setBriefingContactModal(matched)}
                                    title={
                                      hasBriefing
                                        ? 'Ver/Editar respostas do Quiz salvas no cadastro (usadas no PDF)'
                                        : 'Preencher Quiz de Briefing para personalizar o PDF'
                                    }
                                    className={`px-2 py-1 rounded-lg border text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                                      hasBriefing
                                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                                        : 'bg-white border-[#DCD6CC] text-[#68638C] hover:text-[#22205A]'
                                    }`}
                                  >
                                    <ClipboardList className="h-3 w-3" />
                                    <span>{hasBriefing ? 'Quiz ✓' : 'Quiz'}</span>
                                  </button>
                                ) : null;
                              })()}

                              {/* Ficha Técnica v3 (Profissional): Ficha Interna B1-B11 + Onepage 130mm */}
                              {item.tipo === 'profissional' && (
                                <>
                                  <button
                                    onClick={() =>
                                      setCruzamentoModalData({
                                        item,
                                        cruzamento: buildProfissionalCruzamentoV3(
                                          item,
                                          findContactForItem(item),
                                          transitos.find((t) => t.competencia === item.competencia)
                                        )
                                      })
                                    }
                                    title="Conferência interna da Bianca (Ficha de Cruzamento B1 a B11 — não vai para a cliente)"
                                    className="px-2 py-1 rounded-lg bg-amber-50 border border-amber-300 hover:bg-amber-100 text-amber-900 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                                  >
                                    <Sparkles className="h-3 w-3 text-amber-600" />
                                    <span>Ficha B1–B11</span>
                                  </button>

                                  <button
                                    onClick={() =>
                                      downloadProfissionalOnepageMobilePdf(
                                        item,
                                        findContactForItem(item),
                                        transitos.find((t) => t.competencia === item.competencia)
                                      )
                                    }
                                    title="Baixar Onepage Mobile v3 (1 página contínua, 130 mm de largura)"
                                    className="px-2 py-1 rounded-lg bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 text-indigo-900 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                                  >
                                    <Download className="h-3 w-3 text-indigo-600" />
                                    <span>Onepage 130mm</span>
                                  </button>
                                </>
                              )}

                              {/* Baixar PDF */}
                              <button
                                onClick={() => downloadBussolaPDF(item, findContactForItem(item))}
                                title={
                                  item.tipo === 'profissional'
                                    ? 'Baixar Dossiê Completo v3 (11 páginas A4 retrato)'
                                    : 'Baixar PDF Oficial Personalizado (com respostas do Quiz)'
                                }
                                className="px-2 py-1 rounded-lg bg-white border border-[#DCD6CC] hover:bg-[#FAF8F5] text-[#22205A] text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Download className="h-3 w-3 text-blue-600" />
                                <span>{item.tipo === 'profissional' ? 'Dossiê 11p A4' : 'Baixar PDF'}</span>
                              </button>

                              {/* Enviar E-mail Automático */}
                              <button
                                onClick={() => handleSendEmail(item)}
                                title="Enviar E-mail Automático para o cadastro"
                                className="px-2 py-1 rounded-lg bg-[#22205A] hover:bg-[#1B1948] text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Mail className="h-3 w-3 text-[#F0B55E]" />
                                <span>E-mail</span>
                              </button>

                              {/* Enviar PDF WhatsApp */}
                              <button
                                onClick={() => handleSendWhatsApp(item)}
                                title="Gerar arquivo PDF e enviar pelo WhatsApp"
                                className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Send className="h-3 w-3" />
                                <span>PDF WhatsApp</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 1: PREVIEW DO LAYOUT MOBILE OFICIAL CASA 6
          ========================================================================= */}
      {previewItem && (
        <div className="fixed inset-0 z-50 bg-[#161438]/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[92vh] flex flex-col shadow-2xl border border-[#F0B55E]/40 overflow-hidden">
            <div className="p-4 bg-[#282566] text-white flex items-center justify-between border-b border-[#372B69]">
              <div>
                <div className="text-[10px] text-[#F0B55E] font-bold uppercase tracking-wider">
                  Pré-visualização Mobile da Casa 6
                </div>
                <h3 className="font-heading font-black text-sm text-white">
                  {previewItem.nomeCliente} &bull; {previewItem.competencia}
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const target = previewItem;
                    setPreviewItem(null);
                    setEditingItem(target);
                  }}
                  className="py-1.5 px-3 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-xs uppercase flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5 text-[#F0B55E]" />
                  <span>Editar</span>
                </button>

                <button
                  onClick={() => {
                    const target = previewItem;
                    setPreviewItem(null);
                    handleSendWhatsApp(target);
                  }}
                  className="py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs uppercase flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>WhatsApp</span>
                </button>

                <button
                  onClick={() => downloadBussolaPDF(previewItem, findContactForItem(previewItem))}
                  className="py-1.5 px-3 rounded-lg bg-[#F0B55E] text-[#1E1B4B] font-bold text-xs uppercase flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Baixar PDF</span>
                </button>

                <button
                  onClick={() => setPreviewItem(null)}
                  className="p-1 rounded-lg text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 bg-[#E5E0D8] flex justify-center items-start">
              <iframe
                srcDoc={renderBussolaMobileHTML(previewItem)}
                title="Bússola Mobile Preview"
                onLoad={(e) => {
                  const iframe = e.currentTarget;
                  const doc = iframe.contentDocument;
                  const wrapper = doc?.getElementById('bussola-page');
                  const h = wrapper?.scrollHeight || doc?.body?.scrollHeight;
                  if (h) {
                    iframe.style.height = `${Math.ceil(h)}px`;
                  }
                }}
                className="w-[440px] shrink-0 border-0 rounded-2xl shadow-xl bg-[#F4EFE6]"
                style={{ height: '1240px' }}
              />
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 2: EDIÇÃO COMPLETA DOS 7 CAMPOS DA BÚSSOLA (ABAS 2 E 3)
          ========================================================================= */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-[#161438]/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-[#DCD6CC] overflow-hidden">
            <div className="p-4 bg-[#FAF8F5] border-b border-[#E5E0D8] flex items-center justify-between">
              <div>
                <div className="text-[10px] text-[#D99426] font-bold uppercase tracking-wider">
                  Editar Textos da Bússola &bull; {editingItem.tipo.toUpperCase()} &bull; {editingItem.competencia}
                </div>
                <h3 className="font-heading font-black text-base text-[#22205A]">
                  {editingItem.nomeCliente} ({editingItem.apelidoCliente})
                </h3>
              </div>
              <button
                onClick={() => setEditingItem(null)}
                className="p-1 text-[#68638C] hover:text-[#22205A] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditedItem} className="p-6 overflow-y-auto space-y-4 text-xs">
              {/* Painel de Auditoria ao Vivo das 7 Diretrizes */}
              {editingValidation && (
                <div
                  className={`p-3.5 rounded-xl border space-y-2 ${
                    editingValidation.isValid
                      ? 'bg-emerald-50/70 border-emerald-200'
                      : 'bg-amber-50/80 border-amber-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#22205A] flex items-center gap-1.5">
                      <ShieldCheck
                        className={`h-4 w-4 ${editingValidation.isValid ? 'text-emerald-600' : 'text-amber-600'}`}
                      />
                      <span>
                        Calibragem Editorial ({editingValidation.passedCount}/{editingValidation.totalRules} Diretrizes)
                      </span>
                    </span>
                    <span className="text-[10px] font-semibold text-[#68638C]">
                      {editingItem.generoCalibrado || 'Neutro'}
                      {editingItem.idadeCalibrada
                        ? ` • ${editingItem.idadeCalibrada} anos (${editingItem.faixaEtaria})`
                        : ' • Idade ausente'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {editingValidation.checks.map((chk) => (
                      <div
                        key={chk.ruleId}
                        className={`text-[10px] px-2 py-1 rounded-lg flex items-start gap-1.5 ${
                          chk.passed ? 'bg-white/70 text-emerald-800' : 'bg-red-50 text-red-800 border border-red-200'
                        }`}
                      >
                        <span className="font-bold shrink-0">{chk.passed ? '✓' : '✕'}</span>
                        <span>
                          <strong>R{chk.ruleId}:</strong> {chk.message}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Foco Astrológico Mensal */}
              {(() => {
                const focoText = editingItem.focoMensal || editingItem.focoPrimeiraQuinzena || '';
                const focoLen = focoText.trim().length;
                const focoOk = focoLen >= 360 && focoLen <= 400;
                return (
                  <div className="space-y-1">
                    <label className="font-bold text-[#22205A] flex justify-between">
                      <span>1. Foco Astrológico do Mês (Meta: 360–400 chars)</span>
                      <span className={`text-[11px] font-mono font-bold ${focoOk ? 'text-emerald-700' : 'text-red-600'}`}>
                        {focoLen} / 360–400 chars
                      </span>
                    </label>
                    <textarea
                      rows={5}
                      value={focoText}
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          focoMensal: e.target.value,
                          focoPrimeiraQuinzena: e.target.value,
                          focoSegundaQuinzena: e.target.value
                        })
                      }
                      className={`w-full bg-[#FAF8F5] border rounded-xl p-3 text-[#22205A] leading-relaxed ${
                        focoOk ? 'border-[#DCD6CC]' : 'border-red-300'
                      }`}
                      placeholder="Orientação e foco astrológico mensal personalizado para o consulente..."
                    />
                  </div>
                );
              })()}

              {/* Cuidados (3 linhas sem hífens) */}
              {(() => {
                const lines = (editingItem.cuidados || '').split('\n').filter((l) => l.trim().length > 0);
                const linesOk = lines.length === 3 && lines.every((l) => l.trim().length >= 60 && l.trim().length <= 70);
                return (
                  <div className="space-y-1">
                    <label className="font-bold text-[#22205A] flex justify-between flex-wrap gap-1">
                      <span>2. Cuidados &amp; Pontos de Atenção (3 linhas, 60–70 chars, sem hífens/bullets)</span>
                      <span className={`text-[11px] font-mono font-bold ${linesOk ? 'text-emerald-700' : 'text-red-600'}`}>
                        {lines.map((l, i) => `L${i + 1}:${l.trim().length}`).join(' | ') || '0 linhas'}
                      </span>
                    </label>
                    <textarea
                      rows={3}
                      value={editingItem.cuidados}
                      onChange={(e) => setEditingItem({ ...editingItem, cuidados: e.target.value })}
                      className={`w-full bg-[#FAF8F5] border rounded-xl p-3 text-[#22205A] ${
                        linesOk ? 'border-[#DCD6CC]' : 'border-red-300'
                      }`}
                    />
                  </div>
                );
              })()}

              {/* Dias Astrais e Dias de Atenção */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#22205A] flex justify-between">
                    <span>3. Dias Astrais</span>
                    <span
                      className={`text-[10px] font-mono font-bold ${
                        (editingItem.diasAstrais || '').trim().length >= 50 &&
                        (editingItem.diasAstrais || '').trim().length <= 80
                          ? 'text-emerald-700'
                          : 'text-red-600'
                      }`}
                    >
                      {(editingItem.diasAstrais || '').trim().length} / 50–80
                    </span>
                  </label>
                  <input
                    type="text"
                    value={editingItem.diasAstrais}
                    onChange={(e) => setEditingItem({ ...editingItem, diasAstrais: e.target.value })}
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 text-[#22205A]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#22205A] flex justify-between">
                    <span>4. Dias de Atenção</span>
                    <span
                      className={`text-[10px] font-mono font-bold ${
                        (editingItem.diasAtencao || '').trim().length >= 50 &&
                        (editingItem.diasAtencao || '').trim().length <= 80
                          ? 'text-emerald-700'
                          : 'text-red-600'
                      }`}
                    >
                      {(editingItem.diasAtencao || '').trim().length} / 50–80
                    </span>
                  </label>
                  <input
                    type="text"
                    value={editingItem.diasAtencao}
                    onChange={(e) => setEditingItem({ ...editingItem, diasAtencao: e.target.value })}
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 text-[#22205A]"
                  />
                </div>
              </div>

              {/* Direcionamento Prático */}
              {(() => {
                const lines = (editingItem.direcionamentoPratico || '')
                  .split('\n')
                  .filter((l) => l.trim().length > 0);
                const linesOk = lines.length === 3 && lines.every((l) => l.trim().length >= 60 && l.trim().length <= 70);
                return (
                  <div className="space-y-1">
                    <label className="font-bold text-[#22205A] flex justify-between flex-wrap gap-1">
                      <span>5. Direcionamento Prático (3 linhas, 60–70 chars, sem hífens/bullets)</span>
                      <span className={`text-[11px] font-mono font-bold ${linesOk ? 'text-emerald-700' : 'text-red-600'}`}>
                        {lines.map((l, i) => `L${i + 1}:${l.trim().length}`).join(' | ') || '0 linhas'}
                      </span>
                    </label>
                    <textarea
                      rows={3}
                      value={editingItem.direcionamentoPratico}
                      onChange={(e) => setEditingItem({ ...editingItem, direcionamentoPratico: e.target.value })}
                      className={`w-full bg-[#FAF8F5] border rounded-xl p-3 text-[#22205A] ${
                        linesOk ? 'border-[#DCD6CC]' : 'border-red-300'
                      }`}
                    />
                  </div>
                );
              })()}

              {/* Pergunta para o Diário */}
              <div className="space-y-1">
                <label className="font-bold text-[#22205A] flex justify-between">
                  <span>6. Pergunta para o Diário (Meta: 120–160 chars)</span>
                  <span
                    className={`text-[11px] font-mono font-bold ${
                      (editingItem.perguntaDiario || '').trim().length >= 120 &&
                      (editingItem.perguntaDiario || '').trim().length <= 160
                        ? 'text-emerald-700'
                        : 'text-red-600'
                    }`}
                  >
                    {(editingItem.perguntaDiario || '').trim().length} / 120–160
                  </span>
                </label>
                <input
                  type="text"
                  value={editingItem.perguntaDiario}
                  onChange={(e) => setEditingItem({ ...editingItem, perguntaDiario: e.target.value })}
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 text-[#22205A]"
                />
              </div>

              {/* Palavra de Ordem */}
              <div className="space-y-1">
                <label className="font-bold text-[#22205A] flex justify-between">
                  <span>7. Palavra de Ordem (Exatamente 1 palavra)</span>
                  <span
                    className={`text-[11px] font-mono font-bold ${
                      (editingItem.palavraOrdem || '').trim().split(/\s+/).filter(Boolean).length === 1
                        ? 'text-emerald-700'
                        : 'text-red-600'
                    }`}
                  >
                    {(editingItem.palavraOrdem || '').trim().split(/\s+/).filter(Boolean).length} palavra(s)
                  </span>
                </label>
                <input
                  type="text"
                  value={editingItem.palavraOrdem}
                  onChange={(e) => setEditingItem({ ...editingItem, palavraOrdem: e.target.value })}
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 text-[#22205A] font-bold"
                />
              </div>

              {/* Resumo Personalizado da Bianca (Opcional — exibido integralmente no PDF) */}
              <div className="space-y-1 pt-2 border-t border-[#F0EBE1]">
                <label className="font-bold text-[#22205A] flex justify-between flex-wrap gap-1">
                  <span>8. Resumo Personalizado da Bianca (Exibido no PDF)</span>
                  <span className="text-[10px] font-semibold text-[#D99426]">Opcional · Texto livre</span>
                </label>
                <textarea
                  rows={4}
                  value={editingItem.resumoBianca || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, resumoBianca: e.target.value })}
                  placeholder="Escreva aqui o resumo personalizado, percepções e observações da Bianca para constar integralmente no PDF desta Bússola..."
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] focus:border-[#F0B55E] rounded-xl p-3 text-[#22205A] leading-relaxed resize-y"
                />
              </div>

              {/* Checkpoints da Bianca (Opcional — 1 por linha, exibidos integralmente no PDF) */}
              <div className="space-y-1">
                <label className="font-bold text-[#22205A] flex justify-between flex-wrap gap-1">
                  <span>9. Checkpoints da Bianca (1 ponto por linha · Exibido no PDF)</span>
                  <span className="text-[10px] font-semibold text-[#D99426]">
                    {(editingItem.checkpointsBianca || '').split('\n').filter((l) => l.trim()).length} checkpoint(s)
                  </span>
                </label>
                <textarea
                  rows={4}
                  value={editingItem.checkpointsBianca || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, checkpointsBianca: e.target.value })}
                  placeholder="Digite cada checkpoint em uma linha separada (ex: Revisar limites emocionais na rotina, Priorizar conversas claras na 2ª quinzena)..."
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] focus:border-[#F0B55E] rounded-xl p-3 text-[#22205A] leading-relaxed resize-y"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#F0EBE1]">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="py-2.5 px-4 rounded-xl border border-[#DCD6CC] text-[#68638C] font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="py-2.5 px-5 rounded-xl bg-[#22205A] hover:bg-[#1B1948] text-[#F0B55E] font-bold uppercase tracking-wider shadow-xs cursor-pointer"
                >
                  Validar e Salvar Textos
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 3: ESCOLHA DO FORMATO DE ENVIO NO WHATSAPP (ARQUIVO PDF OU TEXTO)
          ========================================================================= */}
      {whatsappChoiceItem && (
        <div
          className="fixed inset-0 z-50 bg-[#161438]/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !isGeneratingPdfShare && setWhatsappChoiceItem(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-[#E5E0D8] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 bg-[#22205A] text-white flex items-center justify-between border-b-2 border-[#F0B55E]">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#F0B55E] block">
                  Envio pelo WhatsApp
                </span>
                <h3 className="font-heading font-black text-base text-white mt-0.5">
                  Como deseja enviar a Bússola?
                </h3>
              </div>
              <button
                type="button"
                disabled={isGeneratingPdfShare}
                onClick={() => setWhatsappChoiceItem(null)}
                className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {(() => {
                const matchedContact = findContactForItem(whatsappChoiceItem);
                const resolvedDisplayPhone =
                  whatsappChoiceItem.whatsapp || matchedContact?.whatsapp || matchedContact?.telefone || '';
                return (
                  <div className="rounded-xl bg-[#FAF8F5] border border-[#E5DEC9] px-3.5 py-2.5 text-xs space-y-1">
                    <div className="font-bold text-[#22205A]">{whatsappChoiceItem.nomeCliente}</div>
                    <div className="text-[11px] text-[#68638C]">
                      Competência: <strong>{whatsappChoiceItem.competencia}</strong>
                      {resolvedDisplayPhone ? ` • WhatsApp: ${resolvedDisplayPhone}` : ''}
                    </div>
                    {!resolvedDisplayPhone && (
                      <div className="text-[11px] font-bold text-rose-600">
                        Sem WhatsApp cadastrado no CRM. Atualize o contato para abrir a conversa direta.
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="space-y-2.5">
                {/* Opção 1: Enviar Arquivo PDF no WhatsApp */}
                <button
                  type="button"
                  disabled={isGeneratingPdfShare}
                  onClick={handleConfirmWhatsAppPdf}
                  className="w-full p-4 rounded-2xl border-2 border-[#22205A] bg-[#22205A] hover:bg-[#1B1948] text-left transition-all flex items-start gap-3.5 shadow-sm cursor-pointer disabled:opacity-60"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#F0B55E] text-[#22205A] flex items-center justify-center shrink-0">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-heading font-black text-sm text-[#F0B55E]">
                        {isGeneratingPdfShare ? 'Gerando Arquivo PDF...' : 'Enviar Arquivo PDF no WhatsApp'}
                      </span>
                      <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#F0B55E]/20 text-[#F0B55E]">
                        PDF Oficial
                      </span>
                    </div>
                    <p className="text-[11px] text-[#DCD7EC] mt-1 leading-relaxed">
                      Baixa o arquivo <strong>.pdf</strong> personalizado da Casa 6 e abre diretamente a conversa no WhatsApp cadastrado do(a) cliente.
                    </p>
                  </div>
                </button>

                {/* Opção 2: Enviar Texto Corrido no WhatsApp */}
                <button
                  type="button"
                  disabled={isGeneratingPdfShare}
                  onClick={handleConfirmWhatsAppText}
                  className="w-full p-4 rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 hover:bg-emerald-50 text-left transition-all flex items-start gap-3.5 cursor-pointer disabled:opacity-60"
                >
                  <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <Send className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <span className="font-heading font-black text-sm text-emerald-950 block">
                      Enviar Texto Corrido no WhatsApp
                    </span>
                    <p className="text-[11px] text-emerald-800 mt-1 leading-relaxed">
                      Abre o WhatsApp com todos os textos da Bússola já formatados em mensagem direta.
                    </p>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Modal de Cadastro & Geração de Bússola Avulsa */}
      <AvulsoClientModal
        isOpen={avulsoBussolaModalOpen}
        onClose={() => setAvulsoBussolaModalOpen(false)}
        mode="bussola"
        defaultBussolaType={selectedBussolaType}
        onCreated={async (savedContact, opts) => {
          setContacts((prev) => {
            const exists = prev.some((c) => c.id === savedContact.id);
            const next = exists
              ? prev.map((c) => (c.id === savedContact.id ? savedContact : c))
              : [savedContact, ...prev];
            return next.sort((a, b) =>
              (a.fullName || a.nome || '').localeCompare(b.fullName || b.nome || '', 'pt-BR')
            );
          });

          const targetTipo: BussolaType = opts?.bussolaType || selectedBussolaType;
          const [mmStr, yyyyStr] = competencia.split('/');
          const transitForGen: AstrologicalTransitMonth =
            activeBiancaAnalysis || {
              ano: parseInt(yyyyStr, 10) || new Date().getFullYear(),
              mes: parseInt(mmStr, 10) || new Date().getMonth() + 1,
              competencia,
              interpretacaoMes:
                'Ciclo mensal com foco em clareza, organização prática da rotina e decisões conscientes alinhadas ao mapa natal.',
              primeiraQuinzena: 'Momento de revisar prioridades e alinhar combinados.',
              segundaQuinzena: 'Período favorável para colocar em prática escolhas estruturadas.',
              aspectosRaw: ''
            };

          const generated = generateBussolaContentForClient(savedContact, transitForGen, targetTipo);
          const avulsoItem: BussolaItem = {
            ...generated,
            isAvulso: true,
            origem: 'avulso'
          };
          const mergedAll = await saveBussolaItemsBatch([avulsoItem]);
          setAllBussolaItems(mergedAll);
          setSelectedBussolaType(targetTipo);
          setActiveSubTab('bussolas_envio');
          const bussolaName = getBussolaTypeLabel(targetTipo);
          const actionMsg =
            opts?.actionType === 'reused'
              ? `Cadastro existente de "${savedContact.fullName}" utilizado sem alterações e ${bussolaName} gerada na hora!`
              : opts?.actionType === 'updated'
              ? `Cadastro de "${savedContact.fullName}" atualizado no CRM e ${bussolaName} gerada na hora!`
              : `Cadastro avulso "${savedContact.fullName}" salvo no CRM (tag Avulso) e ${bussolaName} gerada na hora!`;
          setNotification({
            type: 'success',
            text: actionMsg
          });
          if (opts?.openQuizAfter) {
            setBriefingContactModal(savedContact);
          } else {
            setEmailDispatchModal({
              open: true,
              title: `${bussolaName} Gerada! Deseja disparar por e-mail agora?`,
              subtitle: `Cliente: ${savedContact.fullName} • Competência ${competencia}. Nenhum e-mail foi enviado automaticamente.`,
              items: [avulsoItem],
              initialSelectedIds: [avulsoItem.id],
              initialMode: 'choose'
            });
          }
        }}
      />

      {/* Modal de Confirmação & Trava de Disparo de E-mails (Todos / Selecionados / Nenhum) */}
      {emailDispatchModal && (
        <EmailDispatchConfirmModal
          open={emailDispatchModal.open}
          onClose={() => setEmailDispatchModal(null)}
          title={emailDispatchModal.title}
          subtitle={emailDispatchModal.subtitle}
          recipients={emailDispatchModal.items.map<EmailDispatchCandidate>((it) => ({
            id: it.id,
            name: it.nomeCliente,
            email: it.email || '',
            subtitle: `${getBussolaTypeLabel(it.tipo)} • ${it.competencia}`,
            alreadySentAt: it.dataEnvioEmail,
            hasValidEmail: Boolean(it.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(it.email.trim()))
          }))}
          initialSelectedIds={emailDispatchModal.initialSelectedIds}
          initialMode={emailDispatchModal.initialMode}
          onConfirmDispatch={(selectedIds, onProgress) =>
            executeBussolaEmailDispatch(emailDispatchModal.items, selectedIds, onProgress)
          }
        />
      )}

      {/* Modal de Quiz / Briefing do Cliente no CRM */}
      {briefingContactModal && (
        <BussolaBriefingQuizModal
          isOpen={Boolean(briefingContactModal)}
          onClose={() => setBriefingContactModal(null)}
          tipo={selectedBussolaType}
          initialCustomer={{
            fullName: briefingContactModal.fullName,
            apelido: briefingContactModal.apelido,
            email: briefingContactModal.email,
            whatsapp: briefingContactModal.whatsapp,
            dataNascimento: briefingContactModal.dataNascimento,
            horarioNascimento: briefingContactModal.horarioNascimento,
            localNascimento:
              briefingContactModal.cidade && briefingContactModal.uf
                ? `${briefingContactModal.cidade} - ${briefingContactModal.uf}`
                : briefingContactModal.cidade,
            existingBriefing: briefingContactModal.bussolaBriefings?.[selectedBussolaType]
          }}
          onSaved={() => {
            setNotification({
              type: 'success',
              text: `Respostas do Quiz (${activeSpec.nomeOficial}) de ${briefingContactModal.fullName} salvas no CRM e prontas para gerar o PDF personalizado!`
            });
          }}
        />
      )}
      {/* Modal Interno da Bianca: Ficha de Cruzamento B1 a B11 (Ficha Técnica v3) */}
      {cruzamentoModalData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1E1B4B]/70 backdrop-blur-xs"
          onClick={() => setCruzamentoModalData(null)}
        >
          <div
            className="bg-white border border-[#E5E0D8] rounded-2xl max-w-3xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-4 shadow-2xl text-[#22205A]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#EFEBE2] pb-3">
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold uppercase tracking-wider">
                  Uso Interno da Bianca · Não Enviar para a Cliente
                </span>
                <h3 className="font-heading text-lg font-black text-[#22205A] mt-1">
                  Ficha de Cruzamento (B1 a B11) — {cruzamentoModalData.cruzamento.b1.nomeCapa}
                </h3>
                <p className="text-xs text-[#68638C]">
                  Conferência rápida em 2 minutos conforme Bússola Profissional · Ficha Técnica v3.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCruzamentoModalData(null)}
                className="p-1.5 rounded-lg border border-[#E5E0D8] hover:bg-[#FAF8F5] text-[#68638C] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {cruzamentoModalData.cruzamento.validacaoEtapa2.alertasBloqueio.length > 0 && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-1">
                <strong className="block uppercase">Bloqueios detectados na Etapa 2 (dados ausentes na Ficha do Mapa):</strong>
                {cruzamentoModalData.cruzamento.validacaoEtapa2.alertasBloqueio.map((al, idx) => (
                  <div key={idx}>• {al}</div>
                ))}
              </div>
            )}

            {cruzamentoModalData.cruzamento.validacaoEtapa2.observacoes.length > 0 && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                <strong className="block uppercase">Observações de validação (Etapa 2):</strong>
                {cruzamentoModalData.cruzamento.validacaoEtapa2.observacoes.map((ob, idx) => (
                  <div key={idx}>• {ob}</div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {[
                { code: 'B1 · Tríade, MC & Regentes', text: cruzamentoModalData.cruzamento.b1.resumo },
                { code: 'B2 · Elementos & Modalidade', text: cruzamentoModalData.cruzamento.b2.resumo },
                { code: 'B3 · Dignidades Planetárias', text: cruzamentoModalData.cruzamento.b3.resumo },
                { code: 'B4 · Eixo Vocacional (Casas 2, 6, 10)', text: cruzamentoModalData.cruzamento.b4.resumo },
                { code: 'B5 · Saturno & Quíron (Só do Mapa)', text: cruzamentoModalData.cruzamento.b5.resumo },
                { code: 'B6 · Concentrações do Mapa (Só do Mapa)', text: cruzamentoModalData.cruzamento.b6.resumo },
                { code: 'B7 / B7.5 · Talentos x Mapa', text: cruzamentoModalData.cruzamento.b7.resumoB75 },
                {
                  code: 'B8 · Calibração do Plano',
                  text: `${cruzamentoModalData.cruzamento.b8.tituloPlano} · ${cruzamentoModalData.cruzamento.b8.duracaoTotal} (${cruzamentoModalData.cruzamento.b8.horasSemanaLabel}).`
                },
                { code: 'B9 · Divergências Mapa x Questionário', text: cruzamentoModalData.cruzamento.b9.resumo },
                { code: 'B10 · Trânsitos do Ciclo (Só do Mapa)', text: cruzamentoModalData.cruzamento.b10.transitosResumo }
              ].map((block) => (
                <div key={block.code} className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E5E0D8] space-y-1">
                  <div className="font-bold text-[#22205A]">{block.code}</div>
                  <div className="text-[#4A4568] leading-relaxed">{block.text}</div>
                </div>
              ))}
            </div>

            <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5 text-xs">
              <div className="font-bold text-emerald-900">B11 · Checklist Final da Regra de Equilíbrio (7/7)</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {cruzamentoModalData.cruzamento.b11.checklistEquilibrio.map((chk, idx) => (
                  <div key={idx} className="flex items-center gap-1.5 text-emerald-900">
                    <span>{chk.aprovado ? '✅' : '⚠️'}</span>
                    <span>{chk.regra}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
