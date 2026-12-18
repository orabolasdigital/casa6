/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Visão Pública: Clipping Oficial & Bianca Tofoli na Imprensa (/clipping)
 * Curadoria editorial das matérias, entrevistas e análises astrológicas publicadas
 * nos principais portais de comunicação do Brasil, com leitura integral e acesso direto ao veículo original.
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Mail,
  MessageCircle,
  Newspaper,
  X
} from 'lucide-react';
import { SITE_CONFIG } from '../../config/site';
import {
  CLIPPING_PORTAL_FILTERS,
  ClippingArticleItem,
  OFFICIAL_CLIPPING_ARTICLES,
  PortalFilterKey,
  getClippingArticles
} from '../../services/clippingService';

interface ClippingViewProps {
  onOpenBooking: (serviceId?: string) => void;
  onNavigate?: (path: string) => void;
}

const PressImage: React.FC<{
  src: string;
  fallbackSrc: string;
  alt: string;
  portalName: string;
  className?: string;
}> = ({ src, fallbackSrc, alt, portalName, className = '' }) => {
  const [currentSrc, setCurrentSrc] = useState(src || fallbackSrc);
  const [hasFailedAll, setHasFailedAll] = useState(false);

  useEffect(() => {
    setCurrentSrc(src || fallbackSrc);
    setHasFailedAll(false);
  }, [src, fallbackSrc]);

  if (hasFailedAll) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#22205A] via-[#2B2566] to-[#1A1742] text-[#F4EFE6] p-6 text-center ${className}`}
      >
        <Newspaper className="h-8 w-8 text-[#F0B55E] mb-3" />
        <span className="text-xs tracking-widest uppercase text-[#E6E3F1]/75">{portalName}</span>
        <span className="font-heading text-sm font-semibold text-white mt-1 line-clamp-2 max-w-xs">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={currentSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => {
        if (currentSrc !== fallbackSrc && fallbackSrc) {
          setCurrentSrc(fallbackSrc);
        } else {
          setHasFailedAll(true);
        }
      }}
      className={className}
    />
  );
};

export const ClippingView: React.FC<ClippingViewProps> = ({ onOpenBooking }) => {
  const [articles, setArticles] = useState<ClippingArticleItem[]>(OFFICIAL_CLIPPING_ARTICLES);
  const [activeFilter, setActiveFilter] = useState<PortalFilterKey>('todos');
  const [selectedArticle, setSelectedArticle] = useState<ClippingArticleItem | null>(null);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    getClippingArticles()
      .then((list) => {
        if (list && list.length > 0) {
          setArticles(list);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedArticle) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedArticle(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedArticle]);

  const filterCounts = useMemo(() => {
    const counts: Record<PortalFilterKey, number> = {
      todos: articles.length,
      terra: 0,
      uol: 0,
      'alto-astral': 0,
      'bons-fluidos': 0
    };
    for (const item of articles) {
      counts[item.portalGroup] = (counts[item.portalGroup] || 0) + 1;
    }
    return counts;
  }, [articles]);

  const filteredArticles = useMemo(() => {
    if (activeFilter === 'todos') return articles;
    return articles.filter((item) => item.portalGroup === activeFilter);
  }, [articles, activeFilter]);

  const leadArticle = filteredArticles[0] || null;
  const archiveArticles = filteredArticles.slice(1);

  const toggleInlineExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1F1B44]">
      {/* =====================================================================
          HERO EDITORIAL — BIANCA TOFOLI NA IMPRENSA
          ===================================================================== */}
      <section className="relative bg-[#2B2566] text-white border-b border-[#F0B55E]/25 overflow-hidden">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 sm:py-18 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-end">
            <div className="lg:col-span-8 space-y-5">
              <div className="flex flex-wrap items-center gap-2 text-xs tracking-widest uppercase text-[#F0B55E]">
                <span>Sala de Imprensa</span>
                <span aria-hidden="true">·</span>
                <span>Acervo Oficial Casa 6</span>
              </div>

              <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-tight max-w-3xl [text-wrap:balance]">
                Bianca Tofoli na imprensa: análises, tendências e astrologia aplicada à vida real
              </h1>

              <p className="font-body text-base sm:text-lg text-[#E6E3F1]/90 leading-relaxed max-w-2xl">
                Reunimos neste clipping as entrevistas, colunas e matérias especiais com Bianca Tofoli publicadas nos grandes portais do país. Leia o texto integral de cada reportagem ou clique para acessar a publicação diretamente no veículo original.
              </p>
            </div>

            <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end justify-end gap-3">
              <a
                href={`https://wa.me/${SITE_CONFIG.whatsappNumberRaw}?text=${encodeURIComponent(
                  'Olá! Vim pela página de Clipping da Casa 6 e gostaria de conversar sobre pauta de imprensa / entrevista com Bianca Tofoli.'
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#F0B55E] hover:bg-[#e3a549] text-[#2B2566] px-6 py-3.5 text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0"
              >
                <MessageCircle className="h-4 w-4 shrink-0" />
                <span>Contato para Imprensa</span>
              </a>
            </div>
          </div>

          {/* Faixa Institucional de Veículos e Indicadores do Acervo */}
          <div className="mt-12 pt-6 border-t border-white/15 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs text-[#E6E3F1]/80">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-[#F0B55E] font-semibold">Veículos em destaque:</span>
              <span>Portal Terra</span>
              <span aria-hidden="true">·</span>
              <span>JC / UOL</span>
              <span aria-hidden="true">·</span>
              <span>Social1 / NE10 UOL</span>
              <span aria-hidden="true">·</span>
              <span>Revista Bons Fluidos</span>
              <span aria-hidden="true">·</span>
              <span>Alto Astral / João Bidu</span>
            </div>
            <div className="tabular-nums text-[#E6E3F1]/75 shrink-0">
              {articles.length} matérias catalogadas com acesso direto aos portais
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          BARRA DE FILTROS INTERATIVA POR PORTAL
          ===================================================================== */}
      <section className="border-b border-[#E5DFD3] bg-[#F4EFE6]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between gap-4 overflow-x-auto no-scrollbar">
            <div
              className="inline-flex items-center gap-1.5 p-1 bg-[#EAE3D5] rounded-xl"
              role="tablist"
              aria-label="Filtrar matérias por veículo de imprensa"
            >
              {CLIPPING_PORTAL_FILTERS.map((filter) => {
                const isActive = activeFilter === filter.key;
                const count = filterCounts[filter.key] ?? 0;
                return (
                  <button
                    key={filter.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveFilter(filter.key)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                      isActive
                        ? 'bg-[#2B2566] text-white shadow-xs'
                        : 'text-[#39336E] hover:text-[#2B2566] hover:bg-white/60'
                    }`}
                  >
                    {filter.label} ({count})
                  </button>
                );
              })}
            </div>

            <span className="hidden lg:inline text-xs text-[#6B668E] whitespace-nowrap shrink-0">
              Clique no título ou no botão do portal para abrir a publicação original
            </span>
          </div>
        </div>
      </section>

      {/* =====================================================================
          MATÉRIA PRINCIPAL EM DESTAQUE (LEAD PRESS STORY)
          ===================================================================== */}
      {leadArticle && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-10">
          <article className="rounded-2xl border border-[#E2DCCF] bg-white overflow-hidden shadow-[0_10px_32px_rgba(43,37,102,0.06)]">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
              {/* Coluna de Imagem Clicável para o Portal */}
              <a
                href={leadArticle.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={`Abrir matéria original no portal ${leadArticle.portalName}`}
                className="lg:col-span-7 relative group block overflow-hidden bg-[#22205A] min-h-[260px] sm:min-h-[340px]"
              >
                <PressImage
                  src={leadArticle.imageUrl}
                  fallbackSrc={leadArticle.fallbackImageUrl}
                  alt={leadArticle.title}
                  portalName={leadArticle.portalName}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent pointer-events-none" />
                <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between gap-3 text-white text-xs">
                  <span className="text-white/90 font-medium truncate">
                    Publicado em {leadArticle.portalDomain}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#F0B55E] whitespace-nowrap shrink-0">
                    <span>Ver no portal</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </a>

              {/* Coluna Editorial */}
              <div className="lg:col-span-5 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  {/* Metadados limpos sem pílulas */}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B668E]">
                    <span className="font-bold text-[#B87314]">{leadArticle.portalName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{leadArticle.publishedAt}</span>
                    <span aria-hidden="true">·</span>
                    <span>{leadArticle.readTime}</span>
                  </div>

                  <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#2B2566] leading-snug [text-wrap:balance]">
                    <a
                      href={leadArticle.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[#B87314] transition-colors"
                    >
                      {leadArticle.title}
                    </a>
                  </h2>

                  <p className="font-body text-sm sm:text-[15px] text-[#423C7B] leading-relaxed">
                    {leadArticle.callout}
                  </p>

                  {leadArticle.pullQuote && (
                    <blockquote className="border-y border-[#E8E2D5] py-4 my-2 font-heading italic text-sm sm:text-[15px] text-[#2B2566]/90 leading-relaxed">
                      “{leadArticle.pullQuote}”
                    </blockquote>
                  )}
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <a
                    href={leadArticle.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2B2566] hover:bg-[#3A3285] text-white px-5 py-3 text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Assistir / Ler no {leadArticle.portalName}</span>
                    <ExternalLink className="h-3.5 w-3.5 text-[#F0B55E] shrink-0" />
                  </a>

                  <button
                    type="button"
                    onClick={() => setSelectedArticle(leadArticle)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#2B2566]/25 hover:border-[#2B2566] bg-[#FAF8F5] hover:bg-[#F4EFE6] text-[#2B2566] px-4 py-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-[#B87314] shrink-0" />
                    <span>Ler texto completo</span>
                  </button>
                </div>
              </div>
            </div>
          </article>
        </section>
      )}

      {/* =====================================================================
          GRADE EDITORIAL DE TODAS AS MATÉRIAS PUBLICADAS
          ===================================================================== */}
      {archiveArticles.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-16 sm:pb-20">
          <div className="flex items-baseline justify-between border-b border-[#E2DCCF] pb-4 mb-8">
            <h2 className="font-heading text-xl sm:text-2xl font-bold text-[#2B2566]">
              Matérias e entrevistas publicadas
            </h2>
            <span className="text-xs text-[#6B668E] tabular-nums">
              Exibindo {filteredArticles.length} {filteredArticles.length === 1 ? 'publicação' : 'publicações'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {archiveArticles.map((article) => {
              const isExpanded = Boolean(expandedIds[article.id]);

              return (
                <article
                  key={article.id}
                  className="rounded-2xl border border-[#E2DCCF] bg-white overflow-hidden flex flex-col justify-between transition-shadow hover:shadow-[0_12px_32px_rgba(43,37,102,0.08)]"
                >
                  <div>
                    {/* Imagem ilustrativa clicável direto para o portal */}
                    <a
                      href={article.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`Abrir matéria no portal ${article.portalName}`}
                      className="relative block aspect-[16/10] w-full overflow-hidden bg-[#22205A] group"
                    >
                      <PressImage
                        src={article.imageUrl}
                        fallbackSrc={article.fallbackImageUrl}
                        alt={article.title}
                        portalName={article.portalName}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent pointer-events-none" />
                      <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs text-white">
                        <span className="truncate text-white/90">{article.portalDomain}</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-[#F0B55E] whitespace-nowrap shrink-0">
                          <span>Abrir portal</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </a>

                    <div className="p-6 sm:p-7 space-y-3.5">
                      {/* Metadados limpos com separadores tipográficos */}
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B668E]">
                        <span className="font-bold text-[#B87314]">{article.portalName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{article.publishedAt}</span>
                        <span aria-hidden="true">·</span>
                        <span>{article.category}</span>
                      </div>

                      <h3 className="font-heading text-xl font-bold text-[#2B2566] leading-snug [text-wrap:balance]">
                        <a
                          href={article.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-[#B87314] transition-colors"
                        >
                          {article.title}
                        </a>
                      </h3>

                      <p className="font-body text-sm text-[#423C7B] leading-relaxed">
                        {article.callout}
                      </p>

                      {/* Texto integral expansível direto no card */}
                      {isExpanded && (
                        <div className="pt-4 mt-4 border-t border-[#EAE4D7] space-y-4 text-sm text-[#2E295E] leading-relaxed">
                          {article.pullQuote && (
                            <blockquote className="border-y border-[#EAE4D7] py-3 font-heading italic text-[#2B2566]">
                              “{article.pullQuote}”
                            </blockquote>
                          )}

                          {article.sections.map((sec, sIdx) => (
                            <div key={sIdx} className="space-y-2.5">
                              {sec.heading && (
                                <h4 className="font-heading font-bold text-base text-[#2B2566] pt-1">
                                  {sec.heading}
                                </h4>
                              )}
                              {sec.paragraphs?.map((p, pIdx) => (
                                <p key={pIdx} className="font-body text-sm text-[#3E396E] leading-relaxed">
                                  {p}
                                </p>
                              ))}
                              {sec.bullets && sec.bullets.length > 0 && (
                                <ul className="space-y-2 pt-1">
                                  {sec.bullets.map((b, bIdx) => (
                                    <li key={bIdx} className="text-sm text-[#3E396E] leading-relaxed">
                                      {b.label ? (
                                        <>
                                          <strong className="font-semibold text-[#2B2566]">{b.label}:</strong>{' '}
                                          {b.text}
                                        </>
                                      ) : (
                                        b.text
                                      )}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Ações do Card */}
                  <div className="px-6 sm:px-7 pb-6 pt-3 border-t border-[#F0ECE2] flex flex-wrap items-center justify-between gap-3">
                    <a
                      href={article.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#2B2566] hover:bg-[#3A3285] text-white px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Ver matéria no portal</span>
                      <ExternalLink className="h-3.5 w-3.5 text-[#F0B55E] shrink-0" />
                    </a>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleInlineExpand(article.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#423C7B] hover:text-[#2B2566] py-2 px-2.5 rounded-lg hover:bg-[#F4EFE6] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <span>{isExpanded ? 'Recolher texto' : 'Texto completo'}</span>
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedArticle(article)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#B87314] hover:text-[#8F580D] py-2 px-2 rounded-lg hover:bg-[#F4EFE6] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>Modo leitura</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* =====================================================================
          FAIXA DE IMPRENSA, PODCASTS, COLUNAS & CONVITES CORPORATIVOS
          ===================================================================== */}
      <section className="bg-[#F4EFE6] border-t border-[#E2DCCF] py-14 sm:py-16 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl rounded-2xl bg-[#2B2566] text-white p-7 sm:p-10 lg:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          <div className="space-y-2.5 max-w-2xl">
            <p className="text-xs uppercase tracking-widest text-[#F0B55E] font-semibold">
              Imprensa, Podcasts & Pautas Editoriais
            </p>
            <h2 className="font-heading text-2xl sm:text-3xl font-bold text-white leading-snug [text-wrap:balance]">
              Convide Bianca Tofoli para entrevistas, análises de céu, colunas ou eventos
            </h2>
            <p className="font-body text-sm sm:text-[15px] text-[#E6E3F1]/85 leading-relaxed">
              Disponibilidade para pautas sobre astrologia contemporânea, ciclos lunares, previsões anuais, saúde mental no trabalho (NR-1), rotina consciente e autoconhecimento.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenBooking()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#F0B55E] hover:bg-[#e3a549] text-[#2B2566] px-6 py-3.5 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <MessageCircle className="h-4 w-4 shrink-0" />
              <span>Solicitar Pauta ou Entrevista</span>
            </button>

            <a
              href={`mailto:${SITE_CONFIG.emailContact}?subject=${encodeURIComponent(
                'Imprensa & Clipping — Convite de Pauta Casa 6'
              )}`}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 hover:border-[#F0B55E] text-white hover:text-[#F0B55E] px-5 py-3.5 text-xs font-semibold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0"
            >
              <Mail className="h-4 w-4 shrink-0" />
              <span>{SITE_CONFIG.emailContact}</span>
            </a>
          </div>
        </div>
      </section>

      {/* =====================================================================
          MODAL EDITORIAL DE LEITURA INTEGRAL DA MATÉRIA
          ===================================================================== */}
      {selectedArticle && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          onClick={() => setSelectedArticle(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="clipping-reader-title"
        >
          <div
            className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#FAF8F5] text-[#1F1B44] border border-[#E2DCCF] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabeçalho Fixo do Leitor */}
            <div className="sticky top-0 z-20 flex items-center justify-between gap-4 px-6 py-4 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#E2DCCF]">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B668E]">
                <span className="font-bold text-[#B87314]">{selectedArticle.portalName}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{selectedArticle.publishedAt}</span>
                {selectedArticle.byline && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{selectedArticle.byline}</span>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSelectedArticle(null)}
                aria-label="Fechar leitura"
                className="p-2 rounded-lg text-[#423C7B] hover:text-[#2B2566] hover:bg-[#EAE3D5] transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Corpo da Matéria */}
            <div className="p-6 sm:p-10 space-y-6">
              <h2
                id="clipping-reader-title"
                className="font-heading text-2xl sm:text-3xl lg:text-4xl font-bold text-[#2B2566] leading-tight [text-wrap:balance]"
              >
                {selectedArticle.title}
              </h2>

              <p className="font-body text-base sm:text-lg text-[#423C7B] leading-relaxed">
                {selectedArticle.callout}
              </p>

              <figure className="space-y-2">
                <div className="rounded-xl overflow-hidden border border-[#E2DCCF] bg-[#22205A] aspect-[16/9]">
                  <PressImage
                    src={selectedArticle.imageUrl}
                    fallbackSrc={selectedArticle.fallbackImageUrl}
                    alt={selectedArticle.title}
                    portalName={selectedArticle.portalName}
                    className="w-full h-full object-cover"
                  />
                </div>
                {selectedArticle.imageCaption && (
                  <figcaption className="text-xs italic text-[#6B668E]">
                    {selectedArticle.imageCaption} — Fonte: {selectedArticle.portalName} ({selectedArticle.portalDomain})
                  </figcaption>
                )}
              </figure>

              {selectedArticle.pullQuote && (
                <blockquote className="border-y border-[#DFD8C8] py-5 my-4 font-heading italic text-lg sm:text-xl text-[#2B2566] leading-relaxed">
                  “{selectedArticle.pullQuote}”
                </blockquote>
              )}

              <div className="space-y-6 max-w-prose">
                {selectedArticle.sections.map((sec, idx) => (
                  <div key={idx} className="space-y-3.5">
                    {sec.heading && (
                      <h3 className="font-heading text-xl font-bold text-[#2B2566] pt-2">
                        {sec.heading}
                      </h3>
                    )}
                    {sec.paragraphs?.map((paragraph, pIdx) => (
                      <p
                        key={pIdx}
                        className="font-body text-[15.5px] sm:text-base text-[#2D2859] leading-relaxed"
                      >
                        {paragraph}
                      </p>
                    ))}
                    {sec.bullets && sec.bullets.length > 0 && (
                      <ul className="space-y-2.5 pt-1">
                        {sec.bullets.map((bullet, bIdx) => (
                          <li
                            key={bIdx}
                            className="font-body text-[15px] text-[#2D2859] leading-relaxed pb-2 border-b border-[#EFEAE0] last:border-b-0"
                          >
                            {bullet.label ? (
                              <>
                                <strong className="font-bold text-[#2B2566]">{bullet.label}:</strong>{' '}
                                {bullet.text}
                              </>
                            ) : (
                              bullet.text
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>

              {/* Rodapé do Modal com Link Direto ao Portal */}
              <div className="pt-6 mt-8 border-t border-[#E2DCCF] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
                <div className="text-xs text-[#6B668E]">
                  Publicação original em <strong className="text-[#2B2566]">{selectedArticle.portalDomain}</strong>
                </div>

                <a
                  href={selectedArticle.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2B2566] hover:bg-[#3A3285] text-white px-6 py-3.5 text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Abrir matéria original no {selectedArticle.portalName}</span>
                  <ExternalLink className="h-4 w-4 text-[#F0B55E] shrink-0" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
