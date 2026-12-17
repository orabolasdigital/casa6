/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Serviço do Fluxo Completo de Mapa Natal (CRM → Análise da Bianca em Checkpoints → Mapa para Envio)
 * - Persistência em tempo real no Firestore ('natal_map_analyses') + LocalStorage
 * - Calculadora de formatação de anotações da reunião em Índice + Checkpoints estruturados
 * - Geração de Documento Editorial Completo (Mandala SVG + Planetas & Casas + Aspectos + Interpretações + Análise da Bianca)
 * - Disparo automático por E-mail (SMTP Gmail Casa 6) e entrega via PDF + WhatsApp
 */

import { collection, doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { db, isFirebaseReady } from './firebase';
import { BRAND_ASSETS, SITE_CONFIG } from '../config/site';
import { CRMContactDetail } from './crmService';
import { ASTRO_SIGNS, NatalChartData, SIGN_ELEMENTS, SIGN_SYMBOLS } from '../utils/astroEngine';
import { getEmailAutomationSettings } from './adminConfigService';
import { enqueueAndDispatchEmails, resolveActiveSmtpCredentials } from './emailAutomationService';
import {
  resolveNormalizedWhatsAppPhone,
  triggerPdfDownloadAndOpenWhatsApp
} from '../utils/whatsappHelper';
import {
  MOBILE_PDF_COLORS,
  MobilePdfBuilder,
  MobilePdfOutput,
  cleanEditorialText,
  cleanParagraphs,
  slugifyPdfName
} from './mobilePdfEngine';

export interface NatalCheckpointSection {
  id: string;
  order: number;
  title: string;
  items: string[];
}

export interface NatalPlanetOverride {
  sign?: string;
  signDegree?: number;
  signMinute?: number;
  house?: number;
  isRetrograde?: boolean;
}

export interface NatalHouseOverride {
  sign?: string;
  degree?: number;
  minute?: number;
}

export interface NatalAspectEntry {
  id: string;
  title: string;
  subtitle?: string;
  isHarmonious?: boolean;
  text: string;
}

export interface NatalInterpretationEntry {
  id: string;
  title: string;
  text: string;
}

export interface BiancaLibraryItem {
  id: string;
  category: 'aspecto' | 'interpretacao';
  title: string;
  text: string;
  isHarmonious?: boolean;
  updatedAt: string;
}

export interface NatalMapAnalysisRecord {
  id: string; // contact.id
  contactId: string;
  clientName: string;
  clientEmail: string;
  clientWhatsapp: string;
  rawMeetingNotes: string; // Resumo Inicial da Bianca
  checkpoints: NatalCheckpointSection[]; // Mantido apenas por retrocompatibilidade legada
  customPlanets?: Record<string, NatalPlanetOverride>; // Edições da Bianca nos planetas (chave = planet.id)
  customHouses?: Record<string, NatalHouseOverride>; // Edições da Bianca nas 12 casas (chave = String(houseNumber))
  customInterpretations?: Record<string, string>; // Edições rápidas na aba Interpretações da Etapa 1
  customAspects?: NatalAspectEntry[]; // Bloco 1 da Etapa 2 — Matriz de Aspectos (Análise da Bianca)
  customCosmicEntries?: NatalInterpretationEntry[]; // Bloco 2 da Etapa 2 — Interpretações Cósmicas (Análise da Bianca)
  closingMessage: string;
  sentEmailAt?: string;
  sentWhatsappAt?: string;
  updatedAt: string;
}

const FIRESTORE_NATAL_ANALYSES = 'natal_map_analyses';
const LS_NATAL_ANALYSES_KEY = 'casa6_natal_map_analyses_v1';
const FIRESTORE_BIANCA_LIBRARY_COLLECTION = 'admin_config';
const FIRESTORE_BIANCA_LIBRARY_DOC = 'bianca_natal_library_v1';
const LS_BIANCA_LIBRARY_KEY = 'casa6_bianca_natal_library_v1';

export function buildDefaultAspectEntries(chartData: NatalChartData): NatalAspectEntry[] {
  return chartData.aspects.slice(0, 18).map((asp, idx) => ({
    id: `asp_${idx}_${asp.planet1}_${asp.planet2}`.toLowerCase().replace(/\s+/g, '_'),
    title: `${asp.planet1} ${asp.type} ${asp.planet2}`,
    subtitle: `Orbe ${asp.orb.toFixed(1)}° · ${asp.isHarmonious ? 'Aspecto Fluido' : 'Aspecto de Desafio'}`,
    isHarmonious: asp.isHarmonious,
    text: asp.description || `${asp.planet1} em ${asp.type} com ${asp.planet2}.`
  }));
}

export function buildDefaultCosmicEntries(
  chartData: NatalChartData,
  analysis?: NatalMapAnalysisRecord | null
): NatalInterpretationEntry[] {
  return chartData.planets.slice(0, 10).map((p) => ({
    id: `cosmic_${p.id}`,
    title: `${p.name} em ${p.sign} (Casa ${p.house})`,
    text: resolvePlanetInterpretation(p, analysis)
  }));
}

export function getLocalBiancaLibrary(): BiancaLibraryItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LS_BIANCA_LIBRARY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalBiancaLibrary(items: BiancaLibraryItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LS_BIANCA_LIBRARY_KEY, JSON.stringify(items));
  } catch {
    // ignora quota
  }
}

export function subscribeBiancaNatalLibrary(
  onUpdate: (items: BiancaLibraryItem[]) => void
): () => void {
  onUpdate(getLocalBiancaLibrary());
  if (!isFirebaseReady || !db) return () => {};

  const ref = doc(db, FIRESTORE_BIANCA_LIBRARY_COLLECTION, FIRESTORE_BIANCA_LIBRARY_DOC);
  const unsub = onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as any;
        const list: BiancaLibraryItem[] = Array.isArray(data?.items) ? data.items : [];
        saveLocalBiancaLibrary(list);
        onUpdate(list);
      }
    },
    () => {
      // fallback local
    }
  );
  return () => unsub();
}

export async function saveBiancaLibraryItem(
  item: Omit<BiancaLibraryItem, 'id' | 'updatedAt'> & { id?: string }
): Promise<BiancaLibraryItem[]> {
  let current = getLocalBiancaLibrary();
  if (isFirebaseReady && db) {
    try {
      const snap = await getDoc(doc(db, FIRESTORE_BIANCA_LIBRARY_COLLECTION, FIRESTORE_BIANCA_LIBRARY_DOC));
      if (snap.exists() && Array.isArray((snap.data() as any)?.items)) {
        current = (snap.data() as any).items;
      }
    } catch {
      // usa local
    }
  }

  const nextItem: BiancaLibraryItem = {
    id: item.id || `lib_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    category: item.category,
    title: item.title.trim(),
    text: item.text.trim(),
    ...(item.isHarmonious !== undefined ? { isHarmonious: item.isHarmonious } : {}),
    updatedAt: new Date().toISOString()
  };

  const existsIdx = current.findIndex(
    (x) => x.id === nextItem.id || (x.category === nextItem.category && x.title.toLowerCase() === nextItem.title.toLowerCase())
  );
  const updated =
    existsIdx >= 0
      ? current.map((x, idx) => (idx === existsIdx ? nextItem : x))
      : [nextItem, ...current];

  saveLocalBiancaLibrary(updated);
  if (isFirebaseReady && db) {
    await setDoc(
      doc(db, FIRESTORE_BIANCA_LIBRARY_COLLECTION, FIRESTORE_BIANCA_LIBRARY_DOC),
      { items: updated, updatedAt: new Date().toISOString() },
      { merge: true }
    );
  }
  return updated;
}

export async function deleteBiancaLibraryItem(id: string): Promise<BiancaLibraryItem[]> {
  const updated = getLocalBiancaLibrary().filter((x) => x.id !== id);
  saveLocalBiancaLibrary(updated);
  if (isFirebaseReady && db) {
    await setDoc(
      doc(db, FIRESTORE_BIANCA_LIBRARY_COLLECTION, FIRESTORE_BIANCA_LIBRARY_DOC),
      { items: updated, updatedAt: new Date().toISOString() },
      { merge: true }
    );
  }
  return updated;
}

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

/**
 * Fonte única de verdade para os textos de Interpretações Cósmicas:
 * usa a edição personalizada da Bianca quando existir; caso contrário, o texto calculado.
 */
export function resolvePlanetInterpretation(
  planet: { id: string; interpretation: string },
  analysis?: NatalMapAnalysisRecord | null
): string {
  const custom = analysis?.customInterpretations?.[planet.id];
  if (typeof custom === 'string' && custom.trim().length > 0) {
    return custom.trim();
  }
  return planet.interpretation || '';
}

/**
 * Aplica TODAS as edições salvas pela Bianca (Planetas, 12 Casas e Interpretações Cósmicas)
 * sobre o NatalChartData calculado — garantindo 100% os mesmos dados na Prévia, PDF, E-mail,
 * WhatsApp e Área de Membros.
 */
export function applyNatalOverrides(
  chartData: NatalChartData,
  analysis?: NatalMapAnalysisRecord | null
): NatalChartData {
  if (!analysis) return chartData;
  const customPlanets = analysis.customPlanets || {};
  const customHouses = analysis.customHouses || {};
  const customInterps = analysis.customInterpretations || {};

  const hasAnyOverride =
    Object.keys(customPlanets).length > 0 ||
    Object.keys(customHouses).length > 0 ||
    Object.keys(customInterps).length > 0;

  if (!hasAnyOverride) return chartData;

  const updatedPlanets = chartData.planets.map((p) => {
    const ov = customPlanets[p.id];
    const customInterp = customInterps[p.id];
    if (!ov && !customInterp) return p;

    const nextSign = ov?.sign && (ASTRO_SIGNS as readonly string[]).includes(ov.sign) ? ov.sign : p.sign;
    const nextDeg = ov?.signDegree !== undefined ? Math.max(0, Math.min(29, Number(ov.signDegree) || 0)) : p.signDegree;
    const nextMin = ov?.signMinute !== undefined ? Math.max(0, Math.min(59, Number(ov.signMinute) || 0)) : p.signMinute;
    const nextHouse = ov?.house !== undefined ? Math.max(1, Math.min(12, Number(ov.house) || 1)) : p.house;
    const nextRetro = ov?.isRetrograde !== undefined ? Boolean(ov.isRetrograde) : p.isRetrograde;
    const signIdx = Math.max(0, (ASTRO_SIGNS as readonly string[]).indexOf(nextSign));
    const nextLongitude = signIdx * 30 + nextDeg + nextMin / 60;
    const nextElement = (SIGN_ELEMENTS[nextSign] as any) || p.element;

    return {
      ...p,
      sign: nextSign,
      signDegree: nextDeg,
      signMinute: nextMin,
      house: nextHouse,
      isRetrograde: nextRetro,
      longitude: nextLongitude,
      element: nextElement,
      interpretation:
        typeof customInterp === 'string' && customInterp.trim().length > 0
          ? customInterp.trim()
          : p.interpretation
    };
  });

  const updatedHouses = chartData.houses.map((h) => {
    const ov = customHouses[String(h.houseNumber)];
    if (!ov) return h;
    const nextSign = ov.sign && (ASTRO_SIGNS as readonly string[]).includes(ov.sign) ? ov.sign : h.sign;
    const nextDeg = ov.degree !== undefined ? Math.max(0, Math.min(29, Number(ov.degree) || 0)) : h.degree;
    const nextMin = ov.minute !== undefined ? Math.max(0, Math.min(59, Number(ov.minute) || 0)) : h.minute;
    const signIdx = Math.max(0, (ASTRO_SIGNS as readonly string[]).indexOf(nextSign));
    const nextLongitude = signIdx * 30 + nextDeg + nextMin / 60;
    return {
      ...h,
      sign: nextSign,
      degree: nextDeg,
      minute: nextMin,
      longitude: nextLongitude
    };
  });

  const sunPlanet = updatedPlanets.find((p) => p.id === 'sun' || p.name === 'Sol');
  const moonPlanet = updatedPlanets.find((p) => p.id === 'moon' || p.name === 'Lua');
  const house1 = updatedHouses.find((h) => h.houseNumber === 1);
  const house10 = updatedHouses.find((h) => h.houseNumber === 10);

  return {
    ...chartData,
    sunSign: sunPlanet?.sign || chartData.sunSign,
    moonSign: moonPlanet?.sign || chartData.moonSign,
    ascendantSign: house1?.sign || chartData.ascendantSign,
    midheavenSign: house10?.sign || chartData.midheavenSign,
    planets: updatedPlanets,
    houses: updatedHouses
  };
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
        <div style="font-size:12.5px;line-height:1.62;color:#3E385D;white-space:pre-line;">
          ${escapeHtml(resolvePlanetInterpretation(p, analysis))}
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
 * Gera o arquivo PDF oficial (.pdf) do Mapa Natal no MESMO MODELO MOBILE CASA 6
 * (formato smartphone 9:16 — 116 x 206 mm) usado em todas as Bússolas, garantindo
 * identidade visual idêntica para Download, WhatsApp e E-mail (com anexo PDF):
 * - Capa Mobile Casa 6 + Mandala Astrológica Oficial (PNG alta definição) + Legenda
 * - Síntese Big 4 (Sol, Lua, Ascendente e Meio do Céu)
 * - Planetas no Mapa Natal + Cúspides das 12 Casas
 * - Equilíbrio dos 4 Elementos, Modalidades e Aspectos Planetários
 * - Interpretações Cósmicas Completas
 * - Análise da Bianca (Resumo da Reunião, Índice e Todos os Checkpoints sem cortes)
 */
export async function generateNatalMapPdfFile(
  rawChartData: NatalChartData,
  analysis: NatalMapAnalysisRecord | null
): Promise<MobilePdfOutput> {
  const chartData = applyNatalOverrides(rawChartData, analysis);
  const safeSlug = slugifyPdfName(chartData.clientName || 'Cliente');
  const fileName = `Mapa_Natal_${safeSlug}.pdf`;
  const shortName = (chartData.clientName || 'Cliente').trim();

  const pdf = await MobilePdfBuilder.create({
    headerLabel: 'Mapa Natal · Casa 6',
    clientShortName: shortName,
    footerLeft: 'Casa 6 · Bianca Tofoli · Mapa Natal'
  });

  // 1. Capa Clean Casa 6 — mesma ordem e conteúdo da Prévia Oficial da Calculadora
  const birthLine = `Nasc.: ${chartData.birthDateStr} às ${chartData.birthTimeStr || '12:00'} · ${chartData.city || 'São Paulo'} - ${chartData.state || 'SP'}`;
  const triadeLine = `Sol: ${chartData.sunSign || '-'} · Lua: ${chartData.moonSign || '-'} · Asc: ${chartData.ascendantSign || '-'}`;

  pdf.drawCoverHeader({
    kicker: 'DOSSIÊ OFICIAL DE MAPA NATAL · ANÁLISE PERSONALIZADA',
    title: shortName,
    subtitle: `${birthLine} · Placidus · TS ${chartData.siderealTime}`,
    clientName: 'Casa 6 · Bianca Tofoli',
    metaLine: triadeLine,
    triadeLine: `Meio do Céu: ${chartData.midheavenSign || '-'}`
  });

  // 2. Síntese Big 4 (Sol, Lua, Ascendente e Meio do Céu) logo no topo
  pdf.addBadgeGrid(
    [
      { label: 'Sol (Essência)', value: chartData.sunSign || '-' },
      { label: 'Lua (Emoções)', value: chartData.moonSign || '-' },
      { label: 'Ascendente (Postura)', value: chartData.ascendantSign || '-' },
      { label: 'Meio do Céu (Legado)', value: chartData.midheavenSign || '-' }
    ],
    2
  );

  // 3. SEÇÃO 1 — Resumo Inicial da Bianca (sem repetir aspectos/interpretações!)
  const rawNotes = (analysis?.rawMeetingNotes || '').trim();
  const customClosing = (analysis?.closingMessage || '').trim();

  if (rawNotes) {
    pdf.addSectionHeading('SEÇÃO 1 · DEVOLUTIVA PERSONALIZADA', 'Resumo Inicial da Bianca');
    pdf.addCard({
      kicker: 'ANÁLISE PERSONALIZADA',
      title: 'Resumo Inicial',
      paragraphs: cleanParagraphs(rawNotes),
      variant: 'tint',
      accent: MOBILE_PDF_COLORS.NOITE
    });
  }

  // 4. SEÇÃO 2 — Mandala Astrológica em Alta Definição
  const mandalaPng = renderNatalMandalaPngDataUrl(chartData);
  if (mandalaPng) {
    pdf.addSectionHeading('SEÇÃO 2 · CARTA NATAL', 'Mandala Astrológica Oficial', true);
    pdf.addImageCard({
      title: 'Mandala Astrológica Oficial',
      subtitle: 'Carta Natal Geocêntrica · Sistema Placidus',
      imageDataUrl: mandalaPng,
      imageSizeMm: 92,
      legend: [
        { label: 'Trígono', color: [5, 150, 105] },
        { label: 'Sextil', color: [37, 99, 235] },
        { label: 'Quadratura', color: [220, 38, 38] },
        { label: 'Oposição', color: [185, 28, 28] },
        { label: 'AC (Asc)', color: [217, 148, 38] },
        { label: 'MC (Céu)', color: [124, 58, 237] }
      ]
    });
  }

  // 5. SEÇÃO 3 — Planetas e Cúspides das 12 Casas
  pdf.addSectionHeading('SEÇÃO 3 · POSIÇÕES EXATAS', 'Planetas no Mapa Natal');
  pdf.addTableCard({
    title: 'Planetas e Pontos Astrológicos',
    headers: ['Planeta', 'Signo', 'Grau', 'Casa', 'Mov.'],
    colXOffsets: [3, 30, 56, 73, 89],
    rows: chartData.planets.map((p) => ({
      cells: [
        cleanEditorialText(p.name),
        p.sign,
        `${p.signDegree}°${String(p.signMinute).padStart(2, '0')}'`,
        `C.${p.house}`,
        p.isRetrograde ? 'Retr.' : 'Dir.'
      ],
      highlightLast: p.isRetrograde ? 'red' : 'green'
    }))
  });

  pdf.addSectionHeading('ESTRUTURA DAS ÁREAS DE VIDA', 'Cúspides das 12 Casas');
  pdf.addBadgeGrid(
    chartData.houses.slice(0, 12).map((h) => ({
      label: `Casa ${h.roman}${h.houseNumber === 1 ? ' (ASC)' : h.houseNumber === 10 ? ' (MC)' : ''}`,
      value: h.sign,
      sub: `${h.degree}°${String(h.minute).padStart(2, '0')}'`
    })),
    3
  );

  // 6. Equilíbrio dos 4 Elementos e Modalidades
  pdf.addSectionHeading('EQUILÍBRIO ENERGÉTICO', 'Elementos e Modalidades');
  pdf.addProgressBarsCard({
    title: `4 Elementos · Dominante: ${chartData.elementsBalance.dominant}`,
    items: [
      { label: 'Fogo (Iniciativa)', pct: chartData.elementsBalance.fogo.percentage, color: [239, 68, 68] },
      { label: 'Terra (Concretização)', pct: chartData.elementsBalance.terra.percentage, color: [16, 185, 129] },
      { label: 'Ar (Mente e Trocas)', pct: chartData.elementsBalance.ar.percentage, color: [245, 158, 11] },
      { label: 'Água (Sensibilidade)', pct: chartData.elementsBalance.agua.percentage, color: [59, 130, 246] }
    ]
  });

  pdf.addProgressBarsCard({
    title: `Ritmos e Modalidades · Dominante: ${chartData.modalitiesBalance.dominant}`,
    items: [
      { label: 'Cardinal (Iniciativa)', pct: chartData.modalitiesBalance.cardinal.percentage, color: MOBILE_PDF_COLORS.NOITE },
      { label: 'Fixo (Constância)', pct: chartData.modalitiesBalance.fixo.percentage, color: MOBILE_PDF_COLORS.SOL_ESCURO },
      { label: 'Mutável (Flexibilidade)', pct: chartData.modalitiesBalance.mutavel.percentage, color: MOBILE_PDF_COLORS.OLIVA }
    ]
  });

  // 7. SEÇÃO 4 — Matriz de Aspectos (ÚNICA: usa os aspectos editados/selecionados pela Bianca na Etapa 2!)
  const resolvedAspects: NatalAspectEntry[] =
    analysis?.customAspects !== undefined
      ? analysis.customAspects
      : buildDefaultAspectEntries(chartData);

  if (resolvedAspects.length > 0) {
    pdf.addSectionHeading('SEÇÃO 4 · DIÁLOGOS DO CÉU', `Matriz de Aspectos (${resolvedAspects.length})`);
    resolvedAspects.forEach((asp) => {
      const desc = cleanEditorialText(asp.text || asp.title);
      pdf.addCard({
        kicker: cleanEditorialText(asp.subtitle || (asp.isHarmonious === false ? 'ASPECTO DE DESAFIO' : 'ASPECTO FLUIDO')),
        title: cleanEditorialText(asp.title),
        paragraphs: cleanParagraphs(desc),
        variant: asp.isHarmonious === false ? 'amber' : 'green',
        fontSize: 8.8
      });
    });
  }

  // 8. SEÇÃO 5 — Interpretações Cósmicas (ÚNICA: usa os textos editados/selecionados pela Bianca na Etapa 2!)
  const resolvedCosmicEntries: NatalInterpretationEntry[] =
    analysis?.customCosmicEntries !== undefined
      ? analysis.customCosmicEntries
      : buildDefaultCosmicEntries(chartData, analysis);

  const validCosmicBlocks = resolvedCosmicEntries.filter((b) => b.text && b.text.trim().length > 0);
  if (validCosmicBlocks.length > 0) {
    pdf.addSectionHeading('SEÇÃO 5 · LEITURA ESTRUTURAL', 'Interpretações Cósmicas do Mapa Natal', true);
    validCosmicBlocks.forEach((blk) => {
      pdf.addCard({
        title: cleanEditorialText(blk.title),
        paragraphs: cleanParagraphs(blk.text),
        variant: 'white',
        accent: MOBILE_PDF_COLORS.SOL
      });
    });
  }

  // 9. Encerramento Mobile Casa 6 (com link real funcional)
  const closingText = cleanEditorialText(
    customClosing ||
      'Que este mapa seja um guia vivo de lucidez, acolhimento e direção para cada escolha do seu caminho.'
  );
  pdf.addClosingBanner({
    kicker: 'CASA 6 · BIANCA TOFOLI',
    headline: 'Seu Céu em Movimento',
    body: closingText,
    ctaLabel: 'Acessar Casa 6',
    ctaUrl: 'https://casa6-seven.vercel.app',
    signature: 'Com carinho, Bianca Tofoli · Casa 6 · casa6-seven.vercel.app'
  });

  return pdf.outputFile(fileName);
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
 * anexando o EXATO mesmo PDF Mobile oficial gerado para Download e WhatsApp!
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

  // Gera o EXATO mesmo PDF oficial padronizado (Download = WhatsApp = Anexo E-mail — sem enviar duas versões!)
  const pdfResult = await generateNatalMapPdfFile(chartData, analysis);

  if (creds.isConfigured) {
    const res = await enqueueAndDispatchEmails(
      [
        {
          templateId: 'entrega_mapa_natal',
          to: targetEmail,
          recipientName: contact.fullName || contact.nome,
          cc: emailSettings.copyToBianca ? emailSettings.biancaNotificationEmail : undefined,
          variables: {
            nome: contact.apelido || contact.nome,
            servico: `Mapa Natal Completo (${chartData.sunSign} / ${chartData.moonSign} / ASC ${chartData.ascendantSign})`,
            sol: chartData.sunSign,
            lua: chartData.moonSign,
            ascendente: chartData.ascendantSign,
            link: 'https://casa6-seven.vercel.app/membros'
          },
          attachments: [
            {
              filename: pdfResult.fileName,
              contentBase64: pdfResult.base64,
              contentType: 'application/pdf'
            }
          ],
          metadata: { type: 'natal_map_delivery', contactId: contact.id, pdfFileName: pdfResult.fileName }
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
        message: `Mapa Natal completo com PDF Mobile anexado (${pdfResult.fileName}) enviado para ${targetEmail} via ${creds.user}!`,
        updatedRecord
      };
    }

    if (res.scheduledForNextDays > 0) {
      return {
        ok: true,
        message: `Limite diário (${res.dailyLimit}/dia) atingido hoje. O Mapa Natal de ${contact.nome} foi agendado automaticamente na fila para o próximo dia.`
      };
    }

    const detailedError = res.itemResults?.[0]?.error;
    return {
      ok: false,
      message: detailedError
        ? `Disparo não concluído (${res.rejected > 0 ? 'Rejeitado' : 'Falha'}): ${detailedError}`
        : 'Não foi possível concluir o disparo SMTP agora. Verifique a aba Operações > Fluxo de E-mails.'
    };
  }

  // Fallback seguro caso a Senha de App ainda não tenha sido inserida: baixa o PDF Mobile oficial + abre mailto
  const blobUrl = URL.createObjectURL(pdfResult.blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = pdfResult.fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);

  const checkpointsSummary = analysis.checkpoints
    .map((cp) => `${String(cp.order).padStart(2, '0')}. ${cp.title}\n${cp.items.map((i) => `- ${i}`).join('\n')}`)
    .join('\n\n');

  const subject = encodeURIComponent(`Seu Mapa Natal Oficial + Análise da Bianca | Casa 6 (${chartData.clientName})`);
  const body = encodeURIComponent(
    `Olá, ${contact.apelido || contact.nome}!\n\nSegue em anexo o PDF Mobile oficial do seu Mapa Natal completo junto com os pontos da nossa análise:\n\n` +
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
    message: `PDF Mobile (${pdfResult.fileName}) baixado e e-mail aberto para ${targetEmail} (configure a Senha de App em Fluxos > Automações & E-mail para envio automático com anexo).`,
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

  const msg = `✨ *MAPA NATAL OFICIAL + ANÁLISE - CASA 6* ✨
Olá, ${contact.apelido || contact.nome}! Segue em anexo o PDF oficial do seu Mapa Natal completo junto com a síntese da nossa análise:

🌟 *Sol:* ${chartData.sunSign}
🌙 *Lua:* ${chartData.moonSign}
✨ *Ascendente:* ${chartData.ascendantSign}
👑 *Meio do Céu:* ${chartData.midheavenSign}

Com carinho e direção,
_Bianca Tofoli - Casa 6_ 💛`;

  const updatedRecord = await saveNatalAnalysisRecord({
    ...analysis,
    clientWhatsapp: analysis.clientWhatsapp || cleanPhone,
    sentWhatsappAt: new Date().toLocaleDateString('pt-BR')
  });

  triggerPdfDownloadAndOpenWhatsApp(blob, fileName, cleanPhone, msg);

  return { record: updatedRecord, fileName, mode: 'download_and_whatsapp', phone: cleanPhone };
}
