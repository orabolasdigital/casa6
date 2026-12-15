/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Serviço Unificado de Gestão de Conteúdo dos Serviços (Firestore: 'servicos_cms' + LocalStorage)
 *
 * Garante espelhamento 100% fiel entre o Painel de Controle (SERVIÇOS) e as Páginas Públicas:
 * - servicos_cms/atendimentos  <-> /atendimentos
 * - servicos_cms/palestras     <-> /palestras
 * - servicos_cms/parcerias     <-> /parcerias
 * - servicos_cms/patota        <-> /patota
 * - servicos_cms/bussola       <-> /bussola
 */

import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { db, isFirebaseReady } from './firebase';
import { AtendimentoProduct, CATALOG_ATENDIMENTOS } from './catalogService';

const CMS_COLLECTION = 'servicos_cms';
const CMS_SCHEMA_VERSION = 2;
const TEXT_CLEANUP_SCHEMA_VERSION = 6;
const PATOTA_SCHEMA_VERSION = 6;

const LS_KEYS = {
  atendimentos: 'casa6_cms_v2_atendimentos',
  palestras: 'casa6_cms_v2_palestras',
  parcerias: 'casa6_cms_v2_parcerias',
  patota: 'casa6_cms_v2_patota',
  bussola: 'casa6_cms_v2_bussola'
} as const;

// ============================================================================
// TIPOS — 1. ATENDIMENTOS
// ============================================================================
export interface AtendimentosCMSData {
  schemaVersion: number;
  eyebrow: string;
  title: string;
  subtitle: string;
  items: AtendimentoProduct[];
  updatedAt?: string;
}

// ============================================================================
// TIPOS — 2. PALESTRAS
// ============================================================================
export interface PalestraEventCaseCMS {
  id: string;
  category: string;
  title: string;
  iconType: 'public' | 'corporate' | 'experience';
  photos: string[];
}

export interface PalestraReadyFormatCMS {
  id: string;
  badge: string;
  title: string;
  iconUrl: string;
  duration: string;
  summary: string;
  highlights: string[];
  formTheme: string;
}

export interface PalestraAdditionalThemeCMS {
  title: string;
  desc: string;
}

export interface PalestraKpiCMS {
  stat: string;
  label: string;
  desc: string;
  source: string;
  accent: string;
}

export interface PalestrasCMSData {
  schemaVersion: number;
  heroBadge: string;
  heroTitlePrefix: string;
  heroTitleHighlight: string;
  heroTitleSuffix: string;
  heroSubtitle: string;
  nr1Title: string;
  nr1Description: string;
  bioQuote: string;
  bioCredentials: string[];
  events: PalestraEventCaseCMS[];
  readyFormats: PalestraReadyFormatCMS[];
  additionalThemes: PalestraAdditionalThemeCMS[];
  kpis: PalestraKpiCMS[];
  whenToOffer: string[];
  updatedAt?: string;
}

// ============================================================================
// TIPOS — 3. PARCERIAS (MÍDIA KIT & PUBLICIDADE)
// ============================================================================
export interface ParceriaPubliCaseCMS {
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

export interface ParceriaExperienceCaseCMS {
  id: string;
  tag: string;
  brand: string;
  subtitle: string;
  description: string;
  highlights: string[];
  photos: string[];
  formType: 'Publicidade' | 'Permuta' | 'Divulgação' | 'Personalizado';
}

export interface ParceriasCMSData {
  schemaVersion: number;
  heroBadge: string;
  heroTitlePrefix: string;
  heroTitleHighlight: string;
  heroSubtitle: string;
  instagramHandle: string;
  instagramGrade: string;
  followersCount: string;
  followersNote: string;
  engagementRate: string;
  engagementNote: string;
  postsCount: string;
  postsNote: string;
  conversionHeadline: string;
  conversionNote: string;
  publiCases: ParceriaPubliCaseCMS[];
  experienceCases: ParceriaExperienceCaseCMS[];
  updatedAt?: string;
}

// ============================================================================
// TIPOS — 4. PATOTA ASTRAL
// ============================================================================
export interface PatotaPlanCMS {
  id: 'anual' | 'semestral' | 'trimestral';
  name: string;
  price: number;
  priceFormatted: string;
  periodText: string;
  badge: string;
  highlight: boolean;
  bonusGift?: string;
}

export interface PatotaBenefitCMS {
  icon3d: string;
  title: string;
  desc: string;
}

export interface PatotaEncounterPhotoCMS {
  id: string;
  url: string;
  alt: string;
}

export interface PatotaWhatsappTestimonialCMS {
  id: string;
  text: string;
  time: string;
  reaction?: string;
  reply?: {
    text: string;
    time: string;
  };
}

export interface PatotaCMSData {
  schemaVersion: number;
  heroTitle: string;
  heroQuote: string;
  aboutTitle: string;
  aboutParagraphs: string[];
  encountersBadge: string;
  encountersTitle: string;
  encountersParagraphs: string[];
  encounterPhotos: PatotaEncounterPhotoCMS[];
  bannerHeadline: string;
  bannerSubtitle: string;
  plans: PatotaPlanCMS[];
  benefits: PatotaBenefitCMS[];
  whatsappTestimonials: PatotaWhatsappTestimonialCMS[];
  updatedAt?: string;
}

// ============================================================================
// TIPOS — 5. BÚSSOLA
// ============================================================================
export interface BussolaProductCMS {
  id: 'profissional' | 'amorosa' | 'pessoal' | 'reconexao';
  name: string;
  tag: string;
  price: number;
  iconEmoji: string;
  subtitle: string;
  question: string;
  description: string;
  learnings: string[];
  closing: string;
}

export interface BussolaCMSData {
  schemaVersion: number;
  catalog: BussolaProductCMS[];
  updatedAt?: string;
}

// ============================================================================
// DADOS PADRÃO OFICIAIS (100% ESPELHADOS COM O SITE PUBLICADO)
// ============================================================================

export const DEFAULT_ATENDIMENTOS_CMS: AtendimentosCMSData = {
  schemaVersion: CMS_SCHEMA_VERSION,
  eyebrow: 'CONSULTAS & ATENDIMENTOS ASTROLÓGICOS',
  title: 'Nossos Atendimentos',
  subtitle:
    'Consultas individuais personalizadas com Bianca Tofoli. Selecione o atendimento ideal para o seu momento e conclua com pagamento seguro via Mercado Pago.',
  items: CATALOG_ATENDIMENTOS
};

export const DEFAULT_PALESTRAS_CMS: PalestrasCMSData = {
  schemaVersion: TEXT_CLEANUP_SCHEMA_VERSION,
  heroBadge: 'NR-1 & SAÚDE MENTAL • DESENVOLVIMENTO HUMANO NAS EMPRESAS',
  heroTitlePrefix: 'Soluções em ',
  heroTitleHighlight: 'Desenvolvimento Humano',
  heroTitleSuffix: ' para empresas',
  heroSubtitle:
    'Palestras, vivências e workshops conduzidos por Bianca Tofoli para alinhar pessoas, clareza emocional e resultados na vida real, apoiando sua organização na gestão de riscos psicossociais (NR-1) com leveza, profundidade e aplicação imediata.',
  nr1Title: 'Gestão de Riscos Psicossociais na prática',
  nr1Description:
    'A atualização da Norma Regulamentadora NR-1 tornou obrigatório o cuidado ativo com a saúde mental e a prevenção de riscos psicossociais no ambiente de trabalho. Nossas palestras e workshops entregam ações concretas de prevenção ao estresse, autorregulação emocional e segurança psicológica para fortalecer o PGR e o clima organizacional.',
  bioQuote: 'Posso servir e cuidar através de processos de autoconhecimento.',
  bioCredentials: [
    'Enfermeira, formada pela UNESP (2012)',
    'MBA em Gestão de Negócios pela FIA',
    '10 Anos atuando em Gestão de Pessoas',
    'Astróloga & Facilitadora de Autoconhecimento'
  ],
  events: [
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
        'https://static.wixstatic.com/media/02c8e0_e08601306b76494286c59895a002e9da~mv2.jpg'
      ]
    }
  ],
  readyFormats: [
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
  ],
  additionalThemes: [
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
  ],
  kpis: [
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
  ],
  whenToOffer: [
    'Adequação à NR-1',
    'Setembro Amarelo & Saúde Mental',
    'Cenários de Turnover alto',
    'Aprofundamento de Lideranças',
    'Alinhamento de Cultura & Time',
    'Team Building para Conexão',
    'Mês das Mulheres',
    'Encerramento ou Início de Ano',
    'Presente do gestor para a equipe'
  ]
};

export const DEFAULT_PARCERIAS_CMS: ParceriasCMSData = {
  schemaVersion: TEXT_CLEANUP_SCHEMA_VERSION,
  heroBadge: 'MÍDIA KIT • PUBLICIDADE & PARCERIAS',
  heroTitlePrefix: 'Influência de nicho que gera ',
  heroTitleHighlight: 'desejo e conversão real',
  heroSubtitle:
    'O perfil @tofoli.bianca é uma vitrine extremamente bem posicionada em astrologia na rotina, bem-estar, desenvolvimento pessoal e lifestyle. Em vez de alcance genérico, sua marca conversa diretamente com uma comunidade fiel, engajada e com alto poder de decisão, que confia nas recomendações da Bianca e converte acima da média do mercado.',
  instagramHandle: '@tofoli.bianca',
  instagramGrade: 'B+',
  followersCount: '10.4K+',
  followersNote: 'Base nichada • +69 em 14 dias',
  engagementRate: '1,1%',
  engagementNote: '~95 curtidas • ~19 coment./post',
  postsCount: '1.065',
  postsNote: 'Posts de autoridade • Nota B+',
  conversionHeadline: '4,9%',
  conversionNote: 'Taxa média de conversão • até R$ 10 mil/ação',
  publiCases: [
    {
      id: 'publi-nappo',
      tag: 'LANÇAMENTO DE COLEÇÃO • MODA & ASTROLOGIA',
      brand: 'Nappô (por Bia Napolitano)',
      handle: '@nappo | Bia Napolitano',
      period: 'Junho de 2026',
      format: 'Reels',
      followersAtTime: '9.950 seguidores',
      description:
        'Campanha de lançamento da coleção Zodíaco, assinada pela influenciadora Bia Napolitano (5M+ de seguidores). Em um Reels autoral de alta conexão, Bianca uniu a estética autêntica da marca ao universo astrológico, traduzindo a essência de cada signo em peças cheias de personalidade e desejo imediato de compra.',
      resultBadge: '6,1% de conversão • R$ 10 mil em retorno direto',
      executiveNote:
        'Maior volume de visualizações (15,6 mil), interações (707) e retorno financeiro direto reportado no portfólio (R$ 10 mil), alcançando 6,1% de conversão sobre o público engajado.',
      metrics: [
        { label: 'Visualizações', value: '15,6 mil' },
        { label: 'Alcance', value: '2,8 mil' },
        { label: 'Engajamento', value: '707' },
        { label: 'Conversão', value: '6,1%' }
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
        'Campanha autoral conectada à rotina real da maternidade e do puerpério. Com sensibilidade, verdade e identificação imediata, o conteúdo celebrou o conforto, o acolhimento e a autoestima da mulher no pós-parto, mostrando como vestir-se bem em casa faz toda a diferença nos dias com o bebê.',
      resultBadge: '4,9% de conversão • cupons rastreados',
      executiveNote:
        'Entrega focada exclusivamente em Feed com visualizações e engajamento acima da média de 30 dias do formato e taxa de conversão de 4,9% 100% rastreada por cupom.',
      metrics: [
        { label: 'Visualizações', value: '5,4 mil' },
        { label: 'Alcance', value: '1,7 mil' },
        { label: 'Engajamento', value: '283' },
        { label: 'Conversão', value: '4,9%' }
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
        'Campanha afetiva de Dia das Mães unindo moda, estilo e astrologia. A partir da sinergia entre o signo da Bianca e o da sua mãe, cada bolsa da marca ganhou narrativa própria, revelando como a escolha do acessório traduz personalidade, presença e a essência única de cada mulher.',
      resultBadge: '3,7% de conversão direta confirmada',
      executiveNote:
        'Altíssima eficiência comercial: 7,2 mil visualizações, 403 interações e 3,7% de taxa de conversão mesmo quando a base era de 5.625 seguidores, provando a força da audiência nichada.',
      metrics: [
        { label: 'Visualizações', value: '7,2 mil' },
        { label: 'Alcance', value: '2,8 mil' },
        { label: 'Engajamento', value: '403' },
        { label: 'Conversão', value: '3,7%' }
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
  ],
  experienceCases: [
    {
      id: 'parceria-evento-totalpass',
      tag: 'DESTAQUE • ÚLTIMO EVENTO DO ANO • BEM-ESTAR CORPORATIVO',
      brand: 'Evento TotalPass',
      subtitle: 'Ativação especial de encerramento do ano unindo bem-estar, presença e astrologia',
      description:
        'Nosso último grande evento do ano em parceria com a TotalPass: uma experiência vibrante e acolhedora conectando saúde emocional, movimento e autoconhecimento para os participantes. Um fechamento de ciclo memorável com alta interação presencial e forte identificação com a proposta de bem-estar integral da marca.',
      highlights: [
        'Evento destaque de encerramento do ano com a TotalPass',
        'Conexão genuína entre bem-estar físico, saúde mental e autoconhecimento',
        'Cobertura editorial em destaque com alta repercussão orgânica'
      ],
      photos: [
        'https://static.wixstatic.com/media/02c8e0_3e95f209f63c46909e09f34b95104b88~mv2.jpg',
        'https://static.wixstatic.com/media/02c8e0_d7f3e479c4904d34bbab0943ed43c442~mv2.jpg',
        'https://static.wixstatic.com/media/02c8e0_1775c89feb2a4c4dbf6ca8efd3088193~mv2.jpg',
        'https://static.wixstatic.com/media/02c8e0_04cf28663e7f44e89d852099a9aa238f~mv2.jpg'
      ],
      formType: 'Personalizado'
    },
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
  ]
};

export const DEFAULT_PATOTA_CMS: PatotaCMSData = {
  schemaVersion: PATOTA_SCHEMA_VERSION,
  heroTitle: 'Astrologia Diária por Assinatura',
  heroQuote:
    '"Conecte-se com as energias do céu e viva sua rotina com mais consciência, clareza e harmonia. Seja parte da nossa Patota Astral!"',
  aboutTitle: 'O que é a Patota Astral?',
  aboutParagraphs: [
    'A Patota Astral é um grupo VIP no WhatsApp, criado por mim, Bianca Tofoli, para pessoas que desejam navegar pela vida com mais leveza, integrando a astrologia à sua rotina diária. Esse grupo é perfeito para quem deseja entender melhor o clima do céu, como as energias do dia influenciam nosso humor, decisões, relacionamentos, trabalho e crescimento pessoal.',
    'Você receberá diariamente insights astrológicos sobre os trânsitos planetários e a lua do dia, além de orientações práticas sobre como usar essas energias a seu favor para decisões mais assertivas.'
  ],
  encountersBadge: 'CONEXÃO ALÉM DA TELA • ENCONTROS PRESENCIAIS',
  encountersTitle: 'A Patota também se encontra fora do WhatsApp',
  encountersParagraphs: [
    'Mais do que um grupo de mensagens diárias no WhatsApp, a Patota Astral é uma comunidade viva de pessoas que caminham juntas. Além da rotina de áudios diários, promovemos encontros presenciais pensados para que quem participa da Patota possa se conhecer olho no olho, compartilhar histórias e fortalecer os laços criados no dia a dia.',
    'São momentos cheios de leveza, abraços sinceros, risadas e trocas genuínas, onde a astrologia vira ponto de encontro para novas amizades e conversas que aquecem o coração.'
  ],
  encounterPhotos: [
    {
      id: 'encontro-patota-1',
      url: 'https://static.wixstatic.com/media/02c8e0_abb743585bc24aa2bedfbb7c761f1aa0~mv2.jpg',
      alt: 'Encontro Presencial da Patota Astral — Conexões e trocas ao vivo'
    },
    {
      id: 'encontro-patota-2',
      url: 'https://static.wixstatic.com/media/02c8e0_d333060edce84acd92279127e81158cb~mv2.jpg',
      alt: 'Encontro Presencial da Patota Astral — Comunidade reunida com Bianca Tofoli'
    },
    {
      id: 'encontro-patota-3',
      url: 'https://static.wixstatic.com/media/02c8e0_83df575b00f144218f357cbc1d3dd33c~mv2.jpg',
      alt: 'Encontro Presencial da Patota Astral — Momentos de acolhimento e partilha'
    },
    {
      id: 'encontro-patota-4',
      url: 'https://static.wixstatic.com/media/02c8e0_1c9f2f72a9244e19920f81df709bfc10~mv2.jpg',
      alt: 'Encontro Presencial da Patota Astral — Amizades que nascem além da tela'
    }
  ],
  bannerHeadline: 'Apenas R$ 1,50 por dia!',
  bannerSubtitle:
    'Menos que um cafézinho para ter a orientação astrológica diária da Bianca Tofoli guiando sua rotina, suas decisões e suas relações.',
  plans: [
    {
      id: 'anual',
      name: 'Plano Anual',
      price: 47.0,
      priceFormatted: 'R$ 47,00',
      periodText: 'por mês (renovação anual)',
      badge: 'R$ 1,50 por dia • Melhor Valor',
      highlight: true,
      bonusGift: 'Você ganha a Bússola Pessoal de presente ao assinar o plano anual.'
    },
    {
      id: 'semestral',
      name: 'Plano Semestral',
      price: 51.0,
      priceFormatted: 'R$ 51,00',
      periodText: 'por mês (renovação semestral)',
      badge: 'Mais Popular',
      highlight: false
    },
    {
      id: 'trimestral',
      name: 'Plano Trimestral',
      price: 53.0,
      priceFormatted: 'R$ 53,00',
      periodText: 'por mês (renovação trimestral)',
      badge: 'Mais Flexível',
      highlight: false
    }
  ],
  benefits: [
    {
      icon3d: 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@latest/assets/Crystal%20ball/3D/crystal_ball_3d.png',
      title: 'Previsões Diárias no WhatsApp',
      desc: 'Áudios matinais com os trânsitos da Lua, aspectos do céu e orientações práticas para seu dia.'
    },
    {
      icon3d: 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@latest/assets/Page%20facing%20up/3D/page_facing_up_3d.png',
      title: 'Materiais Exclusivos em PDF',
      desc: 'Rituais de lunação, guias astrológicos e tabelas práticas disponíveis para download.'
    },
    {
      icon3d: 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@latest/assets/Wrapped%20gift/3D/wrapped_gift_3d.png',
      title: 'Sorteios & Descontos',
      desc: 'Condições especiais em consultas individuais, na Lojinha e em futuros workshops da Casa 6.'
    },
    {
      icon3d: 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@latest/assets/Sparkling%20heart/3D/sparkling_heart_3d.png',
      title: 'Comunidade Acolhedora VIP',
      desc: 'Um ambiente seguro, sem julgamentos, com pessoas que compartilham da mesma busca por evolução.'
    }
  ],
  whatsappTestimonials: [
    {
      id: 'wa-patota-1',
      text: 'A patota astral já faz parte das minhas manhãs. As vezes só consigo ler, outras somente escutar, e de vez em quando leio e escuto a previsão do dia. Mas d uma forma ou outra fico sabendo por lá sobre a da energia do dia e isso dá uma boa consciência do q pode acontecer pra gente já ficar atento e até aproveitar melhor os momentos. Suas explicações tb são muito claras! Amo! 🤍',
      time: '08:42',
      reaction: '❤️'
    },
    {
      id: 'wa-patota-2',
      text: 'A patota astral faz toda a diferença na minha vida! Geralmente ouço/leio a noite ou bem de manhãzinha. As previsões me ajudam a entender melhor os desafios e oportunidades que surgem. É como ter um guia sempre à mão para navegar pelas mudanças e decisões. Obrigada, Bi ❤️',
      time: '12:03',
      reaction: '❤️'
    },
    {
      id: 'wa-patota-3',
      text: 'Mensagem sobre o prazer de participar da Patota diariamente...\n\nNa maior parte dos dias é o primeiro Bom dia que escuto e que só de ouvir já me acolho e me sinto acolhida.\nHoje faz.parte da minha rotina até pra conseguir me organizar e me preparar para o dia ou todo o resto.\nObrigada Patota por existir 💚',
      time: '09:14',
      reaction: '❤️'
    },
    {
      id: 'wa-patota-4',
      text: 'Bianca! Escrevendo aqui pela primeira vez. Faço parte da patota e quero te parabenizar pelo 1 ano e também te agradecer pelo conteúdo maravilhoso e as previsões diárias que tem sido tão importantes p mim. Por um mundo com mais pessoas como vc ❤️✨ obrigada!! Beijos',
      time: '09:56',
      reaction: '❤️',
      reply: {
        text: 'Ahhhhh mto obrigada 🙏',
        time: '09:58'
      }
    },
    {
      id: 'wa-patota-5',
      text: 'É um privilégio fazer parte da sua Patota Astral!\n\nTenho certeza, que não só para mim, mas para todos que fazem parte dessa sua Rede, se sentem acolhidos e ancorados pelos Astros através de suas previsões sempre repleta de verdade, amor e também de acolhimento!',
      time: '10:28',
      reaction: '💛'
    },
    {
      id: 'wa-patota-6',
      text: 'Oii\nSó queria passar pra te agradecer pelos áudios da patota astral!\nFaz muito diferença no dia a dia!!\nAinda mais que fiz a revolução solar com você, então sempre que você comenta algo, corro lá no pdf pra ler mais sobre\n\nE é incrível a conexão né?',
      time: '11:19',
      reaction: '❤️'
    },
    {
      id: 'wa-patota-7',
      text: 'Sua patota é um cristal Biiii! Amo fazer parte dela 🩷💎',
      time: '14:07',
      reaction: '❤️'
    },
    {
      id: 'wa-patota-8',
      text: 'Durante as etapas do processo eu me apegava muito a suas dicas, ouvi seus áudios lá na patota astral, sempre me lembrava das suas recomendações pra seguir vibrando alto, pra ter mais compaixão com meus sentimentos em determinados períodos e enfim',
      time: '18:45',
      reaction: '🤍'
    }
  ]
};

export const DEFAULT_BUSSOLA_CMS: BussolaCMSData = {
  schemaVersion: CMS_SCHEMA_VERSION + 2,
  catalog: [
    {
      id: 'profissional',
      name: 'Bússola Profissional',
      tag: 'CARREIRA & PROPÓSITO • 11 PÁGS + ONEPAGE',
      price: 47.0,
      iconEmoji: 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@latest/assets/Briefcase/3D/briefcase_3d.png',
      subtitle: 'Mapeamento Astral de Carreira, Talentos, Rotina e Plano Estratégico em 5 Passos.',
      question:
        'Qual decisão profissional você precisa clarear agora? Em que ambiente e ritmo você rende melhor sem esgotar a sua energia?',
      description:
        'Dossiê completo em 11 páginas A4 + Onepage Mobile que cruza o seu mapa natal (Ascendente, Sol, Lua, Casas 2, 6 e 10, Saturno, Quíron e trânsitos dos próximos 12 meses) com o seu Questionário de Briefing v2.',
      learnings: [
        'Sua capa profissional, estilo de liderança e segurança emocional no trabalho.',
        'Seu jeito natural de trabalhar, rituais de rotina (Casa 6) e gestão de energia.',
        'Talentos naturais, valor próprio (Casa 2 e Vênus) e caminhos concretos de propósito (Casa 10).',
        'Resposta direta à sua grande pergunta + Plano Estratégico em 5 Passos calibrado para a sua semana.'
      ],
      closing:
        'Mais do que descobrir o que fazer profissionalmente, é entender como você funciona no trabalho com um plano realista para o seu momento.'
    },
    {
      id: 'amorosa',
      name: 'Bússola Amorosa',
      tag: 'AMOR & VÍNCULOS • 6 PÁGINAS',
      price: 47.0,
      iconEmoji: 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@latest/assets/Red%20heart/3D/red_heart_3d.png',
      subtitle: 'Descubra como você ama, o que procura e como constrói relacionamentos mais conscientes.',
      question:
        'Como você demonstra carinho, o que faz você se sentir segura e quais padrões merecem atenção nas suas parcerias?',
      description:
        'Relatório personalizado em 6 páginas (ou versão de 5 páginas caso não saiba o horário exato) analisando Vênus, Casa 7, Lua e o eixo Ascendente e Descendente, cruzado com o seu Formulário de Briefing v1.',
      learnings: [
        'Pilar 01 (Vênus): como você ama, demonstra afeto e a sua linguagem de afeto.',
        'Pilar 02 (Casa 7): características que despertam atração e a dinâmica de parceria buscada.',
        'Pilar 03 (Lua): suas necessidades emocionais, segurança e como atravessa conflitos.',
        'Pilar 04 (Ascendente/Descendente) + Síntese com 3 práticas concretas para os próximos dias.'
      ],
      closing:
        'Sem previsões nem signos ideais: astrologia acolhedora e prática para reconhecer quem você é quando ama.'
    },
    {
      id: 'reconexao',
      name: 'Bússola de Reconexão',
      tag: 'VOLTAR PARA SI • GUIA 10 PÁGINAS',
      price: 47.0,
      iconEmoji: 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@latest/assets/Seedling/3D/seedling_3d.png',
      subtitle: 'Voltar para Si: guia prático e terapêutico para retomar o seu eixo emocional e a sua rotina.',
      question:
        'Está sentindo sobrecarga, mente acelerada ou distância de si mesma e precisa de um GPS prático de cuidado para os próximos dias?',
      description:
        'Guia digital de 10 páginas em A4 retrato (antigo Mapa de Reconexão: Voltar para Si) que traduz Lua, Ascendente, Marte, Sol, Saturno, Casa 6 e Casa 12 em sensações corporais, limites e práticas reais.',
      learnings: [
        'Diagnóstico do seu momento atual com Ponto Central de Atenção e Pergunta de Ancoragem.',
        '4 Eixos Astrológicos Personalizados com o que observar, prática simples e ajuste.',
        'Plano Prático de Reconexão em 3 momentos realistas: Acolher, Reorganizar e Retomar.',
        'Plano suave de 7 Dias + Roteiro de Resgate com 3 perguntas práticas para quando perder o eixo.'
      ],
      closing:
        'Astrologia é cuidar: um guia confidencial, humano e pé no chão para você voltar para si sem pressão.'
    },
    {
      id: 'pessoal',
      name: 'Bússola Pessoal',
      tag: 'ORIENTAÇÃO MENSAL',
      price: 47.0,
      iconEmoji: 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@latest/assets/Spiral%20calendar/3D/spiral_calendar_3d.png',
      subtitle: 'Uma orientação astrológica personalizada para o mês em curso.',
      question:
        'O céu está em constante movimento. Cada mês traz novos temas, oportunidades, desafios e convites ao autoconhecimento. Como você se orienta?',
      description:
        'Orientação astrológica personalizada em compra única (sem assinatura recorrente), baseada nos trânsitos astronômicos do mês em relação ao seu mapa natal.',
      learnings: [
        'Foco astrológico do mês: os principais temas, movimentos e assuntos em destaque.',
        'Cuidados e pontos de atenção: comportamentos práticos para observar com calma.',
        'Orientações práticas para o mês: lidar com desafios e aproveitar oportunidades.',
        'Dias favoráveis: períodos que favorecem iniciativas, conversas e decisões.',
        'Dias de atenção: momentos que pedem mais consciência, calma e paciência.',
        'Palavra-guia do mês: uma chave para acompanhar suas escolhas no período.'
      ],
      closing: 'Não é sobre tentar controlar o futuro. É sobre ter mais consciência para viver o presente.'
    }
  ]
};

// ============================================================================
// LEITURA & PERSISTÊNCIA GENÉRICA (FIRESTORE + LOCALSTORAGE)
// ============================================================================

async function loadCMSDoc<T extends { schemaVersion?: number }>(
  docId: keyof typeof LS_KEYS,
  fallback: T,
  minSchemaVersion = CMS_SCHEMA_VERSION
): Promise<T> {
  const lsKey = LS_KEYS[docId];

  if (isFirebaseReady && db) {
    try {
      const snap = await getDoc(doc(db, CMS_COLLECTION, docId));
      if (snap.exists()) {
        const data = snap.data() as T;
        if (data && (data.schemaVersion || 0) >= minSchemaVersion) {
          if (typeof window !== 'undefined') {
            localStorage.setItem(lsKey, JSON.stringify(data));
          }
          return data;
        }
      }
      // Se não existir ou for schema antigo, inicializa automaticamente no Firestore com o conteúdo publicado atual
      const seeded: T = { ...fallback, schemaVersion: minSchemaVersion, updatedAt: new Date().toISOString() } as T;
      await setDoc(doc(db, CMS_COLLECTION, docId), seeded);
      if (typeof window !== 'undefined') {
        localStorage.setItem(lsKey, JSON.stringify(seeded));
      }
      return seeded;
    } catch (err) {
      console.warn(`[SiteServicesCMS] Fallback local para ${docId}:`, err);
    }
  }

  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(lsKey);
      if (raw) {
        const parsed = JSON.parse(raw) as T;
        if (parsed && (parsed.schemaVersion || 0) >= minSchemaVersion) {
          return parsed;
        }
      }
    } catch {
      // ignora erro de parse
    }
    localStorage.setItem(lsKey, JSON.stringify(fallback));
  }

  return fallback;
}

async function saveCMSDoc<T extends { schemaVersion?: number }>(
  docId: keyof typeof LS_KEYS,
  data: T,
  schemaVersion = CMS_SCHEMA_VERSION
): Promise<T> {
  const lsKey = LS_KEYS[docId];
  const payload: T = {
    ...data,
    schemaVersion,
    updatedAt: new Date().toISOString()
  };

  if (typeof window !== 'undefined') {
    localStorage.setItem(lsKey, JSON.stringify(payload));
  }

  if (isFirebaseReady && db) {
    try {
      await setDoc(doc(db, CMS_COLLECTION, docId), payload);
    } catch (err) {
      console.warn(`[SiteServicesCMS] Erro ao gravar ${docId} no Firestore:`, err);
    }
  }

  return payload;
}

// Helpers públicos por serviço (leitura, gravação e assinatura em tempo real)
function subscribeCMSDoc<T extends { schemaVersion?: number }>(
  docId: keyof typeof LS_KEYS,
  fallback: T,
  onUpdate: (data: T) => void,
  minSchemaVersion = CMS_SCHEMA_VERSION
): () => void {
  const lsKey = LS_KEYS[docId];
  loadCMSDoc(docId, fallback, minSchemaVersion).then(onUpdate).catch(() => onUpdate(fallback));

  if (!isFirebaseReady || !db) return () => {};

  return onSnapshot(
    doc(db, CMS_COLLECTION, docId),
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as T;
        if (data && (data.schemaVersion || 0) >= minSchemaVersion) {
          if (typeof window !== 'undefined') {
            try {
              localStorage.setItem(lsKey, JSON.stringify(data));
            } catch {
              // ignora quota
            }
          }
          onUpdate(data);
        }
      }
    },
    (err) => console.warn(`[SiteServicesCMS] Erro listener ${docId}:`, err)
  );
}

export const getAtendimentosCMS = () => loadCMSDoc('atendimentos', DEFAULT_ATENDIMENTOS_CMS);
export const saveAtendimentosCMS = (data: AtendimentosCMSData) => saveCMSDoc('atendimentos', data);
export const subscribeAtendimentosCMS = (cb: (data: AtendimentosCMSData) => void) =>
  subscribeCMSDoc('atendimentos', DEFAULT_ATENDIMENTOS_CMS, cb);

export const getPalestrasCMS = () => loadCMSDoc('palestras', DEFAULT_PALESTRAS_CMS, TEXT_CLEANUP_SCHEMA_VERSION);
export const savePalestrasCMS = (data: PalestrasCMSData) =>
  saveCMSDoc('palestras', data, TEXT_CLEANUP_SCHEMA_VERSION);
export const subscribePalestrasCMS = (cb: (data: PalestrasCMSData) => void) =>
  subscribeCMSDoc('palestras', DEFAULT_PALESTRAS_CMS, cb, TEXT_CLEANUP_SCHEMA_VERSION);

export const getParceriasCMS = () => loadCMSDoc('parcerias', DEFAULT_PARCERIAS_CMS, TEXT_CLEANUP_SCHEMA_VERSION);
export const saveParceriasCMS = (data: ParceriasCMSData) =>
  saveCMSDoc('parcerias', data, TEXT_CLEANUP_SCHEMA_VERSION);
export const subscribeParceriasCMS = (cb: (data: ParceriasCMSData) => void) =>
  subscribeCMSDoc('parcerias', DEFAULT_PARCERIAS_CMS, cb, TEXT_CLEANUP_SCHEMA_VERSION);

export const getPatotaCMS = () => loadCMSDoc('patota', DEFAULT_PATOTA_CMS, PATOTA_SCHEMA_VERSION);
export const savePatotaCMS = (data: PatotaCMSData) => saveCMSDoc('patota', data, PATOTA_SCHEMA_VERSION);
export const subscribePatotaCMS = (cb: (data: PatotaCMSData) => void) =>
  subscribeCMSDoc('patota', DEFAULT_PATOTA_CMS, cb, PATOTA_SCHEMA_VERSION);

export const getBussolaCMS = () => loadCMSDoc('bussola', DEFAULT_BUSSOLA_CMS, CMS_SCHEMA_VERSION + 2);
export const saveBussolaCMS = (data: BussolaCMSData) => saveCMSDoc('bussola', data, CMS_SCHEMA_VERSION + 2);
export const subscribeBussolaCMS = (cb: (data: BussolaCMSData) => void) =>
  subscribeCMSDoc('bussola', DEFAULT_BUSSOLA_CMS, cb, CMS_SCHEMA_VERSION + 2);
