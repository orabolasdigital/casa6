/**
 * @license
 * Casa 6 - Bianca Tofoli
 * Modal Oficial de Quiz / Formulário de Briefing Pós-Assinatura das 4 Bússolas
 * Salva as respostas diretamente no cadastro do cliente no CRM (crm_contatos)
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  CheckCircle2,
  Sparkles,
  Compass,
  Heart,
  Briefcase,
  Leaf,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Loader2
} from 'lucide-react';
import {
  BussolaLineType,
  BussolaBriefingSubmission,
  BUSSOLA_GUIDELINES,
  TratamentoPreferido,
  HorarioOrigem,
  getQuestionsForBussola,
  saveBussolaBriefingToCRM
} from '../../services/bussolaBriefingService';

interface BussolaBriefingQuizModalProps {
  isOpen: boolean;
  onClose: () => void;
  tipo: BussolaLineType;
  orderId?: string;
  initialCustomer?: {
    fullName?: string;
    apelido?: string;
    email?: string;
    whatsapp?: string;
    dataNascimento?: string;
    horarioNascimento?: string;
    localNascimento?: string;
    existingBriefing?: BussolaBriefingSubmission;
  };
  onSaved?: (submission: BussolaBriefingSubmission) => void;
}

export const BussolaBriefingQuizModal: React.FC<BussolaBriefingQuizModalProps> = ({
  isOpen,
  onClose,
  tipo,
  orderId,
  initialCustomer,
  onSaved
}) => {
  const [step, setStep] = useState<'identificacao' | 'perguntas' | 'concluido'>('identificacao');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [id1NomeCapa, setId1NomeCapa] = useState('');
  const [id2Apelido, setId2Apelido] = useState('');
  const [id3Tratamento, setId3Tratamento] = useState<TratamentoPreferido>('feminino');
  const [id4DataNascimento, setId4DataNascimento] = useState('');
  const [id5HorarioNascimento, setId5HorarioNascimento] = useState('');
  const [id6OrigemHorario, setId6OrigemHorario] = useState<HorarioOrigem>('certidao');
  const [id7LocalNascimento, setId7LocalNascimento] = useState('');
  const [id8CidadeAtual, setId8CidadeAtual] = useState('');
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [consentimentoLGPD, setConsentimentoLGPD] = useState(false);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const spec = BUSSOLA_GUIDELINES[tipo];
  const questions = useMemo(() => getQuestionsForBussola(tipo), [tipo]);

  // Agrupa perguntas por seção para exibição limpa
  const groupedSections = useMemo(() => {
    const map: { title: string; subtitle?: string; items: typeof questions }[] = [];
    for (const q of questions) {
      let existing = map.find((g) => g.title === q.section);
      if (!existing) {
        existing = { title: q.section, subtitle: q.sectionSubtitle, items: [] };
        map.push(existing);
      }
      existing.items.push(q);
    }
    return map;
  }, [questions]);

  useEffect(() => {
    if (!isOpen) return;
    setStep('identificacao');
    setError('');
    const ex = initialCustomer?.existingBriefing;
    const baseName = ex?.id1NomeCapa || initialCustomer?.fullName || '';
    setId1NomeCapa(baseName);
    setId2Apelido(ex?.id2Apelido || initialCustomer?.apelido || baseName.split(' ')[0] || '');
    setId3Tratamento(ex?.id3Tratamento || 'feminino');
    setId4DataNascimento(ex?.id4DataNascimento || initialCustomer?.dataNascimento || '');
    setId5HorarioNascimento(ex?.id5HorarioNascimento || initialCustomer?.horarioNascimento || '');
    setId6OrigemHorario(ex?.id6OrigemHorario || 'certidao');
    setId7LocalNascimento(ex?.id7LocalNascimento || initialCustomer?.localNascimento || '');
    setId8CidadeAtual(ex?.id8CidadeAtual || '');
    setEmail(initialCustomer?.email || '');
    setWhatsapp(initialCustomer?.whatsapp || '');
    setAnswers(ex?.answers ? { ...ex.answers } : {});
    setConsentimentoLGPD(Boolean(ex?.consentimentoLGPD));
  }, [isOpen, tipo, initialCustomer]);

  if (!isOpen) return null;

  const toggleMultiOption = (qId: string, optionValue: string, maxSelections?: number) => {
    setAnswers((prev) => {
      const current = Array.isArray(prev[qId]) ? (prev[qId] as string[]) : [];
      if (current.includes(optionValue)) {
        return { ...prev, [qId]: current.filter((v) => v !== optionValue) };
      }
      if (maxSelections && current.length >= maxSelections) {
        return prev;
      }
      return { ...prev, [qId]: [...current, optionValue] };
    });
  };

  const handleNextFromIdentificacao = () => {
    setError('');
    if (!id1NomeCapa.trim() || !id2Apelido.trim() || !id4DataNascimento.trim() || !id7LocalNascimento.trim()) {
      setError('Preencha nome para capa, apelido, data de nascimento e cidade/estado de nascimento.');
      return;
    }
    if (id6OrigemHorario !== 'nao_sei' && !id5HorarioNascimento.trim()) {
      setError('Informe o horário de nascimento ou selecione "Não sei o meu horário".');
      return;
    }
    if (tipo === 'profissional' && !id8CidadeAtual.trim()) {
      setError('Na Bússola Profissional, informe também a cidade e estado onde você mora hoje (ID8).');
      return;
    }
    setStep('perguntas');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    for (const q of questions) {
      if (!q.required) continue;
      const val = answers[q.id];
      if (q.type === 'multi') {
        if (!Array.isArray(val) || val.length === 0) {
          setError(`Responda a pergunta obrigatória: ${q.label}`);
          return;
        }
      } else {
        if (!val || String(val).trim() === '') {
          setError(`Responda a pergunta obrigatória: ${q.label}`);
          return;
        }
      }
    }

    if (!consentimentoLGPD) {
      setError('Marque o consentimento de uso dos dados para preparar a sua Bússola.');
      return;
    }

    const submission: BussolaBriefingSubmission = {
      tipo,
      submittedAt: new Date().toISOString(),
      ...(orderId ? { orderId } : {}),
      id1NomeCapa: id1NomeCapa.trim(),
      id2Apelido: id2Apelido.trim(),
      id3Tratamento,
      id4DataNascimento: id4DataNascimento.trim(),
      id5HorarioNascimento: id6OrigemHorario === 'nao_sei' ? 'não sei' : id5HorarioNascimento.trim(),
      id6OrigemHorario,
      id7LocalNascimento: id7LocalNascimento.trim(),
      ...(id8CidadeAtual.trim() ? { id8CidadeAtual: id8CidadeAtual.trim() } : {}),
      answers,
      consentimentoLGPD: true
    };

    setIsSaving(true);
    try {
      await saveBussolaBriefingToCRM({
        email: email.trim(),
        fullName: id1NomeCapa.trim(),
        whatsapp: whatsapp.trim(),
        submission
      });
      if (onSaved) onSaved(submission);
      setStep('concluido');
    } catch (err) {
      console.error('[BussolaBriefingQuizModal] Erro ao salvar briefing:', err);
      setError('Não foi possível salvar suas respostas agora. Tente novamente em instantes.');
    } finally {
      setIsSaving(false);
    }
  };

  const renderIcon = () => {
    if (tipo === 'amorosa') return <Heart className="h-5 w-5 text-rose-400" />;
    if (tipo === 'profissional') return <Briefcase className="h-5 w-5 text-[#F0B85E]" />;
    if (tipo === 'reconexao') return <Leaf className="h-5 w-5 text-emerald-400" />;
    return <Compass className="h-5 w-5 text-[#F0B85E]" />;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1329]/75 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-[#FAF8F5] rounded-3xl border border-[#EADBCC] shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Cabeçalho */}
        <div className="bg-[#2B2566] text-white px-6 py-5 flex items-start justify-between gap-4 border-b-2 border-[#F0B85E] shrink-0">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-2xl bg-white/10 border border-[#F0B85E]/30 mt-0.5">
              {renderIcon()}
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#F0B85E] block">
                BRIEFING PERSONALIZADO • {spec.tempoQuiz.toUpperCase()}
              </span>
              <h3 className="font-heading text-xl font-bold text-white leading-tight">
                {spec.nomeOficial}
              </h3>
              <p className="text-xs text-[#DAD2C4] mt-0.5">
                Suas respostas ficam salvas no seu cadastro para montar o seu PDF sob medida.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            aria-label="Fechar questionário"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Barra de Etapas */}
        {step !== 'concluido' && (
          <div className="bg-white border-b border-[#EADBCC]/60 px-6 py-3 flex items-center gap-3 text-xs shrink-0">
            <span
              className={`px-3 py-1 rounded-full font-bold ${
                step === 'identificacao'
                  ? 'bg-[#2B2566] text-[#F0B85E]'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              }`}
            >
              1. Quem é você e nascimento
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-[#8C987F]" />
            <span
              className={`px-3 py-1 rounded-full font-bold ${
                step === 'perguntas'
                  ? 'bg-[#2B2566] text-[#F0B85E]'
                  : 'bg-[#F4EFE6] text-[#68638C]'
              }`}
            >
              2. Perguntas do Quiz ({questions.length})
            </span>
          </div>
        )}

        {/* Corpo com Scroll */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1 text-[#2B2566]">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {step === 'identificacao' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#F4EFE6] border border-[#EADBCC] text-xs text-[#423C7B] leading-relaxed">
                Tudo o que você responder aqui é 100% confidencial e fica vinculado ao seu cadastro na Casa 6 para gerar o seu PDF personalizado com a voz da Bianca Tofoli.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#2B2566]">ID1. Nome completo para a capa *</label>
                  <input
                    type="text"
                    value={id1NomeCapa}
                    onChange={(e) => setId1NomeCapa(e.target.value)}
                    placeholder="Como deseja que apareça na capa"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DAD2C4] bg-white text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#2B2566]">ID2. Como gosta de ser chamada(o)? *</label>
                  <input
                    type="text"
                    value={id2Apelido}
                    onChange={(e) => setId2Apelido(e.target.value)}
                    placeholder="Ex.: Rha, Carol, Bia"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DAD2C4] bg-white text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#2B2566]">E-mail do cadastro *</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seuemail@exemplo.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DAD2C4] bg-white text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#2B2566]">WhatsApp</label>
                  <input
                    type="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="(11) 99999-9999"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DAD2C4] bg-white text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#2B2566] block">ID3. Como prefere ser tratada(o) no texto? *</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: 'feminino', label: 'No feminino (ela)' },
                    { value: 'masculino', label: 'No masculino (ele)' },
                    { value: 'neutro', label: 'Linguagem neutra' }
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setId3Tratamento(opt.value as TratamentoPreferido)}
                      className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                        id3Tratamento === opt.value
                          ? 'bg-[#2B2566] text-[#F0B85E] border-[#2B2566]'
                          : 'bg-white text-[#423C7B] border-[#DAD2C4] hover:border-[#F0B85E]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#2B2566]">ID4. Data de nascimento *</label>
                  <input
                    type="text"
                    value={id4DataNascimento}
                    onChange={(e) => setId4DataNascimento(e.target.value)}
                    placeholder="DD/MM/AAAA"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DAD2C4] bg-white text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#2B2566]">ID5. Horário de nascimento (HH:MM) *</label>
                  <input
                    type="text"
                    value={id6OrigemHorario === 'nao_sei' ? 'Não sei' : id5HorarioNascimento}
                    disabled={id6OrigemHorario === 'nao_sei'}
                    onChange={(e) => setId5HorarioNascimento(e.target.value)}
                    placeholder="Ex.: 14:30"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DAD2C4] bg-white text-xs disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#2B2566] block">ID6. De onde vem esse horário? *</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { value: 'certidao', label: 'Da certidão ou hospital' },
                    { value: 'familia', label: 'Informado pela família' },
                    { value: 'nao_sei', label: 'Não sei o meu horário' }
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setId6OrigemHorario(opt.value as HorarioOrigem)}
                      className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                        id6OrigemHorario === opt.value
                          ? 'bg-[#2B2566] text-[#F0B85E] border-[#2B2566]'
                          : 'bg-white text-[#423C7B] border-[#DAD2C4] hover:border-[#F0B85E]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {id6OrigemHorario === 'nao_sei' && (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                    {tipo === 'amorosa'
                      ? 'Sem o horário, a sua Bússola Amorosa sai em versão reduzida de 5 páginas, com Vênus e Lua. Ascendente e Casa 7 precisam do horário para serem calculados com segurança.'
                      : 'Atenção: Ascendente e Casas dependem do horário exato de nascimento. Recomendamos confirmar na certidão de nascimento de inteiro teor.'}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#2B2566]">ID7. Cidade, estado e país onde nasceu *</label>
                  <input
                    type="text"
                    value={id7LocalNascimento}
                    onChange={(e) => setId7LocalNascimento(e.target.value)}
                    placeholder="Ex.: São Paulo - SP, Brasil"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DAD2C4] bg-white text-xs"
                  />
                </div>
                {tipo === 'profissional' && (
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#2B2566]">ID8. Cidade e estado onde mora hoje *</label>
                    <input
                      type="text"
                      value={id8CidadeAtual}
                      onChange={(e) => setId8CidadeAtual(e.target.value)}
                      placeholder="Ex.: São Paulo - SP"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#DAD2C4] bg-white text-xs"
                    />
                  </div>
                )}
              </div>

              <div className="pt-3 flex justify-end">
                <button
                  type="button"
                  onClick={handleNextFromIdentificacao}
                  className="px-6 py-3 rounded-full bg-[#2B2566] hover:bg-[#1E1B4B] text-[#F0B85E] font-bold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                >
                  <span>Avançar para o Quiz</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {step === 'perguntas' && (
            <form onSubmit={handleSubmit} className="space-y-6">
              {groupedSections.map((sec) => (
                <div key={sec.title} className="space-y-4">
                  <div className="border-b border-[#EADBCC] pb-2">
                    <h4 className="font-heading text-base font-bold text-[#2B2566]">{sec.title}</h4>
                    {sec.subtitle && <p className="text-xs text-[#68638C] mt-0.5">{sec.subtitle}</p>}
                  </div>

                  {sec.items.map((q) => {
                    const currentVal = answers[q.id];
                    const multiArr = Array.isArray(currentVal) ? currentVal : [];
                    return (
                      <div
                        key={q.id}
                        className="bg-white rounded-2xl border border-[#EADBCC]/80 p-4 space-y-2.5 shadow-2xs"
                      >
                        <div>
                          <label className="text-xs font-bold text-[#2B2566] block leading-snug">
                            {q.label} {q.required && <span className="text-rose-600">*</span>}
                          </label>
                          {q.helper && <span className="text-[11px] text-[#68638C] block mt-0.5">{q.helper}</span>}
                        </div>

                        {q.type === 'text' && (
                          <input
                            type="text"
                            value={typeof currentVal === 'string' ? currentVal : ''}
                            onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                            placeholder={q.placeholder}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-[#DAD2C4] bg-[#FAF8F5] text-xs"
                          />
                        )}

                        {q.type === 'textarea' && (
                          <textarea
                            rows={3}
                            value={typeof currentVal === 'string' ? currentVal : ''}
                            onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                            placeholder={q.placeholder}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-[#DAD2C4] bg-[#FAF8F5] text-xs leading-relaxed"
                          />
                        )}

                        {q.type === 'single' && q.options && (
                          <div className="space-y-1.5">
                            {q.options.map((opt) => {
                              const selected = currentVal === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt.value }))}
                                  className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs flex items-center gap-2.5 transition-all cursor-pointer ${
                                    selected
                                      ? 'bg-[#2B2566] text-white border-[#2B2566] font-semibold'
                                      : 'bg-[#FAF8F5] text-[#423C7B] border-[#EADBCC] hover:border-[#F0B85E]'
                                  }`}
                                >
                                  <span
                                    className={`w-3.5 h-3.5 rounded-full border shrink-0 flex items-center justify-center ${
                                      selected ? 'border-[#F0B85E] bg-[#F0B85E]' : 'border-[#8C987F]'
                                    }`}
                                  />
                                  <span>{opt.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {q.type === 'multi' && q.options && (
                          <div className="space-y-1.5">
                            {q.options.map((opt) => {
                              const selected = multiArr.includes(opt.value);
                              const disabled = !selected && Boolean(q.maxSelections && multiArr.length >= q.maxSelections);
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  disabled={disabled}
                                  onClick={() => toggleMultiOption(q.id, opt.value, q.maxSelections)}
                                  className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs flex items-center gap-2.5 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                                    selected
                                      ? 'bg-[#2B2566] text-white border-[#2B2566] font-semibold'
                                      : 'bg-[#FAF8F5] text-[#423C7B] border-[#EADBCC] hover:border-[#F0B85E]'
                                  }`}
                                >
                                  <span
                                    className={`w-3.5 h-3.5 rounded border shrink-0 flex items-center justify-center text-[10px] ${
                                      selected ? 'border-[#F0B85E] bg-[#F0B85E] text-[#2B2566] font-bold' : 'border-[#8C987F]'
                                    }`}
                                  >
                                    {selected ? '✓' : ''}
                                  </span>
                                  <span>{opt.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}

              {/* Consentimento LGPD */}
              <label className="flex items-start gap-3 p-4 rounded-2xl bg-[#F4EFE6] border border-[#EADBCC] cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentimentoLGPD}
                  onChange={(e) => setConsentimentoLGPD(e.target.checked)}
                  className="mt-0.5 accent-[#2B2566]"
                />
                <span className="text-xs text-[#423C7B] leading-relaxed">
                  Autorizo a casa6 a usar os dados deste formulário, incluindo data, horário e local de nascimento, exclusivamente para gerar a minha <strong>{spec.nomeOficial}</strong>. Sei que posso pedir a exclusão dos meus dados a qualquer momento.
                </span>
              </label>

              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep('identificacao')}
                  className="px-4 py-2.5 rounded-full border border-[#DAD2C4] text-xs font-bold text-[#68638C] hover:text-[#2B2566] flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Voltar</span>
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-6 py-3 rounded-full bg-[#2B2566] hover:bg-[#1E1B4B] text-[#F0B85E] font-bold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  <span>{isSaving ? 'Salvando no cadastro...' : 'Enviar Respostas do Briefing'}</span>
                </button>
              </div>
            </form>
          )}

          {step === 'concluido' && (
            <div className="py-8 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <h4 className="font-heading text-2xl font-bold text-[#2B2566]">
                Obrigada, {id2Apelido || id1NomeCapa}!
              </h4>
              <p className="text-sm text-[#423C7B] max-w-md mx-auto leading-relaxed">
                Suas respostas da <strong>{spec.nomeOficial}</strong> foram salvas com segurança no seu cadastro da Casa 6. Com o seu mapa natal e o seu briefing em mãos, vamos preparar o seu PDF personalizado com todo o cuidado.
              </p>
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#F4EFE6] text-xs font-semibold text-[#2B2566]">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span>Bianca Tofoli · @tofoli.bianca · casa6</span>
              </div>
              <div className="pt-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-8 py-3 rounded-full bg-[#2B2566] text-[#F0B85E] font-bold text-xs uppercase tracking-wider cursor-pointer"
                >
                  Concluir
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
