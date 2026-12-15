/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Serviço do Fluxo Completo de Mapa Natal (CRM → Análise da Bianca em Checkpoints → Mapa para Envio)
 * - Persistência em tempo real no Firestore ('natal_map_analyses') + LocalStorage
 * - Calculadora de formatação de anotações da reunião em Índice + Checkpoints estruturados
 * - Geração de Documento Editorial Completo (Mandala SVG + Planetas & Casas + Aspectos + Interpretações + Análise da Bianca)
 * - Disparo automático por E-mail (SMTP Gmail Casa 6) e entrega via PDF + WhatsApp
 */

import { collection, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db, isFirebaseReady } from './firebase';
import { BRAND_ASSETS, SITE_CONFIG } from '../config/site';
import { CRMContactDetail } from './crmService';
import { NatalChartData, SIGN_ELEMENTS, SIGN_SYMBOLS } from '../utils/astroEngine';
import { getEmailAutomationSettings } from './adminConfigService';
import { enqueueAndDispatchEmails, resolveActiveSmtpCredentials } from './emailAutomationService';
import {
  resolveNormalizedWhatsAppPhone,
  triggerPdfDownloadAndOpenWhatsApp
} from '../utils/whatsappHelper';

export interface NatalCheckpointSection {
  id: string;
  order: number;
  title: string;
  items: string[];
}

export interface NatalMapAnalysisRecord {
  id: string; // contact.id
  contactId: string;
  clientName: string;
  clientEmail: string;
  clientWhatsapp: string;
  rawMeetingNotes: string;
  checkpoints: NatalCheckpointSection[];
  closingMessage: string;
  sentEmailAt?: string;
  sentWhatsappAt?: string;
  updatedAt: string;
}

const FIRESTORE_NATAL_ANALYSES = 'natal_map_analyses';
const LS_NATAL_ANALYSES_KEY = 'casa6_natal_map_analyses_v1';

function stripUndefined<T extends Record<string, any>>(obj: T): T {
  const clean: Record<string, any> = {};
  Object.keys(obj).forEach((k) => {
    if (obj[k] !== undefined) clean[k] = obj[k];
  });
  return clean as T;
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function getLocalNatalAnalysesMap(): Record<string, NatalMapAnalysisRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(LS_NATAL_ANALYSES_KEY);
    return raw ? (JSON.parse(raw) as Record<string, NatalMapAnalysisRecord>) : {};
  } catch {
    return {};
  }
}

function saveLocalNatalAnalysesMap(map: Record<string, NatalMapAnalysisRecord>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LS_NATAL_ANALYSES_KEY, JSON.stringify(map));
  } catch {
    // ignora quota
  }
}

export function subscribeNatalAnalyses(
  onUpdate: (map: Record<string, NatalMapAnalysisRecord>) => void
): () => void {
  onUpdate(getLocalNatalAnalysesMap());

  if (!isFirebaseReady || !db) {
    return () => {};
  }

  return onSnapshot(
    collection(db, FIRESTORE_NATAL_ANALYSES),
    (snapshot) => {
      const next: Record<string, NatalMapAnalysisRecord> = {};
      snapshot.docs.forEach((d) => {
        const rec = d.data() as NatalMapAnalysisRecord;
        if (rec && rec.contactId) {
          next[rec.contactId] = rec;
        }
      });
      saveLocalNatalAnalysesMap(next);
      onUpdate(next);
    },
    (err) => {
      console.warn('[NatalMapService] Erro no listener realtime de análises natais:', err);
    }
  );
}

export async function saveNatalAnalysisRecord(record: NatalMapAnalysisRecord): Promise<NatalMapAnalysisRecord> {
  const payload: NatalMapAnalysisRecord = {
    ...record,
    id: record.contactId,
    updatedAt: new Date().toISOString()
  };

  const map = getLocalNatalAnalysesMap();
  map[payload.contactId] = payload;
  saveLocalNatalAnalysesMap(map);

  if (isFirebaseReady && db) {
    try {
      await setDoc(doc(db, FIRESTORE_NATAL_ANALYSES, payload.contactId), stripUndefined(payload), {
        merge: true
      });
    } catch (err) {
      console.warn('[NatalMapService] Erro ao salvar análise no Firestore:', err);
    }
  }

  return payload;
}

/**
 * Calculadora Inteligente de Formatação da Análise da Bianca:
 * Transforma anotações corridas ou soltas da reunião em um Índice estruturado com Checkpoints claros.
 */
const TOPIC_CLASSIFIERS: Array<{ title: string; regex: RegExp }> = [
  {
    title: 'Identidade, Essência e Postura Pessoal',
    regex: /\b(sol|ascendente|ess[êe]ncia|identidade|personalidade|autoestima|express[ãa]o|autenticidade)\b/i
  },
  {
    title: 'Mundo Emocional, Família e Acolhimento',
    regex: /\b(lua|emo[çc][ãa]o|emocional|fam[íi]lia|m[ãa]e|lar|ra[íi]zes|acolhimento|sensibilidade|cura|inf[âa]ncia)\b/i
  },
  {
    title: 'Relacionamentos, Vínculos e Parcerias',
    regex: /\b(v[êe]nus|relacionamento|amor|parceria|v[íi]nculo|casal|afetivo|troca|casa 7|amizade|limite)\b/i
  },
  {
    title: 'Propósito, Carreira e Prosperidade',
    regex: /\b(meio do c[ée]u|carreira|trabalho|profiss[ãa]o|prop[óo]sito|voca[çc][ãa]o|dinheiro|financeiro|prosperidade|casa 10|casa 2|projeto)\b/i
  },
  {
    title: 'Rotina, Saúde e Equilíbrio (Casa 6)',
    regex: /\b(rotina|sa[úu]de|corpo|h[áa]bito|descanso|ansiedade|estresse|casa 6|organiza[çc][ãa]o|ritmo|autocuidado)\b/i
  },
  {
    title: 'Desafios, Padrões e Pontos de Atenção',
    regex: /\b(saturno|plut[ãa]o|qu[íi]ron|desafio|cuidado|aten[çc][ãa]o|bloqueio|medo|sombra|quadratura|oposi[çc][ãa]o|evitar)\b/i
  },
  {
    title: 'Direcionamento Prático e Próximos Passos',
    regex: /\b(pr[áa]tica|passo|a[çc][ãa]o|recomenda[çc][ãa]o|exerc[íi]cio|pr[óo]ximo|ciclo|meta|foco|ritual|di[áa]rio)\b/i
  }
];

function cleanNoteLine(line: string): string {
  return line
    .replace(/^\s*(?:[-–—•*·✓✔✅📌🔹🔸👉]|\d+[\.\)\-])\s*/u, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isLikelyHeading(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 72) return false;
  if (trimmed.endsWith(':')) return true;
  if (/^#{1,3}\s+/.test(trimmed)) return true;
  if (/^\d+[\.\)\-]\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(trimmed) && trimmed.length <= 58 && !trimmed.endsWith('.')) {
    return true;
  }
  const lettersOnly = trimmed.replace(/[^a-zA-ZÀ-ÿ]/g, '');
  if (lettersOnly.length >= 4 && lettersOnly === lettersOnly.toUpperCase() && trimmed.split(/\s+/).length <= 7) {
    return true;
  }
  return false;
}

export function formatBiancaNotesToCheckpoints(
  rawText: string,
  chartData?: NatalChartData | null
): NatalCheckpointSection[] {
  const normalized = (rawText || '').replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const rawLines = normalized
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. Verifica se o texto já possui cabeçalhos naturais da Bianca
  const hasExplicitHeadings = rawLines.some((l) => isLikelyHeading(l));

  if (hasExplicitHeadings) {
    const sections: NatalCheckpointSection[] = [];
    let currentTitle = 'Visão Geral da Leitura';
    let currentItems: string[] = [];

    const flush = () => {
      if (currentItems.length > 0) {
        sections.push({
          id: `cp_${sections.length + 1}_${Date.now()}`,
          order: sections.length + 1,
          title: currentTitle,
          items: currentItems
        });
        currentItems = [];
      }
    };

    for (const line of rawLines) {
      if (isLikelyHeading(line)) {
        flush();
        currentTitle = line
          .replace(/^#{1,3}\s+/, '')
          .replace(/^\d+[\.\)\-]\s*/, '')
          .replace(/:$/, '')
          .trim();
      } else {
        // Também detecta formato "Tema: descrição longa" na mesma linha
        const inlineTopic = line.match(/^([A-ZÁÉÍÓÚÂÊÔÃÕÇ][^:]{2,36}):\s+(.{12,})$/);
        if (inlineTopic && currentItems.length === 0 && sections.length === 0) {
          currentTitle = inlineTopic[1].trim();
          currentItems.push(cleanNoteLine(inlineTopic[2]));
        } else {
          const cleaned = cleanNoteLine(line);
          if (cleaned) currentItems.push(cleaned);
        }
      }
    }
    flush();

    if (sections.length > 0) {
      return sections.map((sec, idx) => ({ ...sec, order: idx + 1 }));
    }
  }

  // 2. Caso seja texto corrido ou lista sem títulos, divide em frases/pontos e classifica por eixo astrológico
  const fragments: string[] = [];
  for (const line of rawLines) {
    const cleaned = cleanNoteLine(line);
    if (!cleaned) continue;
    if (cleaned.length > 220) {
      const sentences = cleaned
        .split(/(?<=[\.\!\?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ])/)
        .map((s) => s.trim())
        .filter(Boolean);
      fragments.push(...sentences);
    } else {
      fragments.push(cleaned);
    }
  }

  const buckets = new Map<string, string[]>();
  const fallbackBucket = chartData
    ? `Síntese da Devolutiva (Sol em ${chartData.sunSign}, Lua em ${chartData.moonSign})`
    : 'Pontos Principais da Reunião';

  for (const frag of fragments) {
    let matchedTitle: string | null = null;
    for (const rule of TOPIC_CLASSIFIERS) {
      if (rule.regex.test(frag)) {
        matchedTitle = rule.title;
        break;
      }
    }
    const key = matchedTitle || fallbackBucket;
    const arr = buckets.get(key) || [];
    arr.push(frag);
    buckets.set(key, arr);
  }

  const orderedSections: NatalCheckpointSection[] = [];
  buckets.forEach((items, title) => {
    orderedSections.push({
      id: `cp_${orderedSections.length + 1}_${Date.now()}`,
      order: orderedSections.length + 1,
      title,
      items
    });
  });

  return orderedSections;
}

/**
 * Gera a Mandala Astrológica em SVG puro (vetorial, fiel ao Astro.com) para embutir no PDF oficial
 */
export function buildNatalMandalaSvgMarkup(chartData: NatalChartData): string {
  const size = 560;
  const center = size / 2;
  const outerR = 260;
  const signInnerR = 212;
  const houseInnerR = 152;
  const aspectR = 110;
  const ascLong = chartData.houses[0]?.longitude || 0;

  const coord = (lon: number, r: number) => {
    const deg = (180 - (lon - ascLong)) % 360;
    const rad = (deg * Math.PI) / 180;
    return { x: center + r * Math.cos(rad), y: center - r * Math.sin(rad) };
  };

  const signs = [
    'Áries', 'Touro', 'Gêmeos', 'Câncer', 'Leão', 'Virgem',
    'Libra', 'Escorpião', 'Sagitário', 'Capricórnio', 'Aquário', 'Peixes'
  ];

  const signColors = (sign: string) => {
    const el = SIGN_ELEMENTS[sign];
    if (el === 'Fogo') return { fill: '#FEF2F2', stroke: '#FCA5A5', text: '#DC2626' };
    if (el === 'Terra') return { fill: '#ECFDF5', stroke: '#6EE7B7', text: '#059669' };
    if (el === 'Ar') return { fill: '#FFFBEB', stroke: '#FCD34D', text: '#D97706' };
    return { fill: '#EFF6FF', stroke: '#93C5FD', text: '#2563EB' };
  };

  const signPaths = signs
    .map((sign, i) => {
      const s = i * 30;
      const e = (i + 1) * 30;
      const p1 = coord(s, outerR);
      const p2 = coord(e, outerR);
      const p3 = coord(e, signInnerR);
      const p4 = coord(s, signInnerR);
      const mid = coord(s + 15, (outerR + signInnerR) / 2);
      const c = signColors(sign);
      return `
        <path d="M ${p1.x} ${p1.y} A ${outerR} ${outerR} 0 0 0 ${p2.x} ${p2.y} L ${p3.x} ${p3.y} A ${signInnerR} ${signInnerR} 0 0 1 ${p4.x} ${p4.y} Z" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1"/>
        <text x="${mid.x}" y="${mid.y}" text-anchor="middle" dominant-baseline="central" font-size="18" font-weight="700" fill="${c.text}">${SIGN_SYMBOLS[sign] || ''}</text>
      `;
    })
    .join('');

  const houseLines = chartData.houses
    .map((h, idx) => {
      const next = chartData.houses[(idx + 1) % 12];
      const pOut = coord(h.longitude, signInnerR);
      const pIn = coord(h.longitude, aspectR);
      const diff = (next.longitude - h.longitude + 360) % 360;
      const mid = coord(h.longitude + diff / 2, (houseInnerR + aspectR) / 2);
      const isAxis = h.houseNumber === 1 || h.houseNumber === 4 || h.houseNumber === 7 || h.houseNumber === 10;
      return `
        <line x1="${pOut.x}" y1="${pOut.y}" x2="${pIn.x}" y2="${pIn.y}" stroke="${isAxis ? '#2B2566' : '#CBD5E1'}" stroke-width="${isAxis ? '2' : '1'}"/>
        <text x="${mid.x}" y="${mid.y}" text-anchor="middle" dominant-baseline="central" font-size="10" font-weight="700" fill="#64748B">${h.roman}</text>
      `;
    })
    .join('');

  const aspectLines = chartData.aspects
    .slice(0, 28)
    .map((asp) => {
      const pl1 = chartData.planets.find((p) => p.name === asp.planet1);
      const pl2 = chartData.planets.find((p) => p.name === asp.planet2);
      if (!pl1 || !pl2) return '';
      const p1 = coord(pl1.longitude, aspectR - 3);
      const p2 = coord(pl2.longitude, aspectR - 3);
      return `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="${asp.color}" stroke-width="1.2" stroke-opacity="0.72"/>`;
    })
    .join('');

  const planetDots = chartData.planets
    .map((p, idx) => {
      const ringOffset = (idx % 2) * 14;
      const pos = coord(p.longitude, houseInnerR + 22 - ringOffset);
      return `
        <circle cx="${pos.x}" cy="${pos.y}" r="11" fill="#2B2566" stroke="#F0B55E" stroke-width="1.5"/>
        <text x="${pos.x}" y="${pos.y}" text-anchor="middle" dominant-baseline="central" font-size="11" font-weight="700" fill="#F0B55E">${p.symbol}</text>
      `;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="420" height="420" style="display:block;margin:0 auto;max-width:100%;height:auto;">
    <circle cx="${center}" cy="${center}" r="${outerR}" fill="#FFFFFF" stroke="#DCD6CC" stroke-width="2"/>
    ${signPaths}
    <circle cx="${center}" cy="${center}" r="${signInnerR}" fill="#FFFFFF" stroke="#2B2566" stroke-width="1.5"/>
    <circle cx="${center}" cy="${center}" r="${aspectR}" fill="#FAF8F5" stroke="#DCD6CC" stroke-width="1.2"/>
    ${houseLines}
    ${aspectLines}
    ${planetDots}
  </svg>`;
}

/**
 * Renderiza o Documento Editorial Completo do Mapa Natal (Mandala + Síntese + Planetas & Casas + Aspectos + Interpretações + Análise da Bianca em Checkpoints)
 * Usado na prévia da Etapa 3, no download de PDF oficial e como anexo/corpo no envio por e-mail!
 */
export function renderNatalMapDocumentHTML(params: {
  chartData: NatalChartData;
  analysis: NatalMapAnalysisRecord | null;
  forEmail?: boolean;
}): string {
  const { chartData, analysis, forEmail = false } = params;
  const rawNotes = (analysis?.rawMeetingNotes || '').trim();
  const existingCheckpoints = analysis?.checkpoints || [];
  const checkpoints =
    existingCheckpoints.length > 0
      ? existingCheckpoints
      : rawNotes
      ? formatBiancaNotesToCheckpoints(rawNotes, chartData)
      : [];
  const closingMessage =
    (analysis?.closingMessage || '').trim() ||
    'Que este mapa seja um guia vivo de lucidez, acolhimento e direção para cada escolha da sua jornada.';

  const mandalaSvg = !forEmail ? buildNatalMandalaSvgMarkup(chartData) : '';

  const rawSummaryHtml = rawNotes
    ? `<div style="background:#FCF9F4;border:1px solid #E5D9C5;border-left:4px solid #2B2566;border-radius:16px;padding:18px 20px;margin-bottom:20px;">
        <div style="font-size:10px;font-weight:800;letter-spacing:1.8px;text-transform:uppercase;color:#B87314;margin-bottom:8px;">
          Resumo da Reunião (Anotações da Bianca)
        </div>
        ${rawNotes
          .split(/\n+/)
          .map((line) => line.trim())
          .filter(Boolean)
          .map(
            (line) =>
              `<p style="margin:0 0 8px 0;font-size:13.5px;line-height:1.68;color:#3E385D;">${escapeHtml(line)}</p>`
          )
          .join('')}
      </div>`
    : '';

  const indexHtml =
    checkpoints.length > 0
      ? `<div style="background:#FAF8F5;border:1px solid #E5D9C5;border-radius:16px;padding:20px 22px;margin-bottom:22px;">
          <div style="font-size:10px;font-weight:800;letter-spacing:1.8px;text-transform:uppercase;color:#B87314;margin-bottom:10px;">
            Índice da Análise da Bianca
          </div>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
            ${checkpoints
              .map(
                (cp) => `
              <tr>
                <td width="34" valign="top" style="padding:5px 0;font-weight:800;color:#D99426;font-size:12px;">
                  ${String(cp.order).padStart(2, '0')}
                </td>
                <td valign="top" style="padding:5px 0;font-weight:700;color:#2B2566;font-size:13px;border-bottom:1px dashed #E8DFD1;">
                  ${escapeHtml(cp.title)}
                </td>
                <td width="76" align="right" valign="top" style="padding:5px 0;font-size:11px;color:#6E678A;border-bottom:1px dashed #E8DFD1;">
                  ${cp.items.length} ponto${cp.items.length === 1 ? '' : 's'}
                </td>
              </tr>`
              )
              .join('')}
          </table>
        </div>`
      : '';

  const checkpointsHtml =
    checkpoints.length > 0
      ? checkpoints
          .map(
            (cp) => `
          <div style="background:#FFFFFF;border:1px solid #E8DFD1;border-left:4px solid #F0B55E;border-radius:14px;padding:18px 20px;margin-bottom:14px;page-break-inside:avoid;">
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
              <span style="display:inline-block;background:#2B2566;color:#F0B55E;font-size:10px;font-weight:800;padding:3px 9px;border-radius:999px;letter-spacing:1px;">
                CHECKPOINT ${String(cp.order).padStart(2, '0')}
              </span>
              <span style="font-family:Georgia,'Times New Roman',serif;font-size:16px;font-weight:700;color:#2B2566;">
                ${escapeHtml(cp.title)}
              </span>
            </div>
            <ul style="margin:0;padding-left:18px;color:#3E385D;font-size:13.5px;line-height:1.68;">
              ${cp.items.map((it) => `<li style="margin-bottom:6px;">${escapeHtml(it)}</li>`).join('')}
            </ul>
          </div>`
          )
          .join('')
      : !rawNotes
      ? `<div style="background:#FAF8F5;border:1px dashed #D8CBB8;border-radius:14px;padding:16px;font-size:13px;color:#6E678A;margin-bottom:18px;">
          Nenhuma anotação da reunião foi adicionada ainda na Etapa 2 (Análise da Bianca).
        </div>`
      : '';

  const planetsRows = chartData.planets
    .map(
      (p) => `
      <tr>
        <td style="padding:7px 8px;border-bottom:1px solid #EFE7DA;font-weight:700;color:#2B2566;">${p.symbol} ${escapeHtml(p.name)}</td>
        <td style="padding:7px 8px;border-bottom:1px solid #EFE7DA;color:#2B2566;">${SIGN_SYMBOLS[p.sign] || ''} ${escapeHtml(p.sign)}</td>
        <td style="padding:7px 8px;border-bottom:1px solid #EFE7DA;font-family:monospace;color:#423C7B;">${p.signDegree}°${String(p.signMinute).padStart(2, '0')}'</td>
        <td style="padding:7px 8px;border-bottom:1px solid #EFE7DA;text-align:center;font-weight:700;color:#B87314;">Casa ${p.house}</td>
        <td style="padding:7px 8px;border-bottom:1px solid #EFE7DA;color:#554F70;">${escapeHtml(p.element)}</td>
        <td style="padding:7px 8px;border-bottom:1px solid #EFE7DA;color:${p.isRetrograde ? '#B91C1C' : '#047857'};font-weight:600;">${p.isRetrograde ? 'Retrógrado' : 'Direto'}</td>
      </tr>`
    )
    .join('');

  const housesRows = chartData.houses
    .map(
      (h) => `
      <span style="display:inline-block;margin:3px;padding:5px 10px;border-radius:8px;background:#FAF8F5;border:1px solid #E5DEC9;font-size:11.5px;color:#2B2566;">
        <strong style="color:#B87314;">Casa ${h.roman}${h.houseNumber === 1 ? ' (ASC)' : h.houseNumber === 10 ? ' (MC)' : ''}:</strong>
        ${SIGN_SYMBOLS[h.sign] || ''} ${escapeHtml(h.sign)} ${h.degree}°${String(h.minute).padStart(2, '0')}'
      </span>`
    )
    .join('');

  const aspectsChips = chartData.aspects
    .slice(0, 18)
    .map(
      (a) => `
      <div style="display:inline-block;width:46%;vertical-align:top;margin:4px 1.5%;padding:8px 10px;border-radius:10px;background:${
        a.isHarmonious ? '#ECFDF5' : '#FEF2F2'
      };border:1px solid ${a.isHarmonious ? '#A7F3D0' : '#FECACA'};font-size:11.5px;color:#2B2566;box-sizing:border-box;">
        <strong>${escapeHtml(a.symbol)} ${escapeHtml(a.planet1)} ${escapeHtml(a.type)} ${escapeHtml(a.planet2)}</strong>
        <span style="display:block;font-size:10px;color:#6E678A;margin-top:2px;">
          Orbe ${a.orb}° (${a.angle}°) • ${a.isHarmonious ? 'Fluido' : 'Desafio'}
        </span>
      </div>`
    )
    .join('');

  const interpretationsHtml = chartData.planets
    .slice(0, 10)
    .map(
      (p) => `
      <div style="margin-bottom:12px;padding:12px 14px;border-radius:12px;background:#FAF8F5;border:1px solid #EAE2D4;page-break-inside:avoid;">
        <div style="font-size:13px;font-weight:800;color:#2B2566;margin-bottom:4px;">
          ${p.symbol} ${escapeHtml(p.name)} em ${escapeHtml(p.sign)} (Casa ${p.house})
        </div>
        <div style="font-size:12.5px;line-height:1.62;color:#3E385D;">
          ${escapeHtml(p.interpretation)}
        </div>
      </div>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Mapa Natal Oficial - ${escapeHtml(chartData.clientName)} | Casa 6</title>
  <style>
    @page { size: A4; margin: 14mm; }
    body { margin: 0; padding: 0; background: #FAF8F5; color: #2B2566; font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif; }
    @media print {
      body { background: #FFFFFF; }
      .doc-shell { box-shadow: none !important; border: none !important; margin: 0 !important; max-width: 100% !important; }
    }
  </style>
</head>
<body style="margin:0;padding:24px 12px;background:#FAF8F5;">
  <div class="doc-shell" style="max-width:780px;margin:0 auto;background:#FFFFFF;border-radius:22px;overflow:hidden;border:1px solid #E8DFD1;box-shadow:0 14px 36px rgba(43,37,102,0.08);">
    <!-- Capa / Cabeçalho Oficial Casa 6 -->
    <div style="background:linear-gradient(135deg,#221C54 0%,#2B2566 60%,#3B3280 100%);padding:30px 28px;text-align:center;border-bottom:4px solid #F0B55E;">
      <img src="${BRAND_ASSETS.logoHorizontalBranco}" alt="Casa 6 - Bianca Tofoli" width="144" style="display:block;margin:0 auto 12px auto;" />
      <div style="font-size:10px;font-weight:800;letter-spacing:2.4px;text-transform:uppercase;color:#F0B55E;">
        DOSSIÊ OFICIAL DE MAPA NATAL &bull; ANÁLISE PERSONALIZADA
      </div>
      <h1 style="margin:10px 0 6px 0;font-family:Georgia,'Times New Roman',serif;font-size:28px;color:#FFFFFF;">
        ${escapeHtml(chartData.clientName)}
      </h1>
      <div style="font-size:12.5px;color:#DDD7EC;">
        Nascimento: ${escapeHtml(chartData.birthDateStr)} às ${escapeHtml(chartData.birthTimeStr)} &bull; ${escapeHtml(chartData.city)} - ${escapeHtml(chartData.state)}${
          chartData.age !== undefined ? ` &bull; ${chartData.age} anos` : ''
        }
      </div>
    </div>

    <div style="padding:28px 30px;">
      <!-- Big 3 & Meio do Céu -->
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-bottom:24px;">
        <tr>
          <td width="25%" style="padding:4px;">
            <div style="background:#FAF8F5;border:1px solid #E5DEC9;border-radius:12px;padding:12px;text-align:center;">
              <div style="font-size:10px;font-weight:800;color:#6E678A;text-transform:uppercase;">Sol ☉</div>
              <div style="font-family:Georgia,serif;font-size:15px;font-weight:700;color:#2B2566;margin-top:3px;">${escapeHtml(chartData.sunSign)}</div>
            </div>
          </td>
          <td width="25%" style="padding:4px;">
            <div style="background:#FAF8F5;border:1px solid #E5DEC9;border-radius:12px;padding:12px;text-align:center;">
              <div style="font-size:10px;font-weight:800;color:#6E678A;text-transform:uppercase;">Lua ☽</div>
              <div style="font-family:Georgia,serif;font-size:15px;font-weight:700;color:#2B2566;margin-top:3px;">${escapeHtml(chartData.moonSign)}</div>
            </div>
          </td>
          <td width="25%" style="padding:4px;">
            <div style="background:#FAF8F5;border:1px solid #E5DEC9;border-radius:12px;padding:12px;text-align:center;">
              <div style="font-size:10px;font-weight:800;color:#6E678A;text-transform:uppercase;">Ascendente</div>
              <div style="font-family:Georgia,serif;font-size:15px;font-weight:700;color:#2B2566;margin-top:3px;">${escapeHtml(chartData.ascendantSign)}</div>
            </div>
          </td>
          <td width="25%" style="padding:4px;">
            <div style="background:#FAF8F5;border:1px solid #E5DEC9;border-radius:12px;padding:12px;text-align:center;">
              <div style="font-size:10px;font-weight:800;color:#6E678A;text-transform:uppercase;">Meio do Céu</div>
              <div style="font-family:Georgia,serif;font-size:15px;font-weight:700;color:#2B2566;margin-top:3px;">${escapeHtml(chartData.midheavenSign)}</div>
            </div>
          </td>
        </tr>
      </table>

      <!-- 1. ANÁLISE DA BIANCA EM CHECKPOINTS & ÍNDICE -->
      <div style="margin-bottom:28px;">
        <div style="font-size:10px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:#B87314;">
          SEÇÃO 1 &bull; DEVOLUTIVA PERSONALIZADA
        </div>
        <h2 style="margin:4px 0 14px 0;font-family:Georgia,'Times New Roman',serif;font-size:21px;color:#2B2566;border-bottom:2px solid #F0B55E;padding-bottom:6px;">
          Análise da Bianca (Resumo &amp; Checkpoints)
        </h2>
        ${rawSummaryHtml}
        ${indexHtml}
        ${checkpointsHtml}
      </div>

      <!-- 2. MANDALA & SÍNTESE DO MAPA NATAL -->
      <div style="margin-bottom:28px;page-break-inside:avoid;">
        <div style="font-size:10px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:#B87314;">
          SEÇÃO 2 &bull; MANDALA &amp; SÍNTESE ASTRAL
        </div>
        <h2 style="margin:4px 0 14px 0;font-family:Georgia,'Times New Roman',serif;font-size:21px;color:#2B2566;border-bottom:2px solid #F0B55E;padding-bottom:6px;">
          Mandala Geocêntrica &amp; Equilíbrio dos Elementos
        </h2>
        ${mandalaSvg ? `<div style="margin:14px 0 18px 0;">${mandalaSvg}</div>` : ''}
        <div style="background:#FAF8F5;border:1px solid #E5DEC9;border-radius:14px;padding:16px 18px;font-size:13px;line-height:1.68;color:#3E385D;">
          <p style="margin:0 0 10px 0;"><strong>Elemento Dominante:</strong> ${escapeHtml(chartData.elementsBalance.dominant)} (Fogo ${chartData.elementsBalance.fogo.percentage}% &bull; Terra ${chartData.elementsBalance.terra.percentage}% &bull; Ar ${chartData.elementsBalance.ar.percentage}% &bull; Água ${chartData.elementsBalance.agua.percentage}%)</p>
          <p style="margin:0 0 10px 0;"><strong>Ritmo Predominante:</strong> ${escapeHtml(chartData.modalitiesBalance.dominant)} (Cardinal ${chartData.modalitiesBalance.cardinal.percentage}% &bull; Fixo ${chartData.modalitiesBalance.fixo.percentage}% &bull; Mutável ${chartData.modalitiesBalance.mutavel.percentage}%)</p>
          <p style="margin:0 0 8px 0;"><strong>Essência:</strong> ${escapeHtml(chartData.interpretations.essence)}</p>
          <p style="margin:0 0 8px 0;"><strong>Mundo Emocional:</strong> ${escapeHtml(chartData.interpretations.emotions)}</p>
          <p style="margin:0;"><strong>Vocação e Propósito:</strong> ${escapeHtml(chartData.interpretations.vocation)}</p>
        </div>
      </div>

      <!-- 3. PLANETAS & CASAS -->
      <div style="margin-bottom:28px;">
        <div style="font-size:10px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:#B87314;">
          SEÇÃO 3 &bull; TABELAS ASTROLÓGICAS (PLACIDUS)
        </div>
        <h2 style="margin:4px 0 14px 0;font-family:Georgia,'Times New Roman',serif;font-size:21px;color:#2B2566;border-bottom:2px solid #F0B55E;padding-bottom:6px;">
          Planetas &amp; Cúspides das 12 Casas
        </h2>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="font-size:12px;border-collapse:collapse;margin-bottom:14px;">
          <thead>
            <tr style="background:#2B2566;color:#F0B55E;text-transform:uppercase;font-size:10px;">
              <th align="left" style="padding:8px;">Planeta</th>
              <th align="left" style="padding:8px;">Signo</th>
              <th align="left" style="padding:8px;">Grau</th>
              <th align="center" style="padding:8px;">Casa</th>
              <th align="left" style="padding:8px;">Elemento</th>
              <th align="left" style="padding:8px;">Movimento</th>
            </tr>
          </thead>
          <tbody>${planetsRows}</tbody>
        </table>
        <div style="margin-top:8px;">${housesRows}</div>
      </div>

      <!-- 4. MATRIZ DE ASPECTOS -->
      <div style="margin-bottom:28px;">
        <div style="font-size:10px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:#B87314;">
          SEÇÃO 4 &bull; ASPECTARIUM
        </div>
        <h2 style="margin:4px 0 14px 0;font-family:Georgia,'Times New Roman',serif;font-size:21px;color:#2B2566;border-bottom:2px solid #F0B55E;padding-bottom:6px;">
          Matriz de Aspectos Planetários
        </h2>
        <div>${aspectsChips}</div>
      </div>

      <!-- 5. INTERPRETAÇÕES CÓSMICAS -->
      <div style="margin-bottom:24px;">
        <div style="font-size:10px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:#B87314;">
          SEÇÃO 5 &bull; LEITURA DOS POSICIONAMENTOS
        </div>
        <h2 style="margin:4px 0 14px 0;font-family:Georgia,'Times New Roman',serif;font-size:21px;color:#2B2566;border-bottom:2px solid #F0B55E;padding-bottom:6px;">
          Interpretações Cósmicas do Mapa Natal
        </h2>
        ${interpretationsHtml}
      </div>

      <!-- Mensagem de Fechamento & Assinatura -->
      <div style="background:#FCF9F4;border:1px solid #E8DFD1;border-radius:16px;padding:18px 22px;">
        <p style="margin:0 0 14px 0;font-family:Georgia,serif;font-style:italic;font-size:14.5px;color:#2B2566;line-height:1.6;">
          "${escapeHtml(closingMessage)}"
        </p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td width="52" valign="middle">
              <img src="${BRAND_ASSETS.biancaPhoto}" alt="Bianca Tofoli" width="46" height="46" style="border-radius:50%;object-fit:cover;border:2px solid #F0B55E;display:block;" />
            </td>
            <td valign="middle" style="padding-left:12px;">
              <div style="font-family:Georgia,serif;font-weight:700;font-size:14px;color:#2B2566;">Bianca Tofoli</div>
              <div style="font-size:11px;color:#6E678A;">Casa 6 &bull; Astrologia, Autoconhecimento e Vida Real &bull; ${SITE_CONFIG.instagramHandle}</div>
            </td>
          </tr>
        </table>
      </div>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Renderiza a Mandala Astrológica oficial (padrão Astro.com / Placidus) em PNG de alta resolução (1200x1200)
 * via Canvas 2D para embutir com nitidez fotográfica no PDF oficial do Mapa Natal.
 */
export function renderNatalMandalaPngDataUrl(chartData: NatalChartData): string | null {
  if (typeof document === 'undefined') return null;

  const size = 1200;
  const center = size / 2;
  const outerRadius = 516;
  const signsInnerRadius = 426;
  const housesInnerRadius = 296;
  const aspectsCenterRadius = 218;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Fundo branco limpo
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);

  const ascLong = chartData.houses[0]?.longitude || 0;

  const toCanvasAngle = (longitude: number) => {
    const angleDeg = 180 - (longitude - ascLong);
    return (-angleDeg * Math.PI) / 180;
  };

  const getCoord = (longitude: number, radius: number) => {
    const a = toCanvasAngle(longitude);
    return {
      x: center + radius * Math.cos(a),
      y: center + radius * Math.sin(a),
      angle: a
    };
  };

  const signs = [
    'Áries', 'Touro', 'Gêmeos', 'Câncer', 'Leão', 'Virgem',
    'Libra', 'Escorpião', 'Sagitário', 'Capricórnio', 'Aquário', 'Peixes'
  ];

  const getSignStyle = (sign: string) => {
    const el = SIGN_ELEMENTS[sign];
    if (el === 'Fogo') return { fill: '#FEF2F2', stroke: '#FCA5A5', text: '#DC2626' };
    if (el === 'Terra') return { fill: '#ECFDF5', stroke: '#6EE7B7', text: '#059669' };
    if (el === 'Ar') return { fill: '#FFFBEB', stroke: '#FCD34D', text: '#D97706' };
    return { fill: '#EFF6FF', stroke: '#93C5FD', text: '#2563EB' };
  };

  // Círculo externo de base
  ctx.beginPath();
  ctx.arc(center, center, outerRadius, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#DCD6CC';
  ctx.stroke();

  // 1. Anel exterior dos 12 Signos do Zodíaco
  signs.forEach((sign, i) => {
    const startLong = i * 30;
    const endLong = (i + 1) * 30;
    const startA = toCanvasAngle(startLong);
    const endA = toCanvasAngle(endLong);
    const style = getSignStyle(sign);

    ctx.beginPath();
    ctx.arc(center, center, outerRadius, startA, endA, false);
    ctx.arc(center, center, signsInnerRadius, endA, startA, true);
    ctx.closePath();
    ctx.fillStyle = style.fill;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = style.stroke;
    ctx.stroke();

    // Marcações sutis de graus a cada 10°
    for (let deg = 10; deg < 30; deg += 10) {
      const pOut = getCoord(startLong + deg, signsInnerRadius + 10);
      const pIn = getCoord(startLong + deg, signsInnerRadius);
      ctx.beginPath();
      ctx.moveTo(pOut.x, pOut.y);
      ctx.lineTo(pIn.x, pIn.y);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = style.stroke;
      ctx.stroke();
    }

    // Símbolo do signo (forçando variação textual \uFE0E para não virar emoji colorido)
    const midCoord = getCoord(startLong + 15, (outerRadius + signsInnerRadius) / 2);
    ctx.save();
    ctx.fillStyle = style.text;
    ctx.font = 'bold 38px "Segoe UI Symbol", "Apple Symbols", "Noto Sans Symbols", "DejaVu Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${SIGN_SYMBOLS[sign] || ''}\uFE0E`, midCoord.x, midCoord.y);
    ctx.restore();
  });

  // Borda interna do anel zodiacal
  ctx.beginPath();
  ctx.arc(center, center, signsInnerRadius, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#2B2566';
  ctx.stroke();

  // Borda sutil separando anel planetário da numeração das casas
  ctx.beginPath();
  ctx.arc(center, center, housesInnerRadius, 0, Math.PI * 2);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#E8E2D6';
  ctx.stroke();

  // 2. As 12 Casas Placidus
  chartData.houses.forEach((house, idx) => {
    const startCoord = getCoord(house.longitude, signsInnerRadius);
    const endCoord = getCoord(house.longitude, aspectsCenterRadius);
    const nextHouse = chartData.houses[(idx + 1) % 12];
    const diff = (nextHouse.longitude - house.longitude + 360) % 360;
    const midHouseLong = (house.longitude + diff / 2) % 360;
    const numCoord = getCoord(midHouseLong, (housesInnerRadius + aspectsCenterRadius) / 2);

    const isAsc = house.houseNumber === 1;
    const isMc = house.houseNumber === 10;
    const isAxis = isAsc || isMc || house.houseNumber === 4 || house.houseNumber === 7;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(startCoord.x, startCoord.y);
    ctx.lineTo(endCoord.x, endCoord.y);
    ctx.strokeStyle = isAsc ? '#D99426' : isMc ? '#7C3AED' : isAxis ? '#2B2566' : '#CBD5E1';
    ctx.lineWidth = isAsc || isMc ? 4.5 : isAxis ? 3 : 1.8;
    if (!isAxis) ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.restore();

    // Numeração da Casa
    ctx.save();
    ctx.fillStyle = isAsc ? '#D99426' : isMc ? '#7C3AED' : '#3B82F6';
    ctx.font = 'bold 23px "Helvetica Neue", Helvetica, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(house.houseNumber), numCoord.x, numCoord.y);
    ctx.restore();
  });

  // Seta oficial do Ascendente (AC) à esquerda (9 horas)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(center - outerRadius - 26, center);
  ctx.lineTo(center - signsInnerRadius, center);
  ctx.strokeStyle = '#D99426';
  ctx.lineWidth = 6.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(center - outerRadius - 30, center - 11);
  ctx.lineTo(center - outerRadius - 8, center);
  ctx.lineTo(center - outerRadius - 30, center + 11);
  ctx.closePath();
  ctx.fillStyle = '#D99426';
  ctx.fill();

  ctx.fillStyle = '#D99426';
  ctx.font = '900 24px "Helvetica Neue", Helvetica, Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('AC', center - outerRadius - 36, center);
  ctx.restore();

  // Seta oficial do Meio do Céu (MC)
  if (chartData.houses[9]) {
    const mcLong = chartData.houses[9].longitude;
    const mcOuter = getCoord(mcLong, outerRadius + 28);
    const mcInner = getCoord(mcLong, signsInnerRadius);
    const mcLabel = getCoord(mcLong, outerRadius + 52);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(mcOuter.x, mcOuter.y);
    ctx.lineTo(mcInner.x, mcInner.y);
    ctx.strokeStyle = '#7C3AED';
    ctx.lineWidth = 5.5;
    ctx.stroke();

    ctx.fillStyle = '#7C3AED';
    ctx.font = '900 24px "Helvetica Neue", Helvetica, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MC', mcLabel.x, mcLabel.y);
    ctx.restore();
  }

  // 3. Círculo interno de Aspectos com gradiente suave
  const grad = ctx.createRadialGradient(center, center, 10, center, center, aspectsCenterRadius);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.85, '#FAF8F5');
  grad.addColorStop(1, '#F0ECE4');

  ctx.beginPath();
  ctx.arc(center, center, aspectsCenterRadius, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#DCD6CC';
  ctx.stroke();

  // Linhas de Aspectos no centro
  chartData.aspects.slice(0, 32).forEach((aspect) => {
    const p1 = chartData.planets.find((p) => p.name === aspect.planet1);
    const p2 = chartData.planets.find((p) => p.name === aspect.planet2);
    if (!p1 || !p2) return;

    const c1 = getCoord(p1.longitude, aspectsCenterRadius - 3);
    const c2 = getCoord(p2.longitude, aspectsCenterRadius - 3);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(c1.x, c1.y);
    ctx.lineTo(c2.x, c2.y);
    ctx.strokeStyle = aspect.color || '#64748B';
    ctx.globalAlpha = 0.78;
    ctx.lineWidth = 2.4;
    if (aspect.type === 'Sextil' || aspect.type === 'Quadratura') {
      ctx.setLineDash([8, 6]);
    } else if (aspect.type === 'Quincúncio' || aspect.type === 'Semissextil') {
      ctx.setLineDash([4, 4]);
    }
    ctx.stroke();
    ctx.restore();
  });

  // 4. Planetas plotados no anel planetário com anti-colisão radial
  const sortedPlanets = [...chartData.planets].sort((a, b) => a.longitude - b.longitude);
  const ringRadii = [374, 332, 394];
  let lastPlacedLong = -999;
  let slotIdx = 0;

  sortedPlanets.forEach((planet) => {
    const angularDist = Math.abs(planet.longitude - lastPlacedLong);
    if (angularDist < 12) {
      slotIdx = (slotIdx + 1) % ringRadii.length;
    } else {
      slotIdx = 0;
    }
    lastPlacedLong = planet.longitude;

    const r = ringRadii[slotIdx];
    const pos = getCoord(planet.longitude, r);
    const tickOuter = getCoord(planet.longitude, signsInnerRadius);
    const tickInner = getCoord(planet.longitude, signsInnerRadius - 12);

    // Traço fino indicando o grau exato no zodíaco
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(tickOuter.x, tickOuter.y);
    ctx.lineTo(tickInner.x, tickInner.y);
    ctx.strokeStyle = '#2B2566';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Medalha do planeta
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 23, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#22205A';
    ctx.stroke();

    // Símbolo do planeta
    ctx.fillStyle = '#22205A';
    ctx.font = 'bold 26px "Segoe UI Symbol", "Apple Symbols", "Noto Sans Symbols", "DejaVu Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${planet.symbol}\uFE0E`, pos.x, pos.y + 1);

    // Indicador de retrógrado (R)
    if (planet.isRetrograde) {
      ctx.beginPath();
      ctx.arc(pos.x + 17, pos.y - 16, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#EF4444';
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 13px "Helvetica Neue", Helvetica, Arial, sans-serif';
      ctx.fillText('R', pos.x + 17, pos.y - 15.5);
    }
    ctx.restore();
  });

  // Centro decorativo
  ctx.beginPath();
  ctx.arc(center, center, 11, 0, Math.PI * 2);
  ctx.fillStyle = '#22205A';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(center, center, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#F0B55E';
  ctx.fill();

  return canvas.toDataURL('image/png');
}

/**
 * Gera um arquivo PDF real (.pdf) em A4 Retrato via jsPDF com paginação controlada bloco a bloco:
 * - Página 1: Capa Oficial + Dados Natais + Mandala Astrológica Oficial (PNG alta definição) + Tríade Principal
 * - Página 2: Planetas + Cúspides das 12 Casas (100% dentro da mesma página, sem cortes!)
 * - Página 3: Equilíbrio dos 4 Elementos, Modalidades + Matriz de Aspectos Principais
 * - Páginas seguintes: Interpretações Cósmicas + Análise da Bianca (Índice e Checkpoints),
 *   medindo a altura de cada bloco antes de desenhar para NUNCA cortar nenhum cartão ao meio!
 */
export async function generateNatalMapPdfFile(
  chartData: NatalChartData,
  analysis: NatalMapAnalysisRecord | null
): Promise<{ file: File; blob: Blob; fileName: string }> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const NOITE: [number, number, number] = [43, 37, 102]; // #2B2566
  const SOL: [number, number, number] = [240, 184, 94]; // #F0B85E
  const LUA: [number, number, number] = [244, 239, 230]; // #F4EFE6
  const GRAFITE: [number, number, number] = [39, 39, 42];
  const CINZA: [number, number, number] = [110, 103, 138];

  const cleanTxt = (s: string) => (s || '').replace(/\s*[—–]\s*/g, ', ').replace(/\s+/g, ' ').trim();
  const safeSlug = (chartData.clientName || 'Cliente')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  const fileName = `Mapa_Natal_${safeSlug}.pdf`;

  let pageNumber = 1;
  const drawPageChrome = (title: string, subtitle?: string) => {
    doc.setFillColor(...LUA);
    doc.rect(0, 0, 210, 297, 'F');

    doc.setFillColor(...NOITE);
    doc.rect(0, 0, 210, 22, 'F');
    doc.setFillColor(...SOL);
    doc.rect(0, 22, 210, 1.2, 'F');

    doc.setTextColor(...SOL);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('CASA 6  ·  BIANCA TOFOLI  ·  MAPA NATAL OFICIAL', 16, 9);

    doc.setTextColor(255, 255, 255);
    doc.setFont('times', 'bold');
    doc.setFontSize(13.5);
    doc.text(cleanTxt(title), 16, 17);

    if (subtitle) {
      doc.setTextColor(220, 216, 238);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.text(cleanTxt(subtitle), 194, 17, { align: 'right' });
    }

    doc.setTextColor(...CINZA);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(`Casa 6 · Bianca Tofoli · ${cleanTxt(chartData.clientName)}`, 16, 290);
    doc.text(`Página ${pageNumber}`, 194, 290, { align: 'right' });
  };

  // ==================== PÁGINA 1: CAPA + MANDALA ASTROLÓGICA OFICIAL + SÍNTESE ====================
  doc.setFillColor(...NOITE);
  doc.rect(0, 0, 210, 74, 'F');
  doc.setFillColor(...SOL);
  doc.rect(0, 74, 210, 1.8, 'F');
  doc.setFillColor(...LUA);
  doc.rect(0, 75.8, 210, 221.2, 'F');

  doc.setDrawColor(...SOL);
  doc.setLineWidth(0.5);
  doc.rect(10, 8, 190, 58);

  doc.setTextColor(...SOL);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('CASA 6  ·  BIANCA TOFOLI  ·  ASTROLOGIA & AUTOCONHECIMENTO', 105, 18, { align: 'center' });

  doc.setTextColor(255, 255, 255);
  doc.setFont('times', 'bold');
  doc.setFontSize(23.5);
  doc.text('MAPA NATAL OFICIAL', 105, 32, { align: 'center' });

  doc.setTextColor(...SOL);
  doc.setFont('times', 'bold');
  doc.setFontSize(17.5);
  doc.text(cleanTxt(chartData.clientName), 105, 44.5, { align: 'center' });

  doc.setTextColor(230, 226, 244);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const birthLine = `Nascimento: ${chartData.birthDateStr} às ${chartData.birthTimeStr || '12:00'}  ·  ${chartData.city || 'São Paulo'} - ${chartData.state || 'SP'}`;
  doc.text(cleanTxt(birthLine), 105, 54.5, { align: 'center' });
  doc.setFontSize(8.5);
  doc.text(`Sistema de Casas Placidus  ·  Tempo Sideral: ${chartData.siderealTime}`, 105, 61.5, { align: 'center' });

  // Card Oficial da Mandala do Mapa Astral
  const mandalaCardY = 82;
  const mandalaCardH = 152;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(229, 222, 201);
  doc.roundedRect(16, mandalaCardY, 178, mandalaCardH, 4, 4, 'FD');
  doc.setFillColor(...SOL);
  doc.rect(16, mandalaCardY, 178, 1.5, 'F');

  doc.setFont('times', 'bold');
  doc.setFontSize(12.5);
  doc.setTextColor(...NOITE);
  doc.text('Mandala Astrológica Oficial', 105, mandalaCardY + 9, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...CINZA);
  doc.text('Carta Natal Geocêntrica · Sistema Placidus', 105, mandalaCardY + 14.5, { align: 'center' });

  const mandalaPng = renderNatalMandalaPngDataUrl(chartData);
  if (mandalaPng) {
    const imgSize = 123;
    doc.addImage(mandalaPng, 'PNG', (210 - imgSize) / 2, mandalaCardY + 17, imgSize, imgSize, 'natal-mandala', 'FAST');
  }

  // Legenda compacta dos aspectos e eixos abaixo da Mandala
  const legendY = mandalaCardY + mandalaCardH - 6.5;
  const legendItems: Array<{ label: string; color: [number, number, number] }> = [
    { label: 'Trígono', color: [5, 150, 105] },
    { label: 'Sextil', color: [37, 99, 235] },
    { label: 'Quadratura', color: [220, 38, 38] },
    { label: 'Oposição', color: [185, 28, 28] },
    { label: 'AC (Ascendente)', color: [217, 148, 38] },
    { label: 'MC (Meio do Céu)', color: [124, 58, 237] }
  ];
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.4);
  const itemGap = 7.5;
  const dotAndPad = 3.2;
  const totalLegendW = legendItems.reduce(
    (acc, item, i) => acc + dotAndPad + doc.getTextWidth(item.label) + (i < legendItems.length - 1 ? itemGap : 0),
    0
  );
  let lx = (210 - totalLegendW) / 2 + 1.2;
  legendItems.forEach((item) => {
    doc.setFillColor(...item.color);
    doc.circle(lx, legendY - 1, 1.2, 'F');
    doc.setTextColor(...GRAFITE);
    doc.text(item.label, lx + 2.6, legendY);
    lx += dotAndPad + doc.getTextWidth(item.label) + itemGap;
  });

  // Bloco Tríade Principal + Meio do Céu na parte inferior da Página 1
  let y = 242;
  doc.setTextColor(...NOITE);
  doc.setFont('times', 'bold');
  doc.setFontSize(12.5);
  doc.text('Síntese do Mapa (Tríade Principal & Meio do Céu)', 16, y);
  y += 4.5;

  const big4 = [
    { label: 'SOL (Essência)', val: chartData.sunSign },
    { label: 'LUA (Emoções)', val: chartData.moonSign },
    { label: 'ASCENDENTE (Capa)', val: chartData.ascendantSign },
    { label: 'MEIO DO CÉU (Legado)', val: chartData.midheavenSign }
  ];
  const cardW = 42.5;
  big4.forEach((b, idx) => {
    const cx = 16 + idx * (cardW + 2.6);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(229, 222, 201);
    doc.roundedRect(cx, y, cardW, 24, 3, 3, 'FD');
    doc.setFillColor(...SOL);
    doc.rect(cx, y, cardW, 1.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...CINZA);
    doc.text(b.label, cx + cardW / 2, y + 9, { align: 'center' });
    doc.setFont('times', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...NOITE);
    doc.text(b.val || '—', cx + cardW / 2, y + 18, { align: 'center' });
  });

  doc.setTextColor(...CINZA);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('Casa 6 · Bianca Tofoli · casa6.com.br', 16, 290);
  doc.text('Página 1', 194, 290, { align: 'right' });

  // ==================== PÁGINA 2: PLANETAS E CÚSPIDES DAS 12 CASAS (SEMPRE INTEIRA NA PÁGINA 2!) ====================
  doc.addPage();
  pageNumber++;
  drawPageChrome('Planetas e Cúspides das 12 Casas', 'Posições Exatas · Sistema Placidus');

  let y2 = 31;
  doc.setFont('times', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...NOITE);
  doc.text('1. Posições Planetárias no Mapa Natal', 16, y2);
  y2 += 5;

  // Cabeçalho da tabela de planetas
  doc.setFillColor(...NOITE);
  doc.rect(16, y2, 178, 7.5, 'F');
  doc.setTextColor(...SOL);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('PLANETA', 19, y2 + 5.2);
  doc.text('SIGNO', 64, y2 + 5.2);
  doc.text('GRAU', 102, y2 + 5.2);
  doc.text('CASA', 124, y2 + 5.2);
  doc.text('ELEMENTO', 146, y2 + 5.2);
  doc.text('MOVIMENTO', 171, y2 + 5.2);
  y2 += 7.5;

  const rowH = 8.2;
  chartData.planets.forEach((p, idx) => {
    doc.setFillColor(idx % 2 === 0 ? 255 : 250, idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 245);
    doc.rect(16, y2, 178, rowH, 'F');
    doc.setDrawColor(235, 229, 218);
    doc.line(16, y2 + rowH, 194, y2 + rowH);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(...NOITE);
    doc.text(cleanTxt(p.name), 19, y2 + 5.5);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GRAFITE);
    doc.text(p.sign, 64, y2 + 5.5);
    doc.text(`${p.signDegree}°${String(p.signMinute).padStart(2, '0')}'`, 102, y2 + 5.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(184, 115, 20);
    doc.text(`Casa ${p.house}`, 124, y2 + 5.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GRAFITE);
    doc.text(p.element, 146, y2 + 5.5);
    doc.setTextColor(p.isRetrograde ? 185 : 4, p.isRetrograde ? 28 : 120, p.isRetrograde ? 28 : 87);
    doc.text(p.isRetrograde ? 'Retrógrado' : 'Direto', 171, y2 + 5.5);

    y2 += rowH;
  });

  // Cúspides das 12 Casas (3 colunas x 4 linhas, garantindo 100% dentro da Página 2!)
  y2 += 10;
  doc.setFont('times', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...NOITE);
  doc.text('2. Cúspides das 12 Casas Astrológicas', 16, y2);
  y2 += 5;

  const colW = 57.5;
  const hBoxH = 15.5;
  chartData.houses.slice(0, 12).forEach((h, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const hx = 16 + col * (colW + 2.75);
    const hy = y2 + row * (hBoxH + 2.8);

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(229, 222, 201);
    doc.roundedRect(hx, hy, colW, hBoxH, 2.5, 2.5, 'FD');
    doc.setFillColor(...(h.houseNumber === 1 || h.houseNumber === 10 ? NOITE : SOL));
    doc.rect(hx, hy, 1.6, hBoxH, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(184, 115, 20);
    const houseTitle = `Casa ${h.roman}${h.houseNumber === 1 ? ' (ASC)' : h.houseNumber === 10 ? ' (MC)' : ''}`;
    doc.text(houseTitle, hx + 4.5, hy + 5.8);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...NOITE);
    doc.text(`${h.sign} ${h.degree}°${String(h.minute).padStart(2, '0')}'`, hx + 4.5, hy + 11.8);
  });

  // ==================== PÁGINA 3: EQUILÍBRIO ENERGÉTICO & MATRIZ DE ASPECTOS PRINCIPAIS ====================
  doc.addPage();
  pageNumber++;
  drawPageChrome('Equilíbrio Energético & Aspectos Principais', `${chartData.aspects.length} aspectos calculados`);

  let y3 = 31;

  // Bloco Balanço de 4 Elementos
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(229, 222, 201);
  doc.roundedRect(16, y3, 178, 49, 4, 4, 'FD');
  doc.setFillColor(...NOITE);
  doc.rect(16, y3, 2, 49, 'F');
  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...NOITE);
  doc.text(`Distribuição dos 4 Elementos (Dominante: ${chartData.elementsBalance.dominant})`, 23, y3 + 9.5);

  const elems = [
    { name: 'Fogo (Iniciativa)', pct: chartData.elementsBalance.fogo.percentage, color: [239, 68, 68] as [number, number, number] },
    { name: 'Terra (Concretização)', pct: chartData.elementsBalance.terra.percentage, color: [16, 185, 129] as [number, number, number] },
    { name: 'Ar (Mente & Trocas)', pct: chartData.elementsBalance.ar.percentage, color: [245, 158, 11] as [number, number, number] },
    { name: 'Água (Sensibilidade)', pct: chartData.elementsBalance.agua.percentage, color: [59, 130, 246] as [number, number, number] }
  ];
  elems.forEach((el, i) => {
    const ey = y3 + 17 + i * 7.8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(...GRAFITE);
    doc.text(el.name, 23, ey);
    doc.setFillColor(238, 234, 226);
    doc.roundedRect(70, ey - 3, 100, 3.4, 1.5, 1.5, 'F');
    doc.setFillColor(...el.color);
    doc.roundedRect(70, ey - 3, Math.max(2, el.pct), 3.4, 1.5, 1.5, 'F');
    doc.text(`${el.pct}%`, 175, ey);
  });
  y3 += 54;

  // Bloco Modalidades
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(229, 222, 201);
  doc.roundedRect(16, y3, 178, 26, 4, 4, 'FD');
  doc.setFillColor(...SOL);
  doc.rect(16, y3, 2, 26, 'F');
  doc.setFont('times', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(...NOITE);
  doc.text(`Ritmos e Modalidades (Dominante: ${chartData.modalitiesBalance.dominant})`, 23, y3 + 9);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...GRAFITE);
  doc.text(
    `Cardinal (Iniciativa): ${chartData.modalitiesBalance.cardinal.percentage}%     |     Fixo (Constância): ${chartData.modalitiesBalance.fixo.percentage}%     |     Mutável (Flexibilidade): ${chartData.modalitiesBalance.mutavel.percentage}%`,
    23,
    y3 + 18.5
  );
  y3 += 35;

  doc.setFont('times', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...NOITE);
  doc.text('Aspectos Planetários Relevantes', 16, y3);
  y3 += 6;

  const aspectsToDraw = chartData.aspects.slice(0, 22);
  aspectsToDraw.forEach((asp) => {
    const descLines = doc.splitTextToSize(cleanTxt(asp.description || `${asp.planet1} em ${asp.type} com ${asp.planet2}`), 166);
    const boxH = Math.max(14, 8 + descLines.length * 4.3);
    if (y3 + boxH > 278) {
      doc.addPage();
      pageNumber++;
      drawPageChrome('Matriz de Aspectos (Continuação)');
      y3 = 31;
    }
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(232, 223, 209);
    doc.roundedRect(16, y3, 178, boxH, 2.5, 2.5, 'FD');
    doc.setFillColor(...(asp.isHarmonious ? ([16, 185, 129] as [number, number, number]) : ([217, 148, 38] as [number, number, number])));
    doc.rect(16, y3, 1.8, boxH, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...NOITE);
    doc.text(`${asp.planet1}  ${asp.type}  ${asp.planet2}`, 21, y3 + 5.8);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...CINZA);
    doc.text(`Orbe ${asp.orb.toFixed(1)}°`, 190, y3 + 5.8, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...GRAFITE);
    doc.text(descLines, 21, y3 + 11);
    y3 += boxH + 3.2;
  });

  // ==================== PÁGINA 4+: INTERPRETAÇÕES CÓSMICAS (SEM CORTES DE CARD!) ====================
  doc.addPage();
  pageNumber++;
  drawPageChrome('Interpretações Cósmicas do Mapa Natal', 'Leitura Estrutural');

  let y4 = 32;
  const interpBlocks = [
    { title: 'Essência e Identidade (Sol)', text: chartData.interpretations.essence },
    { title: 'Mundo Emocional e Acolhimento (Lua)', text: chartData.interpretations.emotions },
    { title: 'Postura e Caminho de Vida (Ascendente)', text: chartData.interpretations.ascendant },
    { title: 'Mente e Comunicação (Mercúrio)', text: chartData.interpretations.mind },
    { title: 'Afeto, Valores e Vínculos (Vênus)', text: chartData.interpretations.relationships },
    { title: 'Ação, Coragem e Iniciativa (Marte)', text: chartData.interpretations.drive },
    { title: 'Expansão e Oportunidades (Júpiter)', text: chartData.interpretations.expansion },
    { title: 'Estrutura e Maturidade (Saturno)', text: chartData.interpretations.lessons },
    { title: 'Ferida Curadora e Dom (Quíron)', text: chartData.interpretations.woundsAndHealing },
    { title: 'Vocação e Legado (Meio do Céu)', text: chartData.interpretations.vocation }
  ].filter((b) => b.text && b.text.trim().length > 0);

  interpBlocks.forEach((blk) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    const lines = doc.splitTextToSize(cleanTxt(blk.text), 166);
    const cardH = Math.max(20, 11 + lines.length * 4.6 + 4);
    if (y4 + cardH > 278) {
      doc.addPage();
      pageNumber++;
      drawPageChrome('Interpretações Cósmicas (Continuação)');
      y4 = 32;
    }
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(232, 223, 209);
    doc.roundedRect(16, y4, 178, cardH, 3, 3, 'FD');
    doc.setFillColor(...SOL);
    doc.rect(16, y4, 1.8, cardH, 'F');

    doc.setFont('times', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...NOITE);
    doc.text(blk.title, 22, y4 + 7.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...GRAFITE);
    doc.text(lines, 22, y4 + 13.5);
    y4 += cardH + 4.5;
  });

  // ==================== ANÁLISE DA BIANCA (RESUMO COMPLETO + ÍNDICE + CHECKPOINTS SEM CORTES) ====================
  const rawNotes = (analysis?.rawMeetingNotes || '').trim();
  const existingCheckpoints = analysis?.checkpoints || [];
  const checkpoints =
    existingCheckpoints.length > 0
      ? existingCheckpoints
      : rawNotes
      ? formatBiancaNotesToCheckpoints(rawNotes, chartData)
      : [];
  const customClosing = (analysis?.closingMessage || '').trim();
  const hasBiancaSection = Boolean(rawNotes || checkpoints.length > 0 || customClosing);

  if (hasBiancaSection) {
    const subtitleParts: string[] = [];
    if (rawNotes) subtitleParts.push('Resumo da Reunião');
    if (checkpoints.length > 0) subtitleParts.push(`${checkpoints.length} checkpoint${checkpoints.length === 1 ? '' : 's'}`);

    doc.addPage();
    pageNumber++;
    drawPageChrome('Análise da Bianca (Resumo & Checkpoints)', subtitleParts.join(' · ') || 'Devolutiva Personalizada');

    let y5 = 32;
    const maxPageY = 276;
    const lineHeight = 4.7;

    // Helper genérico que pagina qualquer cartão longo em blocos limpos sem nunca cortar linhas!
    const drawPaginatedCard = (opts: {
      title: string;
      lines: string[];
      accentColor: [number, number, number];
      titleIsSerif?: boolean;
      continueChromeTitle: string;
    }) => {
      const { title, lines, accentColor, titleIsSerif = true, continueChromeTitle } = opts;
      if (lines.length === 0) return;

      let cursor = 0;
      let isContinuation = false;

      while (cursor < lines.length) {
        const headerH = 13.5;
        const bottomPad = 5.5;
        let available = maxPageY - y5;

        if (available < headerH + lineHeight * 2 + bottomPad) {
          doc.addPage();
          pageNumber++;
          drawPageChrome(continueChromeTitle);
          y5 = 32;
          available = maxPageY - y5;
        }

        const maxLinesHere = Math.max(1, Math.floor((available - headerH - bottomPad) / lineHeight));
        const chunk = lines.slice(cursor, cursor + maxLinesHere);
        const cardH = Math.max(22, headerH + chunk.length * lineHeight + bottomPad);

        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(232, 223, 209);
        doc.roundedRect(16, y5, 178, cardH, 3, 3, 'FD');
        doc.setFillColor(...accentColor);
        doc.rect(16, y5, 2, cardH, 'F');

        const displayTitle = isContinuation ? `${title} (Continuação)` : title;
        if (titleIsSerif) {
          doc.setFont('times', 'bold');
          doc.setFontSize(11.3);
          doc.setTextColor(...NOITE);
        } else {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9.2);
          doc.setTextColor(184, 115, 20);
        }
        doc.text(displayTitle, 22, y5 + 8);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.6);
        doc.setTextColor(...GRAFITE);
        doc.text(chunk, 22, y5 + 14.5);

        y5 += cardH + 5;
        cursor += chunk.length;
        isContinuation = true;
      }
    };

    // 1. Resumo completo da Reunião escrito pela Bianca (preservando parágrafos e quebras de linha)
    if (rawNotes) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.6);
      const summaryLines: string[] = [];
      const paragraphs = rawNotes
        .split(/\n+/)
        .map((p) => cleanTxt(p))
        .filter(Boolean);
      paragraphs.forEach((p, idx) => {
        const sp = doc.splitTextToSize(p, 164);
        summaryLines.push(...sp);
        if (idx < paragraphs.length - 1) {
          summaryLines.push('');
        }
      });

      drawPaginatedCard({
        title: 'RESUMO DA REUNIÃO · ANOTAÇÕES DA BIANCA',
        lines: summaryLines,
        accentColor: NOITE,
        titleIsSerif: false,
        continueChromeTitle: 'Análise da Bianca · Resumo (Continuação)'
      });
    }

    // 2. Índice da Análise da Bianca (com paginação segura para muitos checkpoints)
    if (checkpoints.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.2);
      const indexLines: string[] = [];
      checkpoints.forEach((cp) => {
        const idxWrapped = doc.splitTextToSize(
          `${String(cp.order).padStart(2, '0')}. ${cleanTxt(cp.title)} (${cp.items.length} ponto${cp.items.length === 1 ? '' : 's'})`,
          164
        );
        indexLines.push(...idxWrapped);
      });

      drawPaginatedCard({
        title: 'ÍNDICE DA ANÁLISE DA BIANCA',
        lines: indexLines,
        accentColor: NOITE,
        titleIsSerif: false,
        continueChromeTitle: 'Análise da Bianca · Índice (Continuação)'
      });
    }

    // 3. Todos os Checkpoints (com suporte a paginação interna se algum checkpoint for longo)
    checkpoints.forEach((cp) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.6);
      const itemWrapped: string[] = [];
      const itemsList = (cp.items || []).filter((it) => it && it.trim().length > 0);
      itemsList.forEach((it) => {
        const sp = doc.splitTextToSize(`• ${cleanTxt(it)}`, 164);
        itemWrapped.push(...sp);
      });

      if (itemWrapped.length === 0) {
        itemWrapped.push('• Ponto registrado na análise personalizada.');
      }

      drawPaginatedCard({
        title: `CHECKPOINT ${String(cp.order).padStart(2, '0')} · ${cleanTxt(cp.title)}`,
        lines: itemWrapped,
        accentColor: SOL,
        titleIsSerif: true,
        continueChromeTitle: 'Análise da Bianca · Checkpoints (Continuação)'
      });
    });

    // 4. Mensagem de encerramento & assinatura personalizada
    const closing = cleanTxt(
      customClosing ||
        'Que este mapa seja um guia vivo de lucidez, acolhimento e direção para cada escolha do seu caminho.'
    );
    doc.setFont('times', 'italic');
    doc.setFontSize(10.8);
    const clLines = doc.splitTextToSize(closing, 162);
    const clH = 22 + clLines.length * 5.2;
    if (y5 + clH > 278) {
      doc.addPage();
      pageNumber++;
      drawPageChrome('Encerramento · Bianca Tofoli');
      y5 = 32;
    }
    doc.setFillColor(...NOITE);
    doc.roundedRect(16, y5, 178, clH, 4, 4, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('times', 'italic');
    doc.setFontSize(10.8);
    doc.text(clLines, 24, y5 + 10);
    doc.setTextColor(...SOL);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('Com carinho, Bianca Tofoli · Casa 6 · casa6.com.br', 24, y5 + clH - 6);
  }

  const blob = doc.output('blob');
  const file = new File([blob], fileName, { type: 'application/pdf' });
  return { file, blob, fileName };
}

/**
 * Baixa diretamente o arquivo PDF oficial (.pdf) do Mapa Natal sem cortes de seções
 */
export async function downloadNatalMapPDF(
  chartData: NatalChartData,
  analysis: NatalMapAnalysisRecord | null
): Promise<string> {
  const { blob, fileName } = await generateNatalMapPdfFile(chartData, analysis);
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
  return fileName;
}

/**
 * Envia o dossiê completo do Mapa Natal por E-mail automaticamente via SMTP Gmail Casa 6
 */
export async function sendNatalMapByEmail(params: {
  contact: CRMContactDetail;
  chartData: NatalChartData;
  analysis: NatalMapAnalysisRecord;
}): Promise<{ ok: boolean; message: string; updatedRecord?: NatalMapAnalysisRecord }> {
  const { contact, chartData, analysis } = params;
  const targetEmail = (contact.email || analysis.clientEmail || '').trim().toLowerCase();

  if (!targetEmail || !targetEmail.includes('@')) {
    return { ok: false, message: 'Este cliente não possui um e-mail válido cadastrado no CRM.' };
  }

  const emailSettings = await getEmailAutomationSettings();
  const creds = resolveActiveSmtpCredentials(emailSettings, false);

  const highlightHtml = renderNatalMapDocumentHTML({ chartData, analysis, forEmail: true });

  if (creds.isConfigured) {
    const res = await enqueueAndDispatchEmails(
      [
        {
          templateId: 'cadastro_site',
          to: targetEmail,
          recipientName: contact.fullName || contact.nome,
          cc: emailSettings.copyToBianca ? emailSettings.biancaNotificationEmail : undefined,
          variables: {
            nome: contact.apelido || contact.nome,
            servico: `Mapa Natal Completo (${chartData.sunSign} / ${chartData.moonSign} / ASC ${chartData.ascendantSign})`,
            link: 'https://casa6.com.br/membros'
          },
          extraHighlightHtml: highlightHtml,
          metadata: { type: 'natal_map_delivery', contactId: contact.id }
        }
      ],
      { settingsOverride: emailSettings }
    );

    if (res.sentNow > 0) {
      const updatedRecord = await saveNatalAnalysisRecord({
        ...analysis,
        sentEmailAt: new Date().toLocaleDateString('pt-BR')
      });
      return {
        ok: true,
        message: `Mapa Natal completo enviado automaticamente para ${targetEmail} via ${creds.user}!`,
        updatedRecord
      };
    }

    if (res.scheduledForNextDays > 0) {
      return {
        ok: true,
        message: `Limite diário (${res.dailyLimit}/dia) atingido hoje. O Mapa Natal de ${contact.nome} foi agendado automaticamente na fila para o próximo dia.`
      };
    }

    return {
      ok: false,
      message: 'Não foi possível concluir o disparo SMTP agora. Verifique a aba Fluxos > Automações & E-mail.'
    };
  }

  // Fallback seguro caso a Senha de App ainda não tenha sido inserida
  const checkpointsSummary = analysis.checkpoints
    .map((cp) => `${String(cp.order).padStart(2, '0')}. ${cp.title}\n${cp.items.map((i) => `- ${i}`).join('\n')}`)
    .join('\n\n');

  const subject = encodeURIComponent(`Seu Mapa Natal Oficial + Análise da Bianca | Casa 6 (${chartData.clientName})`);
  const body = encodeURIComponent(
    `Olá, ${contact.apelido || contact.nome}!\n\nSegue a síntese do seu Mapa Natal completo junto com os pontos da nossa análise:\n\n` +
      `• Sol: ${chartData.sunSign}\n• Lua: ${chartData.moonSign}\n• Ascendente: ${chartData.ascendantSign}\n• Meio do Céu: ${chartData.midheavenSign}\n\n` +
      (checkpointsSummary ? `CHECKPOINTS DA ANÁLISE:\n\n${checkpointsSummary}\n\n` : '') +
      `Com carinho,\nBianca Tofoli • Casa 6`
  );
  window.open(`mailto:${targetEmail}?subject=${subject}&body=${body}`, '_blank');

  const updatedRecord = await saveNatalAnalysisRecord({
    ...analysis,
    sentEmailAt: new Date().toLocaleDateString('pt-BR')
  });

  return {
    ok: true,
    message: `E-mail aberto para ${targetEmail} (configure a Senha de App em Fluxos > Automações & E-mail para envio 100% automático).`,
    updatedRecord
  };
}

/**
 * Gera o arquivo PDF oficial (.pdf) do Mapa Natal (com Mandala) e abre diretamente
 * o WhatsApp Web (desktop) / WhatsApp (mobile) na conversa do contato cadastrado no CRM.
 * Nunca abre seletor avulso de contatos quando o telefone não estiver cadastrado.
 */
export async function sendNatalMapByWhatsApp(params: {
  contact: CRMContactDetail;
  chartData: NatalChartData;
  analysis: NatalMapAnalysisRecord;
}): Promise<{
  record: NatalMapAnalysisRecord;
  fileName: string;
  mode: 'download_and_whatsapp' | 'missing_phone';
  phone?: string;
}> {
  const { contact, chartData, analysis } = params;
  const cleanPhone = resolveNormalizedWhatsAppPhone(
    [contact.whatsapp, contact.telefone, analysis.clientWhatsapp],
    contact.ddd
  );

  if (!cleanPhone) {
    return { record: analysis, fileName: '', mode: 'missing_phone' };
  }

  const { blob, fileName } = await generateNatalMapPdfFile(chartData, analysis);

  const msg = `✨ *MAPA NATAL OFICIAL + ANÁLISE · CASA 6* ✨
Olá, ${contact.apelido || contact.nome}! Segue em anexo o PDF oficial do seu Mapa Natal completo junto com a síntese da nossa análise:

☀️ *Sol:* ${chartData.sunSign}
🌙 *Lua:* ${chartData.moonSign}
⬆️ *Ascendente:* ${chartData.ascendantSign}
👑 *Meio do Céu:* ${chartData.midheavenSign}

Com carinho e direção,
_Bianca Tofoli · Casa 6_ 🪐`;

  const updatedRecord = await saveNatalAnalysisRecord({
    ...analysis,
    clientWhatsapp: analysis.clientWhatsapp || cleanPhone,
    sentWhatsappAt: new Date().toLocaleDateString('pt-BR')
  });

  triggerPdfDownloadAndOpenWhatsApp(blob, fileName, cleanPhone, msg);

  return { record: updatedRecord, fileName, mode: 'download_and_whatsapp', phone: cleanPhone };
}
