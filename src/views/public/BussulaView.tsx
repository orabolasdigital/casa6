/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Visão Pública: /bussola & /bussola-guia
 * Família de Bússolas Astrológicas Personalizadas em PDF
 * 
 * Posicionamento e Conteúdo Oficial:
 * - O céu aponta caminhos. O autoconhecimento ajuda você a escolher a direção.
 * - Família de Bússolas: Profissional, Amorosa, Pessoal (Mensal/Anual) e Materna (Em Construção).
 * - Todas as bússolas por valor único de R$ 47,00 cada.
 * - Estudos personalizados em PDF gerados a partir do mapa natal com orientações práticas para a vida real.
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Compass,
  Sparkles,
  Smartphone,
  Lock,
  ShieldCheck,
  ArrowRight,
  Star,
  CheckCircle2,
  Calendar,
  Clock,
  MapPin,
  ChevronDown,
  ChevronUp,
  Check,
  Briefcase,
  Heart,
  Leaf,
  CalendarDays,
  Baby,
  FileText
} from 'lucide-react';
import { BirthData } from '../../types';
import { MercadoPagoCheckoutModal } from '../../components/common/MercadoPagoCheckoutModal';
import { trackAnalyticsEvent } from '../../services/analytics';
import { lookupCRMContactByEmail } from '../../services/formValidation';
import { DEFAULT_BUSSOLA_CMS, getBussolaCMS } from '../../services/siteServicesCMS';
import { BussolaBriefingQuizModal } from '../../components/bussola/BussolaBriefingQuizModal';
import { AstralBirthFields } from '../../components/common/AstralBirthFields';
import {
  BussolaBriefingSubmission,
  BussolaLineType,
  BUSSOLA_GUIDELINES,
  TratamentoPreferido,
  HorarioOrigem,
  getQuestionsForBussola,
  resolveAnswerLabels,
  saveBussolaBriefingToCRM
} from '../../services/bussolaBriefingService';
import { SITE_CONFIG } from '../../config/site';
import { getEmailAutomationSettings } from '../../services/adminConfigService';
import { enqueueAndDispatchEmails } from '../../services/emailAutomationService';

interface BussulaViewProps {
  onOpenBooking?: (serviceId?: string) => void;
}

/**
 * Animação suave ao rolar a página
 */
const RevealOnScroll: React.FC<{
  children: React.ReactNode;
  delayMs?: number;
  className?: string;
}> = ({ children, delayMs = 0, className = '' }) => {
  const [isVisible, setIsVisible] = useState(false);
  const domRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
    );

    const current = domRef.current;
    if (current) observer.observe(current);

    return () => {
      if (current) observer.unobserve(current);
    };
  }, []);

  return (
    <div
      ref={domRef}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={`transition-all duration-1000 ease-out transform ${
        isVisible
          ? 'opacity-100 translate-y-0 scale-100'
          : 'opacity-0 translate-y-10 scale-[0.99]'
      } ${className}`}
    >
      {children}
    </div>
  );
};

export const BussulaView: React.FC<BussulaViewProps> = () => {
  // Estado da Bússola Selecionada e Fluxo: 1. Quiz (1 pergunta por etapa) → 2. Dados do Mapa → 3. Pagamento → 4. Envio WhatsApp & E-mail
  const [selectedBussola, setSelectedBussola] = useState<BussolaLineType>('pessoal');
  const [wizardStep, setWizardStep] = useState<'quiz' | 'dados_mapa' | 'concluido'>('quiz');
  const [quizQuestionIdx, setQuizQuestionIdx] = useState<number>(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string | string[]>>({});
  const [tratamento, setTratamento] = useState<TratamentoPreferido>('feminino');
  const [origemHorario, setOrigemHorario] = useState<HorarioOrigem>('certidao');
  const [apelido, setApelido] = useState('');
  const [consentimentoLGPD, setConsentimentoLGPD] = useState(false);

  const [quizModalOpen, setQuizModalOpen] = useState(false);
  const [quizTipo, setQuizTipo] = useState<BussolaLineType>('profissional');
  const [lastOrderId, setLastOrderId] = useState<string | undefined>(undefined);
  const [emailAutoSent, setEmailAutoSent] = useState(false);

  // Dados Cadastrais e Astrais
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [birthDay, setBirthDay] = useState('');
  const [birthMonth, setBirthMonth] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [birthHour, setBirthHour] = useState('');
  const [birthMinute, setBirthMinute] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [bussolaCms, setBussolaCms] = useState(DEFAULT_BUSSOLA_CMS);

  useEffect(() => {
    getBussolaCMS().then(setBussolaCms);
  }, []);

  // Catálogo Oficial das Bússolas sincronizado com o Painel (servicos_cms/bussola)
  const bussolasCatalog = bussolaCms.catalog;

  // FAQ Oficial das Bússolas Astrológicas
  const faqs = [
    {
      q: 'O QUE SÃO AS BÚSSOLAS ASTROLÓGICAS E COMO SÃO ENTREGUES?',
      a: 'As Bússolas Astrológicas são materiais personalizados em PDF de alta resolução, desenvolvidos a partir do seu mapa de nascimento individual. Você recebe o documento diagramado diretamente no seu WhatsApp e ele fica salvo com acesso vitalício na sua Área de Membros.'
    },
    {
      q: 'QUAL É O VALOR DE CADA BÚSSOLA?',
      a: 'Todas as Bússolas da Casa 6 têm o valor de R$ 47,00 cada em compra única (sem assinatura ou cobrança recorrente). Você escolhe a área da vida que deseja explorar (Profissional, Amorosa ou Pessoal) de acordo com o seu momento atual.'
    },
    {
      q: 'POR QUE O HORÁRIO EXATO DE NASCIMENTO É OBRIGATÓRIO?',
      a: 'Ao contrário de horóscopos genéricos ou interpretações padronizadas, cada Bússola analisa os graus exatos do seu ascendente, casas astrológicas e planetas (como Vênus, Lua e Casa 10). Sem a hora e minuto precisos, o cálculo perde sua acurácia astronômica.'
    },
    {
      q: 'QUAL A DIFERENÇA ENTRE AS 4 BÚSSOLAS (PROFISSIONAL, AMOROSA, RECONEXÃO E PESSOAL)?',
      a: 'A Bússola Profissional (11 páginas + Onepage) foca em carreira, talentos, rotina de trabalho e um Plano Estratégico em 5 Passos. A Bússola Amorosa (6 páginas, ou 5 sem horário) analisa Vênus, Casa 7, Lua e Ascendente/Descendente com sua linguagem de afeto. A Bússola de Reconexão (Voltar para Si, 10 páginas) é um guia terapêutico para retomar o eixo emocional com Plano de 7 Dias e Roteiro de Resgate. A Bússola Pessoal traz a orientação prática dos trânsitos do mês atual.'
    },
    {
      q: 'COMO FUNCIONA O QUESTIONÁRIO (QUIZ) APÓS A CONTRATAÇÃO?',
      a: 'Logo após concluir a contratação, você responde um quiz rápido e confidencial específico da Bússola escolhida. Suas respostas ficam salvas automaticamente no seu cadastro para que a Bianca cruze seu momento real com o seu mapa natal na montagem do seu PDF personalizado.'
    },
    {
      q: 'POSSO CONTRATAR MAIS DE UMA BÚSSOLA?',
      a: 'Com certeza! Muitas pessoas contratam a Profissional e a Amorosa juntas para um mergulho profundo nessas duas áreas essenciais, ou adquirem uma nova edição da Bússola Pessoal sempre que quiserem.'
    },
    {
      q: 'A BÚSSOLA É UMA ASSINATURA RECORRENTE?',
      a: 'Não! Todas as Bússolas (Profissional, Amorosa e Pessoal) são adquiridas em compra única de R$ 47,00 cada, sem renovação automática ou cobrança recorrente no cartão. Você contrata apenas quando desejar.'
    },
    {
      q: 'COMO E QUANDO ACESSO A ÁREA DE MEMBROS?',
      a: 'Imediatamente após a aprovação da transação pelo Mercado Pago, você recebe os dados de acesso por e-mail e WhatsApp. Na plataforma, você pode consultar todos os seus estudos e relatórios a qualquer momento.'
    }
  ];

  const handleSelectBussolaAndScroll = (id: BussolaLineType) => {
    setSelectedBussola(id);
    setWizardStep('quiz');
    setQuizAnswers({});
    setErrorMessage('');
    const el = document.getElementById('secao-contratacao-bussola');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const activeQuizQuestions = getQuestionsForBussola(selectedBussola);

  const toggleQuizMulti = (qId: string, val: string, maxSel?: number) => {
    setQuizAnswers((prev) => {
      const curr = Array.isArray(prev[qId]) ? (prev[qId] as string[]) : [];
      if (curr.includes(val)) return { ...prev, [qId]: curr.filter((x) => x !== val) };
      if (maxSel && curr.length >= maxSel) return prev;
      return { ...prev, [qId]: [...curr, val] };
    });
  };

  const handleAdvanceFromQuiz = () => {
    setErrorMessage('');
    for (const q of activeQuizQuestions) {
      if (!q.required) continue;
      const v = quizAnswers[q.id];
      if (q.type === 'multi') {
        if (!Array.isArray(v) || v.length === 0) {
          setErrorMessage(`Responda a pergunta obrigatória do Quiz: ${q.label}`);
          return;
        }
      } else if (!v || String(v).trim() === '') {
        setErrorMessage(`Responda a pergunta obrigatória do Quiz: ${q.label}`);
        return;
      }
    }
    setWizardStep('dados_mapa');
    const el = document.getElementById('secao-contratacao-bussola');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSendAllToWhatsApp = () => {
    const spec = BUSSOLA_GUIDELINES[selectedBussola];
    const birthDateStr = `${birthDay.padStart(2, '0')}/${birthMonth.padStart(2, '0')}/${birthYear}`;
    const birthTimeStr = origemHorario === 'nao_sei' ? 'Não sei' : `${birthHour.padStart(2, '0')}:${birthMinute.padStart(2, '0')}`;
    const answersText = activeQuizQuestions
      .map((q) => {
        const lbl = resolveAnswerLabels(selectedBussola, q.id, quizAnswers[q.id]);
        return lbl ? `• *${q.label}*\n  ${lbl}` : '';
      })
      .filter(Boolean)
      .join('\n');

    const msg = `✨ *NOVA CONTRATAÇÃO · ${spec.nomeOficial.toUpperCase()}* ✨
${lastOrderId ? `*Pedido:* ${lastOrderId}\n` : ''}*Nome:* ${firstName} ${lastName} (${apelido || firstName})
*Tratamento:* ${tratamento}
*E-mail:* ${email}
*WhatsApp:* ${whatsapp}

⭐ *DADOS DO MAPA ASTRAL:*
• *Nascimento:* ${birthDateStr} às ${birthTimeStr} (${origemHorario})
• *Local:* ${city} - ${state.toUpperCase()}

📋 *RESPOSTAS DO QUIZ:*
${answersText}`;

    const targetPhone = (SITE_CONFIG.whatsappNumberRaw || '5511999999999').replace(/\D/g, '');
    window.open(`https://wa.me/${targetPhone}?text=${encodeURIComponent(msg)}`, 'casa6_whatsapp_web');
  };

  const handleOpenQuizDirectly = (tipo: BussolaLineType) => {
    setQuizTipo(tipo);
    setQuizModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!firstName || !lastName || !email || !whatsapp || !birthDay || !birthMonth || !birthYear || !birthHour || !birthMinute || !city || !state) {
      setErrorMessage('Por favor, preencha todos os campos obrigatórios do mapa natal para o cálculo astronômico personalizado.');
      return;
    }

    trackAnalyticsEvent('checkout_start', { service: 'bussulas-astrologicas', bussola: selectedBussola });
    setCheckoutOpen(true);
  };

  const handleEmailBlur = async () => {
    if (!email || !email.includes('@')) return;
    try {
      const existing = await lookupCRMContactByEmail(email);
      if (existing) {
        if (!firstName && existing.firstName) setFirstName(existing.firstName);
        if (!lastName && existing.lastName) setLastName(existing.lastName);
        if (!whatsapp && existing.whatsapp) setWhatsapp(existing.whatsapp);
      }
    } catch (e) {
      console.warn('[CRM Lookup]', e);
    }
  };

  // Resolução do Título da Bússola para o Checkout (sempre compra única)
  const getSelectedBussolaTitle = () => {
    if (selectedBussola === 'profissional') return 'Bússola Profissional (Dossiê 11 Págs + Onepage) - Compra Única';
    if (selectedBussola === 'amorosa') return 'Bússola Amorosa (Relatório 6 Págs) - Compra Única';
    if (selectedBussola === 'reconexao') return 'Bússola de Reconexão: Voltar para Si (Guia 10 Págs) - Compra Única';
    return 'Bússola Pessoal (Orientação Mensal) - Compra Única';
  };

  return (
    <div className="bg-[#FAF8F5] text-[#2B2566] min-h-screen py-10 sm:py-16 lg:py-20 px-4 sm:px-6 lg:px-8 font-sans overflow-hidden relative">
      
      {/* Elementos Cósmicos Decorativos Efémeros ao Fundo */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden select-none">
        <div className="absolute top-20 right-[-80px] w-96 h-96 rounded-full border border-[#F0B55E]/15 opacity-40 animate-celestial-orbit-slow" />
        <div className="absolute top-1/2 left-[-100px] w-[500px] h-[500px] rounded-full border border-[#8C987F]/10 opacity-50 animate-celestial-orbit-reverse" />
        <div className="absolute top-36 left-12 text-[#F0B55E]/40 text-xs animate-pulse">✦</div>
        <div className="absolute bottom-48 right-1/4 text-[#8C987F]/30 text-[10px]">★</div>
      </div>

      <div className="mx-auto max-w-5xl space-y-12 sm:space-y-16 lg:space-y-20 relative z-10">
        
        {/* =========================================================================
            1. BANNER HERO: BÚSSOLAS ASTROLÓGICAS (LOGO 3D & FRASE DE IMPACTO)
            ========================================================================= */}
        <RevealOnScroll delayMs={50}>
          <div className="max-w-4xl mx-auto text-center space-y-5">
            {/* Logo 3D Oficial da Bússola em Destaque */}
            <div className="flex justify-center pb-2">
              <img
                src="https://static.wixstatic.com/media/02c8e0_6cc3960cc29f4d3586c5ef79473245fd~mv2.png"
                alt="Bússolas Astrológicas — Casa 6"
                className="h-36 sm:h-48 md:h-56 lg:h-64 w-auto object-contain transition-transform duration-500 hover:scale-105 filter drop-shadow-[0_16px_36px_rgba(43,37,102,0.15)]"
                draggable={false}
              />
            </div>

            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F0B55E]/15 border border-[#F0B55E]/40 shadow-xs">
                <Compass className="h-3.5 w-3.5 text-[#B87314]" />
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-[#2B2566]">
                  Família de Bússolas Astrológicas
                </span>
              </div>

              <h1 className="font-heading text-4xl sm:text-5xl lg:text-6xl font-bold text-[#2B2566] tracking-tight">
                Bússolas Astrológicas
              </h1>

              {/* Linha-Ponto do Brand Guide */}
              <div className="flex items-center justify-center gap-3 py-1">
                <span className="w-12 h-px bg-[#2B2566]/20" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#F0B55E]" />
                <span className="w-20 h-px bg-[#2B2566]/20" />
              </div>

              {/* Frase Oficial de Impacto */}
              <p className="font-heading text-lg sm:text-xl md:text-2xl text-[#2B2566] font-semibold max-w-3xl mx-auto leading-snug">
                “O céu aponta caminhos. O autoconhecimento ajuda você a escolher a direção.”
              </p>

              {/* Conceito da Linha */}
              <p className="font-sans text-xs sm:text-sm md:text-[15px] text-[#423C7B] max-w-2xl mx-auto font-normal leading-relaxed pt-1">
                Materiais personalizados em PDF, desenvolvidos a partir do seu mapa natal para diferentes áreas da vida. Escolha a direção que deseja explorar para compreender comportamentos, reconhecer talentos e fazer escolhas conscientes.
              </p>

              <div className="pt-2">
                <span className="inline-block px-4 py-1.5 rounded-full bg-[#2B2566] text-[#F0B55E] text-xs font-bold uppercase tracking-wider shadow-sm">
                  Compra Única • R$ 47,00 cada Bússola (Sem Recorrência)
                </span>
              </div>
            </div>
          </div>
        </RevealOnScroll>

        {/* =========================================================================
            2. OS 3 PILARES DAS BÚSSOLAS ASTROLÓGICAS (ÍCONES 3D)
            ========================================================================= */}
        <RevealOnScroll delayMs={100}>
          <div className="space-y-6">
            <div className="text-center space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C987F] block">
                COMO FUNCIONA
              </span>
              <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#2B2566]">
                Astrologia Prática para a Vida Real
              </h2>
            </div>

            <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-4 -mx-4 px-4 scrollbar-none md:mx-0 md:px-0 md:pb-0 md:overflow-visible md:grid md:grid-cols-3 md:gap-5">
              {/* Pilar 1: 100% Personalizado no Mapa Natal */}
              <div className="w-[82vw] md:w-auto shrink-0 snap-center md:shrink bg-white/90 backdrop-blur-xs rounded-2xl border border-[#EADBCC]/60 p-6 shadow-[0_8px_24px_rgba(43,37,102,0.03)] hover:shadow-[0_12px_32px_rgba(43,37,102,0.06)] transition-all duration-300 space-y-3 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="w-12 h-12 flex items-center justify-start bg-transparent">
                    <img
                      src="https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@latest/assets/Compass/3D/compass_3d.png"
                      alt="100% Personalizado"
                      className="w-11 h-11 object-contain filter drop-shadow-[0_4px_10px_rgba(43,37,102,0.12)] transition-transform duration-300 hover:scale-115 select-none"
                      loading="lazy"
                      draggable={false}
                    />
                  </div>
                  <h3 className="font-heading text-lg font-bold text-[#2B2566]">
                    100% Personalizado
                  </h3>
                  <p className="text-xs text-[#534D6B] leading-relaxed">
                    Não é horóscopo genérico. É um estudo detalhado gerado a partir da sua data, hora exata e cidade de nascimento.
                  </p>
                </div>
              </div>

              {/* Pilar 2: Material em PDF no WhatsApp */}
              <div className="w-[82vw] md:w-auto shrink-0 snap-center md:shrink bg-white/90 backdrop-blur-xs rounded-2xl border border-[#EADBCC]/60 p-6 shadow-[0_8px_24px_rgba(43,37,102,0.03)] hover:shadow-[0_12px_32px_rgba(43,37,102,0.06)] transition-all duration-300 space-y-3 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="w-12 h-12 flex items-center justify-start bg-transparent">
                    <img
                      src="https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@latest/assets/Mobile%20phone/3D/mobile_phone_3d.png"
                      alt="No Seu WhatsApp"
                      className="w-11 h-11 object-contain filter drop-shadow-[0_4px_10px_rgba(43,37,102,0.12)] transition-transform duration-300 hover:scale-115 select-none"
                      loading="lazy"
                      draggable={false}
                    />
                  </div>
                  <h3 className="font-heading text-lg font-bold text-[#2B2566]">
                    No Seu WhatsApp
                  </h3>
                  <p className="text-xs text-[#534D6B] leading-relaxed">
                    Você recebe seu guia diagramado em PDF de alta qualidade diretamente pelo WhatsApp para consultar quando quiser.
                  </p>
                </div>
              </div>

              {/* Pilar 3: Área de Membros Vitalícia */}
              <div className="w-[82vw] md:w-auto shrink-0 snap-center md:shrink bg-white/90 backdrop-blur-xs rounded-2xl border border-[#EADBCC]/60 p-6 shadow-[0_8px_24px_rgba(43,37,102,0.03)] hover:shadow-[0_12px_32px_rgba(43,37,102,0.06)] transition-all duration-300 space-y-3 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="w-12 h-12 flex items-center justify-start bg-transparent">
                    <img
                      src="https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@latest/assets/Locked/3D/locked_3d.png"
                      alt="Área de Membros"
                      className="w-11 h-11 object-contain filter drop-shadow-[0_4px_10px_rgba(43,37,102,0.12)] transition-transform duration-300 hover:scale-115 select-none"
                      loading="lazy"
                      draggable={false}
                    />
                  </div>
                  <h3 className="font-heading text-lg font-bold text-[#2B2566]">
                    Área de Membros
                  </h3>
                  <p className="text-xs text-[#534D6B] leading-relaxed">
                    Acesso exclusivo à plataforma segura da Casa 6 com login por e-mail e CPF para consultar seu histórico completo.
                  </p>
                </div>
              </div>
            </div>

            {/* Indicador no mobile */}
            <div className="flex md:hidden items-center justify-center gap-1.5 text-[11px] font-semibold text-[#8C987F] -mt-2">
              <span>Deslize para ver todos os pilares</span>
              <ArrowRight className="h-3 w-3" />
            </div>
          </div>
        </RevealOnScroll>

        {/* =========================================================================
            3. A FAMÍLIA DE BÚSSOLAS ASTROLÓGICAS (APRESENTAÇÃO COMPLETA DOS PRODUTOS)
            ========================================================================= */}
        <RevealOnScroll delayMs={130}>
          <div className="space-y-8">
            <div className="text-center space-y-1.5">
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C987F] block">
                ESCOLHA SUA DIREÇÃO
              </span>
              <h2 className="font-heading text-2xl sm:text-3xl lg:text-4xl font-bold text-[#2B2566]">
                Conheça a Linha de Bússolas
              </h2>
              <p className="text-xs sm:text-sm text-[#423C7B] max-w-xl mx-auto">
                Cada Bússola aprofunda uma área essencial da sua vida com orientação prática, acolhedora e direta ao ponto.
              </p>
            </div>

            {/* Grade das 4 Bússolas (Carrossel Horizontal no Mobile e Grade 2x2 no Desktop) */}
            <div className="flex overflow-x-auto snap-x snap-mandatory gap-5 pb-4 -mx-4 px-4 scrollbar-none md:mx-0 md:px-0 md:pb-0 md:overflow-visible md:grid md:grid-cols-2 md:gap-6 items-stretch">
              {bussolasCatalog.map((bussola) => (
                <div
                  key={bussola.id}
                  className="w-[86vw] md:w-auto shrink-0 snap-center md:shrink bg-white/95 backdrop-blur-xs rounded-[28px] border border-[#EADBCC]/80 p-6 sm:p-7 shadow-[0_12px_32px_rgba(43,37,102,0.04)] hover:shadow-[0_18px_40px_rgba(43,37,102,0.08)] transition-all duration-300 flex flex-col justify-between space-y-5"
                >
                  <div className="space-y-4">
                    {/* Header do Card */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-[#F4EFE6] p-2 flex items-center justify-center border border-[#EADBCC]">
                        <img
                          src={bussola.iconEmoji}
                          alt={bussola.name}
                          className="w-8 h-8 object-contain filter drop-shadow-sm select-none"
                        />
                      </div>
                      <div className="text-right">
                        <span className="text-[9px] font-bold uppercase tracking-wider text-[#8C987F] block">
                          {bussola.tag}
                        </span>
                        <span className="font-bold text-base sm:text-lg text-[#2B2566]">
                          R$ {bussola.price.toFixed(2).replace('.', ',')}
                        </span>
                      </div>
                    </div>

                    {/* Título & Subtítulo */}
                    <div className="space-y-1.5">
                      <h3 className="font-heading text-xl font-bold text-[#2B2566]">
                        {bussola.name}
                      </h3>
                      <p className="text-xs font-semibold text-[#8C987F] leading-snug">
                        {bussola.subtitle}
                      </p>
                    </div>

                    {/* Pergunta Motivadora & Descrição */}
                    <p className="text-xs text-[#534D6B] italic leading-relaxed border-l-2 border-[#F0B55E] pl-3">
                      "{bussola.question}"
                    </p>

                    <p className="text-xs text-[#423C7B] leading-relaxed">
                      {bussola.description}
                    </p>

                    {/* O que você vai compreender */}
                    <div className="space-y-2 pt-2 border-t border-[#EADBCC]/40">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#2B2566] block">
                        Você vai compreender:
                      </span>
                      <ul className="space-y-1.5 text-xs text-[#534D6B]">
                        {bussola.learnings.slice(0, 4).map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="text-[#12BB40] font-bold shrink-0 text-xs">✓</span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Rodapé do Card com Botão de Ação */}
                  <div className="pt-4 border-t border-[#EADBCC]/50 space-y-2">
                    <button
                      type="button"
                      onClick={() => handleSelectBussolaAndScroll(bussola.id)}
                      className="w-full py-3 px-4 rounded-full bg-[#2B2566] hover:bg-[#1E1B4B] text-[#F0B55E] font-bold text-xs uppercase tracking-wider shadow-sm hover:shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
                    >
                      <span>CONTRATAR (R$ {bussola.price.toFixed(2).replace('.', ',')})</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenQuizDirectly(bussola.id)}
                      className="w-full py-2 px-4 rounded-full bg-[#F4EFE6] hover:bg-[#EADBCC]/70 text-[#2B2566] font-semibold text-[11px] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <FileText className="h-3.5 w-3.5 text-[#B87314]" />
                      <span>Já assinei · Responder Quiz de Briefing</span>
                    </button>
                    <span className="text-[10px] text-center text-[#8C987F] block">
                      Entrega em PDF Personalizado + WhatsApp + Área de Membros
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Bússola Materna (Em Construção) */}
            <div className="bg-gradient-to-r from-[#FAF8F5] via-white to-[#FAF8F5] rounded-3xl border border-dashed border-[#EADBCC] p-6 sm:p-8 text-center space-y-3 shadow-xs">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E6E3F1] text-[#2B2566] text-[10px] font-bold uppercase tracking-wider">
                <Sparkles className="h-3 w-3 text-[#B87314]" />
                <span>Em Construção • Breve Lançamento</span>
              </div>
              <h3 className="font-heading text-xl sm:text-2xl font-bold text-[#2B2566]">
                Bússola Materna
              </h3>
              <p className="text-xs sm:text-sm text-[#534D6B] max-w-xl mx-auto leading-relaxed">
                Uma nova bússola está sendo desenvolvida com muito carinho para explorar os desafios, as emoções, os vínculos e as transformações da maternidade através da astrologia.
              </p>
            </div>
          </div>
        </RevealOnScroll>

        {/* =========================================================================
            4. BOX SOBRE BIANCA TOFOLI (FOTO OFICIAL & APRESENTAÇÃO ACOLHEDORA)
            ========================================================================= */}
        <RevealOnScroll delayMs={150}>
          <div className="bg-white/95 backdrop-blur-xs rounded-[28px] sm:rounded-3xl border border-[#EADBCC]/70 p-6 sm:p-8 shadow-[0_12px_32px_rgba(43,37,102,0.03)]">
            <div className="flex flex-col sm:flex-row items-center gap-6 sm:gap-8 text-center sm:text-left">
              
              <div className="relative shrink-0">
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-2 border-[#F0B55E] p-1 shadow-md bg-white ring-1 ring-[#F0B55E]/25">
                  <img
                    src="https://static.wixstatic.com/media/02c8e0_eebda8070c014b7e9e29291edb53c2c7~mv2.jpg"
                    alt="Bianca Tofoli — Fundadora da Casa 6"
                    className="w-full h-full object-cover rounded-full"
                    style={{ objectPosition: '50% 15%' }}
                  />
                </div>
                <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#25D366] text-white flex items-center justify-center shadow-xs">
                  <Check className="h-3.5 w-3.5 stroke-[3]" />
                </div>
              </div>

              <div className="space-y-1.5 flex-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#8C987F] block">
                  ANÁLISE RIGOROSA & CUIDADO HUMANO
                </span>
                <h3 className="font-heading text-xl sm:text-2xl font-bold text-[#2B2566]">
                  Bianca Tofoli
                </h3>
                <p className="text-xs sm:text-sm text-[#423C7B] leading-relaxed">
                  Enfermeira formada pela UNESP e astróloga com foco em autoconhecimento e vida real. Cada Bússola Astrológica é calculada com rigor astronômico e sensibilidade humana para orientar suas decisões com clareza, propósito e equilíbrio.
                </p>
              </div>

            </div>
          </div>
        </RevealOnScroll>

        {/* =========================================================================
            5. SEÇÃO DE CONTRATAÇÃO & FORMULÁRIO (TODAS R$ 47,00 CADA)
            ========================================================================= */}
        <RevealOnScroll delayMs={170}>
          <div id="secao-contratacao-bussola" className="space-y-6">
            
            {/* Banner de Preço Único R$ 47,00 */}
            <div className="bg-gradient-to-r from-[#2B2566] via-[#382D78] to-[#2B2566] text-white rounded-3xl p-6 sm:p-8 text-center space-y-2 shadow-xl border border-[#F0B55E]/30 relative overflow-hidden">
              <div className="absolute top-0 right-1/4 w-60 h-60 bg-[#F0B55E]/10 rounded-full blur-2xl pointer-events-none" />

              <span className="text-[11px] font-bold uppercase tracking-widest text-[#F0B55E] block">
                COMPRA ÚNICA • SEM ASSINATURA RECORRENTE
              </span>

              <h2 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#F0B55E] tracking-tight">
                R$ 47,00 cada Bússola
              </h2>

              <p className="text-xs sm:text-sm text-[#DAD2C4] max-w-xl mx-auto font-normal">
                Pagamento avulso sem renovação automática. Selecione abaixo a Bússola desejada, preencha seus dados de nascimento e receba seu estudo astrológico completo em PDF.
              </p>
            </div>

            <div className="bg-white/95 backdrop-blur-xs rounded-[28px] sm:rounded-3xl border border-[#EADBCC]/70 p-6 sm:p-10 shadow-[0_16px_40px_rgba(43,37,102,0.04)] space-y-6">
              
              {/* Seletor das 4 Bússolas Interativo — Ordem fixa: Pessoal → Amorosa → Reconexão → Profissional (cada uma com cor própria) */}
              {(() => {
                const bussolaCards: Array<{
                  id: BussolaLineType;
                  badge: string;
                  title: string;
                  desc: string;
                  icon: React.ReactNode;
                  iconWrap: string;
                  activeCard: string;
                  idleCard: string;
                  badgeClass: string;
                  barClass: string;
                  optionActive: string;
                  questionBorder: string;
                }> = [
                  {
                    id: 'pessoal',
                    badge: 'Mensal',
                    title: 'Bússola Pessoal',
                    desc: 'Trânsitos e orientações do seu mês.',
                    icon: <Compass className="h-4 w-4" />,
                    iconWrap: 'bg-[#F5E7C8] text-[#8E6420]',
                    activeCard: 'border-[#DFC086] bg-[#FBF6EC] shadow-xs ring-2 ring-[#E8CE9B]/70',
                    idleCard: 'border-[#EFE2C8] bg-white hover:border-[#DFC086]',
                    badgeClass: 'bg-[#F5E7C8] text-[#8E6420]',
                    barClass: 'bg-[#D6A85B]',
                    optionActive: 'bg-[#C99B4E] text-white border-[#C99B4E] font-semibold',
                    questionBorder: 'border-[#E7CFA2] bg-[#FDF9F1]'
                  },
                  {
                    id: 'amorosa',
                    badge: 'Amor',
                    title: 'Bússola Amorosa',
                    desc: '6 págs · Vênus, Casa 7, Lua e afeto.',
                    icon: <Heart className="h-4 w-4" />,
                    iconWrap: 'bg-[#F4E1E5] text-[#8E4E5C]',
                    activeCard: 'border-[#D9A9B3] bg-[#FBF3F5] shadow-xs ring-2 ring-[#E6C2C9]/70',
                    idleCard: 'border-[#EED9DE] bg-white hover:border-[#D9A9B3]',
                    badgeClass: 'bg-[#F4E1E5] text-[#8E4E5C]',
                    barClass: 'bg-[#C68D99]',
                    optionActive: 'bg-[#B67A87] text-white border-[#B67A87] font-semibold',
                    questionBorder: 'border-[#E3C1C8] bg-[#FDF7F8]'
                  },
                  {
                    id: 'reconexao',
                    badge: 'Reconexão',
                    title: 'Bússola de Reconexão',
                    desc: 'Voltar para Si · 10 págs + Plano 7 Dias.',
                    icon: <Leaf className="h-4 w-4" />,
                    iconWrap: 'bg-[#E5ECE0] text-[#516046]',
                    activeCard: 'border-[#A6B39B] bg-[#F4F7F1] shadow-xs ring-2 ring-[#C5CFBC]/70',
                    idleCard: 'border-[#DCE4D5] bg-white hover:border-[#A6B39B]',
                    badgeClass: 'bg-[#E5ECE0] text-[#516046]',
                    barClass: 'bg-[#8C987F]',
                    optionActive: 'bg-[#7A886D] text-white border-[#7A886D] font-semibold',
                    questionBorder: 'border-[#C5CFBC] bg-[#F8FAF6]'
                  },
                  {
                    id: 'profissional',
                    badge: 'Carreira',
                    title: 'Bússola Profissional',
                    desc: 'Dossiê 11 págs + Plano em 5 Passos.',
                    icon: <Briefcase className="h-4 w-4" />,
                    iconWrap: 'bg-[#E6E3F1] text-[#3F3772]',
                    activeCard: 'border-[#B2AAD4] bg-[#F4F2FA] shadow-xs ring-2 ring-[#CCC6E5]/70',
                    idleCard: 'border-[#DFDCF0] bg-white hover:border-[#B2AAD4]',
                    badgeClass: 'bg-[#E6E3F1] text-[#3F3772]',
                    barClass: 'bg-[#7D73AE]',
                    optionActive: 'bg-[#6A609B] text-white border-[#6A609B] font-semibold',
                    questionBorder: 'border-[#CBC5E3] bg-[#F8F7FC]'
                  }
                ];

                const activeTheme = bussolaCards.find((b) => b.id === selectedBussola) || bussolaCards[0];
                const safeQIdx = Math.min(quizQuestionIdx, Math.max(0, activeQuizQuestions.length - 1));
                const currentQ = activeQuizQuestions[safeQIdx];
                const progressPct = activeQuizQuestions.length
                  ? Math.round(((safeQIdx + 1) / activeQuizQuestions.length) * 100)
                  : 100;

                const isCurrentQAnswered = (qItem: typeof currentQ, answersMap = quizAnswers) => {
                  if (!qItem || !qItem.required) return true;
                  const v = answersMap[qItem.id];
                  if (Array.isArray(v)) return v.length > 0;
                  return Boolean(String(v || '').trim());
                };

                const handleNextQuestion = (answersOverride?: Record<string, string | string[]>) => {
                  const mapToUse = answersOverride || quizAnswers;
                  if (!isCurrentQAnswered(currentQ, mapToUse)) {
                    setErrorMessage(`Responda esta pergunta para avançar: "${currentQ.label}"`);
                    return;
                  }
                  setErrorMessage('');
                  if (safeQIdx < activeQuizQuestions.length - 1) {
                    setQuizQuestionIdx(safeQIdx + 1);
                  } else {
                    setWizardStep('dados_mapa');
                  }
                };

                return (
                  <>
                    <div className="space-y-2.5">
                      <label className="text-xs font-bold text-[#2B2566] uppercase tracking-wider block">
                        1. Escolha a Bússola que deseja receber: *
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {bussolaCards.map((card) => (
                          <button
                            key={card.id}
                            type="button"
                            onClick={() => {
                              setSelectedBussola(card.id);
                              setQuizQuestionIdx(0);
                              setWizardStep('quiz');
                              setErrorMessage('');
                            }}
                            className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                              selectedBussola === card.id ? card.activeCard : card.idleCard
                            }`}
                          >
                            <div className="flex items-center justify-between w-full gap-2">
                              <div className="flex items-center gap-1.5">
                                <span className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${card.iconWrap}`}>
                                  {card.icon}
                                </span>
                                <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full ${card.badgeClass}`}>
                                  {card.badge}
                                </span>
                              </div>
                              <span className="font-bold text-xs text-[#2B2566]">R$ 47,00</span>
                            </div>
                            <div className="space-y-0.5">
                              <h4 className="font-heading font-bold text-sm text-[#2B2566]">{card.title}</h4>
                              <p className="text-[11px] text-[#534D6B]">{card.desc}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Stepper Visual do Fluxo: 1. Quiz → 2. Dados do Mapa → 3. Pagamento → 4. WhatsApp & E-mail */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pb-3 border-b border-[#EADBCC]/60 text-[11px] font-bold">
                      {[
                        { id: 'quiz', num: '1', label: 'Quiz da Bússola' },
                        { id: 'dados_mapa', num: '2', label: 'Dados do Mapa' },
                        { id: 'pagamento', num: '3', label: 'Pagamento' },
                        { id: 'concluido', num: '4', label: 'WhatsApp & E-mail' }
                      ].map((s) => {
                        const isCurrent =
                          (s.id === 'quiz' && wizardStep === 'quiz') ||
                          (s.id === 'dados_mapa' && wizardStep === 'dados_mapa' && !checkoutOpen) ||
                          (s.id === 'pagamento' && checkoutOpen) ||
                          (s.id === 'concluido' && wizardStep === 'concluido');
                        const isDone =
                          (s.id === 'quiz' && (wizardStep === 'dados_mapa' || wizardStep === 'concluido')) ||
                          (s.id === 'dados_mapa' && (checkoutOpen || wizardStep === 'concluido')) ||
                          (s.id === 'pagamento' && wizardStep === 'concluido');
                        return (
                          <div
                            key={s.id}
                            className={`px-3 py-2 rounded-xl border flex items-center gap-2 ${
                              isCurrent
                                ? 'bg-[#2B2566] text-[#F0B55E] border-[#2B2566]'
                                : isDone
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-[#FAF8F5] text-[#8C87A3] border-[#EADBCC]'
                            }`}
                          >
                            <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-[10px] font-black shrink-0">
                              {isDone ? '✓' : s.num}
                            </span>
                            <span className="truncate">{s.label}</span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Mensagem de Erro de Validação */}
                    {errorMessage && (
                      <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                        {errorMessage}
                      </div>
                    )}

                    {/* ETAPA 1: QUIZ EM ETAPAS DINÂMICAS (1 PERGUNTA POR VEZ) */}
                    {wizardStep === 'quiz' && currentQ && (
                      <div className="space-y-4">
                        {/* Cabeçalho de Progresso do Quiz */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-[#2B2566]">
                              {BUSSOLA_GUIDELINES[selectedBussola].nomeOficial} &bull; Pergunta {safeQIdx + 1} de {activeQuizQuestions.length}
                            </span>
                            <span className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full ${activeTheme.badgeClass}`}>
                              {progressPct}%
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-[#EFE9DF] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${activeTheme.barClass}`}
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        </div>

                        {/* Cartão da Pergunta Atual */}
                        {(() => {
                          const q = currentQ;
                          const val = quizAnswers[q.id];
                          const multi = Array.isArray(val) ? val : [];
                          return (
                            <div
                              key={q.id}
                              className={`p-5 sm:p-6 rounded-2xl border-2 space-y-3.5 transition-all animate-fadeIn ${activeTheme.questionBorder}`}
                            >
                              <div className="space-y-1">
                                <label className="text-sm sm:text-base font-heading font-bold text-[#2B2566] block leading-snug">
                                  {q.label} {q.required && <span className="text-rose-600">*</span>}
                                </label>
                                {q.helper && <span className="text-xs text-[#68638C] block">{q.helper}</span>}
                              </div>

                              {q.type === 'text' && (
                                <input
                                  type="text"
                                  value={typeof val === 'string' ? val : ''}
                                  onChange={(e) => setQuizAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                                  placeholder={q.placeholder}
                                  className="w-full px-4 py-3 rounded-xl border border-[#DAD2C4] bg-white text-sm text-[#2B2566] focus:outline-none focus:border-[#2B2566]"
                                />
                              )}

                              {q.type === 'textarea' && (
                                <textarea
                                  rows={3}
                                  value={typeof val === 'string' ? val : ''}
                                  onChange={(e) => setQuizAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                                  placeholder={q.placeholder}
                                  className="w-full px-4 py-3 rounded-xl border border-[#DAD2C4] bg-white text-sm text-[#2B2566] focus:outline-none focus:border-[#2B2566]"
                                />
                              )}

                              {q.type === 'single' && q.options && (
                                <div className="space-y-2">
                                  {q.options.map((opt) => (
                                    <button
                                      key={opt.value}
                                      type="button"
                                      onClick={() => {
                                        const nextMap = { ...quizAnswers, [q.id]: opt.value };
                                        setQuizAnswers(nextMap);
                                        setTimeout(() => handleNextQuestion(nextMap), 220);
                                      }}
                                      className={`w-full text-left px-4 py-3 rounded-xl border text-xs sm:text-sm cursor-pointer transition-all ${
                                        val === opt.value
                                          ? activeTheme.optionActive
                                          : 'bg-white text-[#423C7B] border-[#EADBCC] hover:border-[#2B2566]'
                                      }`}
                                    >
                                      {opt.label}
                                    </button>
                                  ))}
                                </div>
                              )}

                              {q.type === 'multi' && q.options && (
                                <div className="space-y-2">
                                  {q.options.map((opt) => {
                                    const sel = multi.includes(opt.value);
                                    const dis = !sel && Boolean(q.maxSelections && multi.length >= q.maxSelections);
                                    return (
                                      <button
                                        key={opt.value}
                                        type="button"
                                        disabled={dis}
                                        onClick={() => toggleQuizMulti(q.id, opt.value, q.maxSelections)}
                                        className={`w-full text-left px-4 py-3 rounded-xl border text-xs sm:text-sm cursor-pointer transition-all disabled:opacity-45 ${
                                          sel
                                            ? activeTheme.optionActive
                                            : 'bg-white text-[#423C7B] border-[#EADBCC] hover:border-[#2B2566]'
                                        }`}
                                      >
                                        {sel ? '✓ ' : ''}{opt.label}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        {/* Navegação entre Perguntas */}
                        <div className="flex items-center justify-between gap-3 pt-1">
                          <button
                            type="button"
                            disabled={safeQIdx === 0}
                            onClick={() => {
                              setErrorMessage('');
                              setQuizQuestionIdx((i) => Math.max(0, i - 1));
                            }}
                            className="px-5 py-3 rounded-full border border-[#D5CEBF] bg-white hover:bg-[#FAF8F5] text-xs font-bold text-[#2B2566] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                          >
                            ← Anterior
                          </button>

                          <button
                            type="button"
                            onClick={() => handleNextQuestion()}
                            className="flex-1 sm:flex-none px-7 py-3.5 rounded-full bg-[#2B2566] hover:bg-[#1E1B4B] text-[#F0B55E] font-extrabold text-xs sm:text-sm uppercase tracking-wider shadow-md flex items-center justify-center gap-2 cursor-pointer transition-all"
                          >
                            <span>
                              {safeQIdx < activeQuizQuestions.length - 1
                                ? 'Próxima Pergunta'
                                : 'Continuar para Dados do Mapa'}
                            </span>
                            <ArrowRight className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}

              {/* ETAPA 2: DADOS DE CONTATO & MAPA ASTRAL → PAGAMENTO */}
              {wizardStep === 'dados_mapa' && (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#2B2566] uppercase tracking-wider">
                    2. Seus Dados de Contato e Nascimento para o Mapa Astral:
                  </span>
                  <button
                    type="button"
                    onClick={() => setWizardStep('quiz')}
                    className="text-xs font-bold text-[#B87314] underline cursor-pointer"
                  >
                    ← Editar Quiz
                  </button>
                </div>
                <div className="space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#2B2566]">Nome *</label>
                      <input
                        type="text"
                        required
                        placeholder="Seu primeiro nome"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-[#DAD2C4] bg-[#FAF8F5] text-xs text-[#2B2566] focus:outline-none focus:border-[#F0B55E] focus:bg-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#2B2566]">Sobrenome *</label>
                      <input
                        type="text"
                        required
                        placeholder="Seu sobrenome"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-[#DAD2C4] bg-[#FAF8F5] text-xs text-[#2B2566] focus:outline-none focus:border-[#F0B55E] focus:bg-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#2B2566]">E-mail *</label>
                      <input
                        type="email"
                        required
                        placeholder="seuemail@exemplo.com"
                        value={email}
                        onBlur={handleEmailBlur}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-[#DAD2C4] bg-[#FAF8F5] text-xs text-[#2B2566] focus:outline-none focus:border-[#F0B55E] focus:bg-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#2B2566]">WhatsApp (com DDD) *</label>
                      <input
                        type="tel"
                        required
                        placeholder="(11) 99999-9999"
                        value={whatsapp}
                        onChange={(e) => setWhatsapp(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-[#DAD2C4] bg-[#FAF8F5] text-xs text-[#2B2566] focus:outline-none focus:border-[#F0B55E] focus:bg-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Dados de Nascimento Obrigatórios para o Mapa Astral */}
                <div className="pt-2 border-t border-[#EADBCC]/50 space-y-3">
                  <div className="space-y-0.5">
                    <span className="text-[11px] font-bold text-[#2B2566] uppercase tracking-wider block">
                      3. Dados de Nascimento (Obrigatórios para o Cálculo do Mapa Natal) *
                    </span>
                    <p className="text-[11px] text-[#534D6B]">
                      A análise precisa da hora e minuto exatos para calcular o Ascendente, as Casas e os Trânsitos individuais.
                    </p>
                  </div>

                  <AstralBirthFields
                    birthDay={birthDay}
                    birthMonth={birthMonth}
                    birthYear={birthYear}
                    birthHour={birthHour}
                    birthMinute={birthMinute}
                    birthState={state}
                    birthCity={city}
                    required
                    compact
                    onChange={(patch) => {
                      if (patch.birthDay !== undefined) setBirthDay(patch.birthDay);
                      if (patch.birthMonth !== undefined) setBirthMonth(patch.birthMonth);
                      if (patch.birthYear !== undefined) setBirthYear(patch.birthYear);
                      if (patch.birthHour !== undefined) setBirthHour(patch.birthHour);
                      if (patch.birthMinute !== undefined) setBirthMinute(patch.birthMinute);
                      if (patch.birthState !== undefined) setState(patch.birthState);
                      if (patch.birthCity !== undefined) setCity(patch.birthCity);
                    }}
                  />
                </div>

                <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#F4EFE6] border border-[#EADBCC] text-xs text-[#423C7B] cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    checked={consentimentoLGPD}
                    onChange={(e) => setConsentimentoLGPD(e.target.checked)}
                    className="mt-0.5 accent-[#2B2566]"
                  />
                  <span>
                    Autorizo a casa6 a usar meus dados de nascimento e respostas do quiz exclusivamente para preparar a minha Bússola personalizada.
                  </span>
                </label>

                <div className="pt-2 space-y-3">
                  <button
                    type="submit"
                    className="w-full py-4 px-6 rounded-full bg-[#2B2566] hover:bg-[#1E1B4B] text-[#F0B55E] font-extrabold text-sm uppercase tracking-wider shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
                  >
                    <Sparkles className="h-5 w-5 text-[#F0B55E]" />
                    <span>
                      IR PARA PAGAMENTO · {BUSSOLA_GUIDELINES[selectedBussola].nomeOficial.toUpperCase()} (R$ 47,00)
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#F0B55E]" />
                  </button>

                  <div className="flex items-center justify-center gap-2 text-xs text-[#8C987F]">
                    <ShieldCheck className="h-4 w-4 text-[#25D366]" />
                    <span>Pagamento Seguro. Cartão de Crédito ou Pix.</span>
                  </div>
                </div>

              </form>
              )}

              {/* ETAPA 4 (ÚLTIMA TELA): ENVIO DE TODAS AS INFORMAÇÕES POR WHATSAPP + E-MAIL AUTOMÁTICO */}
              {wizardStep === 'concluido' && (
                <div className="py-6 text-center space-y-5">
                  <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center">
                    <CheckCircle2 className="h-9 w-9" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-heading text-2xl font-bold text-[#2B2566]">
                      Pedido Confirmado, {apelido || firstName}!
                    </h3>
                    <p className="text-xs sm:text-sm text-[#423C7B] max-w-lg mx-auto leading-relaxed">
                      Seu pagamento foi aprovado, suas respostas do Quiz e dados do Mapa Astral foram salvos no seu cadastro{emailAutoSent ? ` e enviamos um e-mail automático de confirmação para ${email}` : ''}.
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#EADBCC] max-w-md mx-auto text-left text-xs space-y-1.5 text-[#423C7B]">
                    <div><strong>Bússola:</strong> {BUSSOLA_GUIDELINES[selectedBussola].nomeOficial}</div>
                    {lastOrderId && <div><strong>Pedido:</strong> {lastOrderId}</div>}
                    <div><strong>Nascimento:</strong> {birthDay}/{birthMonth}/{birthYear} às {birthHour}:{birthMinute} ({city} - {state.toUpperCase()})</div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSendAllToWhatsApp}
                    className="w-full max-w-md mx-auto py-4 px-6 rounded-full bg-[#25D366] hover:bg-[#1ebe5d] text-white font-extrabold text-sm uppercase tracking-wider shadow-lg flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Smartphone className="h-5 w-5" />
                    <span>Enviar Todas as Informações pelo WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setWizardStep('quiz');
                      setQuizAnswers({});
                    }}
                    className="text-xs font-bold text-[#68638C] hover:text-[#2B2566] underline cursor-pointer block mx-auto"
                  >
                    Contratar outra Bússola
                  </button>
                </div>
              )}
            </div>

          </div>
        </RevealOnScroll>

        {/* =========================================================================
            6. PERGUNTAS FREQUENTES (FAQ DAS BÚSSOLAS ASTROLÓGICAS)
            ========================================================================= */}
        <RevealOnScroll delayMs={190}>
          <div className="space-y-6">
            <div className="text-center space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C987F] block">
                TIRE SUAS DÚVIDAS
              </span>
              <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#2B2566]">
                Perguntas Frequentes sobre as Bússolas
              </h2>
            </div>

            <div className="space-y-3">
              {faqs.map((faq, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div
                    key={idx}
                    className="rounded-2xl bg-white/95 backdrop-blur-xs border border-[#EADBCC]/70 overflow-hidden shadow-xs transition-all"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="w-full p-5 text-left flex items-center justify-between gap-4 font-sans font-bold text-xs sm:text-sm text-[#2B2566] hover:text-[#F0B55E] transition-colors cursor-pointer"
                    >
                      <span>{faq.q}</span>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 text-[#F0B55E] shrink-0" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-[#8C987F] shrink-0" />
                      )}
                    </button>

                    {isOpen && (
                      <div className="px-5 pb-5 pt-1 text-xs sm:text-sm text-[#423C7B] leading-relaxed border-t border-[#EADBCC]/40 font-normal">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </RevealOnScroll>

      </div>

      {/* Modal Oficial de Checkout Mercado Pago */}
      <MercadoPagoCheckoutModal
        isOpen={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        serviceType="bussula"
        itemTitle={getSelectedBussolaTitle()}
        amount={47.0}
        customerData={{
          firstName,
          lastName,
          email,
          whatsapp,
          birthData: {
            birthDay,
            birthMonth,
            birthYear,
            birthHour,
            birthMinute,
            city,
            state
          }
        }}
        onSuccess={async (orderId) => {
          trackAnalyticsEvent('checkout_complete', { service: 'bussula', bussola: selectedBussola, orderId });
          setLastOrderId(orderId);
          setCheckoutOpen(false);

          // Salva o Quiz + Dados do Mapa no CRM automaticamente
          const submission: BussolaBriefingSubmission = {
            tipo: selectedBussola,
            submittedAt: new Date().toISOString(),
            orderId,
            id1NomeCapa: `${firstName} ${lastName}`.trim(),
            id2Apelido: apelido.trim() || firstName.trim(),
            id3Tratamento: tratamento,
            id4DataNascimento: `${birthDay.padStart(2, '0')}/${birthMonth.padStart(2, '0')}/${birthYear}`,
            id5HorarioNascimento:
              origemHorario === 'nao_sei' ? 'não sei' : `${birthHour.padStart(2, '0')}:${birthMinute.padStart(2, '0')}`,
            id6OrigemHorario: origemHorario,
            id7LocalNascimento: `${city} - ${state.toUpperCase()}`,
            answers: quizAnswers,
            consentimentoLGPD: true
          };

          try {
            await saveBussolaBriefingToCRM({
              email,
              fullName: `${firstName} ${lastName}`.trim(),
              whatsapp,
              submission
            });
          } catch (err) {
            console.warn('[BussulaView] Erro ao salvar quiz no CRM:', err);
          }

          // Dispara e-mail automático de confirmação para a cliente
          try {
            const emailSettings = await getEmailAutomationSettings();
            await enqueueAndDispatchEmails(
              [
                {
                  templateId: 'entrega_bussola',
                  to: email.trim().toLowerCase(),
                  recipientName: `${firstName} ${lastName}`.trim(),
                  cc: emailSettings.copyToBianca ? emailSettings.biancaNotificationEmail : undefined,
                  variables: {
                    nome: apelido.trim() || firstName.trim(),
                    servico: BUSSOLA_GUIDELINES[selectedBussola].nomeOficial,
                    valor: 'R$ 47,00',
                    link: 'https://casa6.com.br/membros'
                  }
                }
              ],
              { settingsOverride: emailSettings }
            );
            setEmailAutoSent(true);
          } catch {
            setEmailAutoSent(false);
          }

          setWizardStep('concluido');
        }}
      />

      {/* Quiz Pós-Assinatura da Bússola (salva automaticamente no cadastro do CRM) */}
      <BussolaBriefingQuizModal
        isOpen={quizModalOpen}
        onClose={() => setQuizModalOpen(false)}
        tipo={quizTipo}
        orderId={lastOrderId}
        initialCustomer={{
          fullName: `${firstName} ${lastName}`.trim(),
          apelido: firstName.trim(),
          email,
          whatsapp,
          dataNascimento:
            birthDay && birthMonth && birthYear
              ? `${birthDay.padStart(2, '0')}/${birthMonth.padStart(2, '0')}/${birthYear}`
              : '',
          horarioNascimento:
            birthHour && birthMinute
              ? `${birthHour.padStart(2, '0')}:${birthMinute.padStart(2, '0')}`
              : '',
          localNascimento: city && state ? `${city} - ${state.toUpperCase()}` : city
        }}
      />

    </div>
  );
};
