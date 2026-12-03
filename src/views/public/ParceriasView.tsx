/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Visão Pública: /parcerias (Mídia Kit, Publicidade & Parcerias Comerciais)
 *
 * Arquitetura Editorial & Comercial:
 * 1. Hero Mídia Kit (@tofoli.bianca): Posicionamento de Influenciadora de Nicho + Métricas Reais do Instagram
 *    (Social Blade Grade B+, 10.4K+ seguidores, 1,1% engajamento, 1.065 posts, expansão YouTube/TikTok)
 * 2. Por que anunciar com Bianca Tofoli (3 pilares de conversão em audiência nichada)
 * 3. Portfólio de Publicidades com Resultados Comprovados (Mosaicos Orgânicos + KPIs reais + Lightbox):
 *    Nappô, Miss Pijamas, Dani Klose Boutiques e Alkymia Lab
 * 4. Parcerias de Experiência, Hospitalidade & Ativação Presencial (Mosaicos Orgânicos):
 *    Pousada Boutique Mercedes e Personal Pilates
 * 5. Formatos de Publicidade & Parceria
 * 6. Formulário Comercial de Proposta (CRM + WhatsApp com foco em Publicidade)
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  CheckCircle2,
  ArrowRight,
  MessageCircle,
  Instagram,
  TrendingUp,
  Eye,
  Heart,
  ShoppingBag,
  Users,
  Award,
  ExternalLink,
  Megaphone,
  Compass,
  MapPin,
  Layers,
  X,
  ChevronLeft,
  ChevronRight,
  Youtube,
  Video
} from 'lucide-react';
import { submitLeadBooking } from '../../services/leads';
import { BRAND_ASSETS, SITE_CONFIG } from '../../config/site';

interface ParceriasViewProps {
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

interface PubliCase {
  id: string;
  tag: string;
  brand: string;
  handle: string;
  period: string;
  format: string;
  followersAtTime: string;
  description: string;
  resultBadge: string;
  executiveNote: string;
  metrics: Array<{ label: string; value: string }>;
  photos: string[];
  formType: 'Publicidade' | 'Permuta' | 'Divulgação' | 'Personalizado';
}

interface ExperienceCase {
  id: string;
  tag: string;
  brand: string;
  subtitle: string;
  description: string;
  highlights: string[];
  photos: string[];
  formType: 'Publicidade' | 'Permuta' | 'Divulgação' | 'Personalizado';
}

// 4 Cases de Publicidade com Métricas Reais e Conversão Comprovada
const PUBLI_CASES: PubliCase[] = [
  {
    id: 'publi-nappo',
    tag: 'LANÇAMENTO DE COLEÇÃO • MODA & ASTROLOGIA',
    brand: 'Nappô (por Bia Napolitano)',
    handle: '@nappo | Bia Napolitano',
    period: 'Junho de 2026',
    format: 'Reels',
    followersAtTime: '9.950 seguidores',
    description:
      'Campanha de lançamento da coleção Zodíaco, assinada pela influenciadora Bia Napolitano (5M+ de seguidores). Em um Reels autoral de alta conexão, Bianca uniu a estética autêntica da marca ao universo astrológico — traduzindo a essência de cada signo em peças cheias de personalidade e desejo imediato de compra.',
    resultBadge: '43 peças vendidas • R$ 10 mil em retorno direto',
    executiveNote:
      'Maior volume de visualizações (15,6 mil), interações (707) e retorno financeiro direto reportado no portfólio — com altíssima taxa de repetição sobre o alcance (pijamas a R$ 230).',
    metrics: [
      { label: 'Visualizações', value: '15,6 mil' },
      { label: 'Alcance', value: '2,8 mil' },
      { label: 'Engajamento', value: '707' },
      { label: 'Conversão', value: '43 vendas' }
    ],
    photos: [
      'https://static.wixstatic.com/media/02c8e0_af0a6a80ccdc4cc08f935f1664e59eaf~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_25622fe15555494581643d0f69b3c4fd~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_8dd43e3109014484a6cde496e6b73f05~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_3ca45bb227314df9a39f2831dfdcf564~mv2.jpg'
    ],
    formType: 'Publicidade'
  },
  {
    id: 'publi-miss-pijamas',
    tag: 'CAMPANHA TEMÁTICA • MATERNIDADE & PUERPÉRIO',
    brand: 'Miss Pijamas',
    handle: '@usemisspijama',
    period: 'Julho de 2025',
    format: 'Apenas Feed',
    followersAtTime: '8.190 seguidores',
    description:
      'Campanha autoral conectada à rotina real da maternidade e do puerpério. Com sensibilidade, verdade e identificação imediata, o conteúdo celebrou o conforto, o acolhimento e a autoestima da mulher no pós-parto — mostrando como vestir-se bem em casa faz toda a diferença nos dias com o bebê.',
    resultBadge: '24 vendas confirmadas • 24 cupons utilizados',
    executiveNote:
      'Entrega focada exclusivamente em Feed com visualizações e engajamento acima da média de 30 dias do formato e conversão direta 100% rastreada por cupom.',
    metrics: [
      { label: 'Visualizações', value: '5,4 mil' },
      { label: 'Alcance', value: '1,7 mil' },
      { label: 'Engajamento', value: '283' },
      { label: 'Cupons / Vendas', value: '24 vendas' }
    ],
    photos: [
      'https://static.wixstatic.com/media/02c8e0_8582de53d4c24a12a55af19fae3a915a~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_e08eebdd059642b9a439c1c66d04153b~mv2.jpeg',
      'https://static.wixstatic.com/media/02c8e0_fc8d7cabd6674a67a8ef7d2955f4bf78~mv2.jpg'
    ],
    formType: 'Publicidade'
  },
  {
    id: 'publi-dani-klose',
    tag: 'CAMPANHA SAZONAL • DIA DAS MÃES (MODA & ACESSÓRIOS)',
    brand: 'Dani Klose Boutiques',
    handle: '@dannyclosetboutique',
    period: 'Maio de 2024',
    format: 'Reels',
    followersAtTime: '5.625 seguidores',
    description:
      'Campanha afetiva de Dia das Mães unindo moda, estilo e astrologia. A partir da sinergia entre o signo da Bianca e o da sua mãe, cada bolsa da marca ganhou narrativa própria — revelando como a escolha do acessório traduz personalidade, presença e a essência única de cada mulher.',
    resultBadge: '15 vendas diretas confirmadas',
    executiveNote:
      'Altíssima eficiência comercial: 7,2 mil visualizações e 403 interações mesmo quando a base era de 5.625 seguidores, provando força de conversão da audiência nichada.',
    metrics: [
      { label: 'Visualizações', value: '7,2 mil' },
      { label: 'Alcance', value: '2,8 mil' },
      { label: 'Engajamento', value: '403' },
      { label: 'Conversão', value: '15 vendas' }
    ],
    photos: [
      'https://static.wixstatic.com/media/02c8e0_acc0d1dc865f4828a8030a8f029a2732~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_9d68a53a385b4fbfa397fdee21e45fce~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_50636860d1974b1bb1be7afefaf9b0cc~mv2.jpg'
    ],
    formType: 'Publicidade'
  },
  {
    id: 'publi-alkymia-lab',
    tag: 'POSICIONAMENTO & BEM-ESTAR • PRODUTOS HOLÍSTICOS',
    brand: 'Alkymia Lab',
    handle: '@alkhemylab',
    period: 'Desde Junho de 2024',
    format: 'Reels + Feed',
    followersAtTime: '6.020 seguidores',
    description:
      'Campanhas contínuas de posicionamento e divulgação para duas linhas autorais de bem-estar: a coleção Florais dos Signos, unindo astrologia e equilíbrio emocional, e os sprays terapêuticos de ambiente voltados para alegria, inspiração e espiritualidade no dia a dia.',
    resultBadge: 'Parceria Ativa • Comissão recorrente sobre vendas',
    executiveNote:
      'Relação de longo prazo com consistência nos dois formatos: 3,6 mil views / 167 interações em Reels e 3,2 mil views / 83 interações no Feed.',
    metrics: [
      { label: 'Views Totais', value: '6,8 mil' },
      { label: 'Alcance Reels', value: '2,1 mil' },
      { label: 'Alcance Feed', value: '1,9 mil' },
      { label: 'Engajamento', value: '250' }
    ],
    photos: [
      'https://static.wixstatic.com/media/02c8e0_4a967bd19f174331806bdbf85ca71ddc~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_2aa0e01cf4954c0d8f285bd8fd3833e0~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_04110f3f2f2c424ba6b3798ea5d0cc78~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_aaaf5e45cb5346e3bcc3136472b9baa5~mv2.jpg'
    ],
    formType: 'Publicidade'
  }
];

// 2 Cases de Parcerias de Experiência, Hospitalidade & Ativação Presencial
const EXPERIENCE_CASES: ExperienceCase[] = [
  {
    id: 'parceria-pousada-mercedes',
    tag: 'EXPERIÊNCIA & HOSPITALIDADE • TURISMO',
    brand: 'Pousada Boutique Mercedes',
    subtitle: 'Produção de conteúdo editorial & cobertura de hospedagem',
    description:
      'Cobertura autoral de experiência destacando o charme arquitetônico, o acolhimento e os detalhes exclusivos da hospedagem. Uma narrativa visual pensada para despertar desejo qualificado e atrair hóspedes que valorizam estética, descanso e vivências memoráveis.',
    highlights: [
      'Cobertura imersiva destacando diferenciais do espaço',
      'Conteúdo estético alinhado a turismo de bem-estar',
      'Aproximação direta com público qualificado de viagem'
    ],
    photos: [
      'https://static.wixstatic.com/media/02c8e0_04dfa192330a4f3db2fec834f3efc0db~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_6c2729d344114439a69011eddac78fae~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_d9edfa5ac32a446f93d1bba4157e4d49~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_4bb519b724544073a6fd648f54541e46~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_abc87d34d0d0420082fedeb05d14d513~mv2.jpg'
    ],
    formType: 'Divulgação'
  },
  {
    id: 'parceria-personal-pilates',
    tag: 'ATIVAÇÃO PRESENCIAL • COMUNIDADE PATOTA ASTRAL',
    brand: 'Personal Pilates',
    subtitle: 'Experiência exclusiva de corpo & mente para 15 participantes',
    description:
      'Ação presencial exclusiva desenhada para a comunidade Patota Astral (15 vagas), conectando o autoconhecimento da mente ao cuidado com o corpo. A experiência integrou astrologia e movimento em uma prática guiada de pilates focada em flexibilidade, presença e consciência corporal.',
    highlights: [
      '15 participantes engajadas em experiência ao vivo',
      'Associação autêntica entre bem-estar físico e emocional',
      'Exposição orgânica da marca antes, durante e após o encontro'
    ],
    photos: [
      'https://static.wixstatic.com/media/02c8e0_48c173e7702242d1860c762a1f33a626~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_bbb9567368ca49b4a02433a2bd0f00ea~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_d789c292ea3f406a8139e7ad94c6e88a~mv2.jpg'
    ],
    formType: 'Personalizado'
  }
];

const AD_FORMATS = [
  {
    icon: Megaphone,
    title: 'Publicidade no Instagram',
    desc: 'Reels autorais, carrosséis no Feed e sequências de Stories com storytelling genuíno, link direto e cupom rastreável.',
    type: 'Publicidade' as const
  },
  {
    icon: Sparkles,
    title: 'Lançamentos & Coleções',
    desc: 'Campanhas criativas conectando sua linha de produtos a signos, arquétipos, datas sazonais e estilo de vida real.',
    type: 'Publicidade' as const
  },
  {
    icon: MapPin,
    title: 'Experiências & Hospitalidade',
    desc: 'Cobertura editorial de pousadas, hotéis boutique, spas, restaurantes e espaços que buscam público qualificado.',
    type: 'Divulgação' as const
  },
  {
    icon: Layers,
    title: 'Ativações & Co-branding',
    desc: 'Encontros presenciais com a Patota Astral, ações com comissão recorrente ou projetos personalizados de longo prazo.',
    type: 'Personalizado' as const
  }
];

export const ParceriasView: React.FC<ParceriasViewProps> = () => {
  // Lightbox para galeria dos mosaicos
  const [lightboxState, setLightboxState] = useState<{
    brand: string;
    photos: string[];
    index: number;
  } | null>(null);

  // Estados do Formulário de Proposta (foco inicial em Publicidade)
  const [nome, setNome] = useState('');
  const [sobrenome, setSobrenome] = useState('');
  const [empresa, setEmpresa] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [tipoParceria, setTipoParceria] = useState<'Publicidade' | 'Permuta' | 'Divulgação' | 'Personalizado'>('Publicidade');
  const [detalhesParceria, setDetalhesParceria] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formSuccess, setFormSuccess] = useState(false);

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const scrollToFormWithCategory = (
    type: 'Publicidade' | 'Permuta' | 'Divulgação' | 'Personalizado',
    contextHint?: string
  ) => {
    setTipoParceria(type);
    if (contextHint && !detalhesParceria) {
      setDetalhesParceria(`Interesse em ação semelhante ao case: ${contextHint}. `);
    }
    scrollToSection('formulario-parceria-comercial');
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
        `Publicidade & Parceria — ${empresa} (${tipoParceria})`
      );

      setFormSuccess(true);

      const msg = `Olá, Bianca! Gostaria de enviar uma proposta de *${tipoParceria}* para a marca *${empresa}*.\n\n*Contato:* ${nome} ${sobrenome}\n*E-mail:* ${email}\n*WhatsApp:* ${whatsapp}\n*Detalhes da Proposta:* ${detalhesParceria || 'Gostaria de receber o mídia kit completo e conversar sobre formatos disponíveis.'}`;
      const waUrl = `https://wa.me/${SITE_CONFIG.whatsappNumberRaw}?text=${encodeURIComponent(msg)}`;

      setTimeout(() => {
        window.open(waUrl, '_blank');
      }, 500);
    } catch (err) {
      console.warn('[ParceriasView] Erro ao enviar proposta:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Mosaico fotográfico orgânico adaptado a 3, 4 ou 5 imagens
  const renderCaseMosaic = (brand: string, photos: string[], variantIndex = 0) => {
    const count = photos.length;
    const openAt = (idx: number) => setLightboxState({ brand, photos, index: idx });

    const PhotoTile = ({ src, idx, className = '' }: { src: string; idx: number; className?: string }) => (
      <button
        type="button"
        onClick={() => openAt(idx)}
        className={`group relative overflow-hidden rounded-2xl bg-[#EFE9DF] border border-[#E6DEC9]/80 focus:outline-none focus:ring-2 focus:ring-[#F0B55E] cursor-pointer ${className}`}
        aria-label={`Ampliar foto ${idx + 1} de ${brand}`}
      >
        <img
          src={src}
          alt={`${brand} — foto ${idx + 1}`}
          loading="lazy"
          className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-[#2B2566]/0 group-hover:bg-[#2B2566]/18 transition-colors duration-300" />
      </button>
    );

    if (count === 5) {
      return (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
          <PhotoTile
            src={photos[0]}
            idx={0}
            className="col-span-2 md:row-span-2 aspect-[4/3] md:aspect-auto md:min-h-[300px]"
          />
          <PhotoTile src={photos[1]} idx={1} className="aspect-[4/3]" />
          <PhotoTile src={photos[2]} idx={2} className="aspect-[4/3]" />
          <PhotoTile src={photos[3]} idx={3} className="aspect-[4/3]" />
          <PhotoTile src={photos[4]} idx={4} className="aspect-[4/3]" />
        </div>
      );
    }

    if (count === 4) {
      const reversed = variantIndex % 2 === 1;
      return (
        <div className="grid grid-cols-2 md:grid-cols-12 gap-2.5">
          <PhotoTile
            src={photos[0]}
            idx={0}
            className={`col-span-2 md:col-span-6 aspect-[4/3] md:aspect-auto md:min-h-[280px] ${
              reversed ? 'md:order-2' : ''
            }`}
          />
          <div className={`col-span-2 md:col-span-6 grid grid-cols-2 gap-2.5 ${reversed ? 'md:order-1' : ''}`}>
            <PhotoTile src={photos[1]} idx={1} className="col-span-2 aspect-[16/9]" />
            <PhotoTile src={photos[2]} idx={2} className="aspect-[4/3]" />
            <PhotoTile src={photos[3]} idx={3} className="aspect-[4/3]" />
          </div>
        </div>
      );
    }

    // 3 fotos: mosaico editorial equilibrado
    return (
      <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5">
        <PhotoTile
          src={photos[0]}
          idx={0}
          className="col-span-2 sm:col-span-7 aspect-[4/3] sm:aspect-auto sm:min-h-[270px]"
        />
        <div className="col-span-2 sm:col-span-5 grid grid-cols-2 sm:grid-cols-1 gap-2.5">
          <PhotoTile src={photos[1]} idx={1} className="aspect-[4/3] sm:aspect-[16/10]" />
          <PhotoTile src={photos[2]} idx={2} className="aspect-[4/3] sm:aspect-[16/10]" />
        </div>
      </div>
    );
  };

  return (
    <div className="bg-[#FAF8F5] text-[#2B2566] min-h-screen py-8 sm:py-14 px-4 sm:px-6 lg:px-8 font-sans overflow-hidden relative">
      {/* Órbitas Sutis de Fundo */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden select-none">
        <div className="absolute top-24 right-[-90px] w-96 h-96 rounded-full border border-[#F0B55E]/15 opacity-40 animate-celestial-orbit-slow" />
        <div className="absolute top-1/2 left-[-110px] w-[500px] h-[500px] rounded-full border border-[#8C987F]/10 opacity-45 animate-celestial-orbit-reverse" />
      </div>

      <div className="mx-auto max-w-6xl space-y-14 sm:space-y-20 relative z-10">
        {/* =========================================================================
            1. HERO MÍDIA KIT — INFLUENCIADORA DE NICHO & MÉTRICAS DO INSTAGRAM
            ========================================================================= */}
        <RevealOnScroll delayMs={40}>
          <section className="relative rounded-[32px] bg-gradient-to-br from-[#231D54] via-[#2B2566] to-[#372F7A] text-white p-7 sm:p-11 lg:p-13 shadow-[0_24px_60px_rgba(43,37,102,0.22)] border border-[#F0B55E]/25 overflow-hidden">
            {/* Acentos Visuais Celestes */}
            <div className="absolute -top-28 -right-24 w-96 h-96 rounded-full border border-[#F0B55E]/30 pointer-events-none" />
            <div className="absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-[#F0B55E]/10 blur-3xl pointer-events-none" />

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              {/* Coluna Esquerda: Posicionamento de Influenciadora de Nicho */}
              <div className="lg:col-span-6 space-y-5">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-[#F0B55E]/40 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5CA75]">
                  <Instagram className="h-3.5 w-3.5 text-[#F0B55E]" />
                  <span>MÍDIA KIT • PUBLICIDADE &amp; PARCERIAS</span>
                </div>

                <h1 className="font-heading text-3xl sm:text-5xl font-bold tracking-tight leading-[1.12]">
                  Influência de nicho que gera{' '}
                  <span className="text-[#F0B55E]">desejo e venda real</span>
                </h1>

                <p className="text-sm sm:text-[15.5px] text-[#E6E1D8] leading-relaxed">
                  O perfil <strong>@tofoli.bianca</strong> é uma vitrine extremamente bem posicionada em <strong>astrologia na rotina, bem-estar, desenvolvimento pessoal e lifestyle</strong>. Em vez de alcance genérico, sua marca conversa diretamente com uma comunidade fiel, engajada e com alto poder de decisão — que confia nas recomendações da Bianca e converte em vendas rastreáveis.
                </p>

                {/* Categorias de Nicho do Perfil */}
                <div className="flex flex-wrap gap-2">
                  {[
                    'Astrologia na Rotina',
                    'Desenvolvimento Pessoal',
                    'Lifestyle & Bem-Estar',
                    'Podcast & Conteúdo Autoral'
                  ].map((cat) => (
                    <span
                      key={cat}
                      className="text-[11px] font-medium px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[#F5EFE6]"
                    >
                      {cat}
                    </span>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => scrollToFormWithCategory('Publicidade')}
                    className="px-6 py-3.5 rounded-full bg-[#F0B55E] hover:bg-[#e5a84c] text-[#2B2566] font-extrabold text-xs sm:text-[13px] uppercase tracking-wider shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Anunciar com Bianca</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => scrollToSection('secao-cases-publicidade')}
                    className="px-6 py-3.5 rounded-full bg-white/10 hover:bg-white/15 text-white border border-white/25 font-bold text-xs sm:text-[13px] uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Ver Cases &amp; Resultados</span>
                  </button>
                </div>
              </div>

              {/* Coluna Direita: Dashboard Elegante de Métricas do Instagram */}
              <div className="lg:col-span-6">
                <div className="rounded-[26px] bg-white/[0.08] backdrop-blur-md border border-white/20 p-5 sm:p-6 space-y-5 shadow-2xl">
                  {/* Cabeçalho do Perfil */}
                  <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/15">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={BRAND_ASSETS.biancaPhoto}
                        alt="Bianca Tofoli — @tofoli.bianca"
                        className="w-12 h-12 rounded-full object-cover border-2 border-[#F0B55E] shrink-0"
                        style={{ objectPosition: '50% 15%' }}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-heading text-base sm:text-lg font-bold text-white truncate">
                            @tofoli.bianca
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F0B55E] text-[#2B2566] text-[10px] font-black shrink-0">
                            B+
                          </span>
                        </div>
                        <p className="text-[11px] text-[#DAD2C4] truncate">
                          Bianca Tofoli | Casa 6 — Astrologia na rotina
                        </p>
                      </div>
                    </div>

                    <a
                      href={SITE_CONFIG.instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 inline-flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wider text-[#F5CA75] hover:text-white bg-white/10 px-3 py-1.5 rounded-full border border-white/15 transition-colors"
                    >
                      <span>Perfil</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>

                  {/* 4 Métricas Principais do Instagram */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-white/[0.09] border border-white/12 p-4 space-y-1">
                      <div className="flex items-center justify-between text-[#F5CA75]">
                        <span className="text-[10px] font-bold uppercase tracking-wider">Seguidores</span>
                        <Users className="h-3.5 w-3.5" />
                      </div>
                      <span className="font-heading text-2xl sm:text-3xl font-extrabold text-white block">
                        10.4K+
                      </span>
                      <span className="text-[10.5px] text-[#DAD2C4] block">
                        Base nichada • +69 em 14 dias
                      </span>
                    </div>

                    <div className="rounded-2xl bg-white/[0.09] border border-white/12 p-4 space-y-1">
                      <div className="flex items-center justify-between text-[#F5CA75]">
                        <span className="text-[10px] font-bold uppercase tracking-wider">Engajamento</span>
                        <Heart className="h-3.5 w-3.5" />
                      </div>
                      <span className="font-heading text-2xl sm:text-3xl font-extrabold text-white block">
                        1,1%
                      </span>
                      <span className="text-[10.5px] text-[#DAD2C4] block">
                        ~95 curtidas • ~19 coment./post
                      </span>
                    </div>

                    <div className="rounded-2xl bg-white/[0.09] border border-white/12 p-4 space-y-1">
                      <div className="flex items-center justify-between text-[#F5CA75]">
                        <span className="text-[10px] font-bold uppercase tracking-wider">Consistência</span>
                        <Award className="h-3.5 w-3.5" />
                      </div>
                      <span className="font-heading text-2xl sm:text-3xl font-extrabold text-white block">
                        1.065
                      </span>
                      <span className="text-[10.5px] text-[#DAD2C4] block">
                        Posts de autoridade • Nota B+
                      </span>
                    </div>

                    <div className="rounded-2xl bg-[#F0B55E]/20 border border-[#F0B55E]/45 p-4 space-y-1">
                      <div className="flex items-center justify-between text-[#F5CA75]">
                        <span className="text-[10px] font-bold uppercase tracking-wider">Conversão Real</span>
                        <ShoppingBag className="h-3.5 w-3.5" />
                      </div>
                      <span className="font-heading text-2xl sm:text-3xl font-extrabold text-[#F5CA75] block">
                        R$ 10 mil+
                      </span>
                      <span className="text-[10.5px] text-white/90 block">
                        Em um único Reels • 82+ vendas
                      </span>
                    </div>
                  </div>

                  {/* Ecossistema Multiplataforma Complementar */}
                  <div className="pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#DAD2C4]">
                    <span className="font-semibold text-white/90">Canais em expansão:</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 text-white text-[10.5px] font-semibold">
                        <Instagram className="h-3 w-3 text-[#F0B55E]" />
                        Instagram (Foco)
                      </span>
                      <a
                        href={SITE_CONFIG.youtubeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white text-[10.5px] font-medium transition-colors"
                      >
                        <Youtube className="h-3 w-3 text-[#F0B55E]" />
                        YouTube
                      </a>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 text-white text-[10.5px] font-medium">
                        <Video className="h-3 w-3 text-[#F0B55E]" />
                        TikTok
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </RevealOnScroll>

        {/* =========================================================================
            2. POR QUE ANUNCIAR EM UM PERFIL DE NICHO? (3 PILARES COMERCIAIS)
            ========================================================================= */}
        <RevealOnScroll delayMs={60}>
          <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                icon: Compass,
                title: 'Público Nichado & Fiel',
                desc: 'Comunidade altamente qualificada interessada em moda, autocuidado, bem-estar, maternidade, turismo e desenvolvimento pessoal — pronta para comprar de marcas com afinidade.'
              },
              {
                icon: TrendingUp,
                title: 'Conversão Acima da Média',
                desc: 'Em perfis de nicho com confiança consolidada, cada visualização vale muito mais: nossos cases entregam de 15 a 43 vendas diretas por ação, com cupons rastreados.'
              },
              {
                icon: Sparkles,
                title: 'Conteúdo Autoral que Conecta',
                desc: 'Sua marca entra na rotina da audiência com narrativa inteligente — unindo signos, estilo de vida e verdade emocional, sem parecer propaganda forçada.'
              }
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="bg-white/95 rounded-[24px] border border-[#EADBCC]/80 p-6 shadow-[0_8px_28px_rgba(43,37,102,0.04)] space-y-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#FAF6EE] border border-[#E7DEC9] flex items-center justify-center">
                    <Icon className="h-5 w-5 text-[#D99126]" />
                  </div>
                  <h2 className="font-heading text-lg font-bold text-[#2B2566]">{item.title}</h2>
                  <p className="text-xs sm:text-[13.5px] text-[#423C7B] leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </section>
        </RevealOnScroll>

        {/* =========================================================================
            3. PORTFÓLIO DE PUBLICIDADES COM RESULTADOS COMPROVADOS (MOSAICO + MÉTRICAS)
            ========================================================================= */}
        <section id="secao-cases-publicidade" className="space-y-8 scroll-mt-24">
          <RevealOnScroll delayMs={60}>
            <div className="text-center max-w-3xl mx-auto space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#8C987F] block">
                PORTFÓLIO DE PUBLICIDADE • RESULTADOS REAIS
              </span>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold text-[#2B2566] tracking-tight">
                Campanhas de Publicidade &amp; Conversão
              </h2>
              <p className="text-xs sm:text-sm text-[#423C7B] max-w-2xl mx-auto">
                Cases reais de marcas que anunciaram no Instagram da Bianca Tofoli e transformaram alcance qualificado em engajamento, cupons e vendas diretas. Clique em qualquer foto para ampliar.
              </p>
            </div>
          </RevealOnScroll>

          <div className="space-y-8">
            {PUBLI_CASES.map((publi, idx) => (
              <RevealOnScroll key={publi.id} delayMs={idx * 70}>
                <article className="bg-white/95 backdrop-blur-xs rounded-[28px] border border-[#EADBCC]/85 p-5 sm:p-8 shadow-[0_14px_40px_rgba(43,37,102,0.05)] hover:shadow-[0_20px_50px_rgba(43,37,102,0.09)] transition-all duration-400 space-y-6">
                  {/* Cabeçalho + Destaque de Resultado Comercial */}
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-5 border-b border-[#EFE8DC]">
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8C987F] block">
                        {publi.tag}
                      </span>
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <h3 className="font-heading text-2xl sm:text-3xl font-bold text-[#2B2566]">
                          {publi.brand}
                        </h3>
                        <span className="text-xs font-semibold text-[#7D7699]">{publi.handle}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-[#534D6B]">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#FAF8F5] border border-[#EADBCC] font-semibold text-[#2B2566]">
                          Formato: {publi.format}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#FAF8F5] border border-[#EADBCC]">
                          {publi.period}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#FAF8F5] border border-[#EADBCC]">
                          Base na época: {publi.followersAtTime}
                        </span>
                      </div>
                    </div>

                    {/* Selo de Resultado Comercial */}
                    <div className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#2B2566] to-[#3A3280] text-[#F5CA75] border border-[#F0B55E]/40 shadow-md self-start">
                      <ShoppingBag className="h-4 w-4 text-[#F0B55E] shrink-0" />
                      <span className="text-xs font-extrabold tracking-wide">{publi.resultBadge}</span>
                    </div>
                  </div>

                  {/* Descrição Editorial + Painel de Métricas */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <div className="lg:col-span-6 space-y-3">
                      <p className="text-xs sm:text-[14px] text-[#423C7B] leading-relaxed">
                        {publi.description}
                      </p>
                      <div className="rounded-2xl bg-[#FAF8F5] border-l-[3px] border-l-[#F0B55E] border border-[#EADBCC]/80 px-4 py-3 text-xs text-[#534D6B] leading-relaxed">
                        <strong className="text-[#2B2566] block mb-0.5 text-[11px] uppercase tracking-wider">
                          Destaque de Performance
                        </strong>
                        {publi.executiveNote}
                      </div>
                    </div>

                    {/* Grid de 4 KPIs da Campanha */}
                    <div className="lg:col-span-6 space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5">
                        {publi.metrics.map((metric) => (
                          <div
                            key={metric.label}
                            className="rounded-2xl bg-[#FAF8F5] border border-[#EADBCC]/80 px-4 py-3 text-center sm:text-left"
                          >
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#8C987F] block">
                              {metric.label}
                            </span>
                            <span className="font-heading text-xl sm:text-2xl font-extrabold text-[#2B2566] block mt-0.5">
                              {metric.value}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => scrollToFormWithCategory(publi.formType, publi.brand)}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#F0B55E] hover:bg-[#e3a649] text-[#2B2566] font-extrabold text-[11px] uppercase tracking-wider shadow-xs transition-all cursor-pointer"
                        >
                          <span>Quero uma publi como essa</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Mosaico Fotográfico Orgânico */}
                  {renderCaseMosaic(publi.brand, publi.photos, idx)}
                </article>
              </RevealOnScroll>
            ))}
          </div>
        </section>

        {/* =========================================================================
            4. PARCERIAS DE EXPERIÊNCIA, HOSPITALIDADE & ATIVAÇÕES PRESENCIAIS
            ========================================================================= */}
        <section className="space-y-8">
          <RevealOnScroll delayMs={60}>
            <div className="text-center max-w-3xl mx-auto space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#8C987F] block">
                EXPERIÊNCIAS, TURISMO &amp; COMUNIDADE
              </span>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold text-[#2B2566] tracking-tight">
                Parcerias de Experiência &amp; Ativações
              </h2>
              <p className="text-xs sm:text-sm text-[#423C7B] max-w-2xl mx-auto">
                Além das publis digitais, Bianca conecta marcas de hospitalidade, bem-estar e negócios locais à sua audiência por meio de coberturas presenciais e experiências exclusivas.
              </p>
            </div>
          </RevealOnScroll>

          <div className="space-y-8">
            {EXPERIENCE_CASES.map((exp, idx) => (
              <RevealOnScroll key={exp.id} delayMs={idx * 80}>
                <article className="bg-white/95 backdrop-blur-xs rounded-[28px] border border-[#EADBCC]/85 p-5 sm:p-8 shadow-[0_14px_38px_rgba(43,37,102,0.04)] hover:shadow-[0_20px_48px_rgba(43,37,102,0.08)] transition-all duration-400 space-y-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#EFE8DC]">
                    <div className="space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8C987F] block">
                        {exp.tag}
                      </span>
                      <h3 className="font-heading text-2xl sm:text-3xl font-bold text-[#2B2566]">
                        {exp.brand}
                      </h3>
                      <p className="text-xs font-semibold text-[#7D7699]">{exp.subtitle}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => scrollToFormWithCategory(exp.formType, exp.brand)}
                      className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#2B2566] hover:bg-[#1E1B4B] text-[#F0B55E] font-bold text-[11px] uppercase tracking-wider shadow-xs transition-all cursor-pointer self-start md:self-center"
                    >
                      <span>Propor ação semelhante</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                    <p className="lg:col-span-7 text-xs sm:text-[14px] text-[#423C7B] leading-relaxed">
                      {exp.description}
                    </p>
                    <ul className="lg:col-span-5 space-y-2 rounded-2xl bg-[#FAF8F5] border border-[#EADBCC]/80 p-4">
                      {exp.highlights.map((h) => (
                        <li key={h} className="flex items-start gap-2 text-xs text-[#2B2566] font-medium">
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#8C987F] shrink-0 mt-0.5" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {renderCaseMosaic(exp.brand, exp.photos, idx)}
                </article>
              </RevealOnScroll>
            ))}
          </div>
        </section>

        {/* =========================================================================
            5. FORMATOS DE PUBLICIDADE & PARCERIA DISPONÍVEIS
            ========================================================================= */}
        <RevealOnScroll delayMs={80}>
          <section className="bg-white/95 rounded-[28px] border border-[#EADBCC]/80 p-6 sm:p-9 shadow-[0_12px_34px_rgba(43,37,102,0.04)] space-y-6">
            <div className="text-center max-w-2xl mx-auto space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#8C987F] block">
                COMO PODEMOS TRABALHAR JUNTOS
              </span>
              <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#2B2566]">
                Formatos de Publicidade &amp; Parcerias
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {AD_FORMATS.map((fmt) => {
                const Icon = fmt.icon;
                return (
                  <button
                    key={fmt.title}
                    type="button"
                    onClick={() => scrollToFormWithCategory(fmt.type, fmt.title)}
                    className="text-left rounded-2xl bg-[#FAF8F5] hover:bg-white border border-[#EADBCC]/80 hover:border-[#F0B55E] p-5 space-y-2.5 transition-all hover:shadow-md cursor-pointer flex flex-col justify-between group"
                  >
                    <div className="space-y-2.5">
                      <div className="w-10 h-10 rounded-xl bg-white border border-[#EADBCC] flex items-center justify-center group-hover:scale-105 transition-transform">
                        <Icon className="h-5 w-5 text-[#2B2566]" />
                      </div>
                      <h3 className="font-heading text-base font-bold text-[#2B2566]">{fmt.title}</h3>
                      <p className="text-xs text-[#534D6B] leading-relaxed">{fmt.desc}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#C4821B] pt-2">
                      <span>Solicitar formato</span>
                      <ArrowRight className="h-3 w-3" />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </RevealOnScroll>

        {/* =========================================================================
            6. FORMULÁRIO FINAL DE PROPOSTA DE PUBLICIDADE & PARCERIA
            ========================================================================= */}
        <RevealOnScroll delayMs={100}>
          <section id="formulario-parceria-comercial" className="space-y-6 pt-2 max-w-3xl mx-auto scroll-mt-24">
            <div className="bg-gradient-to-r from-[#2B2566] via-[#382D78] to-[#2B2566] text-white rounded-3xl p-8 sm:p-10 text-center space-y-2.5 shadow-2xl border border-[#F0B55E]/30 relative overflow-hidden">
              <div className="absolute top-0 right-1/4 w-72 h-72 bg-[#F0B55E]/10 rounded-full blur-3xl pointer-events-none" />
              <span className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#F0B55E] block">
                ANUNCIE PARA UMA COMUNIDADE QUE CONSOME
              </span>
              <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#F0B55E] tracking-tight">
                Vamos criar uma campanha juntos?
              </h2>
              <p className="text-xs sm:text-sm text-[#DAD2C4] max-w-xl mx-auto font-normal leading-relaxed">
                Envie os dados da sua marca ou negócio. Retornamos via WhatsApp com disponibilidade, formatos e proposta personalizada de publicidade ou parceria.
              </p>
            </div>

            <div className="bg-white/95 backdrop-blur-xs rounded-[28px] sm:rounded-3xl border border-[#EADBCC]/80 p-6 sm:p-10 shadow-[0_16px_40px_rgba(43,37,102,0.05)] space-y-6">
              {formSuccess ? (
                <div className="p-6 rounded-2xl bg-green-50 border border-green-200 text-center space-y-3">
                  <CheckCircle2 className="h-8 w-8 text-green-600 mx-auto" />
                  <h4 className="font-heading text-lg font-bold text-green-900">
                    Proposta Registrada com Sucesso!
                  </h4>
                  <p className="text-xs text-green-800 max-w-md mx-auto">
                    Redirecionando para a conversa no WhatsApp da Bianca Tofoli com sua proposta preenchida. Caso a janela não abra automaticamente, clique abaixo:
                  </p>
                  <a
                    href={`https://wa.me/${SITE_CONFIG.whatsappNumberRaw}?text=${encodeURIComponent(
                      `Olá, Bianca! Gostaria de conversar sobre uma proposta de ${tipoParceria} para a marca ${empresa}.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-[#25D366] text-white px-6 py-3 text-xs font-bold uppercase tracking-wider shadow-md hover:bg-[#20ba5a]"
                  >
                    <MessageCircle className="h-4 w-4 fill-white" />
                    <span>Abrir Conversa no WhatsApp</span>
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
                      <label className="text-xs font-bold text-[#2B2566]">Nome da Marca ou Empresa *</label>
                      <input
                        type="text"
                        required
                        placeholder="Nome da sua marca ou @instagram"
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
                    <label className="text-xs font-bold text-[#2B2566]">E-mail para Contato *</label>
                    <input
                      type="email"
                      required
                      placeholder="seuemail@marca.com.br"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-[#DAD2C4] bg-[#FAF8F5] text-xs text-[#2B2566] focus:outline-none focus:border-[#F0B55E] focus:bg-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#2B2566]">Modalidade Desejada *</label>
                    <select
                      value={tipoParceria}
                      onChange={(e) => setTipoParceria(e.target.value as any)}
                      className="w-full px-4 py-2.5 rounded-xl border border-[#DAD2C4] bg-[#FAF8F5] text-xs text-[#2B2566] focus:outline-none focus:border-[#F0B55E] focus:bg-white cursor-pointer"
                    >
                      <option value="Publicidade">Publicidade no Instagram (Reels, Feed &amp; Stories)</option>
                      <option value="Divulgação">Experiência &amp; Hospitalidade (Cobertura de espaço/marca)</option>
                      <option value="Personalizado">Ativação Presencial / Co-branding / Comissão</option>
                      <option value="Permuta">Permuta Estratégica</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#2B2566]">
                      Conte sobre sua marca, objetivo e período da campanha
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Descreva seu produto ou serviço, objetivo da publicidade (vendas, lançamento, posicionamento) e datas ideais..."
                      value={detalhesParceria}
                      onChange={(e) => setDetalhesParceria(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-[#DAD2C4] bg-[#FAF8F5] text-xs text-[#2B2566] focus:outline-none focus:border-[#F0B55E] focus:bg-white resize-none"
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-4 px-6 rounded-full bg-[#25D366] hover:bg-[#20ba5a] text-white font-extrabold text-sm uppercase tracking-wider shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98 disabled:opacity-50"
                    >
                      <MessageCircle className="h-5 w-5 fill-white" />
                      <span>{isSubmitting ? 'ENVIANDO...' : 'ENVIAR PROPOSTA DE PUBLICIDADE / PARCERIA'}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </form>
              )}
            </div>
          </section>
        </RevealOnScroll>
      </div>

      {/* Lightbox Navegável para Fotos dos Cases */}
      {lightboxState && (
        <div
          className="fixed inset-0 z-50 bg-[#1B1740]/90 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
          onClick={() => setLightboxState(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Galeria de fotos — ${lightboxState.brand}`}
        >
          <div
            className="relative max-w-5xl w-full flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between text-white px-1">
              <div>
                <p className="font-heading text-base sm:text-lg font-bold">{lightboxState.brand}</p>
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
                alt={`${lightboxState.brand} — foto ${lightboxState.index + 1}`}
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
