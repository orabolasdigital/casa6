/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Card Editorial de Depoimento sobre Atendimentos (sem creditação pessoal)
 * Acabamento sofisticado com motivos celestes sutis, cantoneiras douradas e tipografia editorial.
 */

import React from 'react';
import { Star } from 'lucide-react';
import { TestimonialItem } from '../../types';

interface AstrologicalTestimonialCardProps {
  testimonial: TestimonialItem;
  cardIndex: number;
  groupIndex: number;
}

export const AstrologicalTestimonialCard: React.FC<AstrologicalTestimonialCardProps> = ({
  testimonial,
  cardIndex,
  groupIndex
}) => {
  // Variação orgânica entre os 4 motivos celestes
  const motifType = (groupIndex * 3 + cardIndex) % 4;
  const isShortQuote = testimonial.content.length < 130;
  const isLongQuote = testimonial.content.length > 360;

  const getAccents = () => {
    switch (motifType) {
      case 0: // LUA CRESCENTE
        return {
          borderHover: 'hover:border-[#EFA63E]/70',
          glowShadow: 'hover:shadow-[0_20px_48px_rgba(43,37,102,0.10)]',
          goldLine: 'from-transparent via-[#EFA63E]/55 to-transparent',
          svgMotif: (
            <svg className="w-4 h-4 text-[#EFA63E]" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10c2.88 0 5.49-1.22 7.33-3.18-4.83-.44-8.62-4.23-9.06-9.06C10.78 7.49 12 4.88 12 2z" />
              <path d="M19 4l.8 1.8 1.8.8-1.8.8-.8 1.8-.8-1.8-1.8-.8 1.8-.8z" />
            </svg>
          ),
          watermark: (
            <svg className="absolute -right-7 -bottom-7 w-40 h-40 opacity-[0.045] pointer-events-none text-[#2B2566]" viewBox="0 0 100 100" fill="none">
              <circle cx="50" cy="50" r="42" stroke="currentColor" strokeWidth="1" strokeDasharray="3 3" />
              <circle cx="50" cy="8" r="3.5" fill="currentColor" />
              <circle cx="92" cy="50" r="3.5" fill="currentColor" />
              <circle cx="50" cy="92" r="3.5" fill="currentColor" />
              <circle cx="8" cy="50" r="3.5" fill="currentColor" />
            </svg>
          )
        };

      case 1: // SOL RADIANTE
        return {
          borderHover: 'hover:border-[#F0B55E]/80',
          glowShadow: 'hover:shadow-[0_20px_48px_rgba(240,181,94,0.14)]',
          goldLine: 'from-transparent via-[#F0B55E]/65 to-transparent',
          svgMotif: (
            <svg className="w-4 h-4 text-[#D99126]" viewBox="0 0 24 24" fill="currentColor">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.93 4.93l1.77 1.77M17.3 17.3l1.77 1.77M4.93 19.07l1.77-1.77M17.3 6.7l1.77-1.77" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          ),
          watermark: (
            <svg className="absolute -right-7 -bottom-7 w-40 h-40 opacity-[0.06] pointer-events-none text-[#D99126]" viewBox="0 0 100 100" fill="none">
              <circle cx="50" cy="50" r="38" stroke="currentColor" strokeWidth="1.2" />
              <circle cx="50" cy="50" r="24" stroke="currentColor" strokeWidth="0.8" strokeDasharray="2 3" />
              <line x1="50" y1="5" x2="50" y2="95" stroke="currentColor" strokeWidth="0.6" />
              <line x1="5" y1="50" x2="95" y2="50" stroke="currentColor" strokeWidth="0.6" />
            </svg>
          )
        };

      case 2: // ESTRELA GUIA
        return {
          borderHover: 'hover:border-[#8C987F]/70',
          glowShadow: 'hover:shadow-[0_20px_48px_rgba(140,152,127,0.14)]',
          goldLine: 'from-transparent via-[#8C987F]/55 to-transparent',
          svgMotif: (
            <svg className="w-4 h-4 text-[#738066]" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 1l2.5 7.5L22 11l-7.5 2.5L12 21l-2.5-7.5L2 11l7.5-2.5L12 1z" />
              <circle cx="12" cy="11" r="1.5" fill="#FFFFFF" />
            </svg>
          ),
          watermark: (
            <svg className="absolute -right-7 -bottom-7 w-40 h-40 opacity-[0.06] pointer-events-none text-[#738066]" viewBox="0 0 100 100" fill="none">
              <polygon points="50,10 90,50 50,90 10,50" stroke="currentColor" strokeWidth="0.8" />
              <polygon points="50,22 78,50 50,78 22,50" stroke="currentColor" strokeWidth="0.5" strokeDasharray="2 2" />
              <circle cx="50" cy="10" r="2.2" fill="currentColor" />
              <circle cx="90" cy="50" r="2.2" fill="currentColor" />
              <circle cx="50" cy="90" r="2.2" fill="currentColor" />
              <circle cx="10" cy="50" r="2.2" fill="currentColor" />
            </svg>
          )
        };

      case 3: // ÓRBITA CELESTE
      default:
        return {
          borderHover: 'hover:border-[#C58A2B]/70',
          glowShadow: 'hover:shadow-[0_20px_48px_rgba(184,115,20,0.13)]',
          goldLine: 'from-transparent via-[#C58A2B]/55 to-transparent',
          svgMotif: (
            <svg className="w-4 h-4 text-[#B87314]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="12" cy="12" r="5" fill="currentColor" fillOpacity="0.22" />
              <ellipse cx="12" cy="12" rx="10" ry="3.5" transform="rotate(-22 12 12)" strokeLinecap="round" />
            </svg>
          ),
          watermark: (
            <svg className="absolute -right-7 -bottom-7 w-40 h-40 opacity-[0.05] pointer-events-none text-[#2B2566]" viewBox="0 0 100 100" fill="none">
              <ellipse cx="50" cy="50" rx="44" ry="24" transform="rotate(-30 50 50)" stroke="currentColor" strokeWidth="0.8" strokeDasharray="3 3" />
              <ellipse cx="50" cy="50" rx="44" ry="24" transform="rotate(30 50 50)" stroke="currentColor" strokeWidth="0.8" />
              <circle cx="50" cy="50" r="10" stroke="currentColor" strokeWidth="1" />
            </svg>
          )
        };
    }
  };

  const accent = getAccents();

  return (
    <article
      className={`relative rounded-[24px] bg-gradient-to-b from-white via-white to-[#FCF9F3] text-[#2B2566] border border-[#E5DEC9] px-6 py-6 sm:px-7 sm:py-6 shadow-[0_10px_32px_rgba(43,37,102,0.055)] ${accent.borderHover} ${accent.glowShadow} hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between overflow-hidden group select-text h-full w-full`}
    >
      {/* Filete dourado superior super sutil */}
      <div className="absolute top-0 inset-x-8 h-[2px] bg-gradient-to-r from-transparent via-[#F0B55E]/50 to-transparent opacity-60 group-hover:opacity-100 transition-opacity" />

      {/* Marca D'Água Astrológica de Fundo */}
      {accent.watermark}

      {/* Cantoneiras Douradas Delicadas */}
      <div className="absolute top-3 left-3 pointer-events-none opacity-35 group-hover:opacity-85 transition-opacity">
        <svg className="w-3.5 h-3.5 text-[#D99B38]" viewBox="0 0 16 16" fill="none">
          <path d="M1 8V1H8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      </div>
      <div className="absolute bottom-3 right-3 pointer-events-none opacity-35 group-hover:opacity-85 transition-opacity">
        <svg className="w-3.5 h-3.5 text-[#D99B38]" viewBox="0 0 16 16" fill="none">
          <path d="M15 8V15H8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      </div>

      {/* Topo Minimalista: Emblema Celeste + 5 Estrelas */}
      <div className="relative z-10 flex items-center justify-between gap-3 mb-3.5 shrink-0">
        <div className="w-8 h-8 rounded-full bg-[#FAF6EE] border border-[#E7DEC9] flex items-center justify-center shadow-[0_2px_10px_rgba(43,37,102,0.04)] group-hover:scale-105 transition-transform">
          {accent.svgMotif}
        </div>

        <div className="flex items-center gap-0.5 px-2.5 py-1 rounded-full bg-[#FAF6EE]/90 border border-[#ECE4D2]">
          {[...Array(5)].map((_, i) => (
            <Star key={i} className="w-3 h-3 fill-[#F0B55E] text-[#F0B55E]" />
          ))}
        </div>
      </div>

      {/* Corpo Editorial do Relato Original (mesma altura em todos os cards) */}
      <div className={`relative z-10 flex-1 min-h-0 flex flex-col overflow-y-auto scrollbar-none ${isShortQuote ? 'justify-center' : 'justify-center'}`}>
        <span
          aria-hidden="true"
          className="font-heading text-3xl leading-none text-[#F0B55E]/50 select-none mb-1 block shrink-0"
        >
          “
        </span>
        <p
          className={`font-sans text-[#2B2566]/90 ${
            isShortQuote
              ? 'text-[14.5px] sm:text-[15px] leading-[1.7] font-normal'
              : isLongQuote
              ? 'text-[11.5px] sm:text-[12px] leading-[1.56] font-normal'
              : 'text-[13px] sm:text-[13.5px] leading-[1.68] font-normal'
          }`}
        >
          {testimonial.content}
        </p>
      </div>

      {/* Rodapé Limpo e Elegante (sem nome ou identificação de pessoa) */}
      <div className="relative z-10 pt-3.5 mt-3 shrink-0">
        <div className="relative mb-3">
          <div className={`h-px w-full bg-gradient-to-r ${accent.goldLine}`} />
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-[#FCF9F3] px-2 text-[9px] text-[#EFA63E] select-none">
            ✦
          </div>
        </div>
        <div className="flex items-center justify-center">
          <span className="text-[9.5px] uppercase tracking-[0.22em] font-semibold text-[#7A846F]">
            {testimonial.serviceTitle}
          </span>
        </div>
      </div>
    </article>
  );
};
