/**
 * @license
 * Casa 6 - Bianca Tofoli
 * Sub-aba do CRM Geral: Aniversariantes do Mês
 * - Filtra automaticamente pelo mês regente (com seletor de Jan a Dez)
 * - Modelos personalizáveis de mensagem de Feliz Aniversário com cupom (Firestore + localStorage)
 * - Ações rápidas por aniversariante: Gerar Mapa Natal, Gerar Bússola Pessoal e Enviar WhatsApp
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Cake,
  Send,
  Compass,
  Sparkles,
  Plus,
  Trash2,
  Edit3,
  Save,
  CheckCircle2,
  Gift,
  Calendar,
  UserMinus,
  ChevronUp,
  ChevronDown,
  ArrowUpDown,
  Mail,
  Clock
} from 'lucide-react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, isFirebaseReady } from '../../../services/firebase';
import { CRMContactDetail, saveCRMContactDetail } from '../../../services/crmService';
import { MONTH_NAMES, parseDate } from '../../../utils/astroEngine';
import {
  downloadBussolaPDF,
  generateBussolaContentForClient,
  getBussolaTransitosList,
  saveBussolaItemsBatch
} from '../../../services/bussolaService';
import {
  openDirectWhatsAppWindow,
  resolveNormalizedWhatsAppPhone
} from '../../../utils/whatsappHelper';

export interface BirthdayMessageTemplate {
  id: string;
  title: string;
  content: string;
}

const DEFAULT_BIRTHDAY_TEMPLATES: BirthdayMessageTemplate[] = [
  {
    id: 'niver_cupom_15',
    title: 'Feliz Aniversário + Cupom 15% OFF',
    content:
      'Feliz Revolução Solar, {apelido}! 🎂✨ Que o seu novo ciclo de {signo} traga saúde, leveza e caminhos abertos. Para celebrar o seu dia, deixei um presente especial da Casa 6: use o cupom *{cupom}* (15% OFF) na sua Revolução Solar ou em qualquer Bússola neste mês! Com carinho, Bianca Tofoli 💛'
  },
  {
    id: 'niver_revolucao_solar',
    title: 'Convite Revolução Solar (Aniversário)',
    content:
      'Parabéns pelo seu novo ano de vida, {apelido}! 🌟 O aniversário marca a virada da sua Revolução Solar, o melhor momento para olhar o mapa dos próximos 12 meses. Se quiser fazer o seu Mapa de Revolução Solar comigo, tenho uma condição especial com o cupom *{cupom}*. Um abraço carinhoso, Bianca Tofoli · Casa 6!'
  },
  {
    id: 'niver_carinhoso',
    title: 'Mensagem Carinhosa (Sem Cupom)',
    content:
      'Olá, {apelido}! Passando para te desejar um feliz aniversário cheio de luz, paz e boas escolhas neste novo ciclo solar! 🎂✨ Que os astros iluminem cada passo do seu novo ano. Um grande beijo, Bianca Tofoli · Casa 6 💛'
  }
];

const LS_BIRTHDAY_TPL = 'casa6_birthday_templates_v1';

async function loadBirthdayTemplates(): Promise<BirthdayMessageTemplate[]> {
  if (isFirebaseReady && db) {
    try {
      const snap = await getDoc(doc(db, 'configuracoes_sistema', 'birthday_templates'));
      if (snap.exists() && Array.isArray(snap.data()?.items) && snap.data().items.length > 0) {
        const items = snap.data().items as BirthdayMessageTemplate[];
        if (typeof window !== 'undefined') localStorage.setItem(LS_BIRTHDAY_TPL, JSON.stringify(items));
        return items;
      }
    } catch {
      // fallback
    }
  }
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(LS_BIRTHDAY_TPL);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fallback
    }
  }
  return DEFAULT_BIRTHDAY_TEMPLATES;
}

async function persistBirthdayTemplates(items: BirthdayMessageTemplate[]): Promise<void> {
  if (typeof window !== 'undefined') {
    localStorage.setItem(LS_BIRTHDAY_TPL, JSON.stringify(items));
  }
  if (isFirebaseReady && db) {
    try {
      await setDoc(doc(db, 'configuracoes_sistema', 'birthday_templates'), {
        items,
        updatedAt: new Date().toISOString()
      });
    } catch (err) {
      console.warn('[CRMBirthdaysTab] Erro ao salvar modelos no Firestore:', err);
    }
  }
}

interface CRMBirthdaysTabProps {
  contacts: CRMContactDetail[];
  onOpenNatalMapForContact?: (contactId: string) => void;
  onContactUpdated?: (updated: CRMContactDetail) => void;
}

export const CRMBirthdaysTab: React.FC<CRMBirthdaysTabProps> = ({
  contacts,
  onOpenNatalMapForContact,
  onContactUpdated
}) => {
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentDay = now.getDate();

  const [selectedMonth, setSelectedMonth] = useState<number>(currentMonth);
  const [templates, setTemplates] = useState<BirthdayMessageTemplate[]>(DEFAULT_BIRTHDAY_TEMPLATES);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(DEFAULT_BIRTHDAY_TEMPLATES[0].id);
  const [couponCode, setCouponCode] = useState<string>('NIVER15');

  // Editor de modelos
  const [showTemplateEditor, setShowTemplateEditor] = useState<boolean>(false);
  const [editingTpl, setEditingTpl] = useState<BirthdayMessageTemplate | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [removalTarget, setRemovalTarget] = useState<CRMContactDetail | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);

  useEffect(() => {
    loadBirthdayTemplates().then((list) => {
      setTemplates(list);
      if (list.length > 0) setSelectedTemplateId(list[0].id);
    });
  }, []);

  const [sortCol, setSortCol] = useState<'day' | 'cliente' | 'signo' | 'whatsapp'>('day');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [isCheckingAutoMail, setIsCheckingAutoMail] = useState(false);

  const currentYear = new Date().getFullYear();

  const computeScheduledEmailTime = (horarioNascimento?: string): string => {
    const m = String(horarioNascimento || '').trim().match(/^(\d{1,2}):(\d{2})/);
    if (!m) return '09:00';
    const total = Math.max(0, Number(m[1]) * 60 + Number(m[2]) - 60);
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  };

  const triggerBirthdayCronCheck = async (silent = true) => {
    if (!silent) setIsCheckingAutoMail(true);
    try {
      const res = await fetch('/api/cron/birthday-emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const data = await res.json().catch(() => ({}));
      if (!silent) {
        if (res.ok && data.ok) {
          setNotice(
            data.sentNow > 0
              ? `✅ ${data.sentNow} e-mail(s) automático(s) de Feliz Aniversário enviado(s) agora! (${data.sentCountToday}/${data.dailyLimit} hoje)`
              : `Automação verificada: ${data.alreadySentThisYear || 0} já enviado(s) hoje · ${(data.waitingLaterToday || []).length} aguardando 1h antes do horário de nascimento.`
          );
        } else {
          setNotice(data.error || 'Não foi possível verificar o disparo automático de aniversário.');
        }
      }
    } catch {
      if (!silent) setNotice('Falha ao conectar com /api/cron/birthday-emails.');
    } finally {
      if (!silent) setIsCheckingAutoMail(false);
    }
  };

  // Disparo automático redundante ao abrir a guia Aniversariantes (além do Cron a cada 15 min na Vercel)
  useEffect(() => {
    triggerBirthdayCronCheck(true);
  }, []);

  const toggleBirthdaySort = (col: 'day' | 'cliente' | 'signo' | 'whatsapp') => {
    if (sortCol === col) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(col);
      setSortDir('asc');
    }
  };

  const birthdayContacts = useMemo(() => {
    return contacts
      .filter((c) => !(c.tags || []).includes('Oculto Aniversariantes'))
      .map((c) => {
        const parsed = parseDate(c.dataNascimento);
        const month = c.mesNumero || parsed?.month;
        const day = parsed?.day || (c.diaNascimento ? parseInt(c.diaNascimento, 10) : 0);
        return { contact: c, month, day };
      })
      .filter((x) => x.month === selectedMonth)
      .sort((a, b) => {
        let cmp = 0;
        if (sortCol === 'day') {
          cmp = (a.day || 99) - (b.day || 99);
        } else if (sortCol === 'cliente') {
          cmp = (a.contact.fullName || a.contact.nome || '').localeCompare(
            b.contact.fullName || b.contact.nome || '',
            'pt-BR'
          );
        } else if (sortCol === 'signo') {
          cmp = (a.contact.sol || a.contact.dataNascimento || '').localeCompare(
            b.contact.sol || b.contact.dataNascimento || '',
            'pt-BR'
          );
        } else if (sortCol === 'whatsapp') {
          cmp = (a.contact.whatsapp || '').localeCompare(b.contact.whatsapp || '', 'pt-BR', { numeric: true });
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [contacts, selectedMonth, sortCol, sortDir]);

  const handleConfirmRemoveFromBirthdays = async () => {
    if (!removalTarget) return;
    setIsRemoving(true);
    try {
      const nextTags = Array.from(new Set([...(removalTarget.tags || []), 'Oculto Aniversariantes']));
      const updated = await saveCRMContactDetail({
        ...removalTarget,
        tags: nextTags
      });
      onContactUpdated?.(updated);
      setNotice(`"${removalTarget.fullName}" foi removida(o) da guia Aniversariantes (o cadastro segue salvo no CRM Geral).`);
      setRemovalTarget(null);
    } finally {
      setIsRemoving(false);
    }
  };

  const activeTemplate =
    templates.find((t) => t.id === selectedTemplateId) || templates[0] || DEFAULT_BIRTHDAY_TEMPLATES[0];

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTpl || !editingTpl.title.trim() || !editingTpl.content.trim()) return;
    const exists = templates.some((t) => t.id === editingTpl.id);
    const updated = exists
      ? templates.map((t) => (t.id === editingTpl.id ? editingTpl : t))
      : [...templates, editingTpl];
    setTemplates(updated);
    setSelectedTemplateId(editingTpl.id);
    await persistBirthdayTemplates(updated);
    setEditingTpl(null);
    setNotice(`Modelo "${editingTpl.title}" salvo com sucesso!`);
  };

  const handleDeleteTemplate = async (id: string) => {
    if (templates.length <= 1) return;
    const updated = templates.filter((t) => t.id !== id);
    setTemplates(updated);
    if (selectedTemplateId === id) setSelectedTemplateId(updated[0].id);
    await persistBirthdayTemplates(updated);
    setNotice('Modelo excluído.');
  };

  const handleSendBirthdayWhatsApp = (contact: CRMContactDetail) => {
    const phone = resolveNormalizedWhatsAppPhone([contact.whatsapp, contact.telefone], contact.ddd);
    const text = activeTemplate.content
      .replace(/\{nome\}/gi, contact.fullName || contact.nome || 'querida(o)')
      .replace(/\{apelido\}/gi, contact.apelido || contact.nome || 'querida(o)')
      .replace(/\{signo\}/gi, contact.sol || 'seu signo')
      .replace(/\{cupom\}/gi, couponCode.trim() || 'NIVER15');

    openDirectWhatsAppWindow(phone, text);
  };

  const handleGeneratePersonalBussola = async (contact: CRMContactDetail) => {
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const comp = `${mm}/${yyyy}`;
    const transitos = getBussolaTransitosList();
    const transit = transitos.find((t) => t.competencia === comp) ||
      transitos[0] || {
        ano: yyyy,
        mes: now.getMonth() + 1,
        competencia: comp,
        interpretacaoMes: 'Ciclo de renovação solar com clareza para escolhas conscientes.',
        aspectosRaw: ''
      };
    const item = generateBussolaContentForClient(contact, transit, 'pessoal');
    await saveBussolaItemsBatch([item]);
    downloadBussolaPDF(item, contact);
    setNotice(`Bússola Pessoal de ${contact.fullName} gerada e PDF aberto!`);
  };

  return (
    <div className="space-y-5">
      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" /> {notice}
          </span>
          <button onClick={() => setNotice(null)} className="cursor-pointer">✕</button>
        </div>
      )}

      {/* Barra Superior: Seletor de Mês + Modelo de Mensagem + Cupom */}
      <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#22205A] text-[#F0B55E]">
              <Cake className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-heading font-black text-base text-[#22205A]">
                Aniversariantes de {MONTH_NAMES[selectedMonth - 1]} ({birthdayContacts.length})
              </h3>
              <p className="text-xs text-[#68638C]">
                Envie felicitações com cupom pelo WhatsApp, gere Mapa Natal ou Bússola Pessoal em 1 clique.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-1.5">
              <Calendar className="h-3.5 w-3.5 text-[#D99426]" />
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(parseInt(e.target.value, 10))}
                className="bg-transparent text-xs font-bold text-[#22205A] focus:outline-none cursor-pointer"
              >
                {MONTH_NAMES.map((m, idx) => (
                  <option key={m} value={idx + 1}>
                    {m} {idx + 1 === currentMonth ? '(Mês Atual)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => triggerBirthdayCronCheck(false)}
              disabled={isCheckingAutoMail}
              className="!min-h-0 px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-[11px] font-bold text-emerald-800 flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Mail className="h-3.5 w-3.5 text-emerald-700" />
              <span>{isCheckingAutoMail ? 'Verificando...' : 'Disparar E-mails de Hoje'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowTemplateEditor((p) => !p)}
              className="px-3.5 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5] hover:bg-[#F4EFE6] text-xs font-bold text-[#22205A] flex items-center gap-1.5 cursor-pointer"
            >
              <Edit3 className="h-3.5 w-3.5 text-[#D99426]" />
              <span>{showTemplateEditor ? 'Fechar Modelos' : 'Gerenciar Modelos de Mensagem'}</span>
            </button>
          </div>
        </div>

        {/* Banner informativo da Automação de E-mail de Aniversário (1h antes do nascimento) */}
        <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-900">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-emerald-700 shrink-0" />
            <span>
              <strong>E-mail Automático de Aniversário Ativo:</strong> dispara automaticamente no dia do aniversário{' '}
              <strong>1 hora antes do horário de nascimento</strong> com prévia do Mapa Natal (Sol, Lua e Ascendente) e
              convite com desconto (<strong>NIVER15</strong>) na Bússola Pessoal para quem ainda não é da Patota.
            </span>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[9.5px] font-bold uppercase whitespace-nowrap">
            Cron 24h Ativo
          </span>
        </div>

        {/* Seleção rápida do Modelo ativo e Cupom */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-[#F0EBE1]">
          <div className="md:col-span-2 space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-[#68638C]">
              Modelo de Mensagem selecionado para envio manual:
            </label>
            <select
              value={selectedTemplateId}
              onChange={(e) => setSelectedTemplateId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5] text-xs font-bold text-[#22205A]"
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>{t.title}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-[#68638C] flex items-center gap-1">
              <Gift className="h-3 w-3 text-[#D99426]" /> Cupom ({'{cupom}'})
            </label>
            <input
              type="text"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder="Ex.: NIVER15"
              className="w-full px-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5] text-xs font-extrabold text-[#22205A] uppercase"
            />
          </div>
        </div>

        <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E5E0D8] text-[11px] text-[#423C7B]">
          <strong>Prévia da mensagem:</strong> {activeTemplate.content.replace(/\{cupom\}/gi, couponCode || 'NIVER15')}
        </div>

        {/* Gerenciador de Modelos */}
        {showTemplateEditor && (
          <div className="pt-3 border-t border-[#E5E0D8] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#22205A]">
                Seus Modelos Salvos (use {'{nome}'}, {'{apelido}'}, {'{signo}'} e {'{cupom}'})
              </span>
              <button
                type="button"
                onClick={() =>
                  setEditingTpl({
                    id: `niver_${Date.now()}`,
                    title: '',
                    content: 'Feliz aniversário, {apelido}! 🎂✨ Use o cupom *{cupom}* na Casa 6!'
                  })
                }
                className="px-3 py-1.5 rounded-lg bg-[#22205A] text-[#F0B55E] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Novo Modelo
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {templates.map((t) => (
                <div key={t.id} className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E5E0D8] space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-[#22205A] truncate">{t.title}</strong>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditingTpl(t)}
                        className="p-1 rounded hover:bg-white text-[#D99426] cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      {templates.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteTemplate(t.id)}
                          className="p-1 rounded hover:bg-white text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-[11px] text-[#554F70] line-clamp-3">{t.content}</p>
                </div>
              ))}
            </div>

            {editingTpl && (
              <form onSubmit={handleSaveTemplate} className="p-4 rounded-xl bg-white border-2 border-[#F0B55E] space-y-3 text-xs">
                <input
                  type="text"
                  required
                  placeholder="Título do modelo (ex.: Feliz Aniversário VIP 20%)"
                  value={editingTpl.title}
                  onChange={(e) => setEditingTpl({ ...editingTpl, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#DCD6CC] bg-[#FAF8F5] font-bold"
                />
                <textarea
                  rows={3}
                  required
                  value={editingTpl.content}
                  onChange={(e) => setEditingTpl({ ...editingTpl, content: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#DCD6CC] bg-[#FAF8F5]"
                />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setEditingTpl(null)} className="px-3 py-1.5 rounded-lg border text-[#68638C] cursor-pointer">
                    Cancelar
                  </button>
                  <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#22205A] text-[#F0B55E] font-bold flex items-center gap-1 cursor-pointer">
                    <Save className="h-3.5 w-3.5" /> Salvar Modelo
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>

      {/* Tabela de Aniversariantes do Mês */}
      <div className="bg-white border border-[#E5E0D8] rounded-2xl overflow-hidden shadow-xs">
        {birthdayContacts.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#68638C]">
            Nenhum cadastro com data de nascimento em {MONTH_NAMES[selectedMonth - 1]}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#FAF8F5] border-b border-[#E5E0D8] text-[10px] uppercase text-[#68638C]">
                  {(
                    [
                      { key: 'day', label: 'Dia' },
                      { key: 'cliente', label: 'Cliente' },
                      { key: 'signo', label: 'Nascimento / Signo' },
                      { key: 'whatsapp', label: 'WhatsApp' }
                    ] as const
                  ).map((col) => (
                    <th
                      key={col.key}
                      onClick={() => toggleBirthdaySort(col.key)}
                      className="py-3 px-4 text-left cursor-pointer hover:bg-[#F3EFEA] select-none transition-colors"
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <span>{col.label}</span>
                        {sortCol === col.key ? (
                          sortDir === 'asc' ? (
                            <ChevronUp className="h-3.5 w-3.5 text-[#22205A]" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5 text-[#22205A]" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-40" />
                        )}
                      </div>
                    </th>
                  ))}
                  <th className="py-3 px-4 text-right">Ações Rápidas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EBE1]">
                {birthdayContacts.map(({ contact, day }) => {
                  const isToday = selectedMonth === currentMonth && day === currentDay;
                  return (
                    <tr key={contact.id} className={isToday ? 'bg-amber-50/70' : 'hover:bg-[#FAF8F5]'}>
                      <td className="py-3 px-4 font-black text-[#22205A] whitespace-nowrap">
                        {String(day || 0).padStart(2, '0')}/{String(selectedMonth).padStart(2, '0')}
                        {isToday && (
                          <span className="ml-2 px-2 py-0.5 rounded-full bg-[#F0B55E] text-[#1E1B4B] text-[9px] font-black uppercase">
                            🎂 Hoje!
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#22205A]">{contact.fullName}</div>
                        <div className="text-[11px] text-[#68638C] flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span>Apelido: {contact.apelido || contact.nome}</span>
                          {contact.patotaStatus === 'Ativo' && (
                            <span className="px-1.5 py-[1px] rounded-full bg-amber-100 text-amber-900 text-[9px] font-bold">
                              Patota Ativa
                            </span>
                          )}
                          {contact.email && (
                            Number((contact as any).birthdayEmailSentYear) === currentYear ? (
                              <span className="px-1.5 py-[1px] rounded-full bg-emerald-100 text-emerald-800 text-[9px] font-bold">
                                ✉️ E-mail {currentYear} enviado
                              </span>
                            ) : (
                              <span className="px-1.5 py-[1px] rounded-full bg-indigo-50 text-indigo-800 text-[9px] font-semibold">
                                ⏰ Auto às {computeScheduledEmailTime(contact.horarioNascimento)}
                              </span>
                            )
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#423C7B]">
                        <div>{contact.dataNascimento}</div>
                        <div className="text-[11px] text-[#D99426] font-semibold">☉ {contact.sol || '—'}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[#554F70]">{contact.whatsapp || '—'}</td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {onOpenNatalMapForContact && (
                            <button
                              type="button"
                              onClick={() => onOpenNatalMapForContact(contact.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#22205A] hover:bg-[#1B1948] text-[#F0B55E] text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Sparkles className="h-3 w-3" /> Mapa Natal
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleGeneratePersonalBussola(contact)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#FAF8F5] hover:bg-[#F4EFE6] border border-[#DCD6CC] text-[#22205A] text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Compass className="h-3 w-3 text-[#D99426]" /> Bússola Pessoal
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSendBirthdayWhatsApp(contact)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Send className="h-3 w-3" /> Enviar WhatsApp
                          </button>
                          <button
                            type="button"
                            onClick={() => setRemovalTarget(contact)}
                            title="Remover pessoa da guia Aniversariantes (mantém o cadastro salvo no CRM Geral)"
                            className="px-2 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <UserMinus className="h-3 w-3" /> Remover do grupo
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

      {/* Modal de confirmação de remoção da guia Aniversariantes */}
      {removalTarget && (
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
                  <strong>{removalTarget.fullName}</strong> deixará de aparecer na guia{' '}
                  <strong>Aniversariantes</strong>, mas o cadastro completo continuará salvo normalmente no{' '}
                  <strong>CRM Geral</strong>.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#F0EBE1]">
              <button
                type="button"
                disabled={isRemoving}
                onClick={() => setRemovalTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#DCD6CC] bg-white hover:bg-[#FAF8F5] text-xs font-bold text-[#554F70] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isRemoving}
                onClick={handleConfirmRemoveFromBirthdays}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {isRemoving ? 'Removendo...' : 'Sim, remover do grupo'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
