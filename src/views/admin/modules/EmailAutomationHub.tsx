/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Central Completa de Automação de E-mail (Gmail Nativo + Google Workspace via Senha de App)
 * - Autenticação SMTP direta via Senha de Aplicativo (SEM OAuth2)
 * - Limite diário de segurança (400 e-mails/dia) com reagendamento automático para dias seguintes
 * - 7 Modelos HTML com identidade Casa 6 totalmente editáveis + Preview ao vivo
 * - Vinculação bidirecional da Agenda Google (bianca.tofoli@gmail.com)
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Mail,
  KeyRound,
  Calendar,
  Send,
  Save,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
  Clock,
  Sparkles,
  Building2,
  RotateCcw,
  Play,
  HelpCircle,
  ExternalLink,
  Search,
  Download,
  Paperclip,
  XCircle,
  AlertTriangle,
  Trash2,
  Lock,
  X
} from 'lucide-react';
import {
  DEFAULT_EMAIL_TEMPLATES,
  EmailAutomationSettings,
  EmailTemplateConfig,
  EmailTemplateId,
  saveEmailAutomationSettings
} from '../../../services/adminConfigService';
import {
  EmailQueueItem,
  buildBussolaEmailHighlightHtml,
  cancelEmailQueueItem,
  formatDateKeyBR,
  getSentCountForDate,
  getTodayDateKey,
  processDueEmailQueue,
  purgeEmailQueueByFilter,
  renderCasa6EmailHTML,
  resolveActiveSmtpCredentials,
  retryEmailQueueItems,
  sendTestAutomationEmail,
  subscribeEmailQueue,
  testSmtpConnection
} from '../../../services/emailAutomationService';
import { syncGoogleCalendarFromIcs } from '../../../services/agendaService';

export type EmailHubInnerTab = 'fila' | 'modelos' | 'conexao';

interface EmailAutomationHubProps {
  config: EmailAutomationSettings;
  onChange: (next: EmailAutomationSettings) => void;
  onNotify: (n: { type: 'success' | 'error'; text: string }) => void;
  initialInnerTab?: EmailHubInnerTab;
  focusRequest?: {
    tab: EmailHubInnerTab;
    templateId?: EmailTemplateId;
    nonce: number;
  } | null;
}

const SAMPLE_PREVIEW_VARS: Record<string, string> = {
  nome: 'Maria Clara',
  email: 'mariaclara@exemplo.com',
  servico: 'Mapa Natal Completo',
  sol: 'Sagitário',
  lua: 'Câncer',
  ascendente: 'Libra',
  plano: 'Plano Anual (com Bússola Pessoal de presente)',
  valor: 'R$ 350,00',
  data: new Date().toLocaleDateString('pt-BR'),
  horario: '14:30',
  link: 'https://casa6.com.br/membros',
  link_grupo: 'https://chat.whatsapp.com/invite/patota-astral-casa6-oficial',
  link_meet: 'https://meet.google.com/casa6-atendimento',
  competencia: '12/2026',
  empresa: 'Empresa Parceira Ltda',
  mensagem: 'Gostaríamos de uma proposta personalizada de palestra NR-1 para 120 colaboradores.'
};

export const EmailAutomationHub: React.FC<EmailAutomationHubProps> = ({
  config,
  onChange,
  onNotify,
  initialInnerTab = 'conexao',
  focusRequest = null
}) => {
  const [innerTab, setInnerTab] = useState<EmailHubInnerTab>(initialInnerTab);
  const [showGmailPass, setShowGmailPass] = useState(false);
  const [showWorkspacePass, setShowWorkspacePass] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [isTestingSmtp, setIsTestingSmtp] = useState(false);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [isSyncingCalendar, setIsSyncingCalendar] = useState(false);
  const [isProcessingQueue, setIsProcessingQueue] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const [selectedTemplateId, setSelectedTemplateId] = useState<EmailTemplateId>('boas_vindas_novo_site');
  const [testTargetEmail, setTestTargetEmail] = useState<string>(config.senderGmail || 'bianca.tofoli@gmail.com');

  useEffect(() => {
    if (!focusRequest) return;
    setInnerTab(focusRequest.tab);
    if (focusRequest.templateId) {
      setSelectedTemplateId(focusRequest.templateId);
    }
  }, [focusRequest]);

  const [queueItems, setQueueItems] = useState<EmailQueueItem[]>([]);
  const [sentTodayCount, setSentTodayCount] = useState<number>(0);

  // Filtros da aba Fluxo & Histórico
  const [flowStatusFilter, setFlowStatusFilter] = useState<'all' | 'sent' | 'rejected' | 'failed' | 'queued_today' | 'scheduled'>('all');
  const [flowTemplateFilter, setFlowTemplateFilter] = useState<string>('all');
  const [flowSearch, setFlowSearch] = useState<string>('');
  const [inspectingItem, setInspectingItem] = useState<EmailQueueItem | null>(null);

  const todayKey = getTodayDateKey(0);

  useEffect(() => {
    const unsub = subscribeEmailQueue((items) => {
      setQueueItems(items);
    });
    getSentCountForDate(todayKey).then(setSentTodayCount);
    return () => unsub();
  }, [todayKey]);

  const activeCreds = useMemo(() => resolveActiveSmtpCredentials(config, false), [config]);
  const selectedTemplate = useMemo<EmailTemplateConfig>(() => {
    return config.templates.find((t) => t.id === selectedTemplateId) || config.templates[0] || DEFAULT_EMAIL_TEMPLATES[0];
  }, [config.templates, selectedTemplateId]);

  const previewHtml = useMemo(() => {
    const extraHighlightHtml =
      selectedTemplate.id === 'entrega_bussola'
        ? buildBussolaEmailHighlightHtml({
            tipo: 'pessoal',
            competencia: '12/2026',
            sol: 'Sagitário',
            lua: 'Câncer',
            ascendente: 'Libra',
            casaAtivada: 3,
            focoMensal:
              'Dezembro ilumina sua comunicação, seus acordos e a organização da sua rotina. É um convite lúcido para escolher onde investir sua energia e fechar o ciclo com leveza.',
            cuidados:
              'Evitar assumir compromissos além do que sua rotina comporta.\nObservar conversas apressadas em dias de maior cansaço.\nRespeitar suas pausas antes de tomar decisões importantes.',
            diasAstrais: '08/12 e 21/12 favorecem decisões lúcidas e conversas abertas.',
            diasAtencao: '13/12 e 24/12 pedem calma, escuta e ritmo mais sereno.',
            direcionamentoPratico:
              'Liste três prioridades reais para concluir antes da virada.\nReserve um momento de silêncio na semana da Lua Nova.\nAlinhe expectativas com clareza nas relações próximas.',
            perguntaDiario: 'O que hoje pede simplicidade e presença verdadeira na minha rotina?',
            palavraOrdem: 'Clareza'
          })
        : undefined;

    return renderCasa6EmailHTML({
      template: selectedTemplate,
      variables: SAMPLE_PREVIEW_VARS,
      extraHighlightHtml
    }).html;
  }, [selectedTemplate]);

  const queueStats = useMemo(() => {
    const queuedToday = queueItems.filter((q) => q.status === 'queued' && q.scheduledDate <= todayKey).length;
    const futureItems = queueItems.filter((q) => q.status === 'queued' && q.scheduledDate > todayKey);
    const rejectedCount = queueItems.filter((q) => q.status === 'rejected').length;
    const failedCount = queueItems.filter((q) => q.status === 'failed').length;
    const sentTotal = queueItems.filter((q) => q.status === 'sent').length;

    const futureByDate = new Map<string, number>();
    futureItems.forEach((it) => {
      futureByDate.set(it.scheduledDate, (futureByDate.get(it.scheduledDate) || 0) + 1);
    });

    return {
      queuedToday,
      futureCount: futureItems.length,
      futureSchedule: Array.from(futureByDate.entries()).sort((a, b) => a[0].localeCompare(b[0])),
      rejectedCount,
      failedCount,
      sentTotal
    };
  }, [queueItems, todayKey]);

  const templateNameById = useMemo(() => {
    const map: Record<string, string> = {};
    config.templates.forEach((t) => {
      map[t.id] = t.name;
    });
    DEFAULT_EMAIL_TEMPLATES.forEach((t) => {
      if (!map[t.id]) map[t.id] = t.name;
    });
    return map;
  }, [config.templates]);

  const filteredQueueItems = useMemo(() => {
    const q = flowSearch.trim().toLowerCase();
    return queueItems.filter((item) => {
      if (flowStatusFilter === 'sent' && item.status !== 'sent') return false;
      if (flowStatusFilter === 'rejected' && item.status !== 'rejected') return false;
      if (flowStatusFilter === 'failed' && item.status !== 'failed') return false;
      if (flowStatusFilter === 'queued_today' && !(item.status === 'queued' && item.scheduledDate <= todayKey)) return false;
      if (flowStatusFilter === 'scheduled' && !(item.status === 'queued' && item.scheduledDate > todayKey)) return false;

      if (flowTemplateFilter !== 'all' && item.templateId !== flowTemplateFilter) return false;

      if (q) {
        const hay = [
          item.recipientName,
          item.to,
          item.subject,
          item.errorMessage,
          item.rejectionReason,
          item.senderEmailUsed,
          templateNameById[item.templateId],
          ...(item.attachmentFileNames || [])
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [queueItems, flowStatusFilter, flowTemplateFilter, flowSearch, todayKey, templateNameById]);

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSaving(true);
    try {
      const next: EmailAutomationSettings = {
        ...config,
        smtpConnected: resolveActiveSmtpCredentials(config, false).isConfigured
      };
      await saveEmailAutomationSettings(next);
      onChange(next);
      onNotify({
        type: 'success',
        text: 'Configurações de automação de e-mail, limite diário (400/dia), agenda e modelos salvos no Firestore!'
      });
    } catch {
      onNotify({ type: 'error', text: 'Erro ao salvar automações de e-mail.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleTestSmtp = async () => {
    setIsTestingSmtp(true);
    try {
      const res = await testSmtpConnection(config);
      if (res.ok) {
        const updated = { ...config, smtpConnected: true };
        onChange(updated);
        await saveEmailAutomationSettings(updated);
        onNotify({ type: 'success', text: res.message });
      } else {
        onNotify({ type: 'error', text: res.message });
      }
    } finally {
      setIsTestingSmtp(false);
    }
  };

  const handleSendTest = async () => {
    if (!testTargetEmail.trim() || !testTargetEmail.includes('@')) {
      onNotify({ type: 'error', text: 'Informe um e-mail de destino válido para enviar o teste.' });
      return;
    }
    setIsSendingTest(true);
    try {
      const res = await sendTestAutomationEmail(testTargetEmail.trim(), selectedTemplate.id, config);
      onNotify({ type: res.ok ? 'success' : 'error', text: res.message });
    } finally {
      setIsSendingTest(false);
    }
  };

  const handleSyncCalendarNow = async () => {
    setIsSyncingCalendar(true);
    try {
      await saveEmailAutomationSettings(config);
      const res = await syncGoogleCalendarFromIcs(
        config.calendarIcsSecretUrl,
        config.calendarEmail || config.senderGmail || 'bianca.tofoli@gmail.com'
      );
      onNotify({
        type: res.ok ? 'success' : 'error',
        text: res.message
      });
    } finally {
      setIsSyncingCalendar(false);
    }
  };

  const handleProcessQueueNow = async () => {
    setIsProcessingQueue(true);
    try {
      const res = await processDueEmailQueue();
      setSentTodayCount(res.usedToday);
      if (res.error) {
        onNotify({ type: 'error', text: res.error });
      } else {
        onNotify({
          type: res.rejected > 0 || res.failed > 0 ? 'error' : 'success',
          text: `Fila processada: ${res.sent} enviado(s) hoje (${res.usedToday}/${res.dailyLimit}), ${res.rescheduledTomorrow} reagendado(s) para amanhã, ${res.rejected} rejeitado(s), ${res.failed} falha(s).`
        });
      }
    } finally {
      setIsProcessingQueue(false);
    }
  };

  const handleRetrySingleItem = async (item: EmailQueueItem) => {
    setRetryingId(item.id);
    try {
      const res = await retryEmailQueueItems([item.id]);
      getSentCountForDate(todayKey).then(setSentTodayCount);
      onNotify({ type: res.ok ? 'success' : 'error', text: res.message });
    } finally {
      setRetryingId(null);
    }
  };

  const handleCancelQueuedItem = async (item: EmailQueueItem) => {
    await cancelEmailQueueItem(item.id);
    onNotify({
      type: 'success',
      text: `Envio pendente para ${item.recipientName} (${item.to}) removido da fila.`
    });
  };

  const handlePurgeFailedItems = async () => {
    const removed = await purgeEmailQueueByFilter((it) => it.status === 'failed');
    onNotify({
      type: 'success',
      text: removed > 0 ? `${removed} e-mail(s) com falha removidos da fila.` : 'Não havia e-mails com falha para remover.'
    });
  };

  const handlePurgePendingBussolas = async () => {
    const removed = await purgeEmailQueueByFilter(
      (it) => it.templateId === 'entrega_bussola' && it.status !== 'sent'
    );
    onNotify({
      type: 'success',
      text:
        removed > 0
          ? `${removed} envio(s) pendente(s) de Bússola cancelados e removidos da fila.`
          : 'Não havia envios pendentes de Bússola na fila.'
    });
  };

  const handleExportFlowCsv = () => {
    const header = [
      'Data Programada',
      'Data/Hora Envio',
      'Destinatário',
      'E-mail',
      'Modelo',
      'Assunto',
      'Anexos',
      'Remetente',
      'Status',
      'Motivo Rejeição / Erro'
    ];
    const escapeCsv = (val?: string) => `"${String(val || '').replace(/"/g, '""')}"`;
    const rows = filteredQueueItems.map((it) => {
      const statusLabel =
        it.status === 'sent'
          ? 'Enviado'
          : it.status === 'rejected'
          ? 'Rejeitado'
          : it.status === 'failed'
          ? 'Falha'
          : it.scheduledDate > todayKey
          ? 'Agendado'
          : 'Na Fila Hoje';
      return [
        formatDateKeyBR(it.scheduledDate),
        it.sentAt ? new Date(it.sentAt).toLocaleString('pt-BR') : '',
        it.recipientName,
        it.to,
        templateNameById[it.templateId] || it.templateId,
        it.subject,
        (it.attachmentFileNames || []).join('; '),
        it.senderEmailUsed || config.senderGmail,
        statusLabel,
        it.rejectionReason || it.errorMessage || ''
      ]
        .map(escapeCsv)
        .join(',');
    });
    const csv = '\uFEFF' + [header.map(escapeCsv).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fluxo_emails_casa6_${todayKey}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const updateSelectedTemplate = (patch: Partial<EmailTemplateConfig>) => {
    const nextTemplates = config.templates.map((t) =>
      t.id === selectedTemplate.id ? { ...t, ...patch } : t
    );
    onChange({ ...config, templates: nextTemplates });
  };

  const restoreSelectedTemplateDefault = () => {
    const def = DEFAULT_EMAIL_TEMPLATES.find((t) => t.id === selectedTemplate.id);
    if (!def) return;
    updateSelectedTemplate(def);
    onNotify({ type: 'success', text: `Modelo "${def.name}" restaurado para o texto padrão Casa 6. Clique em Salvar Modelos.` });
  };

  const quotaPct = Math.min(100, Math.round((sentTodayCount / Math.max(1, activeCreds.dailyLimit)) * 100));

  return (
    <div className="space-y-6">
      {/* Navegação Interna da Central de E-mail */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FAF8F5] p-2 rounded-2xl border border-[#E5E0D8]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setInnerTab('fila')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              innerTab === 'fila'
                ? 'bg-[#22205A] text-[#F0B55E] shadow-xs'
                : 'bg-white text-[#554F70] border border-[#E5E0D8] hover:bg-[#F3EFEA]'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>
              Disparos, Rejeitados &amp; Fila ({queueItems.length})
            </span>
            {(queueStats.rejectedCount > 0 || queueStats.failedCount > 0) && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black">
                {queueStats.rejectedCount + queueStats.failedCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setInnerTab('modelos')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              innerTab === 'modelos'
                ? 'bg-[#22205A] text-[#F0B55E] shadow-xs'
                : 'bg-white text-[#554F70] border border-[#E5E0D8] hover:bg-[#F3EFEA]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Mensagens Padrões de E-mail ({config.templates.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setInnerTab('conexao')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              innerTab === 'conexao'
                ? 'bg-[#22205A] text-[#F0B55E] shadow-xs'
                : 'bg-white text-[#554F70] border border-[#E5E0D8] hover:bg-[#F3EFEA]'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>Configurações Gmail, Workspace &amp; Agenda</span>
          </button>
        </div>

        <div className="flex items-center gap-2 px-2">
          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border ${
              activeCreds.isConfigured
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                activeCreds.isConfigured ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
              }`}
            />
            {activeCreds.isConfigured
              ? `SMTP Pronto (${activeCreds.user})`
              : 'Aguardando Senha de App (16 dígitos)'}
          </span>
        </div>
      </div>

      {/* =====================================================================
          ABA 1: CONEXÃO GMAIL NATIVO (SENHA DE APP), WORKSPACE & AGENDA GOOGLE
          ===================================================================== */}
      {innerTab === 'conexao' && (
        <form onSubmit={handleSave} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Card 1: Gmail Nativo Principal */}
            <div className="bg-white border border-[#E5E0D8] rounded-2xl p-6 shadow-xs space-y-4">
              <div className="flex items-start justify-between gap-2 border-b border-[#F0EBE1] pb-3">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#D99426] block">
                    CONTA PRINCIPAL • SEM OAUTH2
                  </span>
                  <h3 className="font-heading text-base font-bold text-[#22205A] flex items-center gap-2 mt-0.5">
                    <Mail className="h-4 w-4 text-[#D99426]" />
                    <span>Gmail Nativo via Senha de Aplicativo</span>
                  </h3>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FAF8F5] border border-[#DCD6CC] text-[#22205A]">
                  smtp.gmail.com:465
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div className="space-y-1">
                  <label className="font-bold text-[#22205A]">Nome de Exibição do Remetente</label>
                  <input
                    type="text"
                    value={config.senderName}
                    onChange={(e) => onChange({ ...config, senderName: e.target.value })}
                    placeholder="Bianca Tofoli • Casa 6"
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 text-[#22205A]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#22205A]">E-mail Gmail Principal (Base das Automações e Agenda)</label>
                  <input
                    type="email"
                    required
                    value={config.senderGmail}
                    onChange={(e) => onChange({ ...config, senderGmail: e.target.value })}
                    placeholder="bianca.tofoli@gmail.com"
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 text-[#22205A] font-semibold"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#22205A] flex items-center justify-between">
                    <span>Senha de Aplicativo do Google (16 caracteres)</span>
                    <span className="text-[10px] text-[#8C87A3] font-normal">Autenticação direta SMTP</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showGmailPass ? 'text' : 'password'}
                      value={config.gmailAppPassword}
                      onChange={(e) => onChange({ ...config, gmailAppPassword: e.target.value })}
                      placeholder="xxxx xxxx xxxx xxxx"
                      className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 pr-10 text-[#22205A] font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowGmailPass(!showGmailPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#68638C] hover:text-[#22205A] cursor-pointer"
                    >
                      {showGmailPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-bold text-[#22205A]">E-mail para Cópia de Alertas</label>
                    <input
                      type="email"
                      value={config.biancaNotificationEmail}
                      onChange={(e) => onChange({ ...config, biancaNotificationEmail: e.target.value })}
                      placeholder="bianca.tofoli@gmail.com"
                      className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 text-[#22205A]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-[#22205A]">Limite Diário Gmail (máx. 450)</label>
                    <input
                      type="number"
                      min={50}
                      max={450}
                      value={config.dailyLimit}
                      onChange={(e) =>
                        onChange({
                          ...config,
                          dailyLimit: Math.min(450, Math.max(50, Number(e.target.value) || 400))
                        })
                      }
                      className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 text-[#22205A] font-bold"
                    />
                    <span className="text-[10px] text-[#68638C] block">
                      Padrão seguro: <strong>400/dia</strong> (teto Gmail = 500). Excedentes vão para o dia seguinte.
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F0EBE1]">
                <button
                  type="button"
                  onClick={handleTestSmtp}
                  disabled={isTestingSmtp}
                  className="py-2 px-3.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{isTestingSmtp ? 'Validando...' : 'Testar Conexão SMTP'}</span>
                </button>
              </div>
            </div>

            {/* Card 2: Conta Secundária Google Workspace (Domínio Próprio) */}
            <div className="bg-white border border-[#E5E0D8] rounded-2xl p-6 shadow-xs space-y-4">
              <div className="flex items-start justify-between gap-2 border-b border-[#F0EBE1] pb-3">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 block">
                    CONTA OPCIONAL • DOMÍNIO PRÓPRIO
                  </span>
                  <h3 className="font-heading text-base font-bold text-[#22205A] flex items-center gap-2 mt-0.5">
                    <Building2 className="h-4 w-4 text-indigo-600" />
                    <span>Google Workspace (Domínio Próprio)</span>
                  </h3>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800">
                  Até 2.000/dia
                </span>
              </div>

              <p className="text-xs text-[#68638C] leading-relaxed">
                O sistema já está preparado para quando você ativar um e-mail nativo do Google Workspace com domínio próprio (ex: <strong>contato@casa6.com.br</strong>). Ele usa exatamente o mesmo protocolo SMTP + Senha de Aplicativo.
              </p>

              <div className="space-y-3 text-xs">
                <div className="space-y-1">
                  <label className="font-bold text-[#22205A]">Conta Ativa para Disparos</label>
                  <select
                    value={config.activeProvider}
                    onChange={(e) => onChange({ ...config, activeProvider: e.target.value as any })}
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 text-[#22205A] font-semibold"
                  >
                    <option value="gmail_native">Gmail Nativo ({config.senderGmail || 'bianca.tofoli@gmail.com'}) — 400/dia</option>
                    <option value="google_workspace">
                      Google Workspace ({config.workspaceEmail || 'domínio próprio'}) — {config.workspaceDailyLimit}/dia
                    </option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-bold text-[#22205A]">E-mail Google Workspace</label>
                    <input
                      type="email"
                      value={config.workspaceEmail}
                      onChange={(e) => onChange({ ...config, workspaceEmail: e.target.value })}
                      placeholder="contato@casa6.com.br"
                      className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 text-[#22205A]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-[#22205A]">Limite Diário Workspace</label>
                    <input
                      type="number"
                      min={100}
                      max={1800}
                      value={config.workspaceDailyLimit}
                      onChange={(e) =>
                        onChange({
                          ...config,
                          workspaceDailyLimit: Math.min(1800, Math.max(100, Number(e.target.value) || 1500))
                        })
                      }
                      className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 text-[#22205A] font-bold"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#22205A]">Senha de Aplicativo do Google Workspace (16 caracteres)</label>
                  <div className="relative">
                    <input
                      type={showWorkspacePass ? 'text' : 'password'}
                      value={config.workspaceAppPassword}
                      onChange={(e) => onChange({ ...config, workspaceAppPassword: e.target.value })}
                      placeholder="xxxx xxxx xxxx xxxx"
                      className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 pr-10 text-[#22205A] font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowWorkspacePass(!showWorkspacePass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#68638C] hover:text-[#22205A] cursor-pointer"
                    >
                      {showWorkspacePass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-[#22205A] cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={config.useWorkspaceForBulk}
                    onChange={(e) => onChange({ ...config, useWorkspaceForBulk: e.target.checked })}
                    className="rounded accent-[#22205A]"
                  />
                  <span>Usar automaticamente a conta Google Workspace para disparos em lote (ex: Bússolas mensais)</span>
                </label>
              </div>
            </div>
          </div>

          {/* Card 3: Vinculação Bidirecional com a Agenda Google + Regras de Disparo */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white border border-[#E5E0D8] rounded-2xl p-6 shadow-xs space-y-4">
              <div className="border-b border-[#F0EBE1] pb-3">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 block">
                  ESPELHAMENTO BIDIRECIONAL • SEM OAUTH2
                </span>
                <h3 className="font-heading text-base font-bold text-[#22205A] flex items-center gap-2 mt-0.5">
                  <Calendar className="h-4 w-4 text-emerald-700" />
                  <span>Agenda Google ({config.calendarEmail || 'bianca.tofoli@gmail.com'})</span>
                </h3>
              </div>

              <div className="space-y-3 text-xs">
                <div className="space-y-1">
                  <label className="font-bold text-[#22205A]">E-mail da Agenda Vinculada</label>
                  <input
                    type="email"
                    value={config.calendarEmail}
                    onChange={(e) => onChange({ ...config, calendarEmail: e.target.value })}
                    placeholder="bianca.tofoli@gmail.com"
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 text-[#22205A] font-semibold"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#22205A]">
                    Endereço Secreto no formato iCal (.ics) para espelhar eventos externos
                  </label>
                  <input
                    type="url"
                    value={config.calendarIcsSecretUrl}
                    onChange={(e) => onChange({ ...config, calendarIcsSecretUrl: e.target.value })}
                    placeholder="https://calendar.google.com/calendar/ical/bianca.tofoli%40gmail.com/private-.../basic.ics"
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 text-[#22205A] font-mono text-[11px]"
                  />
                  <span className="text-[10.5px] text-[#68638C] block">
                    Qualquer compromisso criado fora do site na agenda do Gmail será espelhado automaticamente na aba <strong>Operações → Agenda</strong>.
                  </span>
                </div>

                <div className="space-y-2 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.sendCalendarInviteOnBooking}
                      onChange={(e) => onChange({ ...config, sendCalendarInviteOnBooking: e.target.checked })}
                      className="rounded accent-[#22205A]"
                    />
                    <span>Vincular compras e atendimentos do site na agenda de {config.calendarEmail || 'bianca.tofoli@gmail.com'} via convite .ics</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.autoSyncCalendarOnOpen}
                      onChange={(e) => onChange({ ...config, autoSyncCalendarOnOpen: e.target.checked })}
                      className="rounded accent-[#22205A]"
                    />
                    <span>Espelhar eventos externos do Google Calendar automaticamente ao abrir a aba Agenda</span>
                  </label>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleSyncCalendarNow}
                    disabled={isSyncingCalendar}
                    className="py-2 px-3.5 rounded-xl bg-[#FAF8F5] hover:bg-[#F0EBE1] border border-[#DCD6CC] text-[#22205A] font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 text-[#D99426] ${isSyncingCalendar ? 'animate-spin' : ''}`} />
                    <span>{isSyncingCalendar ? 'Sincronizando Agenda...' : 'Sincronizar Agenda Google Agora'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Card 4: Gatilhos Automáticos + Guia Passo a Passo */}
            <div className="bg-white border border-[#E5E0D8] rounded-2xl p-6 shadow-xs space-y-4">
              <div className="border-b border-[#F0EBE1] pb-3">
                <h3 className="font-heading text-base font-bold text-[#22205A] flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#D99426]" />
                  <span>Gatilhos Automáticos Ativos</span>
                </h3>
              </div>

              <div className="space-y-2.5 text-xs text-[#22205A]">
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-start gap-2.5 text-emerald-950">
                  <Lock className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block">Trava de Segurança Ativa (Bússolas &amp; Mapa Natal):</strong>
                    <span className="text-[11px] text-emerald-900">
                      Nenhum e-mail de Bússola ou Mapa Natal é disparado automaticamente ao gerar. O painel sempre pergunta antes se você deseja <strong>Enviar para Todos</strong>, <strong>Selecionar Alguns</strong> ou <strong>Não Enviar Nenhum</strong>.
                    </span>
                  </div>
                </div>

                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.welcomeTemplateActive}
                    onChange={(e) => onChange({ ...config, welcomeTemplateActive: e.target.checked })}
                    className="rounded accent-[#22205A] mt-0.5"
                  />
                  <span>Enviar e-mail personalizado de boas-vindas em novos cadastros e compras da Patota Astral ou Lojinha.</span>
                </label>

                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.copyToBianca}
                    onChange={(e) => onChange({ ...config, copyToBianca: e.target.checked })}
                    className="rounded accent-[#22205A] mt-0.5"
                  />
                  <span>Enviar cópia em tempo real de cada compra, agendamento ou formulário para {config.biancaNotificationEmail || 'bianca.tofoli@gmail.com'}.</span>
                </label>

                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.leadAlertActive}
                    onChange={(e) => onChange({ ...config, leadAlertActive: e.target.checked })}
                    className="rounded accent-[#22205A] mt-0.5"
                  />
                  <span>Alerta imediato quando uma empresa solicitar orçamento em /palestras ou /parcerias.</span>
                </label>

                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.patotaNotificationsActive}
                    onChange={(e) => onChange({ ...config, patotaNotificationsActive: e.target.checked })}
                    className="rounded accent-[#22205A] mt-0.5"
                  />
                  <span>Habilitar modelos de notificação de renovação e marcos da Patota Astral.</span>
                </label>
              </div>
            </div>
          </div>

          {/* Guia Passo a Passo de Vinculação (Gmail Nativo + Google Workspace + Agenda iCal) */}
          <div className="bg-[#FAF8F5] border border-[#E5DEC9] rounded-2xl p-5 space-y-3 text-xs text-[#423C7B]">
            <div className="flex items-center gap-2 font-heading font-bold text-sm text-[#22205A]">
              <HelpCircle className="h-4 w-4 text-[#D99426]" />
              <span>Passo a Passo de Vinculação (Sem OAuth2 — Direto com Senha de Aplicativo Google)</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white rounded-xl p-3.5 border border-[#EAE5DC] space-y-1.5">
                <strong className="text-[#22205A] block">1. Senha de App no Gmail (bianca.tofoli@gmail.com)</strong>
                <p className="leading-relaxed">
                  Acesse <strong>Conta Google → Segurança</strong>, ative a <strong>Verificação em 2 etapas</strong> e depois abra <strong>Senhas de app</strong> (myaccount.google.com/apppasswords). Crie o nome <em>Casa 6 Site</em>, copie os 16 caracteres e cole acima.
                </p>
                <a
                  href="https://myaccount.google.com/apppasswords"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#D99426] font-bold hover:underline"
                >
                  <span>Abrir Senhas de App Google</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <div className="bg-white rounded-xl p-3.5 border border-[#EAE5DC] space-y-1.5">
                <strong className="text-[#22205A] block">2. Espelhar Google Agenda (sem OAuth)</strong>
                <p className="leading-relaxed">
                  Abra o <strong>Google Agenda</strong> logado em <em>bianca.tofoli@gmail.com</em> → <strong>Configurações e compartilhamento</strong> → <strong>Integrar agenda</strong> → copie o <strong>Endereço secreto no formato iCal</strong> e cole no campo de Agenda acima.
                </p>
              </div>

              <div className="bg-white rounded-xl p-3.5 border border-[#EAE5DC] space-y-1.5">
                <strong className="text-[#22205A] block">3. Futuro E-mail Google Workspace</strong>
                <p className="leading-relaxed">
                  Quando ativar o domínio próprio no Google Workspace (ex: <em>contato@casa6.com.br</em>), gere a Senha de App da mesma forma, mantenha registros <strong>SPF, DKIM e DMARC</strong> no DNS do domínio e selecione a conta acima (limite até 2.000/dia).
                </p>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSaving}
              className="py-3 px-6 rounded-xl bg-[#22205A] hover:bg-[#1B1948] text-[#F0B55E] font-bold text-xs uppercase tracking-wider shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>{isSaving ? 'Salvando...' : 'Salvar Todas as Configurações'}</span>
            </button>
          </div>
        </form>
      )}

      {/* =====================================================================
          ABA 2: EDITOR DOS 7 MODELOS PERSONALIZADOS CASA 6 + PREVIEW AO VIVO
          ===================================================================== */}
      {innerTab === 'modelos' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Lista de Modelos + Editor */}
          <div className="xl:col-span-6 space-y-4">
            <div className="bg-white border border-[#E5E0D8] rounded-2xl p-4 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#68638C]">
                  Selecione o Modelo para Editar
                </span>
                <button
                  type="button"
                  onClick={() => handleSave()}
                  disabled={isSaving}
                  className="py-1.5 px-3.5 rounded-xl bg-[#22205A] text-[#F0B55E] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{isSaving ? 'Salvando...' : 'Salvar Modelos'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {config.templates.map((tpl) => {
                  const isActive = tpl.id === selectedTemplate.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setSelectedTemplateId(tpl.id)}
                      className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[#22205A] text-white border-[#22205A] shadow-xs'
                          : 'bg-[#FAF8F5] text-[#22205A] border-[#E5E0D8] hover:border-[#D99426]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold leading-snug">{tpl.name}</span>
                        <span
                          className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-full shrink-0 ${
                            tpl.enabled
                              ? isActive
                                ? 'bg-[#F0B55E] text-[#22205A]'
                                : 'bg-emerald-100 text-emerald-800'
                              : 'bg-gray-200 text-gray-600'
                          }`}
                        >
                          {tpl.enabled ? 'Ativo' : 'Pausado'}
                        </span>
                      </div>
                      <p className={`text-[10px] mt-1 line-clamp-1 ${isActive ? 'text-[#DCD7EC]' : 'text-[#68638C]'}`}>
                        {tpl.triggerLabel}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Campos de Edição do Modelo Selecionado */}
            <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 shadow-xs space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0EBE1] pb-3">
                <div>
                  <h4 className="font-heading font-bold text-sm text-[#22205A]">{selectedTemplate.name}</h4>
                  <p className="text-[11px] text-[#68638C]">{selectedTemplate.triggerLabel}</p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedTemplate.enabled}
                      onChange={(e) => updateSelectedTemplate({ enabled: e.target.checked })}
                      className="rounded accent-[#22205A]"
                    />
                    <span>Ativo</span>
                  </label>
                  <button
                    type="button"
                    onClick={restoreSelectedTemplateDefault}
                    className="p-1.5 rounded-lg border border-[#DCD6CC] text-[#68638C] hover:text-[#22205A] cursor-pointer"
                    title="Restaurar texto padrão Casa 6"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1 text-[10px]">
                <span className="font-bold text-[#68638C]">Variáveis dinâmicas:</span>
                {selectedTemplate.variables.map((v) => (
                  <code key={v} className="bg-[#FAF8F5] text-[#B87314] font-bold px-1.5 py-0.5 rounded border border-[#E5DEC9]">
                    {v}
                  </code>
                ))}
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#22205A]">Assunto do E-mail</label>
                <input
                  type="text"
                  value={selectedTemplate.subject}
                  onChange={(e) => updateSelectedTemplate({ subject: e.target.value })}
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 text-[#22205A] font-semibold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#22205A]">Selo Dourado (Topo)</label>
                  <input
                    type="text"
                    value={selectedTemplate.badge}
                    onChange={(e) => updateSelectedTemplate({ badge: e.target.value })}
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 text-[#22205A]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#22205A]">Título Principal no Cabeçalho</label>
                  <input
                    type="text"
                    value={selectedTemplate.headline}
                    onChange={(e) => updateSelectedTemplate({ headline: e.target.value })}
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 text-[#22205A]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#22205A]">Saudação</label>
                <input
                  type="text"
                  value={selectedTemplate.greeting}
                  onChange={(e) => updateSelectedTemplate({ greeting: e.target.value })}
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 text-[#22205A]"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#22205A]">Corpo da Mensagem (separe parágrafos com linha em branco)</label>
                <textarea
                  rows={6}
                  value={selectedTemplate.body}
                  onChange={(e) => updateSelectedTemplate({ body: e.target.value })}
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl p-3 text-[#22205A] leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#22205A]">Texto do Botão (CTA)</label>
                  <input
                    type="text"
                    value={selectedTemplate.ctaLabel}
                    onChange={(e) => updateSelectedTemplate({ ctaLabel: e.target.value })}
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 text-[#22205A]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#22205A]">Link do Botão (URL ou variável)</label>
                  <input
                    type="text"
                    value={selectedTemplate.ctaUrl}
                    onChange={(e) => updateSelectedTemplate({ ctaUrl: e.target.value })}
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 text-[#22205A] font-mono text-[11px]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#22205A]">Assinatura no Rodapé</label>
                <input
                  type="text"
                  value={selectedTemplate.footerNote}
                  onChange={(e) => updateSelectedTemplate({ footerNote: e.target.value })}
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 text-[#22205A]"
                />
              </div>

              {/* Disparo de E-mail de Teste */}
              <div className="pt-3 border-t border-[#F0EBE1] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="email"
                  value={testTargetEmail}
                  onChange={(e) => setTestTargetEmail(e.target.value)}
                  placeholder="E-mail para receber o teste..."
                  className="flex-1 bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 text-[#22205A]"
                />
                <button
                  type="button"
                  onClick={handleSendTest}
                  disabled={isSendingTest}
                  className="py-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{isSendingTest ? 'Enviando Teste...' : 'Enviar E-mail de Teste'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Prévia Visual HTML Ao Vivo */}
          <div className="xl:col-span-6 bg-white border border-[#E5E0D8] rounded-2xl overflow-hidden shadow-xs flex flex-col">
            <div className="px-4 py-3 bg-[#FAF8F5] border-b border-[#E5E0D8] flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-[#22205A]">
                <Eye className="h-4 w-4 text-[#D99426]" />
                <span>Prévia Visual Oficial (Logo, Cores &amp; Tipografia Casa 6)</span>
              </div>
              <span className="text-[10px] text-[#68638C]">Atualiza em tempo real</span>
            </div>
            <iframe
              title="Prévia do E-mail Casa 6"
              srcDoc={previewHtml}
              className="w-full flex-1 min-h-[760px] bg-[#FAF8F5] border-0"
            />
          </div>
        </div>
      )}

      {/* =====================================================================
          ABA 3: FLUXO DE E-MAILS (DISPARADOS, REJEITADOS, FALHAS, FILA & AUDITORIA)
          ===================================================================== */}
      {innerTab === 'fila' && (
        <div className="space-y-5">
          {/* Métricas Operacionais de E-mail */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
            <div className="bg-white border border-emerald-200 rounded-2xl p-4 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" /> Disparados (Enviados)
              </span>
              <div className="text-2xl font-heading font-black text-emerald-700 mt-1">{queueStats.sentTotal}</div>
              <span className="text-[10px] text-[#68638C] mt-1 block">Aceitos pelo servidor SMTP</span>
            </div>

            <div className="bg-white border border-orange-200 rounded-2xl p-4 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-orange-700 flex items-center gap-1">
                <XCircle className="h-3.5 w-3.5" /> Rejeitados
              </span>
              <div className="text-2xl font-heading font-black text-orange-600 mt-1">{queueStats.rejectedCount}</div>
              <span className="text-[10px] text-[#68638C] mt-1 block">E-mail inválido ou recusado</span>
            </div>

            <div className="bg-white border border-rose-200 rounded-2xl p-4 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 flex items-center gap-1">
                <AlertTriangle className="h-3.5 w-3.5" /> Falhas Técnicas
              </span>
              <div className="text-2xl font-heading font-black text-rose-600 mt-1">{queueStats.failedCount}</div>
              <span className="text-[10px] text-[#68638C] mt-1 block">Erro de rede ou SMTP</span>
            </div>

            <div className="bg-white border border-amber-200 rounded-2xl p-4 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" /> Fila &amp; Agendados
              </span>
              <div className="text-2xl font-heading font-black text-amber-600 mt-1">
                {queueStats.queuedToday + queueStats.futureCount}
              </div>
              <span className="text-[10px] text-[#68638C] mt-1 block">
                {queueStats.queuedToday} hoje • {queueStats.futureCount} próximos dias
              </span>
            </div>

            <div className="bg-white border border-[#E5E0D8] rounded-2xl p-4 shadow-xs space-y-1.5 col-span-2 lg:col-span-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#68638C]">Cota Diária Hoje</span>
              <div className="text-xl font-heading font-black text-[#22205A]">
                {sentTodayCount} <span className="text-xs text-[#8C87A3] font-normal">/ {activeCreds.dailyLimit}</span>
              </div>
              <div className="w-full h-2 bg-[#EFECE6] rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    quotaPct >= 90 ? 'bg-rose-500' : quotaPct >= 70 ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${quotaPct}%` }}
                />
              </div>
              <span className="text-[10px] text-[#68638C] block">Proteção limite Gmail</span>
            </div>
          </div>

          {/* Resumo dos Lotes Programados para os Próximos Dias */}
          {queueStats.futureSchedule.length > 0 && (
            <div className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-4 flex flex-wrap items-center gap-3 text-xs">
              <strong className="text-indigo-900">Agenda de Lotes Futuros (máx. {activeCreds.dailyLimit}/dia):</strong>
              {queueStats.futureSchedule.map(([dateKey, count]) => (
                <span
                  key={dateKey}
                  className="px-2.5 py-1 rounded-full bg-white border border-indigo-200 font-bold text-indigo-800"
                >
                  {formatDateKeyBR(dateKey)}: {count} e-mail(s)
                </span>
              ))}
            </div>
          )}

          {/* Barra de Filtros, Busca & Ações do Fluxo */}
          <div className="bg-white border border-[#E5E0D8] rounded-2xl overflow-hidden shadow-xs">
            <div className="p-4 bg-[#FAF8F5] border-b border-[#E5E0D8] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="font-heading font-bold text-sm text-[#22205A]">
                    Histórico Completo de E-mails ({filteredQueueItems.length} de {queueItems.length})
                  </h4>
                  <p className="text-[11px] text-[#68638C]">
                    Acompanhe em tempo real todos os e-mails disparados, rejeitados, falhas, anexos PDF e reenvie com 1 clique.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {queueStats.failedCount > 0 && (
                    <button
                      type="button"
                      onClick={handlePurgeFailedItems}
                      className="py-2 px-3.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Limpar Falhas ({queueStats.failedCount})</span>
                    </button>
                  )}
                  {queueItems.some((it) => it.templateId === 'entrega_bussola' && it.status !== 'sent') && (
                    <button
                      type="button"
                      onClick={handlePurgePendingBussolas}
                      className="py-2 px-3.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Cancelar Bússolas na Fila</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleExportFlowCsv}
                    disabled={filteredQueueItems.length === 0}
                    className="py-2 px-3.5 rounded-xl bg-white hover:bg-[#F0EBE1] border border-[#DCD6CC] text-[#22205A] font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                  >
                    <Download className="h-3.5 w-3.5 text-[#D99426]" />
                    <span>Exportar CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleProcessQueueNow}
                    disabled={isProcessingQueue}
                    className="py-2 px-4 rounded-xl bg-[#22205A] hover:bg-[#1B1948] text-[#F0B55E] font-bold text-xs uppercase flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>{isProcessingQueue ? 'Processando...' : 'Processar Fila de Hoje'}</span>
                  </button>
                </div>
              </div>

              {/* Filtros por Status + Busca + Modelo */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2 border-t border-[#EAE3D7]">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: 'all', label: `Todos (${queueItems.length})` },
                    { id: 'sent', label: `Enviados (${queueStats.sentTotal})` },
                    { id: 'rejected', label: `Rejeitados (${queueStats.rejectedCount})` },
                    { id: 'failed', label: `Falhas (${queueStats.failedCount})` },
                    { id: 'queued_today', label: `Na Fila Hoje (${queueStats.queuedToday})` },
                    { id: 'scheduled', label: `Agendados (${queueStats.futureCount})` }
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFlowStatusFilter(f.id as any)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer ${
                        flowStatusFilter === f.id
                          ? 'bg-[#22205A] text-[#F0B55E]'
                          : 'bg-white text-[#554F70] border border-[#E5E0D8] hover:bg-[#F0EBE1]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="relative">
                    <Search className="h-3.5 w-3.5 text-[#68638C] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={flowSearch}
                      onChange={(e) => setFlowSearch(e.target.value)}
                      placeholder="Buscar nome, e-mail, assunto ou erro..."
                      className="w-full sm:w-56 pl-8 pr-3 py-1.5 bg-white border border-[#DCD6CC] rounded-xl text-xs text-[#22205A] focus:outline-none focus:border-[#22205A]"
                    />
                  </div>
                  <select
                    value={flowTemplateFilter}
                    onChange={(e) => setFlowTemplateFilter(e.target.value)}
                    className="bg-white border border-[#DCD6CC] rounded-xl px-2.5 py-1.5 text-xs text-[#22205A] font-semibold"
                  >
                    <option value="all">Todos os Modelos</option>
                    {config.templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {filteredQueueItems.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#68638C] space-y-2">
                <Mail className="h-8 w-8 text-[#D99426] mx-auto opacity-45" />
                <p className="font-semibold text-[#22205A]">
                  {queueItems.length === 0
                    ? 'Nenhum e-mail registrado ainda.'
                    : 'Nenhum e-mail corresponde aos filtros selecionados.'}
                </p>
                <p>
                  Todos os disparos de Bússolas, Mapas Natais, Patota, agendamentos e testes aparecerão aqui em tempo real com status detalhado.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[540px]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[#FAF8F5] text-[#22205A] font-bold uppercase text-[10px] border-b border-[#E5E0D8] sticky top-0 z-10">
                    <tr>
                      <th className="py-2.5 px-3">Data / Hora</th>
                      <th className="py-2.5 px-3">Destinatário</th>
                      <th className="py-2.5 px-3">Modelo &amp; Assunto</th>
                      <th className="py-2.5 px-3">Status &amp; Motivo</th>
                      <th className="py-2.5 px-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EBE1]">
                    {filteredQueueItems.slice(0, 200).map((item) => {
                      const reasonText = item.rejectionReason || item.errorMessage;
                      return (
                        <tr key={item.id} className="hover:bg-[#FAF8F5]/80 align-top">
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <div className="font-mono font-bold text-[#22205A]">
                              {formatDateKeyBR(item.scheduledDate)}
                            </div>
                            <div className="text-[10px] text-[#68638C]">
                              {item.sentAt
                                ? `Enviado ${new Date(item.sentAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
                                : `Criado ${new Date(item.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`}
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-[#22205A]">{item.recipientName}</div>
                            <div className="text-[11px] text-[#68638C]">{item.to || 'Sem e-mail'}</div>
                            <div className="text-[10px] text-[#8E86A8] mt-0.5">
                              De: {item.senderEmailUsed || config.senderGmail}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 max-w-[300px]">
                            <div className="flex flex-wrap items-center gap-1 mb-0.5">
                              <span className="px-2 py-0.5 rounded-full bg-[#F3EFE8] text-[#4E4769] text-[10px] font-bold">
                                {templateNameById[item.templateId] || item.templateId}
                              </span>
                              {item.metadata?.isTest && (
                                <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 text-[9px] font-bold uppercase">
                                  Teste
                                </span>
                              )}
                            </div>
                            <div className="font-semibold text-[#22205A] truncate" title={item.subject}>
                              {item.subject}
                            </div>
                            {item.attachmentFileNames && item.attachmentFileNames.length > 0 && (
                              <div className="inline-flex items-center gap-1 text-[10px] text-[#B87314] font-semibold mt-0.5">
                                <Paperclip className="h-3 w-3" />
                                <span className="truncate max-w-[230px]">{item.attachmentFileNames.join(', ')}</span>
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 max-w-[260px]">
                            <div className="space-y-1">
                              {item.status === 'sent' && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                                  <CheckCircle2 className="h-3 w-3" /> Enviado
                                </span>
                              )}
                              {item.status === 'queued' && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold text-[10px]">
                                  <Clock className="h-3 w-3" />
                                  {item.scheduledDate > todayKey ? 'Agendado' : 'Na Fila Hoje'}
                                </span>
                              )}
                              {item.status === 'rejected' && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-800 font-bold text-[10px]">
                                  <XCircle className="h-3 w-3" /> Rejeitado
                                </span>
                              )}
                              {item.status === 'failed' && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold text-[10px]">
                                  <AlertCircle className="h-3 w-3" /> Falha
                                </span>
                              )}
                              {reasonText && (
                                <p className="text-[10.5px] text-rose-700 leading-snug break-words">
                                  {reasonText}
                                </p>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setInspectingItem(item)}
                                title="Ver detalhes e prévia do e-mail"
                                className="px-2.5 py-1.5 rounded-lg bg-white border border-[#DCD6CC] hover:bg-[#F0EBE1] text-[#22205A] font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Eye className="h-3 w-3" />
                                <span>Detalhes</span>
                              </button>
                              {(item.status === 'failed' || item.status === 'rejected' || item.status === 'queued') && (
                                <button
                                  type="button"
                                  disabled={retryingId === item.id}
                                  onClick={() => handleRetrySingleItem(item)}
                                  title="Tentar enviar novamente agora"
                                  className="px-2.5 py-1.5 rounded-lg bg-[#22205A] hover:bg-[#1B1948] text-[#F0B55E] font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-45"
                                >
                                  <RefreshCw className={`h-3 w-3 ${retryingId === item.id ? 'animate-spin' : ''}`} />
                                  <span>Reenviar</span>
                                </button>
                              )}
                              {item.status === 'queued' && (
                                <button
                                  type="button"
                                  onClick={() => handleCancelQueuedItem(item)}
                                  title="Cancelar e remover da fila"
                                  className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              )}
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

      {/* Modal de Inspeção Detalhada de um E-mail do Fluxo */}
      {inspectingItem && (
        <div className="fixed inset-0 z-[125] flex items-center justify-center bg-[#18133A]/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-3xl bg-white rounded-3xl border border-[#E5E0D8] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 bg-[#22205A] text-white flex items-center justify-between border-b-4 border-[#F0B55E]">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#F0B55E]">
                  Detalhes do Disparo • {templateNameById[inspectingItem.templateId] || inspectingItem.templateId}
                </div>
                <h4 className="font-heading font-bold text-base truncate mt-0.5">
                  {inspectingItem.subject}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setInspectingItem(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#FAF8F5] rounded-2xl p-4 border border-[#E5E0D8]">
                <div>
                  <span className="text-[#68638C] font-bold block">Destinatário</span>
                  <strong className="text-[#22205A]">
                    {inspectingItem.recipientName} ({inspectingItem.to || 'não informado'})
                  </strong>
                </div>
                <div>
                  <span className="text-[#68638C] font-bold block">Remetente</span>
                  <strong className="text-[#22205A]">
                    {inspectingItem.senderEmailUsed || config.senderGmail}
                  </strong>
                </div>
                <div>
                  <span className="text-[#68638C] font-bold block">Criado / Enviado</span>
                  <strong className="text-[#22205A]">
                    {new Date(inspectingItem.createdAt).toLocaleString('pt-BR')}
                    {inspectingItem.sentAt ? ` • Enviado: ${new Date(inspectingItem.sentAt).toLocaleString('pt-BR')}` : ''}
                  </strong>
                </div>
                <div>
                  <span className="text-[#68638C] font-bold block">Anexos / ID SMTP</span>
                  <strong className="text-[#22205A]">
                    {inspectingItem.attachmentFileNames?.length
                      ? inspectingItem.attachmentFileNames.join(', ')
                      : 'Sem anexos'}
                    {inspectingItem.messageId ? ` • ${inspectingItem.messageId}` : ''}
                  </strong>
                </div>
              </div>

              {(inspectingItem.rejectionReason || inspectingItem.errorMessage) && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-xs text-rose-800 space-y-1">
                  <strong className="flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4" />
                    Motivo da {inspectingItem.status === 'rejected' ? 'Rejeição' : 'Falha'}:
                  </strong>
                  <p>{inspectingItem.rejectionReason || inspectingItem.errorMessage}</p>
                </div>
              )}

              <div className="rounded-2xl border border-[#E5E0D8] overflow-hidden">
                <div className="px-4 py-2 bg-[#FAF8F5] border-b border-[#E5E0D8] text-[11px] font-bold text-[#68638C]">
                  Prévia do E-mail Enviado
                </div>
                <iframe
                  title="Prévia do e-mail selecionado"
                  srcDoc={inspectingItem.html}
                  className="w-full h-[420px] bg-white border-0"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
