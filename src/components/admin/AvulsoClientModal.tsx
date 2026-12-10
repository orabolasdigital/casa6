/**
 * @license
 * Casa 6 - Bianca Tofoli
 * Modal de Cadastro & Geração Avulsa (Mapa Natal e Bússolas)
 * - Cadastra automaticamente no banco de dados CRM (crm_contatos)
 * - NÃO atrelado à Patota Astral (patotaStatus: 'Não Assinante') nem a compras online
 * - Aplica automaticamente a tag 'Avulso' (+ 'Mapa Avulso' ou 'Bússola Avulsa')
 */

import React, { useState, useEffect } from 'react';
import { X, UserPlus, Sparkles, Compass, Heart, Briefcase, Leaf, Loader2, Tag } from 'lucide-react';
import { CRMContactDetail, saveCRMContactDetail } from '../../services/crmService';
import { BussolaType } from '../../services/bussolaService';

interface AvulsoClientModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'mapa_natal' | 'bussola';
  defaultBussolaType?: BussolaType;
  onCreated: (contact: CRMContactDetail, options?: { bussolaType?: BussolaType; openQuizAfter?: boolean }) => void;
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
  }, [isOpen, defaultBussolaType]);

  if (!isOpen) return null;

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

    const parts = fullName.trim().split(/\s+/);
    const nome = parts[0];
    const sobrenome = parts.slice(1).join(' ');
    const todayBr = new Date().toLocaleDateString('pt-BR');

    const bussolaLabel =
      bussolaType === 'amorosa'
        ? 'Bússola Amorosa'
        : bussolaType === 'profissional'
        ? 'Bússola Profissional'
        : bussolaType === 'reconexao'
        ? 'Bússola de Reconexão'
        : 'Bússola Pessoal';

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
          mode === 'mapa_natal' ? 'Cadastro avulso via Calculadora de Mapa Natal.' : `Cadastro avulso via Calculadora de Bússolas (${bussolaLabel}).`,
          notes.trim()
        ]
          .filter(Boolean)
          .join(' ')
      });

      onCreated(saved, mode === 'bussola' ? { bussolaType, openQuizAfter } : undefined);
      onClose();
    } catch (err) {
      console.error('[AvulsoClientModal] Erro ao salvar cadastro avulso:', err);
      setError('Erro ao salvar o cadastro no banco de dados. Tente novamente.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0E1329]/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-xl w-full border border-[#E5E0D8] shadow-2xl overflow-hidden my-auto">
        {/* Cabeçalho */}
        <div className="bg-[#22205A] text-white px-6 py-4 flex items-center justify-between border-b-2 border-[#F0B55E]">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-white/10 text-[#F0B55E]">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-heading text-base sm:text-lg font-bold">
                  {mode === 'mapa_natal' ? 'Cadastro & Mapa Natal Avulso' : 'Cadastro & Geração de Bússola Avulsa'}
                </h3>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-[#F0B55E] text-[10px] font-extrabold uppercase">
                  <Tag className="h-2.5 w-2.5" /> Avulso
                </span>
              </div>
              <p className="text-[11px] text-[#DAD2C4]">
                Salva no banco de dados CRM com tag Avulso (sem vincular à Patota ou compras online).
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs text-[#22205A]">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
              {error}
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
              <label className="font-bold block mb-1">Nome completo *</label>
              <input
                type="text"
                required
                placeholder="Ex.: Ana Paula Oliveira"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Apelido (como prefere ser chamada)</label>
              <input
                type="text"
                placeholder="Ex.: Ana"
                value={apelido}
                onChange={(e) => setApelido(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="font-bold block mb-1">Gênero / Tratamento</label>
              <select
                value={genero}
                onChange={(e) => setGenero(e.target.value as 'Feminino' | 'Masculino')}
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
                onChange={(e) => setWhatsapp(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">E-mail</label>
              <input
                type="email"
                placeholder="cliente@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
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
                onChange={(e) => setDataNascimento(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Horário (HH:MM)</label>
              <input
                type="text"
                placeholder="Ex.: 14:30"
                value={horarioNascimento}
                onChange={(e) => setHorarioNascimento(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Cidade Nasc.</label>
              <input
                type="text"
                placeholder="Ex.: São Paulo"
                value={cidade}
                onChange={(e) => setCidade(e.target.value)}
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
                onChange={(e) => setUf(e.target.value.toUpperCase())}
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
              onChange={(e) => setNotes(e.target.value)}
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
