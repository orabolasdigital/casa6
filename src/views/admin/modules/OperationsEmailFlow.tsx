/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Módulo: Operações > Fluxo de E-mails
 * Central operacional para monitorar e-mails disparados, rejeitados, falhas, fila diária,
 * disparar a Campanha Geral "Bem-vindo ao Nosso Novo Site" para todos os contatos do CRM,
 * editar os textos das mensagens padrões (Bússola, Mapa Natal, Novo Site, Patota, Consultas, etc.)
 * e gerenciar configurações de envio SMTP/Gmail/Google Workspace.
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Mail,
  Lock,
  Sparkles,
  Send,
  FileEdit,
  Users
} from 'lucide-react';
import {
  DEFAULT_EMAIL_AUTOMATION,
  EmailAutomationSettings,
  EmailTemplateId,
  getEmailAutomationSettings
} from '../../../services/adminConfigService';
import {
  CRMContactDetail,
  saveCRMContactDetail,
  subscribeCRMContacts
} from '../../../services/crmService';
import {
  EmailQueueItem,
  enqueueAndDispatchEmails,
  purgeEmailQueueByFilter,
  subscribeEmailQueue
} from '../../../services/emailAutomationService';
import {
  EmailDispatchCandidate,
  EmailDispatchConfirmModal,
  EmailDispatchResultSummary
} from '../../../components/admin/EmailDispatchConfirmModal';
import { EmailAutomationHub, EmailHubInnerTab } from './EmailAutomationHub';

export const OperationsEmailFlow: React.FC = () => {
  const [config, setConfig] = useState<EmailAutomationSettings>(DEFAULT_EMAIL_AUTOMATION);
  const [contacts, setContacts] = useState<CRMContactDetail[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [hubFocusRequest, setHubFocusRequest] = useState<{
    tab: EmailHubInnerTab;
    templateId?: EmailTemplateId;
    nonce: number;
  } | null>(null);

  const [welcomeModalOpen, setWelcomeModalOpen] = useState<boolean>(false);
  const [queueItems, setQueueItems] = useState<EmailQueueItem[]>([]);

  useEffect(() => {
    let active = true;
    getEmailAutomationSettings()
      .then((loaded) => {
        if (active) setConfig(loaded);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const unsubContacts = subscribeCRMContacts((list) => {
      setContacts(list);
    });
    const unsubQueue = subscribeEmailQueue((items) => {
      setQueueItems(items);
    });
    return () => {
      unsubContacts();
      unsubQueue();
    };
  }, []);

  useEffect(() => {
    if (!notification) return;
    const t = setTimeout(() => setNotification(null), 6500);
    return () => clearTimeout(t);
  }, [notification]);

  const sentWelcomeEmailsMap = useMemo(() => {
    const map = new Map<string, string>();
    queueItems.forEach((q) => {
      if (q.templateId === 'boas_vindas_novo_site' && q.status === 'sent' && q.to) {
        map.set(q.to.trim().toLowerCase(), q.sentAt || q.updatedAt || new Date().toISOString());
      }
    });
    return map;
  }, [queueItems]);

  // Candidatos da Campanha Geral "Bem-vindo ao Nosso Novo Site" (deduplicados por e-mail)
  const welcomeCandidates: EmailDispatchCandidate[] = useMemo(() => {
    const seenEmails = new Set<string>();
    const list: EmailDispatchCandidate[] = [];

    contacts.forEach((c) => {
      const email = (c.email || '').trim().toLowerCase();
      const hasValidEmail = Boolean(email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
      if (hasValidEmail) {
        if (seenEmails.has(email)) return;
        seenEmails.add(email);
      }
      list.push({
        id: c.id,
        name: c.fullName || c.nome || 'Cliente Casa 6',
        email: c.email || '',
        subtitle: [
          c.sol ? `Sol em ${c.sol}` : '',
          c.patotaStatus === 'Ativo' ? 'Patota Ativa' : ''
        ]
          .filter(Boolean)
          .join(' • ') || 'Cadastro CRM Casa 6',
        alreadySentAt: c.welcomeSiteEmailSentAt || (email ? sentWelcomeEmailsMap.get(email) : undefined),
        hasValidEmail
      });
    });

    return list;
  }, [contacts, sentWelcomeEmailsMap]);

  const validWelcomeCount = useMemo(
    () => welcomeCandidates.filter((c) => c.hasValidEmail).length,
    [welcomeCandidates]
  );

  const sentWelcomeCount = useMemo(
    () => welcomeCandidates.filter((c) => c.hasValidEmail && Boolean(c.alreadySentAt)).length,
    [welcomeCandidates]
  );

  const pendingWelcomeCount = validWelcomeCount - sentWelcomeCount;

  const handleDispatchWelcomeCampaign = async (
    selectedIds: string[],
    onProgress: (done: number, total: number, currentName?: string) => void
  ): Promise<EmailDispatchResultSummary> => {
    const targetContacts = contacts.filter((c) => selectedIds.includes(c.id));
    const total = targetContacts.length;
    const details: NonNullable<EmailDispatchResultSummary['details']> = [];

    let sent = 0;
    let scheduledForNextDays = 0;
    let rejected = 0;
    let failed = 0;

    const latestConfig = await getEmailAutomationSettings();

    // Remove qualquer item pendente/com falha anterior de boas_vindas_novo_site dos selecionados para evitar duplicidade
    const selectedEmailsSet = new Set(
      targetContacts.map((c) => (c.email || '').trim().toLowerCase()).filter(Boolean)
    );
    await purgeEmailQueueByFilter(
      (it) =>
        it.templateId === 'boas_vindas_novo_site' &&
        it.status !== 'sent' &&
        selectedEmailsSet.has((it.to || '').trim().toLowerCase())
    );

    // Envia em micro-lotes de 10 para atualizar o progresso em tempo real e respeitar a cota diária (400/dia)
    const batchSize = 10;
    let done = 0;

    for (let i = 0; i < targetContacts.length; i += batchSize) {
      const chunk = targetContacts.slice(i, i + batchSize);
      onProgress(done, total, chunk[0]?.fullName || chunk[0]?.nome);

      const batchInputs = chunk.map((contact) => ({
        templateId: 'boas_vindas_novo_site' as EmailTemplateId,
        to: (contact.email || '').trim(),
        recipientName: contact.fullName || contact.nome || 'Cliente Casa 6',
        variables: {
          nome: contact.apelido || contact.nome || 'querida(o)',
          email: (contact.email || '').trim().toLowerCase(),
          link: 'https://casa6.com.br/membros'
        }
      }));

      const res = await enqueueAndDispatchEmails(batchInputs, {
        isBulk: true,
        settingsOverride: latestConfig
      });

      sent += res.sentNow;
      scheduledForNextDays += res.scheduledForNextDays;
      rejected += res.rejected;
      failed += res.failed;

      const sentTimestamp = new Date().toISOString();
      for (let idx = 0; idx < chunk.length; idx++) {
        const contact = chunk[idx];
        const qItem = res.itemResults[idx];
        const status: 'sent' | 'queued' | 'rejected' | 'failed' =
          qItem?.status === 'sent'
            ? 'sent'
            : qItem?.status === 'rejected'
            ? 'rejected'
            : qItem?.status === 'failed'
            ? 'failed'
            : 'queued';

        details.push({
          name: contact.fullName || contact.nome || 'Cliente',
          email: contact.email || '',
          status,
          error: qItem?.error
        });

        // Marca no CRM quando foi enviado ou agendado com sucesso para controle de duplicidade
        if (status === 'sent' || status === 'queued') {
          try {
            await saveCRMContactDetail({
              ...contact,
              welcomeSiteEmailSentAt: sentTimestamp
            });
          } catch {
            // best effort
          }
        }
      }

      done = Math.min(total, i + chunk.length);
      onProgress(done, total, chunk[chunk.length - 1]?.fullName || chunk[chunk.length - 1]?.nome);
    }

    const summaryText = `Campanha "Bem-vindo ao Nosso Novo Site": ${sent} enviado(s) agora${
      scheduledForNextDays > 0 ? `, ${scheduledForNextDays} agendado(s) para os próximos dias` : ''
    }${rejected > 0 ? `, ${rejected} rejeitado(s)` : ''}${
      failed > 0 ? `, ${failed} falha(s)` : ''
    }.`;

    setNotification({
      type: failed > 0 && sent === 0 && scheduledForNextDays === 0 ? 'error' : 'success',
      text: summaryText
    });

    return {
      sent,
      scheduledForNextDays,
      rejected,
      failed,
      message: summaryText,
      details
    };
  };

  return (
    <div className="space-y-6 animate-fadeIn text-[#22205A]">
      {/* Cabeçalho Operacional */}
      <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-3 rounded-2xl bg-[#22205A] text-[#F0B55E] shrink-0">
            <Mail className="h-6 w-6" />
          </div>
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#D99426] block">
              OPERAÇÕES • CENTRAL DE E-MAILS
            </span>
            <h2 className="font-heading font-black text-xl sm:text-2xl text-[#22205A]">
              Fluxo de E-mails
            </h2>
            <p className="text-xs text-[#68638C] mt-0.5 max-w-2xl">
              Monitore em tempo real todos os e-mails disparados, rejeitados, falhas e agendados, edite os textos padrões (incluindo Bússolas, Mapa Natal e Boas-Vindas ao Novo Site) e gerencie as configurações de envio.
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-900 self-start lg:self-auto">
          <Lock className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
          <span>Trava ativa: Bússola e Mapa Natal só disparam com sua confirmação</span>
        </div>
      </div>

      {/* Card Destaque: Campanha Geral "Bem-vindo ao Nosso Novo Site" */}
      <div className="bg-[#22205A] text-white rounded-2xl p-5 sm:p-6 shadow-sm border border-[#2B2566]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#F0B55E]/20 border border-[#F0B55E]/40 text-[#F0B55E] text-[10px] font-extrabold uppercase tracking-wider">
              <Sparkles className="h-3 w-3" />
              <span>COMUNICADO GERAL PRONTO PARA DISPARO</span>
            </div>
            <h3 className="font-heading font-bold text-lg sm:text-xl">
              E-mail Geral: “Bem-vindo ao nosso novo site” (Área de Membros)
            </h3>
            <p className="text-xs text-white/80 leading-relaxed">
              Explica a todos os contatos cadastrados como acessar a nova Área de Membros (<strong>Login = E-mail</strong> e <strong>Senha = CPF</strong>), avisa sobre possíveis atualizações recentes e apresenta o funcionamento das Bússolas, Mapa Natal, Compras e Atualização de Cadastro. Respeita automaticamente a cota diária de segurança do Gmail (agendando excedentes para os dias seguintes).
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px]">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 font-semibold">
                <Users className="h-3.5 w-3.5 text-[#F0B55E]" />
                {validWelcomeCount} contato(s) com e-mail válido
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-400/15 border border-emerald-300/30 text-emerald-200 font-semibold">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {sentWelcomeCount} já enviado(s)
              </span>
              {pendingWelcomeCount > 0 && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F0B55E]/20 border border-[#F0B55E]/40 text-[#F0B55E] font-bold">
                  {pendingWelcomeCount} aguardando envio
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setWelcomeModalOpen(true)}
              className="px-5 py-3 rounded-xl bg-[#F0B55E] hover:bg-[#E0A346] text-[#22205A] font-extrabold text-xs flex items-center justify-center gap-2 transition-colors shadow-xs"
            >
              <Send className="h-4 w-4" />
              <span>Disparar E-mail Geral (Todos ou Selecionados)</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setHubFocusRequest({
                  tab: 'modelos',
                  templateId: 'boas_vindas_novo_site',
                  nonce: Date.now()
                })
              }
              className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
            >
              <FileEdit className="h-3.5 w-3.5 text-[#F0B55E]" />
              <span>Ver Prévia / Editar Texto do E-mail</span>
            </button>
          </div>
        </div>
      </div>

      {/* Notificação */}
      {notification && (
        <div
          className={`rounded-2xl px-4 py-3 text-xs font-semibold flex items-center gap-2.5 border shadow-xs ${
            notification.type === 'success'
              ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
              : 'bg-rose-50 text-rose-900 border-rose-200'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
          )}
          <span>{notification.text}</span>
        </div>
      )}

      {isLoading ? (
        <div className="bg-white border border-[#E5E0D8] rounded-2xl p-10 text-center text-xs text-[#68638C]">
          Carregando fluxo de e-mails e modelos padrões...
        </div>
      ) : (
        <EmailAutomationHub
          config={config}
          onChange={setConfig}
          onNotify={setNotification}
          initialInnerTab="fila"
          focusRequest={hubFocusRequest}
        />
      )}

      {/* Modal de Confirmação & Disparo Controlado da Campanha Geral */}
      <EmailDispatchConfirmModal
        open={welcomeModalOpen}
        onClose={() => setWelcomeModalOpen(false)}
        title="Disparar E-mail Geral: Bem-vindo ao Nosso Novo Site"
        subtitle="Escolha enviar para todos os contatos cadastrados no CRM ou selecionar destinatários específicos. Contatos além do limite diário (400/dia) são reagendados automaticamente para os próximos dias."
        contextBadge="Campanha de Lançamento • Área de Membros Casa 6"
        recipients={welcomeCandidates}
        onConfirmDispatch={handleDispatchWelcomeCampaign}
      />
    </div>
  );
};
