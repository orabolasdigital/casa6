/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Visão Pública: /parcerias (Parcerias Comerciais, Permutas & Co-branding)
 * 
 * Arquitetura & Design:
 * - Coluna lateral fixa à esquerda com manifesto de impacto, modalidades aceitas e público qualificado.
 * - Coluna direita com boxes elegantes estilo Lojinha para cada parceria (coleção 'parcerias_portfolio').
 * - Formulário final específico para captação de propostas de parcerias com seleção de modalidade:
 *   Publicidade, Permuta, Divulgação ou Personalizado.
 * - Direcionamento automático para o WhatsApp oficial com a proposta pré-formatada.
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Handshake,
  CheckCircle2,
  ArrowRight,
  Building,
  Heart,
  MessageCircle,
  Share2,
  Tag,
  Star,
  Layers,
  Award
} from 'lucide-react';
import { ParceriaItem } from '../../types';
import { getParceriasPortfolio } from '../../services/corporateService';
import { submitLeadBooking } from '../../services/leads';
import { SITE_CONFIG } from '../../config/site';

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

export const ParceriasView: React.FC<ParceriasViewProps> = () => {
  const [parcerias, setParcerias] = useState<ParceriaItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Estados do Formulário de Parceria
  const [nome, setNome] = useState('');
  const [sobrenome, setSobrenome] = useState('');
  const [empresa, setEmpresa] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [tipoParceria, setTipoParceria] = useState<'Publicidade' | 'Permuta' | 'Divulgação' | 'Personalizado'>('Permuta');
  const [detalhesParceria, setDetalhesParceria] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formSuccess, setFormSuccess] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await getParceriasPortfolio();
        setParcerias(data);
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, []);

  const scrollToFormWithCategory = (type: 'Publicidade' | 'Permuta' | 'Divulgação' | 'Personalizado') => {
    setTipoParceria(type);
    const element = document.getElementById('formulario-parceria-comercial');
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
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
        `Parceria Comercial — ${empresa} (${tipoParceria})`
      );

      setFormSuccess(true);

      const msg = `Olá, Bianca! Gostaria de propor uma parceria comercial com a marca *${empresa}*.\n\n*Contato:* ${nome} ${sobrenome}\n*Modalidade:* ${tipoParceria}\n*E-mail:* ${email}\n*WhatsApp:* ${whatsapp}\n*Detalhes da Proposta:* ${detalhesParceria || 'Gostaria de apresentar nossa marca e conversar sobre sinergias.'}`;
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

  return (
    <div className="bg-[#FAF8F5] text-[#2B2566] min-h-screen py-10 sm:py-16 px-4 sm:px-6 lg:px-8 font-sans overflow-hidden relative">
      
      {/* Elementos Cósmicos Decorativos Efémeros */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden select-none">
        <div className="absolute top-24 right-[-90px] w-96 h-96 rounded-full border border-[#F0B55E]/15 opacity-40 animate-celestial-orbit-slow" />
        <div className="absolute top-1/2 left-[-100px] w-[500px] h-[500px] rounded-full border border-[#8C987F]/10 opacity-50 animate-celestial-orbit-reverse" />
        <div className="absolute top-40 left-10 text-[#F0B55E]/40 text-xs animate-pulse">✦</div>
        <div className="absolute bottom-52 right-1/4 text-[#8C987F]/30 text-[10px]">★</div>
      </div>

      <div className="mx-auto max-w-6xl space-y-12 sm:space-y-16 relative z-10">

        {/* =========================================================================
            1. CABEÇALHO PORTFÓLIO DE PARCERIAS
            ========================================================================= */}
        <RevealOnScroll delayMs={50}>
          <div className="space-y-5 text-center max-w-3xl mx-auto">
            <span className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#8C987F] block">
              PORTFÓLIO DE PARCERIAS &amp; CO-BRANDING
            </span>
            <h1 className="font-heading text-4xl sm:text-5xl lg:text-6xl font-bold text-[#2B2566] tracking-tight">
              Parcerias
            </h1>

            {/* Linha Divisória de Marca */}
            <div className="flex items-center justify-center gap-3 py-1">
              <span className="w-12 h-px bg-[#2B2566]/20" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#F0B55E]" />
              <span className="w-20 h-px bg-[#2B2566]/20" />
            </div>

            <p className="text-sm sm:text-base text-[#423C7B] leading-relaxed font-normal max-w-2xl mx-auto">
              Conheça as principais marcas e projetos que caminharam com a <strong>Bianca Tofoli</strong> em ações de publicidade, permuta, divulgação e co-criação de produtos autorais.
            </p>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => scrollToFormWithCategory('Permuta')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#2B2566] hover:bg-[#1E1B4B] text-[#F0B55E] font-bold text-xs uppercase tracking-wider shadow-md transition-all cursor-pointer"
              >
                <span>Quero fazer uma parceria</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </RevealOnScroll>

        {/* =========================================================================
            2. PORTFÓLIO DE CASES DE PARCERIAS RECENTES (FOTOS + TEXTOS)
            ========================================================================= */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-[#EADBCC]/60 pb-3 gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8C987F] block">
                PRINCIPAIS CASES RECENTES
              </span>
              <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#2B2566]">
                Parcerias Realizadas
              </h2>
            </div>
            <span className="text-xs text-[#8C987F] font-semibold">
              {parcerias.length} {parcerias.length === 1 ? 'case publicado' : 'cases publicados'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
            {parcerias.map((parceria, idx) => (
              <RevealOnScroll key={parceria.id || idx} delayMs={idx * 80}>
                <article className="bg-white/95 backdrop-blur-xs rounded-[28px] border border-[#EADBCC]/80 shadow-[0_14px_36px_rgba(43,37,102,0.04)] hover:shadow-[0_20px_48px_rgba(43,37,102,0.08)] transition-all duration-500 overflow-hidden h-full flex flex-col">
                  {/* Foto Principal da Parceria */}
                  <div className="relative w-full aspect-16/10 overflow-hidden bg-[#F4EFE6] border-b border-[#EADBCC]/60 group">
                    <img
                      src={parceria.fotos[0] || 'https://static.wixstatic.com/media/02c8e0_ba9bbb820abf45ceaf08609f65cdd001~mv2.jpeg'}
                      alt={`Parceria com ${parceria.empresa}`}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      loading="lazy"
                    />
                    <div className="absolute top-3 left-3 bg-[#2B2566]/90 backdrop-blur-xs text-[#F0B55E] px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider">
                      {parceria.tipo}
                    </div>
                  </div>

                  {/* Mini Galeria se houver fotos extras */}
                  {parceria.fotos.length > 1 && (
                    <div className="grid grid-cols-3 gap-1.5 px-6 pt-4">
                      {parceria.fotos.slice(1, 4).map((thumb, tIdx) => (
                        <div key={tIdx} className="aspect-video rounded-lg overflow-hidden border border-[#EADBCC]/60 bg-black/5">
                          <img src={thumb} alt={`Detalhe parceria ${parceria.empresa}`} className="w-full h-full object-cover" loading="lazy" />
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Conteúdo da Parceria */}
                  <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        {parceria.logoUrl && (
                          <img src={parceria.logoUrl} alt={parceria.empresa} className="h-8 w-auto object-contain filter drop-shadow-2xs" />
                        )}
                        <h3 className="font-heading text-xl sm:text-2xl font-bold text-[#2B2566]">
                          {parceria.empresa}
                        </h3>
                      </div>

                      <p className="text-xs sm:text-sm text-[#423C7B] leading-relaxed">
                        {parceria.descricao}
                      </p>

                      {parceria.oQueOferece && (
                        <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#EADBCC]/60 space-y-1">
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#8C987F] block">
                            ENTREGA &amp; FORMATO DA PARCERIA:
                          </span>
                          <p className="text-xs text-[#534D6B] leading-relaxed">
                            {parceria.oQueOferece}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[#EADBCC]/50">
                      <button
                        type="button"
                        onClick={() => scrollToFormWithCategory(parceria.tipo)}
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#2B2566] hover:bg-[#1E1B4B] text-[#F0B55E] font-bold text-xs uppercase tracking-wider shadow-xs transition-all cursor-pointer"
                      >
                        <span>Propor parceria semelhante</span>
                        <ArrowRight className="h-4 w-4 text-[#F0B55E]" />
                      </button>
                    </div>
                  </div>
                </article>
              </RevealOnScroll>
            ))}
          </div>
        </section>

        {/* =========================================================================
            3. FORMULÁRIO FINAL DE PROPOSTA DE PARCERIA
            ========================================================================= */}
        <RevealOnScroll delayMs={150}>
          <div id="formulario-parceria-comercial" className="space-y-6 pt-6 max-w-3xl mx-auto">
            
            <div className="bg-gradient-to-r from-[#2B2566] via-[#382D78] to-[#2B2566] text-white rounded-3xl p-8 sm:p-10 text-center space-y-2 shadow-2xl border border-[#F0B55E]/30 relative overflow-hidden">
              <span className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#F0B55E] block">
                VAMOS CRIAR JUNTOS?
              </span>
              <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#F0B55E] tracking-tight">
                Envie sua Proposta de Parceria
              </h2>
              <p className="text-xs sm:text-sm text-[#DAD2C4] max-w-xl mx-auto font-normal">
                Preencha os detalhes da sua marca. Analisamos todas as propostas para garantir afinidade com a nossa audiência.
              </p>
            </div>

            <div className="bg-white/95 backdrop-blur-xs rounded-[28px] sm:rounded-3xl border border-[#EADBCC]/70 p-6 sm:p-10 shadow-[0_16px_40px_rgba(43,37,102,0.04)] space-y-6">
              
              {formSuccess ? (
                <div className="p-6 rounded-2xl bg-green-50 border border-green-200 text-center space-y-3">
                  <CheckCircle2 className="h-8 w-8 text-green-600 mx-auto" />
                  <h4 className="font-heading text-lg font-bold text-green-900">
                    Proposta Registrada com Sucesso!
                  </h4>
                  <p className="text-xs text-green-800 max-w-md mx-auto">
                    Redirecionando para a conversa no WhatsApp da Bianca Tofoli com a sua proposta. Caso a janela não abra automaticamente, use o botão abaixo:
                  </p>
                  <a
                    href={`https://wa.me/${SITE_CONFIG.whatsappNumberRaw}?text=${encodeURIComponent(`Olá, Bianca! Gostaria de conversar sobre uma parceria de ${tipoParceria} para a marca ${empresa}.`)}`}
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
                      <label className="text-xs font-bold text-[#2B2566]">Nome da Empresa ou Marca *</label>
                      <input
                        type="text"
                        required
                        placeholder="Nome da sua marca"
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
                      placeholder="seuemail@empresa.com.br"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-[#DAD2C4] bg-[#FAF8F5] text-xs text-[#2B2566] focus:outline-none focus:border-[#F0B55E] focus:bg-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#2B2566]">Tipo de Parceria Desejada *</label>
                    <select
                      value={tipoParceria}
                      onChange={(e) => setTipoParceria(e.target.value as any)}
                      className="w-full px-4 py-2.5 rounded-xl border border-[#DAD2C4] bg-[#FAF8F5] text-xs text-[#2B2566] focus:outline-none focus:border-[#F0B55E] focus:bg-white cursor-pointer"
                    >
                      <option value="Publicidade">Publicidade (Posts, Reels e Conteúdo Editorial)</option>
                      <option value="Permuta">Permuta (Troca de produtos e serviços estratégicos)</option>
                      <option value="Divulgação">Divulgação (Eventos presenciais, brindes e apoio institucional)</option>
                      <option value="Personalizado">Personalizado (Co-branding e desenvolvimento de produtos)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#2B2566]">Conte um pouco sobre sua marca e sua proposta</label>
                    <textarea
                      rows={3}
                      placeholder="Descreva o que sua marca oferece, o perfil do seu público e como imagina essa parceria..."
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
                      <span>{isSubmitting ? 'ENVIANDO...' : 'ENVIAR PROPOSTA DE PARCERIA'}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </form>
              )}

            </div>

          </div>
        </RevealOnScroll>

      </div>
    </div>
  );
};
