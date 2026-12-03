/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Visão Pública: /palestras (Palestras, Vivências & Workshops Corporativos)
 *
 * Estrutura Comercial & Editorial B2B:
 * 1. Banner Hero: Desenvolvimento Humano nas Empresas & Conformidade NR-1 + Logos de Clientes
 * 2. Principais Palestras e Eventos Realizados (Mosaico Fotográfico Orgânico + Lightbox)
 * 3. Palestras & Workshops Pré-Moldados (3 formatos principais) + Temas Personalizáveis
 * 4. Dados Técnicos & Impacto Mensurável (KPIs Yale, Deloitte, APA, TalentSmart, Gallup, McKinsey),
 *    NR-1, Quando Oferecer e Pilares do Estilo Bianca Tofoli
 * 5. Apresentação Resumida de Bianca Tofoli
 * 6. Formulário de Contratação Corporativa (CRM + WhatsApp)
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  Clock,
  Sparkles,
  ArrowRight,
  Users,
  Building2,
  MessageCircle,
  Briefcase,
  Heart,
  Brain,
  Star,
  Laptop,
  SlidersHorizontal,
  CalendarCheck,
  X,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Award,
  Compass
} from 'lucide-react';
import { submitLeadBooking } from '../../services/leads';
import { BRAND_ASSETS, SITE_CONFIG } from '../../config/site';
import {
  DEFAULT_PALESTRAS_CMS,
  getPalestrasCMS,
  PalestraEventCaseCMS
} from '../../services/siteServicesCMS';

interface PalestrasViewProps {
  onOpenBooking: (serviceId?: string) => void;
}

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
      { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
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
      className={`transition-all duration-900 ease-out transform ${
        isVisible
          ? 'opacity-100 translate-y-0 scale-100'
          : 'opacity-0 translate-y-8 scale-[0.99]'
      } ${className}`}
    >
      {children}
    </div>
  );
};

// Logos de Marcas Parceiras e Empresas Atendidas
const CLIENT_LOGOS = [
  { name: 'SulAmérica Saúde', url: 'https://static.wixstatic.com/media/02c8e0_9faeeab290534345a6aaa65fddb10d0f~mv2.png' },
  { name: 'Grupo Fleury', url: 'https://static.wixstatic.com/media/02c8e0_aaf906445da54658b1fa405f95a96e77~mv2.png' },
  { name: 'a+ Medicina Diagnóstica', url: 'https://static.wixstatic.com/media/02c8e0_368973d7ca9543d88d89379497662314~mv2.png' },
  { name: 'Hermes Pardini', url: 'https://static.wixstatic.com/media/02c8e0_0b8081b7c7c14335b43abbc6a3653930~mv2.png' },
  { name: 'Florescer', url: 'https://static.wixstatic.com/media/02c8e0_8af738fb419e424887681c32ca6a68a4~mv2.png' },
  { name: 'Cravo', url: 'https://static.wixstatic.com/media/02c8e0_deeebd7d569e49648f10569a657b530c~mv2.png' },
  { name: 'Clínica Nossa Senhora das Graças', url: 'https://static.wixstatic.com/media/02c8e0_79bd2eb0deaf49888df17c53599c26a6~mv2.png' }
];

// Principais Palestras e Eventos Recentes (Galeria Uniforme de Fotos Reais)
interface EventMosaicCase {
  id: string;
  category: string;
  title: string;
  iconType: 'public' | 'corporate' | 'experience';
  photos: string[];
}

const RECENT_EVENT_MOSAICS: EventMosaicCase[] = [
  {
    id: 'prefeitura-virginia-mg',
    category: 'PALESTRA • SETOR PÚBLICO',
    title: 'Prefeitura Virgínia, MG',
    iconType: 'public',
    photos: [
      'https://static.wixstatic.com/media/02c8e0_1f01cdecf2da4d7eac053556570eb16b~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_8fb7a13b82824283b77bec7af959f02a~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_1aee80e963844afa87ebbf79c2429e2f~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_764fa1e63260474890cb4e6f0edb7fe8~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_6ff99201c5af46dab5d4e38359271ac8~mv2.jpg'
    ]
  },
  {
    id: 'laboratorio-hermes-pardini',
    category: 'PALESTRA CORPORATIVA',
    title: 'Laboratório Hermes Pardini',
    iconType: 'corporate',
    photos: [
      'https://static.wixstatic.com/media/02c8e0_33a7ffae8b2146bb8010f3736842a672~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_d3159e855e264a4890772b9990ce45cd~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_339ccf3bee154838af5f6ef818a3b4bd~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_826ba73e4bd641a0869c3967a12b5f55~mv2.jpg'
    ]
  },
  {
    id: 'laboratorio-amais',
    category: 'PALESTRA CORPORATIVA',
    title: 'Laboratório a+',
    iconType: 'corporate',
    photos: [
      'https://static.wixstatic.com/media/02c8e0_586eec23db054c2aab85ed1059da028d~mv2.jpeg',
      'https://static.wixstatic.com/media/02c8e0_e5140550d36a4c47a8ffe70a9bf877d0~mv2.jpeg',
      'https://static.wixstatic.com/media/02c8e0_18ebe8ad437f4e68ae449cddb1d99729~mv2.jpeg',
      'https://static.wixstatic.com/media/02c8e0_a3244a40903b434199b974d66c95e56c~mv2.jpeg'
    ]
  },
  {
    id: 'vivencia-personalizada',
    category: 'EVENTO SOB MEDIDA',
    title: 'Vivência Personalizada',
    iconType: 'experience',
    photos: [
      'https://static.wixstatic.com/media/02c8e0_52b04367cbc24a7395a276e2a45765d4~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_0d06d38508b84be984180bb28bca7e6~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_e08601306b76494286c59895a002e9da~mv2.jpg'
    ]
  }
];

// 3 Palestras e Workshops Pré-Moldados (Versão Resumida e Direta)
const READY_FORMATS = [
  {
    id: 'waap',
    badge: 'WORKSHOP IMERSIVO',
    title: 'WAAP: Workshop Astrológico de Autoconhecimento Profissional',
    iconUrl: 'https://static.wixstatic.com/media/02c8e0_427896bbb9fc41d19b341c27b8911c11~mv2.png',
    duration: '06 Horas',
    summary:
      'Imersão completa no autoconhecimento aplicado ao ambiente profissional, explorando o perfil de cada colaborador para potencializar talentos, comunicação e sinergia de equipe.',
    highlights: [
      'Compreensão de talentos inatos e desafios individuais',
      'Uso prático dos pontos fortes para elevar a performance',
      'Identificação e equilíbrio de padrões comportamentais',
      'Dinâmicas interativas que fortalecem a conexão do time'
    ],
    formTheme: 'WAAP: Workshop Astrológico de Autoconhecimento Profissional'
  },
  {
    id: 'respirar-acalma',
    badge: 'PALESTRA & PRÁTICA • NR-1',
    title: 'RESPIRAR (a) CALMA',
    iconUrl: 'https://static.wixstatic.com/media/02c8e0_1c8cc4414b974a1fa7953b603e066b2b~mv2.png',
    duration: 'Até 02 Horas',
    summary:
      'Encontro prático voltado à gestão do estresse e da ansiedade no trabalho. Combina respiração consciente, relaxamento e mindfulness para gerar equilíbrio emocional em cenários de pressão.',
    highlights: [
      'Impacto do estresse e da ansiedade na performance diária',
      'Estratégias de calma e clareza mental sob alta pressão',
      'Exercícios simples de respiração para regulação imediata',
      'Caminhos práticos para um ambiente de trabalho mais leve'
    ],
    formTheme: 'RESPIRAR (a) CALMA'
  },
  {
    id: 'autoconhecimento-cuidado',
    badge: 'PALESTRA CORPORATIVA • NR-1',
    title: 'AUTOCONHECIMENTO: Uma ferramenta de cuidado para si e para o outro',
    iconUrl: 'https://static.wixstatic.com/media/02c8e0_7e64906fe5664ee29a2dad07d76d8c7a~mv2.png',
    duration: 'Até 02 Horas',
    summary:
      'Jornada reflexiva e aplicável sobre como compreender as próprias emoções eleva a qualidade das relações interpessoais, fortalece a empatia e sustenta um clima organizacional saudável.',
    highlights: [
      'Papel do autoconhecimento na maturidade profissional',
      'Como a consciência emocional melhora a comunicação interna',
      'Empatia, inteligência emocional e limites saudáveis',
      'Exercícios práticos para fortalecer interações na equipe'
    ],
    formTheme: 'AUTOCONHECIMENTO: Uma ferramenta de cuidado para si e para o outro'
  }
];

// Temas Complementares do Catálogo Institucional (Adaptáveis / Personalizáveis)
const ADDITIONAL_THEMES = [
  {
    title: 'A Imagem que Comunica',
    desc: 'Postura, presença emocional e autorregulação no cuidado com o outro.'
  },
  {
    title: 'Coragem em Si',
    desc: 'Consciência sobre ciclos com ferramentas da Teoria U e Segurança Psicológica.'
  },
  {
    title: 'Propósito x Vocação',
    desc: 'Alinhamento profissional estruturado para sair do piloto automático.'
  },
  {
    title: 'Autorregulação em Alta Pressão',
    desc: 'Fisiologia do estresse e gatilhos de pausa para evitar o esgotamento.'
  },
  {
    title: 'Comunicação Assertiva sem Ruído',
    desc: 'Negociação de expectativas e limites profissionais com clareza.'
  },
  {
    title: 'Abordagem Astrológica Corporativa',
    desc: 'Opcional e adaptável: talentos inatos e vocação como linguagem de direção.'
  }
];

// 6 KPIs Comprovados de Impacto em Empresas (Fontes Internacionais — Relatório Casa 6)
const PROVEN_KPIS = [
  {
    stat: '2x',
    label: 'DECISÕES EFICAZES',
    desc: 'Profissionais com inteligência emocional tomam decisões 2x mais eficazes sob pressão.',
    source: 'Yale Center (2019)',
    accent: 'border-l-[#F0B55E]'
  },
  {
    stat: '+56%',
    label: 'MELHORA NA PERFORMANCE',
    desc: 'Colaboradores que sentem inclusão aumentam o desempenho e reduzem 75% dos afastamentos.',
    source: 'Deloitte (2020)',
    accent: 'border-l-[#8C987F]'
  },
  {
    stat: '-30%',
    label: 'REDUÇÃO DA ANSIEDADE',
    desc: 'Programas de autoconhecimento e mindfulness reduzem o estresse e aumentam o foco.',
    source: 'APA (2020)',
    accent: 'border-l-[#2B2566]'
  },
  {
    stat: '58%',
    label: 'DESEMPENHO PROFISSIONAL',
    desc: 'A inteligência emocional responde por mais da metade da performance no trabalho.',
    source: 'TalentSmart (2019)',
    accent: 'border-l-[#F0B55E]'
  },
  {
    stat: '-Turnover',
    label: 'RETENÇÃO DE TALENTOS',
    desc: 'Equipes alinhadas a valores e propósito apresentam redução drástica de rotatividade.',
    source: 'Gallup (2022)',
    accent: 'border-l-[#8C987F]'
  },
  {
    stat: '4x',
    label: 'MAIOR ENGAJAMENTO',
    desc: 'Funcionários com clareza de propósito são até 4 vezes mais engajados e fiéis.',
    source: 'McKinsey (2021)',
    accent: 'border-l-[#2B2566]'
  }
];

// 9 Momentos Estratégicos para Contratar
const WHEN_TO_OFFER = [
  'Adequação à NR-1',
  'Setembro Amarelo & Saúde Mental',
  'Cenários de Turnover alto',
  'Aprofundamento de Lideranças',
  'Alinhamento de Cultura & Time',
  'Team Building para Conexão',
  'Mês das Mulheres',
  'Encerramento ou Início de Ano',
  'Presente do gestor para a equipe'
];

// 3 Pilares do Estilo Casa 6 / Bianca Tofoli
const METHODOLOGY_PILLARS = [
  {
    icon: Brain,
    title: 'Conhecimento',
    desc: 'Fundamentação técnica e ferramentas práticas para tomadas de decisão conscientes no dia a dia corporativo.',
    accentBg: 'bg-[#FEF7E8] text-[#C4821B]'
  },
  {
    icon: Heart,
    title: 'Pessoas',
    desc: 'Foco no indivíduo, sustentação da rotina e autorregulação emocional em equipe com escuta genuína.',
    accentBg: 'bg-[#EFF3EC] text-[#5B6950]'
  },
  {
    icon: Star,
    title: 'Autenticidade',
    desc: 'Alinhamento entre essência e atuação profissional sem ruídos, excessos ou discursos distantes da vida real.',
    accentBg: 'bg-[#EFEFF8] text-[#2B2566]'
  }
];

export const PalestrasView: React.FC<PalestrasViewProps> = () => {
  // Conteúdo sincronizado com o Painel de Controle (servicos_cms/palestras)
  const [cms, setCms] = useState(DEFAULT_PALESTRAS_CMS);

  useEffect(() => {
    getPalestrasCMS().then(setCms);
  }, []);

  // Lightbox para as fotos dos mosaicos
  const [lightboxState, setLightboxState] = useState<{
    eventTitle: string;
    photos: string[];
    index: number;
  } | null>(null);

  // Estados do Formulário Corporativo Final
  const [nome, setNome] = useState('');
  const [sobrenome, setSobrenome] = useState('');
  const [empresa, setEmpresa] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [temaSelecionado, setTemaSelecionado] = useState('Saúde Mental & Conformidade NR-1');
  const [detalhesEvento, setDetalhesEvento] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formSuccess, setFormSuccess] = useState(false);

  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const scrollToFormWithTheme = (themeName: string) => {
    setTemaSelecionado(themeName);
    scrollToSection('formulario-evento-corporativo');
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      await submitLeadBooking(
        {
          firstName: nome,
          lastName: sobrenome,
          fullName: `${nome} ${sobrenome}`.trim(),
          email,
          whatsapp,
          serviceId: 'palestras-corporativas'
        },
        `Palestra Corporativa — ${empresa} (${temaSelecionado})`
      );

      setFormSuccess(true);

      const msg = `Olá, Bianca! Gostaria de solicitar uma proposta de palestra/evento corporativo para a empresa *${empresa}*.\n\n*Contato:* ${nome} ${sobrenome}\n*Tema/Formato:* ${temaSelecionado}\n*E-mail:* ${email}\n*WhatsApp:* ${whatsapp}\n*Detalhes do Evento:* ${detalhesEvento || 'Gostaria de alinhar formatos, NR-1 e datas disponíveis.'}`;
      const waUrl = `https://wa.me/${SITE_CONFIG.whatsappNumberRaw}?text=${encodeURIComponent(msg)}`;

      setTimeout(() => {
        window.open(waUrl, '_blank');
      }, 500);
    } catch (err) {
      console.warn('[PalestrasView] Erro ao enviar solicitação:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Galeria editorial padronizada com a página Parcerias (zero espaço em branco)
  const renderEventGallery = (eventCase: PalestraEventCaseCMS) => {
    const photos = eventCase.photos;
    const count = photos.length;
    if (count === 0) return null;

    const openAt = (photoIndex: number) => {
      setLightboxState({
        eventTitle: eventCase.title,
        photos,
        index: photoIndex
      });
    };

    const PhotoTile = ({ src, idx, className = '' }: { src: string; idx: number; className?: string }) => (
      <button
        type="button"
        onClick={() => openAt(idx)}
        className={`group block w-full relative overflow-hidden rounded-2xl bg-[#EFE9DF] border border-[#E6DEC9]/90 shadow-[0_6px_20px_rgba(43,37,102,0.06)] hover:shadow-[0_14px_32px_rgba(43,37,102,0.14)] hover:border-[#F0B55E]/80 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-[#F0B55E] cursor-pointer ${className}`}
        aria-label={`Ampliar foto ${idx + 1} de ${eventCase.title}`}
      >
        <img
          src={src}
          alt={`${eventCase.title} — registro ${idx + 1}`}
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover object-[50%_20%] transition-transform duration-700 ease-out group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#2B2566]/45 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end justify-end p-3">
          <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/90 text-[#2B2566] shadow-xs">
            Ampliar
          </span>
        </div>
      </button>
    );

    if (count === 1) {
      return (
        <div className="grid grid-cols-1">
          <PhotoTile src={photos[0]} idx={0} className="aspect-[16/10] max-h-[460px]" />
        </div>
      );
    }

    if (count === 2) {
      return (
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          {photos.map((src, idx) => (
            <PhotoTile key={`${eventCase.id}-${idx}`} src={src} idx={idx} className="aspect-[3/4]" />
          ))}
        </div>
      );
    }

    // 3 fotos: 1 destaque + 2 lado a lado no mobile; 3 colunas verticais alinhadas no desktop
    if (count === 3) {
      return (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
          <PhotoTile
            src={photos[0]}
            idx={0}
            className="col-span-2 aspect-[4/5] sm:col-span-1 sm:aspect-[3/4]"
          />
          <PhotoTile src={photos[1]} idx={1} className="aspect-[3/4]" />
          <PhotoTile src={photos[2]} idx={2} className="aspect-[3/4]" />
        </div>
      );
    }

    // 4 fotos: 2x2 no mobile e faixa editorial de 4 colunas verticais no desktop
    if (count === 4) {
      return (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3">
          {photos.map((src, idx) => (
            <PhotoTile key={`${eventCase.id}-${idx}`} src={src} idx={idx} className="aspect-[3/4]" />
          ))}
        </div>
      );
    }

    // 5 fotos: 2 em cima + 3 embaixo no mobile; faixa de 5 colunas no desktop
    if (count === 5) {
      return (
        <div className="grid grid-cols-6 md:grid-cols-5 gap-2.5">
          <PhotoTile
            src={photos[0]}
            idx={0}
            className="col-span-3 aspect-[3/4] md:col-span-1 md:aspect-[2/3]"
          />
          <PhotoTile
            src={photos[1]}
            idx={1}
            className="col-span-3 aspect-[3/4] md:col-span-1 md:aspect-[2/3]"
          />
          <PhotoTile
            src={photos[2]}
            idx={2}
            className="col-span-2 aspect-[2/3] md:col-span-1 md:aspect-[2/3]"
          />
          <PhotoTile
            src={photos[3]}
            idx={3}
            className="col-span-2 aspect-[2/3] md:col-span-1 md:aspect-[2/3]"
          />
          <PhotoTile
            src={photos[4]}
            idx={4}
            className="col-span-2 aspect-[2/3] md:col-span-1 md:aspect-[2/3]"
          />
        </div>
      );
    }

    // 6+ fotos: grade uniforme sem lacunas
    const colsClass = count % 4 === 0 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3';
    return (
      <div className={`grid ${colsClass} gap-2.5 sm:gap-3`}>
        {photos.map((src, idx) => (
          <PhotoTile key={`${eventCase.id}-${idx}`} src={src} idx={idx} className="aspect-[3/4]" />
        ))}
      </div>
    );
  };

  return (
    <div className="bg-[#FAF8F5] text-[#2B2566] min-h-screen py-8 sm:py-14 px-4 sm:px-6 lg:px-8 font-sans overflow-hidden relative">
      {/* Elementos Decorativos Sutis */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden select-none">
        <div className="absolute top-20 right-[-90px] w-96 h-96 rounded-full border border-[#F0B55E]/15 opacity-40 animate-celestial-orbit-slow" />
        <div className="absolute top-1/3 left-[-120px] w-[520px] h-[520px] rounded-full border border-[#8C987F]/10 opacity-45 animate-celestial-orbit-reverse" />
      </div>

      <div className="mx-auto max-w-6xl space-y-14 sm:space-y-20 relative z-10">
        {/* =========================================================================
            1. BANNER HERO CHAMATIVO (NR-1 & DESENVOLVIMENTO HUMANO) + LOGOS
            ========================================================================= */}
        <RevealOnScroll delayMs={40}>
          <section className="space-y-8">
            <div className="relative rounded-[32px] bg-gradient-to-br from-[#231D54] via-[#2B2566] to-[#372F7A] text-white p-7 sm:p-12 lg:p-14 shadow-[0_24px_60px_rgba(43,37,102,0.22)] border border-[#F0B55E]/25 overflow-hidden">
              {/* Órbita Dourada Inspirada na Apresentação Institucional */}
              <div className="absolute -top-24 -right-24 w-80 h-80 sm:w-[420px] sm:h-[420px] rounded-full border border-[#F0B55E]/35 pointer-events-none" />
              <div className="absolute top-8 right-10 w-44 h-44 sm:w-56 sm:h-56 rounded-full bg-white/[0.05] pointer-events-none" />
              <div className="absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-[#F0B55E]/10 blur-3xl pointer-events-none" />

              <div className="relative z-10 max-w-3xl space-y-5">
                <div className="inline-flex flex-wrap items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-[#F0B55E]/40 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5CA75]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#F0B55E] shrink-0" />
                  <span>{cms.heroBadge}</span>
                </div>

                <h1 className="font-heading text-3xl sm:text-5xl lg:text-[54px] font-bold tracking-tight leading-[1.12]">
                  {cms.heroTitlePrefix}
                  <span className="text-[#F0B55E]">{cms.heroTitleHighlight}</span>
                  {cms.heroTitleSuffix}
                </h1>

                <p className="text-sm sm:text-base lg:text-[17px] text-[#E6E1D8] leading-relaxed font-normal max-w-2xl">
                  {cms.heroSubtitle}
                </p>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => scrollToFormWithTheme('Saúde Mental & Conformidade NR-1')}
                    className="px-7 py-3.5 rounded-full bg-[#F0B55E] hover:bg-[#e5a84c] text-[#2B2566] font-extrabold text-xs sm:text-[13px] uppercase tracking-wider shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Solicitar Proposta Corporativa</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => scrollToSection('secao-formatos-palestras')}
                    className="px-6 py-3.5 rounded-full bg-white/10 hover:bg-white/15 text-white border border-white/25 font-bold text-xs sm:text-[13px] uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Ver Temas &amp; Formatos</span>
                  </button>
                </div>

                {/* 4 Diferenciais Diretos de Entrega (Como Trabalhamos) */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 pt-5 border-t border-white/15">
                  {[
                    { icon: ShieldCheck, label: 'Alinhado à NR-1' },
                    { icon: Laptop, label: 'Presencial ou Online' },
                    { icon: Clock, label: 'Tempo Flexível' },
                    { icon: SlidersHorizontal, label: '100% Personalizável' }
                  ].map((item, idx) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={idx}
                        className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/[0.07] border border-white/10 text-xs font-medium text-[#F5EFE6]"
                      >
                        <Icon className="h-3.5 w-3.5 text-[#F0B55E] shrink-0" />
                        <span>{item.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* IMPACTO MENSURÁVEL — TODOS OS 6 BOXES EM UMA ÚNICA LINHA (ACIMA DOS LOGOS) */}
            <div className="space-y-4 pt-2">
              <div className="text-center max-w-3xl mx-auto space-y-1.5">
                <span className="text-[10.5px] font-bold uppercase tracking-[0.24em] text-[#8C987F] block">
                  IMPACTO MENSURÁVEL • DADOS &amp; NR-1
                </span>
                <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#2B2566] tracking-tight">
                  Por que investir em Desenvolvimento Humano na sua empresa?
                </h2>
                <p className="text-xs sm:text-[13px] text-[#423C7B] max-w-2xl mx-auto">
                  Resultados concretos em performance, retenção e segurança jurídica frente à <strong>NR-1</strong>.
                </p>
              </div>

              <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-2 -mx-2 px-2 scrollbar-none lg:mx-0 lg:px-0 lg:pb-0 lg:overflow-visible lg:grid lg:grid-cols-6 lg:gap-3 items-stretch">
                {cms.kpis.map((kpi) => (
                  <div
                    key={kpi.label}
                    className={`w-[68vw] sm:w-[220px] lg:w-auto shrink-0 snap-center lg:shrink bg-white/95 rounded-2xl border border-[#EADBCC]/85 border-t-[3px] ${
                      kpi.accent.includes('#F0B55E')
                        ? 'border-t-[#F0B55E]'
                        : kpi.accent.includes('#8C987F')
                        ? 'border-t-[#8C987F]'
                        : 'border-t-[#2B2566]'
                    } p-3.5 xl:p-4 shadow-[0_6px_20px_rgba(43,37,102,0.04)] hover:shadow-[0_12px_28px_rgba(43,37,102,0.08)] transition-all flex flex-col justify-between space-y-2.5`}
                  >
                    <div className="space-y-1.5">
                      <span className="font-heading text-xl xl:text-2xl font-extrabold text-[#2B2566] block tracking-tight leading-none whitespace-nowrap">
                        {kpi.stat}
                      </span>
                      <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#8C987F] block leading-tight">
                        {kpi.label}
                      </span>
                      <p className="text-[11px] text-[#423C7B] leading-snug">
                        {kpi.desc}
                      </p>
                    </div>
                    <span className="text-[9.5px] font-semibold text-[#7D7699] pt-2 border-t border-[#F0EAE0] block">
                      {kpi.source}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Faixa de Marcas Parceiras & Empresas Atendidas */}
            <div className="bg-white/90 backdrop-blur-xs rounded-2xl border border-[#EADBCC]/80 px-6 py-5 shadow-[0_6px_24px_rgba(43,37,102,0.03)] space-y-3.5 text-center">
              <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#8C987F] block">
                MARCAS E INSTITUIÇÕES QUE JÁ RECEBERAM BIANCA TOFOLI
              </span>
              <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-10">
                {CLIENT_LOGOS.map((client) => (
                  <div
                    key={client.name}
                    className="h-9 sm:h-11 flex items-center justify-center transition-transform duration-300 hover:scale-105"
                    title={client.name}
                  >
                    <img
                      src={client.url}
                      alt={client.name}
                      className="max-h-8 sm:max-h-10 w-auto object-contain"
                      loading="lazy"
                    />
                  </div>
                ))}
              </div>
            </div>
          </section>
        </RevealOnScroll>

        {/* =========================================================================
            2. PRINCIPAIS PALESTRAS & EVENTOS REALIZADOS (MOSAICO ORGÂNICO)
            ========================================================================= */}
        <section className="space-y-8">
          <RevealOnScroll delayMs={60}>
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#8C987F] block">
                REGISTROS REAIS • ÚLTIMOS EVENTOS
              </span>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold text-[#2B2566] tracking-tight">
                Principais Palestras &amp; Vivências Realizadas
              </h2>
              <p className="text-xs sm:text-sm text-[#423C7B]">
                Encontros presenciais e corporativos conduzidos no último ano. Clique em qualquer registro para ampliar.
              </p>
            </div>
          </RevealOnScroll>

          <div className="space-y-8">
            {cms.events.map((eventCase, eventIdx) => (
              <RevealOnScroll key={eventCase.id} delayMs={eventIdx * 70}>
                <article className="bg-white/95 backdrop-blur-xs rounded-[28px] border border-[#EADBCC]/85 p-5 sm:p-8 shadow-[0_14px_40px_rgba(43,37,102,0.05)] hover:shadow-[0_20px_50px_rgba(43,37,102,0.09)] transition-all duration-400 space-y-6">
                  {/* Cabeçalho Padronizado com os Boxes de Cases */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#EFE8DC]">
                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-xl bg-[#FAF6EE] border border-[#E7DEC9] flex items-center justify-center shrink-0">
                        {eventCase.iconType === 'experience' ? (
                          <Sparkles className="h-5 w-5 text-[#D99B38]" />
                        ) : eventCase.iconType === 'corporate' ? (
                          <Briefcase className="h-5 w-5 text-[#D99B38]" />
                        ) : (
                          <Building2 className="h-5 w-5 text-[#D99B38]" />
                        )}
                      </div>

                      <div className="space-y-0.5">
                        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8C987F] block">
                          {eventCase.category}
                        </span>
                        <h3 className="font-heading text-2xl sm:text-3xl font-bold text-[#2B2566] leading-tight">
                          {eventCase.title}
                        </h3>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => scrollToFormWithTheme(`Formato inspirado em: ${eventCase.title}`)}
                      className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#2B2566] hover:bg-[#1E1B4B] text-[#F0B55E] font-bold text-[11px] uppercase tracking-wider shadow-xs transition-all cursor-pointer self-start md:self-center"
                    >
                      <span>Levar para minha empresa</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Galeria Editorial Padronizada com Parcerias */}
                  {renderEventGallery(eventCase)}
                </article>
              </RevealOnScroll>
            ))}
          </div>
        </section>

        {/* =========================================================================
            3. FORMATOS PRÉ-MOLDADOS (3 PALESTRAS) + PERSONALIZAÇÃO SOB MEDIDA
            ========================================================================= */}
        <section id="secao-formatos-palestras" className="space-y-8 scroll-mt-24">
          <RevealOnScroll delayMs={60}>
            <div className="text-center max-w-3xl mx-auto space-y-2.5">
              <span className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#8C987F] block">
                CATÁLOGO DE PALESTRAS &amp; WORKSHOPS
              </span>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold text-[#2B2566] tracking-tight">
                Formatos Prontos ou 100% Personalizados
              </h2>
              <p className="text-xs sm:text-sm sm:leading-relaxed text-[#423C7B] max-w-2xl mx-auto">
                Escolha um dos três formatos já estruturados por Bianca Tofoli ou adapte o conteúdo, a duração e a abordagem às metas de <strong>desenvolvimento humano</strong> e <strong>conformidade NR-1</strong> da sua empresa.
              </p>
            </div>
          </RevealOnScroll>

          {/* Os 3 Formatos Principais Pré-Moldados */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {cms.readyFormats.map((item, idx) => (
              <RevealOnScroll key={item.id} delayMs={idx * 80}>
                <article className="bg-white/95 backdrop-blur-xs rounded-[26px] border border-[#EADBCC]/85 p-6 shadow-[0_12px_32px_rgba(43,37,102,0.05)] hover:shadow-[0_18px_44px_rgba(43,37,102,0.09)] hover:border-[#F0B55E]/70 transition-all duration-300 h-full flex flex-col justify-between space-y-5">
                  <div className="space-y-4">
                    <div className="flex items-start gap-3.5">
                      <img
                        src={item.iconUrl}
                        alt={item.title}
                        className="w-14 h-14 object-contain shrink-0 drop-shadow-xs"
                        loading="lazy"
                      />
                      <div className="space-y-1">
                        <span className="inline-block text-[9.5px] font-bold uppercase tracking-[0.18em] px-2.5 py-0.5 rounded-full bg-[#FAF6EE] text-[#8C987F] border border-[#E7DEC9]">
                          {item.badge}
                        </span>
                        <h3 className="font-heading text-lg font-bold text-[#2B2566] leading-snug">
                          {item.title}
                        </h3>
                      </div>
                    </div>

                    <p className="text-xs sm:text-[13px] text-[#423C7B] leading-relaxed">
                      {item.summary}
                    </p>

                    <div className="pt-3 border-t border-[#EFE8DC] space-y-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#2B2566] block">
                        Principais pontos abordados
                      </span>
                      <ul className="space-y-1.5">
                        {item.highlights.map((bullet, bIdx) => (
                          <li key={bIdx} className="flex items-start gap-2 text-xs text-[#534D6B]">
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#8C987F] shrink-0 mt-0.5" />
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-[#EFE8DC]">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-xl bg-[#FAF8F5] border border-[#EADBCC]/70 px-3 py-2">
                        <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#8C987F] block">
                          Tempo
                        </span>
                        <span className="text-xs font-bold text-[#2B2566]">{item.duration}</span>
                      </div>
                      <div className="rounded-xl bg-[#FAF8F5] border border-[#EADBCC]/70 px-3 py-2">
                        <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#8C987F] block">
                          Valor
                        </span>
                        <span className="text-xs font-bold text-[#2B2566]">Sob Consulta</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => scrollToFormWithTheme(item.formTheme)}
                      className="w-full py-3 px-4 rounded-full bg-[#F0B55E] hover:bg-[#e3a649] text-[#2B2566] font-extrabold text-[11px] uppercase tracking-wider shadow-xs hover:shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>Consultar Disponibilidade</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              </RevealOnScroll>
            ))}
          </div>

          {/* Bloco de Temas Complementares + Evento 100% Personalizado */}
          <RevealOnScroll delayMs={120}>
            <div className="bg-white/95 rounded-[28px] border border-[#EADBCC]/80 p-6 sm:p-8 shadow-[0_12px_32px_rgba(43,37,102,0.04)] space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#EFE8DC]">
                <div className="flex items-center gap-4">
                  <img
                    src="https://static.wixstatic.com/media/02c8e0_b033d99920454a7e90dd46c0059ac290~mv2.png"
                    alt="Formato Personalizado"
                    className="w-12 h-12 object-contain shrink-0"
                    loading="lazy"
                  />
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#D99126] block">
                      OUTROS TEMAS &amp; DESENHO SOB MEDIDA
                    </span>
                    <h3 className="font-heading text-xl sm:text-2xl font-bold text-[#2B2566]">
                      Personalizamos para a realidade da sua equipe
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => scrollToFormWithTheme('Personalizado (Sob Medida para a Empresa)')}
                  className="shrink-0 px-5 py-2.5 rounded-full bg-[#2B2566] hover:bg-[#1E1B4B] text-[#F0B55E] font-bold text-xs uppercase tracking-wider shadow-sm transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Montar Formato Sob Medida</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {cms.additionalThemes.map((topic) => (
                  <div
                    key={topic.title}
                    className="rounded-2xl bg-[#FAF8F5] border border-[#EADBCC]/75 p-4 space-y-1 hover:border-[#F0B55E]/70 transition-colors"
                  >
                    <h4 className="font-heading text-sm font-bold text-[#2B2566]">{topic.title}</h4>
                    <p className="text-xs text-[#534D6B] leading-relaxed">{topic.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </RevealOnScroll>
        </section>

        {/* =========================================================================
            4. CONFORMIDADE NR-1, QUANDO OFERECER & ESTILO DA BIANCA
            ========================================================================= */}
        <section className="space-y-8">
          {/* Bloco NR-1 + Quando Oferecer na Sua Empresa */}
          <RevealOnScroll delayMs={100}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Destaque NR-1 */}
              <div className="lg:col-span-5 rounded-[26px] bg-gradient-to-br from-[#2B2566] to-[#3A3180] text-white p-6 sm:p-7 shadow-lg border border-[#F0B55E]/30 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F0B55E]/15 border border-[#F0B55E]/40 text-[10px] font-bold uppercase tracking-[0.2em] text-[#F5CA75]">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#F0B55E]" />
                    <span>CONFORMIDADE NR-1</span>
                  </div>
                  <h3 className="font-heading text-2xl font-bold text-white leading-snug">
                    {cms.nr1Title}
                  </h3>
                  <p className="text-xs sm:text-[13.5px] text-[#E3DDD2] leading-relaxed">
                    {cms.nr1Description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => scrollToFormWithTheme('Saúde Mental & Conformidade NR-1')}
                  className="w-full py-3 px-4 rounded-full bg-[#F0B55E] hover:bg-[#e5a84c] text-[#2B2566] font-extrabold text-xs uppercase tracking-wider transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Alinhar ação à NR-1</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Quando Oferecer na Sua Empresa (9 Oportunidades do PDF) */}
              <div className="lg:col-span-7 bg-white/95 rounded-[26px] border border-[#EADBCC]/80 p-6 sm:p-7 shadow-[0_10px_28px_rgba(43,37,102,0.04)] flex flex-col justify-between space-y-5">
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#8C987F] flex items-center gap-1.5">
                    <CalendarCheck className="h-3.5 w-3.5 text-[#F0B55E]" />
                    <span>OPORTUNIDADES DE ATUAÇÃO</span>
                  </span>
                  <h3 className="font-heading text-xl sm:text-2xl font-bold text-[#2B2566]">
                    Quando oferecer na sua empresa
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {cms.whenToOffer.map((occasion, idx) => (
                    <div
                      key={occasion}
                      className={`rounded-xl bg-[#FAF8F5] border border-[#EADBCC]/75 border-l-[3px] px-3.5 py-3 text-xs font-semibold text-[#2B2566] flex items-center ${
                        idx % 3 === 0
                          ? 'border-l-[#F0B55E]'
                          : idx % 3 === 1
                          ? 'border-l-[#8C987F]'
                          : 'border-l-[#2B2566]'
                      }`}
                    >
                      {occasion}
                    </div>
                  ))}
                </div>

                <p className="text-[11.5px] text-[#534D6B] pt-2 border-t border-[#EFE8DC]">
                  Formatos adaptáveis para <strong>SIPAT</strong>, convenções, encontros de liderança, semanas de saúde mental e programas anuais de bem-estar.
                </p>
              </div>
            </div>
          </RevealOnScroll>

          {/* 3 Pilares do Estilo da Bianca / Compromisso Casa 6 */}
          <RevealOnScroll delayMs={120}>
            <div className="bg-white/95 rounded-[28px] border border-[#EADBCC]/80 p-6 sm:p-8 shadow-[0_12px_32px_rgba(43,37,102,0.04)] space-y-6">
              <div className="text-center max-w-2xl mx-auto space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#8C987F] block">
                  O ESTILO BIANCA TOFOLI • METODOLOGIA CASA 6
                </span>
                <h3 className="font-heading text-2xl sm:text-3xl font-bold text-[#2B2566]">
                  Leveza, embasamento e clareza para a vida real
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {METHODOLOGY_PILLARS.map((pillar) => {
                  const Icon = pillar.icon;
                  return (
                    <div
                      key={pillar.title}
                      className="rounded-2xl bg-[#FAF8F5] border border-[#EADBCC]/70 p-5 text-center space-y-2.5"
                    >
                      <div
                        className={`w-11 h-11 rounded-full ${pillar.accentBg} mx-auto flex items-center justify-center`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <h4 className="font-heading text-base font-bold uppercase tracking-wide text-[#2B2566]">
                        {pillar.title}
                      </h4>
                      <p className="text-xs sm:text-[13px] text-[#423C7B] leading-relaxed">
                        {pillar.desc}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </RevealOnScroll>
        </section>

        {/* =========================================================================
            5. APRESENTAÇÃO RESUMIDA DE BIANCA TOFOLI
            ========================================================================= */}
        <RevealOnScroll delayMs={80}>
          <section className="bg-white/95 backdrop-blur-xs rounded-[28px] border border-[#EADBCC]/80 p-6 sm:p-9 shadow-[0_14px_38px_rgba(43,37,102,0.05)]">
            <div className="flex flex-col md:flex-row items-center gap-7 md:gap-10">
              {/* Foto Oficial */}
              <div className="shrink-0">
                <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-full overflow-hidden border-2 border-[#F0B55E] p-1.5 bg-white shadow-lg ring-4 ring-[#F0B55E]/15">
                  <img
                    src={BRAND_ASSETS.biancaPhoto}
                    alt="Bianca Tofoli — Palestrante e Fundadora da Casa 6"
                    className="w-full h-full object-cover rounded-full"
                    style={{ objectPosition: '50% 15%' }}
                    loading="lazy"
                  />
                </div>
              </div>

              {/* Bio Resumida e Credenciais Corporativas */}
              <div className="flex-1 space-y-4 text-center md:text-left">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#8C987F] block">
                    QUEM CONDUZ • TRAJETÓRIA &amp; CREDENCIAIS
                  </span>
                  <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#2B2566]">
                    Bianca Tofoli
                  </h2>
                  <p className="font-heading italic text-sm sm:text-base text-[#423C7B]">
                    “{cms.bioQuote}”
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
                  {cms.bioCredentials.map((credText, cIdx) => {
                    const icons = [GraduationCap, Award, Users, Compass];
                    const Icon = icons[cIdx % icons.length];
                    return (
                      <div
                        key={credText}
                        className="flex items-center gap-2.5 rounded-xl bg-[#FAF8F5] border border-[#EADBCC]/75 px-3.5 py-2.5 text-xs font-semibold text-[#2B2566]"
                      >
                        <Icon className="h-4 w-4 text-[#D99126] shrink-0" />
                        <span>{credText}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        </RevealOnScroll>

        {/* =========================================================================
            6. BANNER FINAL & FORMULÁRIO DE CONTRATAÇÃO CORPORATIVA
            ========================================================================= */}
        <RevealOnScroll delayMs={100}>
          <section id="formulario-evento-corporativo" className="space-y-7 pt-2 scroll-mt-24">
            <div className="bg-gradient-to-r from-[#2B2566] via-[#382D78] to-[#2B2566] text-white rounded-3xl p-8 sm:p-11 text-center space-y-3 shadow-2xl border border-[#F0B55E]/30 relative overflow-hidden">
              <div className="absolute top-0 right-1/4 w-80 h-80 bg-[#F0B55E]/10 rounded-full blur-3xl pointer-events-none" />

              <span className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#F0B55E] block">
                CONTRATE PARA SUA EMPRESA OU EVENTO
              </span>

              <h2 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#F0B55E] tracking-tight">
                Vamos montar um evento para sua equipe?
              </h2>

              <p className="text-xs sm:text-sm md:text-base text-[#DAD2C4] max-w-2xl mx-auto font-normal leading-relaxed">
                Envie os detalhes do seu evento ou necessidade em <strong>NR-1</strong> e desenvolvimento humano. Retornamos com proposta personalizada, formatos e disponibilidade de agenda.
              </p>
            </div>

            <div className="bg-white/95 backdrop-blur-xs rounded-[28px] sm:rounded-3xl border border-[#EADBCC]/80 p-6 sm:p-10 shadow-[0_16px_40px_rgba(43,37,102,0.05)] max-w-3xl mx-auto space-y-6">
              <div className="text-center space-y-1">
                <h3 className="font-heading text-2xl font-bold text-[#2B2566]">
                  Solicite uma Proposta Corporativa
                </h3>
                <p className="text-xs text-[#534D6B]">
                  Preencha abaixo para receber os formatos, investimento e datas disponíveis diretamente no WhatsApp.
                </p>
              </div>

              {formSuccess ? (
                <div className="p-6 rounded-2xl bg-green-50 border border-green-200 text-center space-y-3">
                  <CheckCircle2 className="h-8 w-8 text-green-600 mx-auto" />
                  <h4 className="font-heading text-lg font-bold text-green-900">
                    Solicitação Encaminhada com Sucesso!
                  </h4>
                  <p className="text-xs text-green-800 max-w-md mx-auto">
                    Redirecionando para o WhatsApp da Bianca Tofoli com sua solicitação pronta. Se preferir, clique abaixo:
                  </p>
                  <a
                    href={`https://wa.me/${SITE_CONFIG.whatsappNumberRaw}?text=${encodeURIComponent(
                      `Olá, Bianca! Gostaria de uma proposta corporativa para a empresa ${empresa} (${temaSelecionado}).`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-[#25D366] text-white px-6 py-3 text-xs font-bold uppercase tracking-wider shadow-md hover:bg-[#20ba5a]"
                  >
                    <MessageCircle className="h-4 w-4 fill-white" />
                    <span>Falar no WhatsApp Agora</span>
                  </a>
                </div>
              ) : (
                <form onSubmit={handleFormSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#2B2566]">Nome *</label>
                      <input
                        type="text"
                        required
                        placeholder="Seu nome"
                        value={nome}
                        onChange={(e) => setNome(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-[#DAD2C4] bg-[#FAF8F5] text-xs text-[#2B2566] focus:outline-none focus:border-[#F0B55E] focus:bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#2B2566]">Sobrenome *</label>
                      <input
                        type="text"
                        required
                        placeholder="Seu sobrenome"
                        value={sobrenome}
                        onChange={(e) => setSobrenome(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-[#DAD2C4] bg-[#FAF8F5] text-xs text-[#2B2566] focus:outline-none focus:border-[#F0B55E] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#2B2566]">Empresa / Instituição *</label>
                      <input
                        type="text"
                        required
                        placeholder="Nome da sua organização"
                        value={empresa}
                        onChange={(e) => setEmpresa(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-[#DAD2C4] bg-[#FAF8F5] text-xs text-[#2B2566] focus:outline-none focus:border-[#F0B55E] focus:bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#2B2566]">WhatsApp (com DDD) *</label>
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

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#2B2566]">E-mail Corporativo *</label>
                    <input
                      type="email"
                      required
                      placeholder="seunome@empresa.com.br"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-[#DAD2C4] bg-[#FAF8F5] text-xs text-[#2B2566] focus:outline-none focus:border-[#F0B55E] focus:bg-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#2B2566]">Tema ou Formato de Interesse *</label>
                    <select
                      value={temaSelecionado}
                      onChange={(e) => setTemaSelecionado(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-[#DAD2C4] bg-[#FAF8F5] text-xs text-[#2B2566] focus:outline-none focus:border-[#F0B55E] focus:bg-white cursor-pointer"
                    >
                      <option value="Saúde Mental & Conformidade NR-1">
                        Saúde Mental &amp; Conformidade NR-1 (Prevenção e Riscos Psicossociais)
                      </option>
                      <option value="WAAP: Workshop Astrológico de Autoconhecimento Profissional">
                        WAAP: Workshop Astrológico de Autoconhecimento Profissional (06h)
                      </option>
                      <option value="RESPIRAR (a) CALMA">
                        RESPIRAR (a) CALMA: Gestão do Estresse e Ansiedade (até 02h)
                      </option>
                      <option value="AUTOCONHECIMENTO: Uma ferramenta de cuidado para si e para o outro">
                        AUTOCONHECIMENTO: Ferramenta de Cuidado para Si e para o Outro (até 02h)
                      </option>
                      <option value="Comunicação Assertiva & Autorregulação em Alta Pressão">
                        Comunicação Assertiva &amp; Autorregulação em Alta Pressão
                      </option>
                      <option value="Propósito x Vocação & Coragem em Si">
                        Propósito x Vocação / Coragem em Si
                      </option>
                      <option value="Personalizado (Sob Medida para a Empresa)">
                        Personalizado (Desenho sob medida para o nosso evento)
                      </option>
                      {![
                        'Saúde Mental & Conformidade NR-1',
                        'WAAP: Workshop Astrológico de Autoconhecimento Profissional',
                        'RESPIRAR (a) CALMA',
                        'AUTOCONHECIMENTO: Uma ferramenta de cuidado para si e para o outro',
                        'Comunicação Assertiva & Autorregulação em Alta Pressão',
                        'Propósito x Vocação & Coragem em Si',
                        'Personalizado (Sob Medida para a Empresa)'
                      ].includes(temaSelecionado) && (
                        <option value={temaSelecionado}>{temaSelecionado}</option>
                      )}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#2B2566]">
                      Detalhes do Evento (público, data prevista, presencial ou online)
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Conte um pouco sobre o evento, tamanho da equipe, formato desejado e principais objetivos..."
                      value={detalhesEvento}
                      onChange={(e) => setDetalhesEvento(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-[#DAD2C4] bg-[#FAF8F5] text-xs text-[#2B2566] focus:outline-none focus:border-[#F0B55E] focus:bg-white resize-none"
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-4 px-6 rounded-full bg-[#25D366] hover:bg-[#20ba5a] text-white font-extrabold text-sm uppercase tracking-wider shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98 disabled:opacity-50"
                    >
                      <Briefcase className="h-4 w-4" />
                      <span>{isSubmitting ? 'ENVIANDO...' : 'SOLICITAR PROPOSTA PARA EMPRESA'}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </form>
              )}
            </div>
          </section>
        </RevealOnScroll>
      </div>

      {/* Lightbox Interativo com Navegação entre Fotos do Evento */}
      {lightboxState && (
        <div
          className="fixed inset-0 z-50 bg-[#1B1740]/90 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
          onClick={() => setLightboxState(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Galeria de fotos — ${lightboxState.eventTitle}`}
        >
          <div
            className="relative max-w-5xl w-full flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between text-white px-1">
              <div>
                <p className="font-heading text-base sm:text-lg font-bold">
                  {lightboxState.eventTitle}
                </p>
                <span className="text-xs text-white/70">
                  Foto {lightboxState.index + 1} de {lightboxState.photos.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setLightboxState(null)}
                aria-label="Fechar galeria"
                className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="relative w-full flex items-center justify-center">
              {lightboxState.photos.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxState((prev) =>
                      prev
                        ? {
                            ...prev,
                            index: (prev.index - 1 + prev.photos.length) % prev.photos.length
                          }
                        : null
                    )
                  }
                  aria-label="Foto anterior"
                  className="absolute left-0 sm:-left-4 z-10 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
              )}

              <img
                src={lightboxState.photos[lightboxState.index]}
                alt={`${lightboxState.eventTitle} — foto ${lightboxState.index + 1}`}
                className="max-h-[76vh] max-w-full w-auto rounded-2xl shadow-2xl border border-white/15 object-contain"
              />

              {lightboxState.photos.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxState((prev) =>
                      prev
                        ? {
                            ...prev,
                            index: (prev.index + 1) % prev.photos.length
                          }
                        : null
                    )
                  }
                  aria-label="Próxima foto"
                  className="absolute right-0 sm:-right-4 z-10 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
