/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Motor Central de SEO & GEO (Generative Engine Optimization)
 * Gera metadados dinâmicos e grafos JSON-LD (Schema.org) completos para cada rota e artigo.
 */

import { APP_ROUTES } from '../config/routes';
import { BRAND_ASSETS, OFFICIAL_EXPERIENCES, SITE_CONFIG } from '../config/site';
import {
  CATALOG_ASSINATURAS,
  CATALOG_ATENDIMENTOS,
  CATALOG_BLOG_POSTS,
  CATALOG_LOJINHA,
  CATALOG_PALESTRAS,
  parseBlogDate
} from './catalogService';
import { OFFICIAL_CLIPPING_ARTICLES } from './clippingService';
import { RouteMeta } from '../types';

const SITE_URL = 'https://casa6.com.br';
const ORG_ID = `${SITE_URL}/#organization`;
const PERSON_ID = `${SITE_URL}/#biancatofoli`;
const WEBSITE_ID = `${SITE_URL}/#website`;

interface FAQEntry {
  question: string;
  answer: string;
}

function buildBreadcrumbs(items: Array<{ name: string; url: string }>) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url
    }))
  };
}

function buildFaqSchema(id: string, entries: FAQEntry[]) {
  return {
    '@type': 'FAQPage',
    '@id': `${SITE_URL}/#${id}`,
    mainEntity: entries.map((entry) => ({
      '@type': 'Question',
      name: entry.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: entry.answer
      }
    }))
  };
}

function toIsoDate(ptDate: string): string {
  const ts = parseBlogDate(ptDate);
  if (!ts) return '2025-09-04';
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export interface ResolvedRouteSEO {
  meta: RouteMeta;
  schema?: Record<string, unknown>;
}

const HOME_FAQS: FAQEntry[] = [
  {
    question: 'O que é a Casa 6 de Bianca Tofoli?',
    answer:
      'A Casa 6 é a plataforma oficial de astrologia contemporânea e autoconhecimento fundada por Bianca Tofoli. Oferece consultas individuais de Mapa Natal, Revolução Solar e Pronto Socorro Astrológico, 4 Bússolas Astrológicas em PDF, a comunidade Patota Astral, a Vivência Curando os Ciclos, Palestras Corporativas alinhadas à NR-1 e a Lojinha oficial com o Oráculo Sinais dos Signos.'
  },
  {
    question: 'Como funciona o atendimento de Mapa Natal com Bianca Tofoli?',
    answer:
      'O Mapa Natal (R$ 480,00) analisa a fotografia do céu no instante exato do nascimento para revelar talentos, padrões comportamentais, pontos de cura e propósito. O cliente recebe atendimento online (para todo o Brasil e exterior), PDF ilustrado em formato mobile com a mandala do mapa astral e áudio explicativo personalizado.'
  },
  {
    question: 'Quais são as 4 Bússolas Astrológicas da Casa 6?',
    answer:
      'A Casa 6 oferece 4 Bússolas personalizadas em PDF mobile (compra única de R$ 47,00, sem cobrança recorrente): Bússola Pessoal, Bússola Amorosa, Bússola Profissional e Bússola de Reconexão. Cada relatório é gerado a partir dos dados de nascimento do cliente e entregue no WhatsApp, e-mail e Área de Membros.'
  },
  {
    question: 'O que está incluso na assinatura da Patota Astral?',
    answer:
      'A Patota Astral é a comunidade VIP de astrologia de Bianca Tofoli no WhatsApp com previsões diárias do céu, encontros mensais ao vivo, materiais exclusivos e sorteios. Os planos são Trimestral (R$ 53/mês), Semestral (R$ 51/mês) e Anual (R$ 47/mês com Bússola Pessoal de presente).'
  },
  {
    question: 'Bianca Tofoli realiza palestras corporativas alinhadas à NR-1?',
    answer:
      'Sim. Bianca Tofoli conduz palestras e workshops para empresas em todo o Brasil com foco em saúde mental, gestão do estresse, inteligência emocional e conformidade com os riscos psicossociais da NR-1, incluindo o WAAP (6h), Respirar (A)calma (até 2h), Autoconhecimento como ferramenta de cuidado (até 2h) e formatos sob medida.'
  },
  {
    question: 'A Casa 6 atende online para fora de São Paulo e exterior?',
    answer:
      'Sim. Todos os atendimentos astrológicos, Bússolas em PDF, comunidade Patota Astral e palestras podem ser realizados 100% online em português para clientes no Brasil e no exterior, além de eventos e vivências presenciais em São Paulo (SP).'
  }
];

export function buildRouteSEO(rawPath: string): ResolvedRouteSEO {
  const cleanPath = (rawPath || '/').split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  const lowerPath = cleanPath.toLowerCase();

  // 1. Painel Administrativo (restrito — noindex, sem schema público)
  if (lowerPath.startsWith('/painel')) {
    return {
      meta: APP_ROUTES.painel,
      schema: undefined
    };
  }

  // 2. Artigo Individual do Blog (/leituras/:slug ou /blog/:slug)
  if (lowerPath.startsWith('/leituras/') || lowerPath.startsWith('/blog/')) {
    const slug = decodeURIComponent(cleanPath.replace(/^\/(leituras|blog)\//i, ''));
    const post = CATALOG_BLOG_POSTS.find((p) => p.slug === slug);

    if (post) {
      const canonicalUrl = `${SITE_URL}/leituras/${post.slug}`;
      const isoDate = toIsoDate(post.publishedAt);
      const articleMeta: RouteMeta = {
        path: `/leituras/${post.slug}`,
        title: `${post.title} | Casa 6`,
        description: post.excerpt.length > 160 ? `${post.excerpt.slice(0, 157)}...` : post.excerpt,
        canonicalUrl,
        section: 'Editorial',
        isAdmin: false,
        ogType: 'article',
        ogImage: post.imageUrl,
        ogImageAlt: post.title,
        keywords: [...post.seoKeywords, 'Bianca Tofoli', 'Casa 6', 'Astrologia'],
        publishedTime: isoDate,
        articleSection: post.category
      };

      return {
        meta: articleMeta,
        schema: {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'BlogPosting',
              '@id': `${canonicalUrl}#article`,
              mainEntityOfPage: {
                '@type': 'WebPage',
                '@id': canonicalUrl
              },
              headline: post.title,
              description: post.excerpt,
              articleBody: post.fullContent,
              image: [post.imageUrl],
              datePublished: isoDate,
              dateModified: isoDate,
              inLanguage: 'pt-BR',
              articleSection: post.category,
              keywords: post.seoKeywords.join(', '),
              author: { '@id': PERSON_ID },
              publisher: { '@id': ORG_ID },
              isPartOf: { '@id': `${SITE_URL}/leituras#blog` }
            },
            buildBreadcrumbs([
              { name: 'Início', url: `${SITE_URL}/` },
              { name: 'Leituras', url: `${SITE_URL}/leituras` },
              { name: post.title, url: canonicalUrl }
            ])
          ]
        }
      };
    }
  }

  // 3. Listagem do Blog (/leituras ou /blog)
  if (lowerPath === '/leituras' || lowerPath === '/blog') {
    const meta = APP_ROUTES.leituras;
    return {
      meta,
      schema: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Blog',
            '@id': `${SITE_URL}/leituras#blog`,
            url: `${SITE_URL}/leituras`,
            name: 'Caderno Astral — Blog Casa 6',
            description: meta.description,
            inLanguage: 'pt-BR',
            publisher: { '@id': ORG_ID },
            author: { '@id': PERSON_ID },
            blogPost: CATALOG_BLOG_POSTS.map((post) => ({
              '@type': 'BlogPosting',
              headline: post.title,
              description: post.excerpt,
              url: `${SITE_URL}/leituras/${post.slug}`,
              image: post.imageUrl,
              datePublished: toIsoDate(post.publishedAt),
              author: { '@id': PERSON_ID }
            }))
          },
          buildBreadcrumbs([
            { name: 'Início', url: `${SITE_URL}/` },
            { name: 'Leituras', url: `${SITE_URL}/leituras` }
          ])
        ]
      }
    };
  }

  // 4. Sobre Bianca Tofoli
  if (lowerPath === '/sobre') {
    const meta = APP_ROUTES.sobre;
    return {
      meta,
      schema: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': ['AboutPage', 'ProfilePage'],
            '@id': `${SITE_URL}/sobre#webpage`,
            url: `${SITE_URL}/sobre`,
            name: meta.title,
            description: meta.description,
            inLanguage: 'pt-BR',
            isPartOf: { '@id': WEBSITE_ID },
            mainEntity: { '@id': PERSON_ID }
          },
          buildBreadcrumbs([
            { name: 'Início', url: `${SITE_URL}/` },
            { name: 'Sobre Bianca Tofoli', url: `${SITE_URL}/sobre` }
          ])
        ]
      }
    };
  }

  // 5. Atendimentos & Consultas Astrológicas
  if (lowerPath === '/atendimentos' || lowerPath.startsWith('/atendimentos/')) {
    const meta = APP_ROUTES.atendimentos;
    return {
      meta,
      schema: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'CollectionPage',
            '@id': `${SITE_URL}/atendimentos#webpage`,
            url: `${SITE_URL}/atendimentos`,
            name: meta.title,
            description: meta.description,
            inLanguage: 'pt-BR',
            isPartOf: { '@id': WEBSITE_ID },
            mainEntity: {
              '@type': 'ItemList',
              name: 'Consultas Astrológicas Casa 6 — Bianca Tofoli',
              itemListElement: CATALOG_ATENDIMENTOS.map((srv, idx) => ({
                '@type': 'ListItem',
                position: idx + 1,
                item: {
                  '@type': 'Service',
                  name: srv.title,
                  description: srv.description,
                  image: srv.image,
                  serviceType: 'Consulta Astrológica',
                  provider: { '@id': ORG_ID },
                  areaServed: ['Brasil', 'Online Global'],
                  offers: {
                    '@type': 'Offer',
                    priceCurrency: 'BRL',
                    price: srv.price.toFixed(2),
                    availability: 'https://schema.org/InStock',
                    url: `${SITE_URL}/atendimentos`
                  }
                }
              }))
            }
          },
          buildFaqSchema('faq-atendimentos', [
            {
              question: 'Qual a diferença entre Mapa Natal e Revolução Solar?',
              answer:
                'O Mapa Natal (R$ 480,00) revela a estrutura permanente da sua personalidade, talentos, padrões e propósito a partir da hora exata do nascimento. Já a Revolução Solar (R$ 440,00) analisa as tendências, oportunidades e desafios específicos dos próximos 12 meses a partir do seu aniversário.'
            },
            {
              question: 'Quando escolher o Pronto Socorro Astrológico?',
              answer:
                'O Pronto Socorro Astrológico (R$ 97,00) é indicado para decisões urgentes ou momentos de encruzilhada, analisando 2 trânsitos do momento ou 1 área específica da vida (carreira, relacionamentos, família ou finanças) de forma rápida e objetiva.'
            },
            {
              question: 'Quais materiais são entregues no Mapa Natal da Casa 6?',
              answer:
                'Além da leitura personalizada conduzida por Bianca Tofoli, você recebe um relatório em PDF formato mobile contendo a mandala do seu mapa astral, resumo personalizado e áudio explicativo para revisitar quando quiser.'
            }
          ]),
          buildBreadcrumbs([
            { name: 'Início', url: `${SITE_URL}/` },
            { name: 'Atendimentos', url: `${SITE_URL}/atendimentos` }
          ])
        ]
      }
    };
  }

  // 6. As 4 Bússolas Astrológicas (/bussula ou aliases)
  if (
    lowerPath === '/bussula' ||
    lowerPath === '/bussula-guia' ||
    lowerPath === '/bussola' ||
    lowerPath === '/bussola-guia'
  ) {
    const meta = APP_ROUTES.bussula;
    const bussolas = [
      {
        name: 'Bússola Pessoal — Relatório Astrológico em PDF',
        description:
          'Estudo astrológico personalizado sobre identidade, emoções, ciclos mensais e clareza pessoal em PDF formato mobile entregue no WhatsApp, e-mail e Área de Membros.'
      },
      {
        name: 'Bússola Amorosa — Relatório Astrológico em PDF',
        description:
          'Guia astrológico personalizado sobre linguagem afetiva, padrões de relacionamento, Vênus, Lua e caminhos para vínculos saudáveis.'
      },
      {
        name: 'Bússola Profissional — Relatório Astrológico em PDF',
        description:
          'Estudo astrológico voltado para vocação, carreira, prosperidade, Meio do Céu e posicionamento estratégico no trabalho.'
      },
      {
        name: 'Bússola de Reconexão — Relatório Astrológico em PDF',
        description:
          'Relatório astrológico focado em pausa consciente, alinhamento espiritual, cura de padrões e reconexão com o propósito interior.'
      }
    ];

    return {
      meta,
      schema: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'CollectionPage',
            '@id': `${SITE_URL}/bussula#webpage`,
            url: `${SITE_URL}/bussula`,
            name: meta.title,
            description: meta.description,
            inLanguage: 'pt-BR',
            isPartOf: { '@id': WEBSITE_ID },
            mainEntity: {
              '@type': 'ItemList',
              name: 'As 4 Bússolas Astrológicas Personalizadas — Casa 6',
              itemListElement: bussolas.map((b, idx) => ({
                '@type': 'ListItem',
                position: idx + 1,
                item: {
                  '@type': 'Product',
                  name: b.name,
                  description: b.description,
                  image: CATALOG_ASSINATURAS[0]?.image || BRAND_ASSETS.logoHorizontalBranco,
                  brand: { '@type': 'Brand', name: 'Casa 6 — Bianca Tofoli' },
                  category: 'Relatório Astrológico Digital em PDF',
                  offers: {
                    '@type': 'Offer',
                    priceCurrency: 'BRL',
                    price: '47.00',
                    availability: 'https://schema.org/InStock',
                    url: `${SITE_URL}/bussula`
                  }
                }
              }))
            }
          },
          buildFaqSchema('faq-bussula', [
            {
              question: 'A Bússola Astrológica da Casa 6 é assinatura ou compra única?',
              answer:
                'A Bússola Astrológica é uma compra única de R$ 47,00, sem cobrança recorrente. Você informa seus dados de nascimento (data, hora e cidade) e recebe o estudo personalizado em PDF formato mobile.'
            },
            {
              question: 'Como recebo minha Bússola Astrológica após a compra?',
              answer:
                'O PDF personalizado no formato mobile Casa 6 é enviado diretamente no seu WhatsApp e e-mail cadastrados, e também fica salvo para download na Área de Membros do site.'
            }
          ]),
          buildBreadcrumbs([
            { name: 'Início', url: `${SITE_URL}/` },
            { name: 'Bússolas Astrológicas', url: `${SITE_URL}/bussula` }
          ])
        ]
      }
    };
  }

  // 7. Patota Astral
  if (lowerPath === '/patota' || lowerPath === '/patota-astral') {
    const meta = APP_ROUTES.patota;
    const patotaPlans = CATALOG_ASSINATURAS.filter((a) => a.serviceId === 'patota');
    return {
      meta,
      schema: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebPage',
            '@id': `${SITE_URL}/patota#webpage`,
            url: `${SITE_URL}/patota`,
            name: meta.title,
            description: meta.description,
            inLanguage: 'pt-BR',
            isPartOf: { '@id': WEBSITE_ID },
            mainEntity: {
              '@type': 'Product',
              name: 'Patota Astral — Comunidade VIP de Astrologia',
              description:
                'Comunidade por assinatura conduzida por Bianca Tofoli no WhatsApp com previsões astrológicas diárias, encontros mensais ao vivo, materiais exclusivos e sorteios.',
              image: patotaPlans[0]?.image || BRAND_ASSETS.logoHorizontalBranco,
              brand: { '@type': 'Brand', name: 'Casa 6 — Bianca Tofoli' },
              offers: patotaPlans.map((plan) => ({
                '@type': 'Offer',
                name: plan.title,
                description: plan.description,
                priceCurrency: 'BRL',
                price: plan.price.toFixed(2),
                availability: 'https://schema.org/InStock',
                url: `${SITE_URL}/patota`
              }))
            }
          },
          buildFaqSchema('faq-patota', [
            {
              question: 'Quanto custa participar da Patota Astral?',
              answer:
                'A Patota Astral oferece três planos de assinatura: Trimestral por R$ 53,00/mês, Semestral por R$ 51,00/mês e Anual por R$ 47,00/mês (que inclui a Bússola Pessoal de presente).'
            },
            {
              question: 'Preciso saber astrologia para entrar na Patota Astral?',
              answer:
                'Não. Bianca Tofoli traduz os movimentos do céu em linguagem clara, acessível e aplicável à rotina, tanto para iniciantes quanto para quem já estuda astrologia.'
            }
          ]),
          buildBreadcrumbs([
            { name: 'Início', url: `${SITE_URL}/` },
            { name: 'Patota Astral', url: `${SITE_URL}/patota` }
          ])
        ]
      }
    };
  }

  // 8. Vivências (Curando os Ciclos)
  if (lowerPath === '/vivencias' || lowerPath.startsWith('/vivencias/')) {
    const meta = APP_ROUTES.vivencias;
    const exp = OFFICIAL_EXPERIENCES[0];
    return {
      meta,
      schema: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebPage',
            '@id': `${SITE_URL}/vivencias#webpage`,
            url: `${SITE_URL}/vivencias`,
            name: meta.title,
            description: meta.description,
            inLanguage: 'pt-BR',
            isPartOf: { '@id': WEBSITE_ID },
            mainEntity: {
              '@type': 'Event',
              name: `Vivência ${exp.title} — Casa 6`,
              description: exp.summary,
              eventAttendanceMode: 'https://schema.org/MixedEventAttendanceMode',
              eventStatus: 'https://schema.org/EventScheduled',
              organizer: { '@id': ORG_ID },
              performer: { '@id': PERSON_ID },
              location: [
                {
                  '@type': 'Place',
                  name: 'Espaço Casa 6 — São Paulo',
                  address: {
                    '@type': 'PostalAddress',
                    addressLocality: 'São Paulo',
                    addressRegion: 'SP',
                    addressCountry: 'BR'
                  }
                },
                {
                  '@type': 'VirtualLocation',
                  url: `${SITE_URL}/vivencias`
                }
              ],
              image: BRAND_ASSETS.biancaPhoto
            }
          },
          buildBreadcrumbs([
            { name: 'Início', url: `${SITE_URL}/` },
            { name: 'Vivências', url: `${SITE_URL}/vivencias` }
          ])
        ]
      }
    };
  }

  // 9. Palestras Corporativas & NR-1
  if (lowerPath === '/palestras' || lowerPath === '/encontros') {
    const meta = APP_ROUTES.palestras;
    return {
      meta,
      schema: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'CollectionPage',
            '@id': `${SITE_URL}/palestras#webpage`,
            url: `${SITE_URL}/palestras`,
            name: meta.title,
            description: meta.description,
            inLanguage: 'pt-BR',
            isPartOf: { '@id': WEBSITE_ID },
            mainEntity: {
              '@type': 'ItemList',
              name: 'Palestras Corporativas & Workshops NR-1 por Bianca Tofoli',
              itemListElement: CATALOG_PALESTRAS.map((pal, idx) => ({
                '@type': 'ListItem',
                position: idx + 1,
                item: {
                  '@type': 'Service',
                  name: pal.title,
                  description: `${pal.description} Duração: ${pal.duration}.`,
                  image: pal.image,
                  serviceType: 'Palestra Corporativa e Workshop de Saúde Mental / NR-1',
                  provider: { '@id': ORG_ID },
                  areaServed: 'Brasil'
                }
              }))
            }
          },
          buildFaqSchema('faq-palestras', [
            {
              question: 'As palestras de Bianca Tofoli ajudam empresas na adequação à NR-1?',
              answer:
                'Sim. As palestras Respirar (A)calma, Autoconhecimento como ferramenta de cuidado e o workshop WAAP atuam diretamente na prevenção de riscos psicossociais, gestão do estresse, ansiedade e fortalecimento do clima organizacional em apoio à NR-1.'
            },
            {
              question: 'Como contratar uma palestra corporativa com Bianca Tofoli?',
              answer:
                'As empresas podem solicitar proposta personalizada diretamente pelo WhatsApp oficial da Casa 6 (+55 11 95440-9774) ou e-mail contato@casa6.com.br, escolhendo formato presencial ou online.'
            }
          ]),
          buildBreadcrumbs([
            { name: 'Início', url: `${SITE_URL}/` },
            { name: 'Palestras Corporativas', url: `${SITE_URL}/palestras` }
          ])
        ]
      }
    };
  }

  // 10. Parcerias Estratégicas
  if (lowerPath === '/parcerias') {
    const meta = APP_ROUTES.parcerias;
    return {
      meta,
      schema: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebPage',
            '@id': `${SITE_URL}/parcerias#webpage`,
            url: `${SITE_URL}/parcerias`,
            name: meta.title,
            description: meta.description,
            inLanguage: 'pt-BR',
            isPartOf: { '@id': WEBSITE_ID },
            mainEntity: {
              '@type': 'Service',
              name: 'Parcerias Estratégicas, Publicidade e Co-criação — Casa 6',
              description:
                'Oportunidades comerciais de publicidade, permuta, divulgação editorial e co-criação de produtos e experiências conscientes com Bianca Tofoli e a comunidade Casa 6.',
              serviceType: 'Marketing de Influência e Co-criação de Marca',
              provider: { '@id': ORG_ID },
              areaServed: 'Brasil'
            }
          },
          buildBreadcrumbs([
            { name: 'Início', url: `${SITE_URL}/` },
            { name: 'Parcerias', url: `${SITE_URL}/parcerias` }
          ])
        ]
      }
    };
  }

  // 10.5. Clipping & Imprensa (/clipping ou /imprensa)
  if (lowerPath === '/clipping' || lowerPath === '/imprensa') {
    const meta = APP_ROUTES.clipping;
    return {
      meta,
      schema: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'CollectionPage',
            '@id': `${SITE_URL}/clipping#webpage`,
            url: `${SITE_URL}/clipping`,
            name: meta.title,
            description: meta.description,
            inLanguage: 'pt-BR',
            isPartOf: { '@id': WEBSITE_ID },
            about: { '@id': PERSON_ID },
            mainEntity: {
              '@type': 'ItemList',
              name: 'Clipping Oficial de Imprensa — Bianca Tofoli (Casa 6)',
              numberOfItems: OFFICIAL_CLIPPING_ARTICLES.length,
              itemListElement: OFFICIAL_CLIPPING_ARTICLES.map((art, idx) => ({
                '@type': 'ListItem',
                position: idx + 1,
                item: {
                  '@type': 'NewsArticle',
                  headline: art.title,
                  description: art.callout,
                  datePublished: art.isoDate,
                  inLanguage: 'pt-BR',
                  url: art.externalUrl,
                  sameAs: art.externalUrl,
                  author: { '@id': PERSON_ID },
                  publisher: {
                    '@type': 'Organization',
                    name: art.portalName,
                    url: `https://${art.portalDomain}`
                  }
                }
              }))
            }
          },
          buildBreadcrumbs([
            { name: 'Início', url: `${SITE_URL}/` },
            { name: 'Clipping', url: `${SITE_URL}/clipping` }
          ])
        ]
      }
    };
  }

  // 11. Lojinha Casa 6
  if (
    lowerPath === '/lojinha' ||
    lowerPath === '/loja' ||
    lowerPath.startsWith('/lojinha/') ||
    lowerPath.startsWith('/loja/')
  ) {
    const meta = APP_ROUTES.lojinha;
    return {
      meta,
      schema: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'CollectionPage',
            '@id': `${SITE_URL}/lojinha#webpage`,
            url: `${SITE_URL}/lojinha`,
            name: meta.title,
            description: meta.description,
            inLanguage: 'pt-BR',
            isPartOf: { '@id': WEBSITE_ID },
            mainEntity: {
              '@type': 'ItemList',
              name: 'Produtos Oficiais da Lojinha Casa 6',
              itemListElement: CATALOG_LOJINHA.map((prod, idx) => ({
                '@type': 'ListItem',
                position: idx + 1,
                item: {
                  '@type': 'Product',
                  name: prod.title,
                  description: prod.description.replace(/\n+/g, ' '),
                  image: prod.images && prod.images.length > 0 ? prod.images : [prod.image],
                  brand: { '@type': 'Brand', name: 'Casa 6 — Bianca Tofoli' },
                  category: prod.collectionName,
                  offers: {
                    '@type': 'Offer',
                    priceCurrency: 'BRL',
                    price: prod.price.toFixed(2),
                    availability:
                      prod.status === 'sold_out'
                        ? 'https://schema.org/OutOfStock'
                        : 'https://schema.org/InStock',
                    url: `${SITE_URL}/lojinha`,
                    shippingDetails: {
                      '@type': 'OfferShippingDetails',
                      shippingDestination: {
                        '@type': 'DefinedRegion',
                        addressCountry: 'BR'
                      }
                    }
                  }
                }
              }))
            }
          },
          buildBreadcrumbs([
            { name: 'Início', url: `${SITE_URL}/` },
            { name: 'Lojinha', url: `${SITE_URL}/lojinha` }
          ])
        ]
      }
    };
  }

  // 12. Área de Membros
  if (lowerPath === '/membros' || lowerPath === '/painel-membro') {
    const meta = APP_ROUTES.membros;
    return {
      meta,
      schema: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebPage',
            '@id': `${SITE_URL}/membros#webpage`,
            url: `${SITE_URL}/membros`,
            name: meta.title,
            description: meta.description,
            inLanguage: 'pt-BR',
            isPartOf: { '@id': WEBSITE_ID }
          },
          buildBreadcrumbs([
            { name: 'Início', url: `${SITE_URL}/` },
            { name: 'Área de Membros', url: `${SITE_URL}/membros` }
          ])
        ]
      }
    };
  }

  // 13. Páginas Legais
  if (lowerPath === '/politica-de-privacidade') {
    return {
      meta: APP_ROUTES.privacidade,
      schema: {
        '@context': 'https://schema.org',
        '@graph': [
          buildBreadcrumbs([
            { name: 'Início', url: `${SITE_URL}/` },
            { name: 'Política de Privacidade', url: `${SITE_URL}/politica-de-privacidade` }
          ])
        ]
      }
    };
  }
  if (lowerPath === '/termos') {
    return {
      meta: APP_ROUTES.termos,
      schema: {
        '@context': 'https://schema.org',
        '@graph': [
          buildBreadcrumbs([
            { name: 'Início', url: `${SITE_URL}/` },
            { name: 'Termos de Uso', url: `${SITE_URL}/termos` }
          ])
        ]
      }
    };
  }
  if (lowerPath === '/politica-de-cookies') {
    return {
      meta: APP_ROUTES.cookies,
      schema: {
        '@context': 'https://schema.org',
        '@graph': [
          buildBreadcrumbs([
            { name: 'Início', url: `${SITE_URL}/` },
            { name: 'Política de Cookies', url: `${SITE_URL}/politica-de-cookies` }
          ])
        ]
      }
    };
  }

  // 14. Página Inicial (/ ou /inicio)
  const homeMeta = APP_ROUTES.home;
  return {
    meta: homeMeta,
    schema: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          '@id': `${SITE_URL}/#webpage`,
          url: `${SITE_URL}/`,
          name: homeMeta.title,
          description: homeMeta.description,
          inLanguage: 'pt-BR',
          isPartOf: { '@id': WEBSITE_ID },
          about: { '@id': ORG_ID },
          primaryImageOfPage: {
            '@type': 'ImageObject',
            url: BRAND_ASSETS.biancaPhoto
          }
        },
        buildFaqSchema('faq-home', HOME_FAQS),
        buildBreadcrumbs([{ name: SITE_CONFIG.commercialName, url: `${SITE_URL}/` }])
      ]
    }
  };
}
