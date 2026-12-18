/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Mapeamento Centralizado de Rotas & Metadados de SEO
 */

import { RouteMeta } from '../types';
import { BRAND_ASSETS } from './site';

const DEFAULT_OG_IMAGE = BRAND_ASSETS.logoHorizontalBranco;

export const APP_ROUTES: Record<string, RouteMeta> = {
  home: {
    path: '/inicio',
    title: 'Casa 6 — Bianca Tofoli | Astrologia, Mapa Astral e Bússolas',
    description:
      'Astrologia contemporânea por Bianca Tofoli na Casa 6: Mapa Natal, Revolução Solar, 4 Bússolas em PDF, Patota Astral, Palestras NR-1 e Oráculo. Agende online.',
    canonicalUrl: 'https://casa6.com.br/',
    section: 'Institucional',
    isAdmin: false,
    showInNav: true,
    navLabel: 'início',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: 'Casa 6 — Bianca Tofoli Astrologia Contemporânea',
    keywords: [
      'Casa 6',
      'Bianca Tofoli',
      'astrologia contemporânea',
      'mapa astral online',
      'mapa natal',
      'revolução solar',
      'bússola astrológica',
      'patota astral',
      'palestras corporativas NR-1'
    ]
  },
  sobre: {
    path: '/sobre',
    title: 'Sobre Bianca Tofoli & Casa 6 | Astróloga e Palestrante',
    description:
      'Conheça Bianca Tofoli, fundadora da Casa 6: trajetória, visão contemporânea da astrologia e método de autoconhecimento lúcido para pessoas e empresas.',
    canonicalUrl: 'https://casa6.com.br/sobre',
    section: 'Institucional',
    isAdmin: false,
    showInNav: true,
    navLabel: 'sobre',
    ogType: 'profile',
    ogImage: BRAND_ASSETS.biancaPhoto,
    ogImageAlt: 'Bianca Tofoli — Astróloga, Autora e Fundadora da Casa 6',
    keywords: [
      'Bianca Tofoli',
      'sobre Casa 6',
      'astróloga São Paulo',
      'palestrante saúde mental',
      'astrologia aplicada',
      'autoconhecimento contemporâneo'
    ]
  },
  atendimentos: {
    path: '/atendimentos',
    title: 'Atendimentos de Mapa Astral e Revolução Solar | Casa 6',
    description:
      'Agende seu Mapa Natal, Revolução Solar, Pronto Socorro Astrológico ou Combo Completo com Bianca Tofoli. Consultas online para o Brasil e exterior.',
    canonicalUrl: 'https://casa6.com.br/atendimentos',
    section: 'Serviços',
    isAdmin: false,
    showInNav: true,
    navLabel: 'atendimentos',
    ogType: 'website',
    ogImage: 'https://static.wixstatic.com/media/02c8e0_6f75e1ba77e0487b87f65a9c03f759a8~mv2.png',
    ogImageAlt: 'Consultas de Mapa Natal e Revolução Solar na Casa 6',
    keywords: [
      'consulta mapa natal',
      'mapa astral online',
      'revolução solar',
      'pronto socorro astrológico',
      'acompanhamento astral mensal',
      'Bianca Tofoli consulta'
    ]
  },
  atendimentoDetalhe: {
    path: '/atendimentos/:slug',
    title: 'Consulta de Mapa Astral com Bianca Tofoli | Casa 6',
    description:
      'Detalhes da consulta astrológica na Casa 6 com Bianca Tofoli: entrega em PDF ilustrado, áudio explicativo e agendamento online.',
    canonicalUrl: 'https://casa6.com.br/atendimentos',
    section: 'Serviços',
    isAdmin: false,
    ogType: 'website',
    ogImage: 'https://static.wixstatic.com/media/02c8e0_6f75e1ba77e0487b87f65a9c03f759a8~mv2.png',
    ogImageAlt: 'Atendimento Astrológico Casa 6 — Bianca Tofoli'
  },
  bussula: {
    path: '/bussula',
    title: 'Bússolas Astrológicas em PDF: Pessoal, Amor e Carreira | Casa 6',
    description:
      'Escolha entre as 4 Bússolas da Casa 6: Pessoal, Amorosa, Profissional e Reconexão. Estudo personalizado do seu mapa natal em PDF entregue no WhatsApp.',
    canonicalUrl: 'https://casa6.com.br/bussula',
    section: 'Produtos',
    isAdmin: false,
    showInNav: true,
    navLabel: 'bússola guia',
    ogType: 'website',
    ogImage: 'https://static.wixstatic.com/media/02c8e0_6cc3960cc29f4d3586c5ef79473245fd~mv2.png',
    ogImageAlt: 'Bússolas Astrológicas Personalizadas em PDF — Casa 6',
    keywords: [
      'bússola astrológica',
      'bússola pessoal',
      'bússola amorosa',
      'bússola profissional',
      'bússola de reconexão',
      'relatório mapa astral PDF',
      'Casa 6 Bianca Tofoli'
    ]
  },
  patota: {
    path: '/patota',
    title: 'Patota Astral | Comunidade de Astrologia no WhatsApp — Casa 6',
    description:
      'Faça parte da Patota Astral com Bianca Tofoli: previsões diárias no WhatsApp, encontros mensais ao vivo, materiais exclusivos e planos a partir de R$ 47/mês.',
    canonicalUrl: 'https://casa6.com.br/patota',
    section: 'Produtos',
    isAdmin: false,
    showInNav: true,
    navLabel: 'patota',
    ogType: 'website',
    ogImage: 'https://static.wixstatic.com/media/02c8e0_e5132493b4a14c0498c5df95ee68c593~mv2.png',
    ogImageAlt: 'Patota Astral — Comunidade VIP de Astrologia da Casa 6',
    keywords: [
      'Patota Astral',
      'comunidade de astrologia',
      'previsões astrológicas diárias',
      'grupo WhatsApp astrologia',
      'assinatura astrologia Bianca Tofoli'
    ]
  },
  patotaAstral: {
    path: '/patota-astral',
    title: 'Patota Astral | Comunidade de Astrologia — Casa 6',
    description:
      'Assinatura de acompanhamento astrológico contínuo com Bianca Tofoli: previsões diárias no WhatsApp, encontros mensais ao vivo e materiais exclusivos.',
    canonicalUrl: 'https://casa6.com.br/patota',
    section: 'Produtos',
    isAdmin: false,
    ogType: 'website',
    ogImage: 'https://static.wixstatic.com/media/02c8e0_e5132493b4a14c0498c5df95ee68c593~mv2.png'
  },
  vivencias: {
    path: '/vivencias',
    title: 'Vivência Curando os Ciclos | Imersão Astrológica — Casa 6',
    description:
      'Imersão presencial em São Paulo e online conduzida por Bianca Tofoli para fechamento e abertura de ciclos biográficos através da astrologia e rituais.',
    canonicalUrl: 'https://casa6.com.br/vivencias',
    section: 'Experiências',
    isAdmin: false,
    showInNav: true,
    navLabel: 'vivências',
    ogType: 'website',
    ogImage: BRAND_ASSETS.biancaPhoto,
    ogImageAlt: 'Vivência Curando os Ciclos — Casa 6 Bianca Tofoli',
    keywords: [
      'vivência astrológica',
      'Curando os Ciclos',
      'imersão autoconhecimento São Paulo',
      'rituais de ciclos',
      'Casa 6 vivências'
    ]
  },
  vivenciaDetalhe: {
    path: '/vivencias/:slug',
    title: 'Vivência Curando os Ciclos | Casa 6 — Bianca Tofoli',
    description:
      'Detalhes da vivência imersiva Curando os Ciclos da Casa 6 com Bianca Tofoli. Solicite sua vaga para a próxima turma.',
    canonicalUrl: 'https://casa6.com.br/vivencias',
    section: 'Experiências',
    isAdmin: false,
    ogType: 'website',
    ogImage: BRAND_ASSETS.biancaPhoto
  },
  palestras: {
    path: '/palestras',
    title: 'Palestras Corporativas & Saúde Mental NR-1 | Bianca Tofoli',
    description:
      'Palestras e workshops corporativos (WAAP, Respirar (A)calma e Autoconhecimento) com foco em saúde mental, inteligência emocional e NR-1 por Bianca Tofoli.',
    canonicalUrl: 'https://casa6.com.br/palestras',
    section: 'Corporativo',
    isAdmin: false,
    showInNav: true,
    navLabel: 'palestras',
    ogType: 'website',
    ogImage: 'https://static.wixstatic.com/media/02c8e0_427896bbb9fc41d19b341c27b8911c11~mv2.png',
    ogImageAlt: 'Palestras Corporativas e Workshops NR-1 por Bianca Tofoli — Casa 6',
    keywords: [
      'palestras corporativas NR-1',
      'saúde mental nas empresas',
      'riscos psicossociais NR-1',
      'workshop autoconhecimento profissional WAAP',
      'Respirar Acalma',
      'palestrante inteligência emocional São Paulo'
    ]
  },
  parcerias: {
    path: '/parcerias',
    title: 'Parcerias, Publicidade e Co-criação de Marcas | Casa 6',
    description:
      'Conecte sua marca a um público consciente e engajado com Bianca Tofoli. Formatos de publicidade, permuta, divulgação editorial e co-criação na Casa 6.',
    canonicalUrl: 'https://casa6.com.br/parcerias',
    section: 'Comercial',
    isAdmin: false,
    showInNav: true,
    navLabel: 'parcerias',
    ogType: 'website',
    ogImage: BRAND_ASSETS.biancaPhoto,
    ogImageAlt: 'Parcerias Estratégicas e Co-criação — Casa 6 Bianca Tofoli',
    keywords: [
      'parcerias Casa 6',
      'publicidade Bianca Tofoli',
      'co-criação marcas conscientes',
      'marketing de influência bem-estar',
      'permuta estratégica'
    ]
  },
  clipping: {
    path: '/clipping',
    title: 'Clipping & Imprensa | Bianca Tofoli na Mídia — Casa 6',
    description:
      'Confira as matérias, entrevistas e análises astrológicas de Bianca Tofoli (Casa 6) publicadas em grandes portais como Terra, JC/UOL, Social1, Bons Fluidos e Alto Astral.',
    canonicalUrl: 'https://casa6.com.br/clipping',
    section: 'Imprensa',
    isAdmin: false,
    showInNav: true,
    navLabel: 'clipping',
    ogType: 'website',
    ogImage: BRAND_ASSETS.biancaPhoto,
    ogImageAlt: 'Bianca Tofoli na Imprensa — Clipping Oficial Casa 6',
    keywords: [
      'Bianca Tofoli imprensa',
      'clipping Casa 6',
      'Bianca Tofoli Terra',
      'Bianca Tofoli UOL',
      'Bianca Tofoli Bons Fluidos',
      'Bianca Tofoli Alto Astral João Bidu',
      'entrevistas astrologia Bianca Tofoli'
    ]
  },
  leituras: {
    path: '/leituras',
    title: 'Caderno Astral | Blog de Astrologia por Bianca Tofoli — Casa 6',
    description:
      'Artigos autorais de Bianca Tofoli sobre eclipses, Mercúrio Retrógrado, Ano Novo Astrológico, lunações e autoconhecimento prático no cotidiano.',
    canonicalUrl: 'https://casa6.com.br/leituras',
    section: 'Editorial',
    isAdmin: false,
    showInNav: true,
    navLabel: 'leituras',
    ogType: 'website',
    ogImage: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?q=80&w=1200&auto=format&fit=crop',
    ogImageAlt: 'Caderno Astral — Artigos de Astrologia da Casa 6',
    keywords: [
      'blog astrologia',
      'caderno astral Casa 6',
      'significado do eclipse',
      'Mercúrio Retrógrado o que fazer',
      'Ano Novo Astrológico',
      'artigos Bianca Tofoli'
    ]
  },
  blog: {
    path: '/blog',
    title: 'Caderno Astral | Blog de Astrologia — Casa 6',
    description:
      'Artigos autorais de Bianca Tofoli sobre trânsitos planetários, eclipses, Mercúrio Retrógrado e autoconhecimento prático.',
    canonicalUrl: 'https://casa6.com.br/leituras',
    section: 'Editorial',
    isAdmin: false,
    ogType: 'website',
    ogImage: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?q=80&w=1200&auto=format&fit=crop'
  },
  blogDetalhe: {
    path: '/leituras/:slug',
    title: 'Artigo | Caderno Astral Casa 6 — Bianca Tofoli',
    description:
      'Leitura editorial e reflexões astrológicas autorais por Bianca Tofoli na Casa 6 sobre eclipses, trânsitos e ciclos.',
    canonicalUrl: 'https://casa6.com.br/leituras',
    section: 'Editorial',
    isAdmin: false,
    ogType: 'article',
    ogImage: DEFAULT_OG_IMAGE
  },
  lojinha: {
    path: '/lojinha',
    title: 'Lojinha Casa 6 | Oráculo Sinais dos Signos e Boxes Rituais',
    description:
      'Adquira o Oráculo Sinais dos Signos (36 cartas autorais) e produtos exclusivos da Coleção Ritos do Universo da Casa 6 com envio para todo o Brasil.',
    canonicalUrl: 'https://casa6.com.br/lojinha',
    section: 'E-commerce',
    isAdmin: false,
    showInNav: true,
    navLabel: 'lojinha',
    ogType: 'website',
    ogImage: 'https://static.wixstatic.com/media/224d2b_61c6fe47b70047d087eeaf239622e74a~mv2.jpeg',
    ogImageAlt: 'Oráculo Sinais dos Signos — Lojinha Oficial Casa 6',
    keywords: [
      'Oráculo Sinais dos Signos',
      'Lojinha Casa 6',
      'baralho oráculo signos',
      'Box Semeadura',
      'Coleção Ritos do Universo',
      'presentes astrológicos Brasil'
    ]
  },
  loja: {
    path: '/loja',
    title: 'Lojinha Casa 6 | Oráculo Sinais dos Signos e Produtos',
    description:
      'Conheça os produtos autorais da Lojinha Casa 6: Oráculo Sinais dos Signos (36 cartas) e Coleção Ritos do Universo com envio para todo o Brasil.',
    canonicalUrl: 'https://casa6.com.br/lojinha',
    section: 'E-commerce',
    isAdmin: false,
    ogType: 'website',
    ogImage: 'https://static.wixstatic.com/media/224d2b_61c6fe47b70047d087eeaf239622e74a~mv2.jpeg'
  },
  lojaDetalhe: {
    path: '/loja/:slug',
    title: 'Produto Oficial | Lojinha Casa 6 — Bianca Tofoli',
    description:
      'Detalhes do produto autoral da Lojinha Casa 6 com envio para todo o Brasil.',
    canonicalUrl: 'https://casa6.com.br/lojinha',
    section: 'E-commerce',
    isAdmin: false,
    ogType: 'website',
    ogImage: 'https://static.wixstatic.com/media/224d2b_61c6fe47b70047d087eeaf239622e74a~mv2.jpeg'
  },
  membros: {
    path: '/membros',
    title: 'Área de Membros | Bússolas e Patota Astral — Casa 6',
    description:
      'Acesse seus relatórios em PDF da Bússola Astrológica, acompanhe sua assinatura da Patota Astral e consulte seu histórico de pedidos na Casa 6.',
    canonicalUrl: 'https://casa6.com.br/membros',
    section: 'Membros',
    isAdmin: false,
    showInNav: true,
    navLabel: 'membros',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE
  },
  privacidade: {
    path: '/politica-de-privacidade',
    title: 'Política de Privacidade e LGPD | Casa 6 — Bianca Tofoli',
    description:
      'Saiba como a Casa 6 protege seus dados pessoais e de nascimento em conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).',
    canonicalUrl: 'https://casa6.com.br/politica-de-privacidade',
    section: 'Legal',
    isAdmin: false,
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE
  },
  termos: {
    path: '/termos',
    title: 'Termos de Uso e Direitos Autorais | Casa 6 — Bianca Tofoli',
    description:
      'Condições de uso da plataforma Casa 6, contratação de consultas, produtos digitais e proteção de propriedade intelectual (Lei nº 9.610/1998).',
    canonicalUrl: 'https://casa6.com.br/termos',
    section: 'Legal',
    isAdmin: false,
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE
  },
  cookies: {
    path: '/politica-de-cookies',
    title: 'Política de Cookies e Consentimento | Casa 6',
    description:
      'Informações transparentes sobre os cookies essenciais e analíticos utilizados na plataforma oficial Casa 6 — Bianca Tofoli.',
    canonicalUrl: 'https://casa6.com.br/politica-de-cookies',
    section: 'Legal',
    isAdmin: false,
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE
  },
  painel: {
    path: '/painel',
    title: 'Painel Administrativo | Casa 6 (Acesso Restrito)',
    description:
      'Ambiente restrito de gestão operacional da Casa 6.',
    canonicalUrl: 'https://casa6.com.br/painel',
    section: 'Administração',
    isAdmin: true,
    noIndex: true,
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE
  }
};

