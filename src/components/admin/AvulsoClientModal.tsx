/**
 * @license
 * Casa 6 - Bianca Tofoli
 * Modal de Cadastro & Geração Avulsa (Mapa Natal e Bússolas)
 * - Busca automaticamente no banco CRM (crm_contatos) se a pessoa já possui cadastro
 * - Se encontrar cadastro existente, puxa as informações e pergunta se deseja:
 *   1) Usar os mesmos dados cadastrados para a geração, ou
 *   2) Atualizar os dados no cadastro existente (preservando Patota, histórico e tags)
 * - Para novos cadastros, salva no CRM com tag 'Avulso' (+ 'Mapa Avulso' ou 'Bússola Avulsa')
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  UserPlus,
  Sparkles,
  Compass,
  Heart,
  Briefcase,
  Leaf,
  Loader2,
  Tag,
  Search,
  UserCheck,
  RefreshCw,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import {
  CRMContactDetail,
  getCRMContactsList,
  saveCRMContactDetail
} from '../../services/crmService';
import { BussolaType } from '../../services/bussolaService';

export type AvulsoActionType = 'created' | 'updated' | 'reused';

interface AvulsoClientModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'mapa_natal' | 'bussola';
  defaultBussolaType?: BussolaType;
  onCreated: (
    contact: CRMContactDetail,
    options?: {
      bussolaType?: BussolaType;
      openQuizAfter?: boolean;
      actionType?: AvulsoActionType;
    }
  ) => void;
}

function normalizeText(value?: string): string {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeDigits(value?: string): string {
  const digits = (value || '').replace(/\D/g, '');
  if (digits.startsWith('55') && digits.length >= 12) {
    return digits.slice(2);
  }
  return digits;
}

function getContactPhoneDigits(contact: CRMContactDetail): string {
  const combined =
    contact.whatsapp ||
    (contact.ddd && contact.telefone ? `${contact.ddd}${contact.telefone}` : contact.telefone) ||
    '';
  return normalizeDigits(combined);
}

function getContactDisplayPhone(contact: CRMContactDetail): string {
  if (contact.whatsapp) return contact.whatsapp;
  if (contact.ddd && contact.telefone) return `(${contact.ddd}) ${contact.telefone}`;
  return contact.telefone || '';
}

function findMatchingContacts(
  contacts: CRMContactDetail[],
  query: { fullName: string; email: string; whatsapp: string }
): CRMContactDetail[] {
  const normName = normalizeText(query.fullName);
  const normEmail = (query.email || '').trim().toLowerCase();
  const normPhone = normalizeDigits(query.whatsapp);

  if (normName.length < 3 && normEmail.length < 5 && normPhone.length < 8) {
    return [];
  }

  const scored: Array<{ contact: CRMContactDetail; score: number }> = [];

  for (const c of contacts) {
    let score = 0;
    const cName = normalizeText(c.fullName || `${c.nome || ''} ${c.sobrenome || ''}`);
    const cEmail = (c.email || '').trim().toLowerCase();
    const cPhone = getContactPhoneDigits(c);

    if (normEmail.length >= 5 && cEmail && cEmail === normEmail) {
      score += 100;
    }

    if (normPhone.length >= 8 && cPhone) {
      const tailQuery = normPhone.slice(-9);
      const tailContact = cPhone.slice(-9);
      if (cPhone === normPhone || (tailQuery.length >= 8 && tailContact === tailQuery)) {
        score += 95;
      }
    }

    if (normName.length >= 3 && cName) {
      if (cName === normName) {
        score += 90;
      } else if (cName.includes(normName) || normName.includes(cName)) {
        score += 45;
      } else {
        const queryTokens = normName.split(' ').filter((t) => t.length >= 2);
        const contactTokens = cName.split(' ').filter((t) => t.length >= 2);
        if (
          queryTokens.length >= 2 &&
          queryTokens.every((t) => contactTokens.some((ct) => ct.startsWith(t)))
        ) {
          score += 55;
        }
      }
    }

    if (score > 0) {
      scored.push({ contact: c, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((s) => s.contact);
}

function findStrongDuplicateMatch(
  contacts: CRMContactDetail[],
  query: { fullName: string; email: string; whatsapp: string; dataNascimento: string }
): CRMContactDetail | null {
  const normName = normalizeText(query.fullName);
  const normEmail = (query.email || '').trim().toLowerCase();
  const normPhone = normalizeDigits(query.whatsapp);
  const normBirth = (query.dataNascimento || '').trim();

  for (const c of contacts) {
    const cEmail = (c.email || '').trim().toLowerCase();
    if (normEmail && cEmail && cEmail === normEmail) {
      return c;
    }

    const cPhone = getContactPhoneDigits(c);
    if (normPhone.length >= 10 && cPhone.length >= 10 && cPhone.slice(-10) === normPhone.slice(-10)) {
      return c;
    }

    const cName = normalizeText(c.fullName || `${c.nome || ''} ${c.sobrenome || ''}`);
    if (normName && cName && cName === normName) {
      return c;
    }

    if (normName && normBirth && c.dataNascimento?.trim() === normBirth && cName) {
      const qFirst = normName.split(' ')[0];
      const cFirst = cName.split(' ')[0];
      if (qFirst && qFirst === cFirst) {
        return c;
      }
    }
  }

  return null;
}

export const AvulsoClientModal: React.FC<AvulsoClientModalProps> = ({
  isOpen,
  onClose,
  mode,
  defaultBussolaType = 'pessoal',
  onCreated
}) => {
  const [fullName, setFullName] = useState('');
  const [apelido, setApelido] = useState('');
  const [genero, setGenero] = useState<'Feminino' | 'Masculino'>('Feminino');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [dataNascimento, setDataNascimento] = useState('');
  const [horarioNascimento, setHorarioNascimento] = useState('');
  const [cidade, setCidade] = useState('');
  const [uf, setUf] = useState('SP');
  const [notes, setNotes] = useState('');
  const [bussolaType, setBussolaType] = useState<BussolaType>(defaultBussolaType);
  const [openQuizAfter, setOpenQuizAfter] = useState(false);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Busca automática no CRM
  const [crmContacts, setCrmContacts] = useState<CRMContactDetail[]>([]);
  const [isLoadingContacts, setIsLoadingContacts] = useState(false);
  const [selectedExistingContact, setSelectedExistingContact] = useState<CRMContactDetail | null>(null);
  const [existingDecision, setExistingDecision] = useState<'ask' | 'update' | null>(null);
  const [pendingSubmitMatch, setPendingSubmitMatch] = useState<CRMContactDetail | null>(null);
  const [forceNewContact, setForceNewContact] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setFullName('');
    setApelido('');
    setGenero('Feminino');
    setEmail('');
    setWhatsapp('');
    setDataNascimento('');
    setHorarioNascimento('');
    setCidade('');
    setUf('SP');
    setNotes('');
    setBussolaType(defaultBussolaType);
    setOpenQuizAfter(false);
    setError('');
    setSelectedExistingContact(null);
    setExistingDecision(null);
    setPendingSubmitMatch(null);
    setForceNewContact(false);

    let active = true;
    setIsLoadingContacts(true);
    getCRMContactsList()
      .then((list) => {
        if (active) setCrmContacts(list);
      })
      .catch((err) => {
        console.warn('[AvulsoClientModal] Erro ao consultar contatos CRM:', err);
      })
      .finally(() => {
        if (active) setIsLoadingContacts(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, defaultBussolaType]);

  // Sugestões automáticas em tempo real enquanto digita Nome, WhatsApp ou E-mail
  const liveMatches = useMemo(() => {
    if (selectedExistingContact || forceNewContact) return [];
    return findMatchingContacts(crmContacts, { fullName, email, whatsapp });
  }, [crmContacts, fullName, email, whatsapp, selectedExistingContact, forceNewContact]);

  if (!isOpen) return null;

  const bussolaLabel =
    bussolaType === 'amorosa'
      ? 'Bússola Amorosa'
      : bussolaType === 'profissional'
      ? 'Bússola Profissional'
      : bussolaType === 'reconexao'
      ? 'Bússola de Reconexão'
      : 'Bússola Pessoal';

  const applyExistingContactToForm = (contact: CRMContactDetail, decision: 'ask' | 'update' = 'ask') => {
    setSelectedExistingContact(contact);
    setExistingDecision(decision);
    setPendingSubmitMatch(null);
    setForceNewContact(false);
    setError('');

    setFullName(contact.fullName || `${contact.nome || ''} ${contact.sobrenome || ''}`.trim());
    setApelido(contact.apelido || contact.nome || '');
    setGenero(contact.genero === 'Masculino' ? 'Masculino' : 'Feminino');
    setEmail(contact.email || '');
    setWhatsapp(getContactDisplayPhone(contact));
    setDataNascimento(contact.dataNascimento || '');
    setHorarioNascimento(contact.horarioNascimento || '');
    setCidade(contact.cidade || '');
    setUf((contact.uf || 'SP').toUpperCase().slice(0, 2));
    setNotes(contact.notes || '');
  };

  const handleUseExistingWithoutChanges = async (contact: CRMContactDetail) => {
    setError('');
    if (!contact.dataNascimento?.trim()) {
      applyExistingContactToForm(contact, 'update');
      setError('Este cadastro no CRM não possui data de nascimento preenchida. Preencha abaixo e atualize para gerar.');
      return;
    }

    onCreated(contact, {
      ...(mode === 'bussola' ? { bussolaType, openQuizAfter } : {}),
      actionType: 'reused'
    });
    onClose();
  };

  const handleUpdateExistingAndGenerate = async (existing: CRMContactDetail) => {
    setError('');
    if (!fullName.trim()) {
      setError('Informe o nome completo da pessoa.');
      return;
    }
    if (!dataNascimento.trim()) {
      setError('Informe a data de nascimento (DD/MM/AAAA) para o cálculo astrológico.');
      return;
    }

    const parts = fullName.trim().split(/\s+/);
    const nome = parts[0];
    const sobrenome = parts.slice(1).join(' ');
    const todayBr = new Date().toLocaleDateString('pt-BR');
    const avulsoTags =
      mode === 'mapa_natal'
        ? ['Avulso', 'Mapa Avulso']
        : ['Avulso', 'Bússola Avulsa', bussolaLabel];
    const mergedTags = Array.from(new Set([...(existing.tags || []), ...avulsoTags]));

    const birthChanged =
      (existing.dataNascimento || '').trim() !== dataNascimento.trim() ||
      (existing.horarioNascimento || '').trim() !== (horarioNascimento.trim() || '12:00');
    const phoneChanged =
      normalizeDigits(getContactDisplayPhone(existing)) !== normalizeDigits(whatsapp);

    setIsSaving(true);
    try {
      const payload: Partial<CRMContactDetail> = {
        ...existing,
        id: existing.id,
        nome,
        sobrenome,
        fullName: fullName.trim(),
        apelido: apelido.trim() || nome,
        genero,
        email: email.trim().toLowerCase(),
        whatsapp: whatsapp.trim(),
        dataNascimento: dataNascimento.trim(),
        horarioNascimento: horarioNascimento.trim() || '12:00',
        cidade: cidade.trim() || existing.cidade || 'São Paulo',
        uf: (uf.trim() || existing.uf || 'SP').toUpperCase().slice(0, 2),
        ultimaEntrega: todayBr,
        tags: mergedTags,
        notes: notes.trim() || existing.notes || ''
      };

      // Se a data ou horário de nascimento mudou, limpa signos antigos para recalcular automaticamente
      if (birthChanged) {
        delete payload.sol;
        delete payload.lua;
        delete payload.ascendente;
        delete payload.venus;
        delete payload.marte;
        delete payload.quiron;
        delete payload.jupiter;
        delete payload.saturno;
        delete payload.meioDoCeu;
        delete payload.idade;
        delete payload.mesNascimento;
        delete payload.mesNumero;
        delete payload.diaNascimento;
        delete payload.anoNascimento;
      }

      if (phoneChanged) {
        delete payload.ddd;
        delete payload.telefone;
      }

      const updated = await saveCRMContactDetail(payload);
      onCreated(updated, {
        ...(mode === 'bussola' ? { bussolaType, openQuizAfter } : {}),
        actionType: 'updated'
      });
      onClose();
    } catch (err) {
      console.error('[AvulsoClientModal] Erro ao atualizar cadastro existente:', err);
      setError('Erro ao atualizar o cadastro no banco de dados. Tente novamente.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateNewContactAndGenerate = async () => {
    setError('');
    if (!fullName.trim()) {
      setError('Informe o nome completo da pessoa.');
      return;
    }
    if (!dataNascimento.trim()) {
      setError('Informe a data de nascimento (DD/MM/AAAA) para o cálculo astrológico.');
      return;
    }

    const parts = fullName.trim().split(/\s+/);
    const nome = parts[0];
    const sobrenome = parts.slice(1).join(' ');
    const todayBr = new Date().toLocaleDateString('pt-BR');
    const tags =
      mode === 'mapa_natal'
        ? ['Avulso', 'Mapa Avulso']
        : ['Avulso', 'Bússola Avulsa', bussolaLabel];

    setIsSaving(true);
    try {
      const saved = await saveCRMContactDetail({
        nome,
        sobrenome,
        fullName: fullName.trim(),
        apelido: apelido.trim() || nome,
        genero,
        email: email.trim().toLowerCase(),
        whatsapp: whatsapp.trim(),
        dataNascimento: dataNascimento.trim(),
        horarioNascimento: horarioNascimento.trim() || '12:00',
        cidade: cidade.trim() || 'São Paulo',
        uf: (uf.trim() || 'SP').toUpperCase().slice(0, 2),
        patotaStatus: 'Não Assinante',
        patotaAssinatura: '—',
        patotaWhatsAppStatus: 'Pendente',
        clienteDesde: '',
        ultimaEntrega: todayBr,
        cadastro: todayBr,
        tags,
        notes: [
          mode === 'mapa_natal'
            ? 'Cadastro avulso via Calculadora de Mapa Natal.'
            : `Cadastro avulso via Calculadora de Bússolas (${bussolaLabel}).`,
          notes.trim()
        ]
          .filter(Boolean)
          .join(' ')
      });

      onCreated(saved, {
        ...(mode === 'bussola' ? { bussolaType, openQuizAfter } : {}),
        actionType: 'created'
      });
      onClose();
    } catch (err) {
      console.error('[AvulsoClientModal] Erro ao salvar cadastro avulso:', err);
      setError('Erro ao salvar o cadastro no banco de dados. Tente novamente.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!fullName.trim()) {
      setError('Informe o nome completo da pessoa.');
      return;
    }
    if (!dataNascimento.trim()) {
      setError('Informe a data de nascimento (DD/MM/AAAA) para o cálculo astrológico.');
      return;
    }

    // Se um cadastro existente já foi vinculado
    if (selectedExistingContact) {
      if (existingDecision === 'update') {
        await handleUpdateExistingAndGenerate(selectedExistingContact);
        return;
      }
      // Ainda não escolheu se quer atualizar ou usar os mesmos dados
      setPendingSubmitMatch(selectedExistingContact);
      return;
    }

    // Antes de criar um cadastro novo, sempre verifica se já existe no CRM!
    if (!forceNewContact) {
      const latestContacts = crmContacts.length > 0 ? crmContacts : await getCRMContactsList();
      const duplicate = findStrongDuplicateMatch(latestContacts, {
        fullName,
        email,
        whatsapp,
        dataNascimento
      });
      if (duplicate) {
        setPendingSubmitMatch(duplicate);
        return;
      }
    }

    await handleCreateNewContactAndGenerate();
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0E1329]/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-xl w-full border border-[#E5E0D8] shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Cabeçalho */}
        <div className="bg-[#22205A] text-white px-6 py-4 flex items-center justify-between border-b-2 border-[#F0B55E] shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-white/10 text-[#F0B55E]">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-heading text-base sm:text-lg font-bold">
                  {mode === 'mapa_natal'
                    ? 'Cadastro & Mapa Natal Avulso'
                    : 'Cadastro & Geração de Bússola Avulsa'}
                </h3>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-[#F0B55E] text-[10px] font-extrabold uppercase">
                  <Tag className="h-2.5 w-2.5" /> Avulso
                </span>
              </div>
              <p className="text-[11px] text-[#DAD2C4]">
                Busca automaticamente se a pessoa já tem cadastro no CRM antes de gerar.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/15 text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs text-[#22205A] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-semibold flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Painel de Confirmação quando um cadastro existente é detectado no envio */}
          {pendingSubmitMatch && (
            <div className="p-4 rounded-2xl bg-amber-50 border-2 border-[#F0B55E] space-y-3 shadow-sm">
              <div className="flex items-start gap-2.5">
                <div className="p-2 rounded-xl bg-[#22205A] text-[#F0B55E] shrink-0">
                  <UserCheck className="h-4 w-4" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-heading font-bold text-sm text-[#22205A]">
                    Cadastro já encontrado no CRM!
                  </h4>
                  <p className="text-[11px] text-[#423C7B] leading-relaxed">
                    Encontramos <strong>{pendingSubmitMatch.fullName}</strong> já cadastrada(o) no banco de dados.
                    Deseja <strong>usar os mesmos dados já cadastrados</strong> ou{' '}
                    <strong>atualizar o cadastro</strong> com as informações preenchidas abaixo?
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-white rounded-xl p-3 border border-amber-200 text-[11px]">
                <div className="space-y-0.5">
                  <div className="font-extrabold uppercase tracking-wider text-[10px] text-[#B87314]">
                    Dados já salvos no CRM
                  </div>
                  <div className="font-bold text-[#22205A]">{pendingSubmitMatch.fullName}</div>
                  <div className="text-[#68638C]">
                    Nasc.: {pendingSubmitMatch.dataNascimento || '—'} às{' '}
                    {pendingSubmitMatch.horarioNascimento || '12:00'}
                  </div>
                  <div className="text-[#68638C]">
                    Local: {pendingSubmitMatch.cidade || '—'}
                    {pendingSubmitMatch.uf ? ` - ${pendingSubmitMatch.uf}` : ''}
                  </div>
                  <div className="text-[#68638C]">
                    WhatsApp: {getContactDisplayPhone(pendingSubmitMatch) || '—'}
                  </div>
                  {pendingSubmitMatch.email && (
                    <div className="text-[#68638C] truncate">E-mail: {pendingSubmitMatch.email}</div>
                  )}
                </div>

                <div className="space-y-0.5 sm:border-l sm:border-[#F0EBE1] sm:pl-3">
                  <div className="font-extrabold uppercase tracking-wider text-[10px] text-[#22205A]">
                    Dados informados agora
                  </div>
                  <div className="font-bold text-[#22205A]">{fullName.trim() || '—'}</div>
                  <div className="text-[#68638C]">
                    Nasc.: {dataNascimento.trim() || '—'} às {horarioNascimento.trim() || '12:00'}
                  </div>
                  <div className="text-[#68638C]">
                    Local: {cidade.trim() || 'São Paulo'} - {(uf.trim() || 'SP').toUpperCase()}
                  </div>
                  <div className="text-[#68638C]">WhatsApp: {whatsapp.trim() || '—'}</div>
                  {email.trim() && (
                    <div className="text-[#68638C] truncate">E-mail: {email.trim()}</div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleUseExistingWithoutChanges(pendingSubmitMatch)}
                  className="flex-1 min-w-[175px] py-2.5 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Usar os mesmos dados e gerar</span>
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleUpdateExistingAndGenerate(pendingSubmitMatch)}
                  className="flex-1 min-w-[175px] py-2.5 px-3.5 rounded-xl bg-[#22205A] hover:bg-[#1B1948] text-[#F0B55E] font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Atualizar dados e gerar</span>
                </button>
              </div>

              <div className="flex items-center justify-between flex-wrap gap-2 pt-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => applyExistingContactToForm(pendingSubmitMatch, 'update')}
                  className="font-bold text-[#22205A] underline hover:text-[#D99426] cursor-pointer"
                >
                  Puxar dados do CRM no formulário para revisar antes
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setForceNewContact(true);
                    setPendingSubmitMatch(null);
                    setSelectedExistingContact(null);
                    setExistingDecision(null);
                  }}
                  className="text-[#68638C] hover:text-[#22205A] underline cursor-pointer"
                >
                  Não é a mesma pessoa (criar novo)
                </button>
              </div>
            </div>
          )}

          {/* Banner quando o cadastro existente foi puxado para o formulário */}
          {selectedExistingContact && !pendingSubmitMatch && (
            <div className="p-4 rounded-2xl bg-[#FAF8F5] border-2 border-[#22205A]/20 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <div className="p-1.5 rounded-lg bg-[#22205A] text-[#F0B55E] shrink-0 mt-0.5">
                    <UserCheck className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="font-bold text-[#22205A] text-xs flex items-center gap-2 flex-wrap">
                      <span>Cadastro encontrado no CRM: {selectedExistingContact.fullName}</span>
                      {selectedExistingContact.patotaStatus === 'Ativo' && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold">
                          Patota Ativa
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#68638C] mt-0.5">
                      {existingDecision === 'update'
                        ? 'Edite abaixo os campos que deseja atualizar no CRM e clique em "Atualizar Cadastro e Gerar".'
                        : 'Os dados já cadastrados foram preenchidos abaixo. Você deseja usar os mesmos dados ou atualizar o cadastro?'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedExistingContact(null);
                    setExistingDecision(null);
                    setForceNewContact(true);
                  }}
                  className="text-[10px] font-bold text-[#68638C] hover:text-[#22205A] underline shrink-0 cursor-pointer"
                >
                  Criar novo
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleUseExistingWithoutChanges(selectedExistingContact)}
                  className="py-2 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center gap-1.5 cursor-pointer transition-all"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Usar os mesmos dados e gerar agora</span>
                </button>
                <button
                  type="button"
                  onClick={() => setExistingDecision('update')}
                  className={`py-2 px-3.5 rounded-xl font-bold text-[11px] flex items-center gap-1.5 cursor-pointer transition-all border ${
                    existingDecision === 'update'
                      ? 'bg-[#22205A] text-[#F0B55E] border-[#22205A]'
                      : 'bg-white text-[#22205A] border-[#DCD6CC] hover:border-[#22205A]'
                  }`}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>
                    {existingDecision === 'update'
                      ? 'Modo atualização ativo (edite abaixo)'
                      : 'Quero atualizar os dados'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Sugestão instantânea enquanto digita Nome, WhatsApp ou E-mail */}
          {!selectedExistingContact && !pendingSubmitMatch && liveMatches.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-amber-50/90 border border-[#F0B55E] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#22205A]">
                  <Search className="h-3.5 w-3.5 text-[#D99426]" />
                  <span>
                    {liveMatches.length === 1
                      ? 'Encontramos 1 cadastro parecido no CRM — deseja puxar os dados?'
                      : `Encontramos ${liveMatches.length} cadastros parecidos no CRM — deseja puxar os dados?`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setForceNewContact(true)}
                  className="text-[10px] font-semibold text-[#68638C] hover:text-[#22205A] underline cursor-pointer shrink-0"
                >
                  Ignorar
                </button>
              </div>
              <div className="space-y-1.5">
                {liveMatches.map((match) => (
                  <div
                    key={match.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-amber-200/80"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#22205A] text-xs truncate flex items-center gap-1.5">
                        <span>{match.fullName}</span>
                        {match.patotaStatus === 'Ativo' && (
                          <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[9px] font-bold">
                            Patota
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-[#68638C] truncate">
                        Nasc.: {match.dataNascimento || '—'}
                        {match.horarioNascimento ? ` às ${match.horarioNascimento}` : ''}
                        {getContactDisplayPhone(match) ? ` · ${getContactDisplayPhone(match)}` : ''}
                        {match.email ? ` · ${match.email}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => applyExistingContactToForm(match, 'ask')}
                      className="px-3 py-1.5 rounded-lg bg-[#22205A] hover:bg-[#1B1948] text-[#F0B55E] font-bold text-[10px] uppercase tracking-wider shrink-0 cursor-pointer"
                    >
                      Puxar dados
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Seletor das 4 Bússolas quando mode === 'bussola' */}
          {mode === 'bussola' && (
            <div className="space-y-1.5">
              <label className="font-bold uppercase tracking-wider text-[10px] text-[#68638C] block">
                Tipo de Bússola a Gerar *
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'pessoal' as BussolaType, label: 'Pessoal', icon: Compass },
                  { id: 'amorosa' as BussolaType, label: 'Amorosa', icon: Heart },
                  { id: 'profissional' as BussolaType, label: 'Profissional', icon: Briefcase },
                  { id: 'reconexao' as BussolaType, label: 'Reconexão', icon: Leaf }
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = bussolaType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setBussolaType(opt.id)}
                      className={`py-2 px-2.5 rounded-xl border font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                        active
                          ? 'bg-[#22205A] text-[#F0B55E] border-[#22205A]'
                          : 'bg-[#FAF8F5] text-[#68638C] border-[#DCD6CC] hover:border-[#F0B55E]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-bold block mb-1 flex items-center justify-between">
                <span>Nome completo *</span>
                {isLoadingContacts && (
                  <span className="text-[10px] font-normal text-[#68638C]">Buscando CRM...</span>
                )}
              </label>
              <input
                type="text"
                required
                placeholder="Ex.: Ana Paula Oliveira"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (pendingSubmitMatch) setPendingSubmitMatch(null);
                  if (selectedExistingContact && existingDecision !== 'update') {
                    setExistingDecision('update');
                  }
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Apelido (como prefere ser chamada)</label>
              <input
                type="text"
                placeholder="Ex.: Ana"
                value={apelido}
                onChange={(e) => {
                  setApelido(e.target.value);
                  if (selectedExistingContact && existingDecision !== 'update') {
                    setExistingDecision('update');
                  }
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="font-bold block mb-1">Gênero / Tratamento</label>
              <select
                value={genero}
                onChange={(e) => {
                  setGenero(e.target.value as 'Feminino' | 'Masculino');
                  if (selectedExistingContact && existingDecision !== 'update') {
                    setExistingDecision('update');
                  }
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5] font-semibold"
              >
                <option value="Feminino">Feminino</option>
                <option value="Masculino">Masculino</option>
              </select>
            </div>
            <div>
              <label className="font-bold block mb-1">WhatsApp</label>
              <input
                type="tel"
                placeholder="(11) 99999-9999"
                value={whatsapp}
                onChange={(e) => {
                  setWhatsapp(e.target.value);
                  if (pendingSubmitMatch) setPendingSubmitMatch(null);
                  if (selectedExistingContact && existingDecision !== 'update') {
                    setExistingDecision('update');
                  }
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">E-mail</label>
              <input
                type="email"
                placeholder="cliente@email.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (pendingSubmitMatch) setPendingSubmitMatch(null);
                  if (selectedExistingContact && existingDecision !== 'update') {
                    setExistingDecision('update');
                  }
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 border-t border-[#F0EBE1]">
            <div>
              <label className="font-bold block mb-1">Data Nasc. *</label>
              <input
                type="text"
                required
                placeholder="DD/MM/AAAA"
                value={dataNascimento}
                onChange={(e) => {
                  setDataNascimento(e.target.value);
                  if (selectedExistingContact && existingDecision !== 'update') {
                    setExistingDecision('update');
                  }
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Horário (HH:MM)</label>
              <input
                type="text"
                placeholder="Ex.: 14:30"
                value={horarioNascimento}
                onChange={(e) => {
                  setHorarioNascimento(e.target.value);
                  if (selectedExistingContact && existingDecision !== 'update') {
                    setExistingDecision('update');
                  }
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Cidade Nasc.</label>
              <input
                type="text"
                placeholder="Ex.: São Paulo"
                value={cidade}
                onChange={(e) => {
                  setCidade(e.target.value);
                  if (selectedExistingContact && existingDecision !== 'update') {
                    setExistingDecision('update');
                  }
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">UF</label>
              <input
                type="text"
                maxLength={2}
                placeholder="SP"
                value={uf}
                onChange={(e) => {
                  setUf(e.target.value.toUpperCase());
                  if (selectedExistingContact && existingDecision !== 'update') {
                    setExistingDecision('update');
                  }
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5] uppercase text-center font-bold"
              />
            </div>
          </div>

          <div>
            <label className="font-bold block mb-1">Observações (opcional)</label>
            <input
              type="text"
              placeholder="Ex.: Solicitação avulsa pelo WhatsApp, cortesia ou evento"
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                if (selectedExistingContact && existingDecision !== 'update') {
                  setExistingDecision('update');
                }
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
            />
          </div>

          {mode === 'bussola' && (
            <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#FAF8F5] border border-[#E5E0D8] cursor-pointer">
              <input
                type="checkbox"
                checked={openQuizAfter}
                onChange={(e) => setOpenQuizAfter(e.target.checked)}
                className="accent-[#22205A]"
              />
              <span className="text-xs font-medium text-[#423C7B]">
                Abrir também o <strong>Quiz de Briefing</strong> logo após gerar para personalizar ainda mais o PDF
              </span>
            </label>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[#DCD6CC] font-bold text-[#68638C] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2.5 rounded-xl bg-[#22205A] hover:bg-[#1B1948] text-[#F0B55E] font-extrabold uppercase tracking-wider flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              <span>
                {isSaving
                  ? 'Salvando no CRM...'
                  : selectedExistingContact && existingDecision === 'update'
                  ? mode === 'mapa_natal'
                    ? 'Atualizar Cadastro e Gerar Mapa'
                    : 'Atualizar Cadastro e Gerar Bússola'
                  : selectedExistingContact
                  ? mode === 'mapa_natal'
                    ? 'Escolher e Gerar Mapa'
                    : 'Escolher e Gerar Bússola'
                  : mode === 'mapa_natal'
                  ? 'Cadastrar e Gerar Mapa'
                  : 'Cadastrar e Gerar Bússola'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
