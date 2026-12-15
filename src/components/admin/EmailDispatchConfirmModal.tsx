/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Modal Universal de Confirmação & Trava de Disparo de E-mails (Bússolas & Mapa Natal)
 * Garante que nenhum e-mail seja enviado automaticamente sem escolha explícita:
 * - Enviar para Todos
 * - Selecionar Alguns para Enviar
 * - Não Enviar Nenhum Agora
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  Clock,
  Lock,
  Mail,
  Search,
  Send,
  ShieldAlert,
  Square,
  Users,
  X,
  XCircle
} from 'lucide-react';

export interface EmailDispatchCandidate {
  id: string;
  name: string;
  email: string;
  subtitle?: string;
  alreadySentAt?: string;
  hasValidEmail: boolean;
}

export interface EmailDispatchResultSummary {
  sent: number;
  scheduledForNextDays: number;
  rejected: number;
  failed: number;
  pendingToday?: number;
  message?: string;
  details?: Array<{
    name: string;
    email: string;
    status: 'sent' | 'queued' | 'rejected' | 'failed';
    error?: string;
  }>;
}

interface EmailDispatchConfirmModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  contextBadge?: string;
  recipients: EmailDispatchCandidate[];
  initialSelectedIds?: string[];
  initialMode?: 'choose' | 'select';
  onConfirmDispatch: (
    selectedIds: string[],
    onProgress: (done: number, total: number, currentName?: string) => void
  ) => Promise<EmailDispatchResultSummary>;
}

export const EmailDispatchConfirmModal: React.FC<EmailDispatchConfirmModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  contextBadge = 'Trava de Segurança Ativa • Nenhum e-mail foi disparado ainda',
  recipients,
  initialSelectedIds,
  initialMode = 'choose',
  onConfirmDispatch
}) => {
  const [mode, setMode] = useState<'choose' | 'select'>(initialMode);
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmAllDoubleCheck, setConfirmAllDoubleCheck] = useState(false);

  const [isSending, setIsSending] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number; currentName?: string }>({
    done: 0,
    total: 0
  });
  const [result, setResult] = useState<EmailDispatchResultSummary | null>(null);

  const validRecipients = useMemo(
    () => recipients.filter((r) => r.hasValidEmail),
    [recipients]
  );

  const unsentValidRecipients = useMemo(
    () => validRecipients.filter((r) => !r.alreadySentAt),
    [validRecipients]
  );

  const alreadySentValidRecipients = useMemo(
    () => validRecipients.filter((r) => Boolean(r.alreadySentAt)),
    [validRecipients]
  );

  const invalidEmailRecipients = useMemo(
    () => recipients.filter((r) => !r.hasValidEmail),
    [recipients]
  );

  // Reinicia estado ao abrir o modal
  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setSearch('');
    setConfirmAllDoubleCheck(false);
    setIsSending(false);
    setProgress({ done: 0, total: 0 });
    setResult(null);

    if (initialSelectedIds && initialSelectedIds.length > 0) {
      const validSet = new Set(recipients.filter((r) => r.hasValidEmail).map((r) => r.id));
      setSelectedIds(new Set(initialSelectedIds.filter((id) => validSet.has(id))));
    } else {
      // Por padrão no seletor, pré-marca apenas quem ainda não recebeu e-mail (ou todos válidos se todos já receberam)
      const defaultList =
        unsentValidRecipients.length > 0 ? unsentValidRecipients : validRecipients;
      setSelectedIds(new Set(defaultList.map((r) => r.id)));
    }
  }, [open, initialMode, initialSelectedIds, recipients]);

  const filteredRecipients = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return recipients;
    return recipients.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.email || '').toLowerCase().includes(q) ||
        (r.subtitle || '').toLowerCase().includes(q)
    );
  }, [recipients, search]);

  if (!open) return null;

  const toggleId = (id: string, valid: boolean) => {
    if (!valid || isSending) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllValid = () => {
    setSelectedIds(new Set(validRecipients.map((r) => r.id)));
  };

  const selectOnlyUnsent = () => {
    setSelectedIds(new Set(unsentValidRecipients.map((r) => r.id)));
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
  };

  const runDispatch = async (idsToSend: string[]) => {
    if (idsToSend.length === 0 || isSending) return;
    setIsSending(true);
    setProgress({ done: 0, total: idsToSend.length });
    try {
      const summary = await onConfirmDispatch(idsToSend, (done, total, currentName) => {
        setProgress({ done, total, currentName });
      });
      setResult(summary);
    } catch (err: any) {
      setResult({
        sent: 0,
        scheduledForNextDays: 0,
        rejected: 0,
        failed: idsToSend.length,
        message: err?.message || 'Erro inesperado durante o disparo de e-mails.'
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleSendAllClick = () => {
    if (validRecipients.length === 0) return;
    // Se já houver destinatários enviados anteriormente, pede 1 confirmação rápida para evitar duplicidade
    if (alreadySentValidRecipients.length > 0 && !confirmAllDoubleCheck) {
      setConfirmAllDoubleCheck(true);
      return;
    }
    runDispatch(validRecipients.map((r) => r.id));
  };

  const progressPct =
    progress.total > 0 ? Math.min(100, Math.round((progress.done / progress.total) * 100)) : 0;

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-[#18133A]/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-3xl bg-white shadow-2xl border border-[#E6DFD3] overflow-hidden flex flex-col max-h-[90vh]">
        {/* Cabeçalho */}
        <div className="bg-gradient-to-r from-[#221C54] via-[#2B2566] to-[#3A3180] px-6 py-5 text-white border-b-4 border-[#F0B55E]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-[#F0B55E]/40 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#F0B55E] mb-2">
                <Lock className="w-3 h-3" />
                {contextBadge}
              </div>
              <h3 className="font-serif text-xl font-bold leading-snug text-white">{title}</h3>
              {subtitle && (
                <p className="text-xs text-white/80 mt-1 leading-relaxed">{subtitle}</p>
              )}
            </div>
            {!isSending && (
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Corpo */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* ESTADO 1: EM ENVIO */}
          {isSending && (
            <div className="py-8 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#2B2566]/10 text-[#2B2566] flex items-center justify-center mx-auto animate-pulse">
                <Send className="w-7 h-7" />
              </div>
              <div>
                <p className="font-serif text-lg font-bold text-[#2B2566]">
                  Preparando PDFs Mobile e disparando e-mails...
                </p>
                <p className="text-xs text-[#6E678A] mt-1">
                  {progress.currentName
                    ? `Processando: ${progress.currentName} (${progress.done} de ${progress.total})`
                    : `${progress.done} de ${progress.total} processado(s)`}
                </p>
              </div>
              <div className="max-w-md mx-auto">
                <div className="h-3 w-full rounded-full bg-[#EFEAE1] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#2B2566] to-[#F0B55E] transition-all duration-300"
                    style={{ width: `${Math.max(8, progressPct)}%` }}
                  />
                </div>
                <p className="text-[11px] font-bold text-[#2B2566] mt-2">{progressPct}% concluído</p>
              </div>
              <p className="text-[11px] text-[#8E86A8]">
                Não feche esta janela até concluir o envio. Todos os envios e eventuais rejeições ficam registrados em Operações &gt; Fluxo de E-mails.
              </p>
            </div>
          )}

          {/* ESTADO 2: RESULTADO FINAL */}
          {!isSending && result && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 text-center">
                  <div className="text-2xl font-extrabold text-emerald-700">{result.sent}</div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700/80 mt-0.5">
                    Enviados
                  </div>
                </div>
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-center">
                  <div className="text-2xl font-extrabold text-amber-700">
                    {result.scheduledForNextDays + (result.pendingToday || 0)}
                  </div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700/80 mt-0.5">
                    Na Fila / Agend.
                  </div>
                </div>
                <div className="rounded-2xl bg-orange-50 border border-orange-200 p-3.5 text-center">
                  <div className="text-2xl font-extrabold text-orange-700">{result.rejected}</div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-orange-700/80 mt-0.5">
                    Rejeitados
                  </div>
                </div>
                <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-center">
                  <div className="text-2xl font-extrabold text-rose-700">{result.failed}</div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-rose-700/80 mt-0.5">
                    Falhas
                  </div>
                </div>
              </div>

              {result.message && (
                <div className="rounded-2xl bg-[#FAF8F5] border border-[#E6DFD3] p-4 text-sm text-[#2B2566]">
                  {result.message}
                </div>
              )}

              {result.details && result.details.length > 0 && (
                <div className="rounded-2xl border border-[#E6DFD3] overflow-hidden">
                  <div className="bg-[#FAF8F5] px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-[#6E678A] border-b border-[#E6DFD3]">
                    Detalhamento do Disparo ({result.details.length})
                  </div>
                  <div className="max-h-56 overflow-y-auto divide-y divide-[#F1ECE3]">
                    {result.details.map((d, idx) => (
                      <div key={idx} className="px-4 py-2.5 flex items-start justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <div className="font-bold text-[#2B2566] truncate">{d.name}</div>
                          <div className="text-[#6E678A] truncate">{d.email || 'Sem e-mail'}</div>
                          {d.error && (
                            <div className="text-rose-600 mt-0.5 text-[11px]">{d.error}</div>
                          )}
                        </div>
                        <span
                          className={`shrink-0 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            d.status === 'sent'
                              ? 'bg-emerald-100 text-emerald-700'
                              : d.status === 'queued'
                              ? 'bg-amber-100 text-amber-700'
                              : d.status === 'rejected'
                              ? 'bg-orange-100 text-orange-700'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {d.status === 'sent'
                            ? 'Enviado'
                            : d.status === 'queued'
                            ? 'Na Fila'
                            : d.status === 'rejected'
                            ? 'Rejeitado'
                            : 'Falha'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ESTADO 3: ESCOLHA INICIAL (ENVIAR PARA TODOS / SELECIONAR ALGUNS / NÃO ENVIAR) */}
          {!isSending && !result && mode === 'choose' && (
            <div className="space-y-4">
              {/* Resumo de destinatários */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div className="rounded-2xl bg-[#FAF8F5] border border-[#E6DFD3] px-3.5 py-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#6E678A]">
                    Com E-mail Válido
                  </div>
                  <div className="text-xl font-extrabold text-[#2B2566] mt-0.5">
                    {validRecipients.length}
                  </div>
                </div>
                <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 px-3.5 py-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    Ainda Não Enviados
                  </div>
                  <div className="text-xl font-extrabold text-emerald-700 mt-0.5">
                    {unsentValidRecipients.length}
                  </div>
                </div>
                <div className="rounded-2xl bg-amber-50/70 border border-amber-200 px-3.5 py-3 col-span-2 sm:col-span-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
                    Já Enviados Antes
                  </div>
                  <div className="text-xl font-extrabold text-amber-700 mt-0.5">
                    {alreadySentValidRecipients.length}
                  </div>
                </div>
              </div>

              {invalidEmailRecipients.length > 0 && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-700 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <strong>{invalidEmailRecipients.length} cliente(s)</strong> não possuem e-mail válido cadastrado e não serão incluídos no disparo.
                  </div>
                </div>
              )}

              {/* Alerta de confirmação dupla se clicar em Enviar para Todos e já houver enviados */}
              {confirmAllDoubleCheck && (
                <div className="rounded-2xl bg-amber-50 border-2 border-amber-400 p-4 space-y-3">
                  <div className="flex items-start gap-2.5 text-amber-900 text-xs leading-relaxed">
                    <ShieldAlert className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
                    <div>
                      <strong>Atenção:</strong> {alreadySentValidRecipients.length} pessoa(s) desta lista já receberam este e-mail anteriormente. Deseja realmente reenviar para todos os <strong>{validRecipients.length}</strong> ou enviar apenas para os <strong>{unsentValidRecipients.length}</strong> ainda não enviados?
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {unsentValidRecipients.length > 0 && (
                      <button
                        type="button"
                        onClick={() => runDispatch(unsentValidRecipients.map((r) => r.id))}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                      >
                        Enviar apenas p/ {unsentValidRecipients.length} ainda não enviado(s)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => runDispatch(validRecipients.map((r) => r.id))}
                      className="px-4 py-2 rounded-xl bg-[#2B2566] hover:bg-[#1E194C] text-white text-xs font-bold transition-colors"
                    >
                      Sim, disparar para todos ({validRecipients.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmAllDoubleCheck(false)}
                      className="px-3 py-2 rounded-xl bg-white border border-amber-300 text-amber-900 text-xs font-semibold hover:bg-amber-100 transition-colors"
                    >
                      Voltar
                    </button>
                  </div>
                </div>
              )}

              {/* 3 Opções Principais */}
              <div className="space-y-3">
                {/* Opção 1: Enviar para Todos */}
                <button
                  type="button"
                  disabled={validRecipients.length === 0}
                  onClick={handleSendAllClick}
                  className="w-full text-left rounded-2xl border-2 border-[#2B2566]/20 hover:border-[#2B2566] bg-[#2B2566]/[0.03] hover:bg-[#2B2566]/[0.07] p-4 transition-all disabled:opacity-45 disabled:cursor-not-allowed group"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-2xl bg-[#2B2566] text-[#F0B55E] flex items-center justify-center shrink-0">
                        <Send className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="font-bold text-sm text-[#2B2566]">
                          1. Enviar para Todos ({validRecipients.length})
                        </div>
                        <div className="text-xs text-[#6E678A] mt-0.5">
                          Gera o PDF Mobile oficial e dispara o e-mail para todos os destinatários com e-mail válido.
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-bold text-[#2B2566] group-hover:translate-x-0.5 transition-transform">
                      Disparar &rarr;
                    </span>
                  </div>
                </button>

                {/* Opção 2: Selecionar Alguns */}
                <button
                  type="button"
                  disabled={validRecipients.length === 0}
                  onClick={() => {
                    setConfirmAllDoubleCheck(false);
                    setMode('select');
                  }}
                  className="w-full text-left rounded-2xl border-2 border-[#F0B55E]/50 hover:border-[#D99B38] bg-[#FFFBF2] hover:bg-[#FFF5DF] p-4 transition-all disabled:opacity-45 disabled:cursor-not-allowed group"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-2xl bg-[#F0B55E] text-[#2B2566] flex items-center justify-center shrink-0">
                        <Users className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="font-bold text-sm text-[#2B2566]">
                          2. Selecionar Alguns para Enviar
                        </div>
                        <div className="text-xs text-[#6E678A] mt-0.5">
                          Abre a lista completa para você marcar exatamente quem deve receber o e-mail agora.
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-bold text-[#B87314] group-hover:translate-x-0.5 transition-transform">
                      Escolher &rarr;
                    </span>
                  </div>
                </button>

                {/* Opção 3: Não Enviar Nenhum */}
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full text-left rounded-2xl border border-[#E6DFD3] hover:border-[#C5BBA9] bg-[#FAF8F5] hover:bg-[#F2ECE2] p-4 transition-all"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-2xl bg-[#E6DFD3] text-[#4E4769] flex items-center justify-center shrink-0">
                        <XCircle className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="font-bold text-sm text-[#2B2566]">
                          3. Não Enviar Nenhum Agora
                        </div>
                        <div className="text-xs text-[#6E678A] mt-0.5">
                          Mantém os materiais salvos no painel sem disparar nenhum e-mail. Você pode enviar depois quando quiser.
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-[#6E678A]">
                      Fechar
                    </span>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* ESTADO 4: SELEÇÃO INDIVIDUAL (CHECKLIST) */}
          {!isSending && !result && mode === 'select' && (
            <div className="space-y-3.5">
              {/* Busca e botões de seleção rápida */}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#8E86A8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar por nome, e-mail ou tipo..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E2DACB] bg-[#FAF8F5] text-xs text-[#2B2566] focus:outline-none focus:border-[#2B2566]"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={selectAllValid}
                    className="px-2.5 py-2 rounded-xl bg-[#2B2566]/10 hover:bg-[#2B2566]/15 text-[#2B2566] text-[11px] font-bold transition-colors"
                  >
                    Todos ({validRecipients.length})
                  </button>
                  {unsentValidRecipients.length > 0 && unsentValidRecipients.length < validRecipients.length && (
                    <button
                      type="button"
                      onClick={selectOnlyUnsent}
                      className="px-2.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-bold transition-colors"
                    >
                      Só Não Enviados ({unsentValidRecipients.length})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="px-2.5 py-2 rounded-xl bg-[#F3EFE8] hover:bg-[#E8E1D5] text-[#5D567A] text-[11px] font-bold transition-colors"
                  >
                    Desmarcar
                  </button>
                </div>
              </div>

              {/* Lista com checkboxes */}
              <div className="rounded-2xl border border-[#E6DFD3] overflow-hidden">
                <div className="max-h-72 overflow-y-auto divide-y divide-[#F1ECE3]">
                  {filteredRecipients.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[#6E678A]">
                      Nenhum destinatário encontrado para "{search}".
                    </div>
                  ) : (
                    filteredRecipients.map((r) => {
                      const isChecked = selectedIds.has(r.id);
                      return (
                        <button
                          key={r.id}
                          type="button"
                          disabled={!r.hasValidEmail}
                          onClick={() => toggleId(r.id, r.hasValidEmail)}
                          className={`w-full text-left px-4 py-3 flex items-center gap-3 transition-colors ${
                            !r.hasValidEmail
                              ? 'bg-rose-50/40 opacity-65 cursor-not-allowed'
                              : isChecked
                              ? 'bg-[#2B2566]/[0.05] hover:bg-[#2B2566]/[0.08]'
                              : 'bg-white hover:bg-[#FAF8F5]'
                          }`}
                        >
                          <div className="shrink-0 text-[#2B2566]">
                            {isChecked ? (
                              <CheckSquare className="w-5 h-5 text-[#2B2566]" />
                            ) : (
                              <Square className="w-5 h-5 text-[#B4ADC8]" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-xs text-[#2B2566] truncate">
                                {r.name}
                              </span>
                              {r.subtitle && (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F3EFE8] text-[#5D567A]">
                                  {r.subtitle}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#6E678A] truncate flex items-center gap-1 mt-0.5">
                              <Mail className="w-3 h-3 shrink-0" />
                              {r.hasValidEmail ? r.email : 'Sem e-mail válido cadastrado'}
                            </div>
                          </div>
                          <div className="shrink-0">
                            {!r.hasValidEmail ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">
                                Sem e-mail
                              </span>
                            ) : r.alreadySentAt ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                                <Clock className="w-3 h-3" />
                                Já enviado ({r.alreadySentAt})
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                                <CheckCircle2 className="w-3 h-3" />
                                Não enviado
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Rodapé */}
        {!isSending && (
          <div className="px-6 py-4 bg-[#FAF8F5] border-t border-[#E6DFD3] flex flex-wrap items-center justify-between gap-3">
            {result ? (
              <>
                <span className="text-xs text-[#6E678A]">
                  Histórico completo disponível em <strong>Operações &gt; Fluxo de E-mails</strong>.
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl bg-[#2B2566] hover:bg-[#1E194C] text-white text-xs font-bold transition-colors"
                >
                  Concluir e Fechar
                </button>
              </>
            ) : mode === 'select' ? (
              <>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMode('choose')}
                    className="px-3.5 py-2 rounded-xl border border-[#DDD5C7] bg-white hover:bg-[#F5F0E7] text-[#4E4769] text-xs font-bold transition-colors"
                  >
                    &larr; Voltar às Opções
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-3.5 py-2 rounded-xl text-[#6E678A] hover:text-[#2B2566] text-xs font-semibold transition-colors"
                  >
                    Não enviar nenhum
                  </button>
                </div>
                <button
                  type="button"
                  disabled={selectedIds.size === 0}
                  onClick={() => runDispatch(Array.from(selectedIds))}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2B2566] hover:bg-[#1E194C] disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold shadow-sm transition-colors"
                >
                  <Send className="w-3.5 h-3.5 text-[#F0B55E]" />
                  Disparar para {selectedIds.size} Selecionado(s)
                </button>
              </>
            ) : (
              <div className="w-full flex items-center justify-between text-[11px] text-[#6E678A]">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#2B2566]" />
                  Envio protegido: nenhum disparo acontece sem a sua confirmação acima.
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  className="font-bold text-[#2B2566] hover:underline"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
