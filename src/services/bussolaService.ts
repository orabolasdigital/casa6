/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Módulo de Serviços da Bússola (Bússola Pessoal, Amorosa e Profissional)
 * Integração: CRM acasa6, Trânsitos Astrológicos e Base de Textos Mensais
 *
 * Calibrado sob as 7 Diretrizes Oficiais de Leitura Astrológica Automatizada:
 * 1. Relacionamentos e Parcerias sem presunção conjugal
 * 2. Projetos, Rotina e Propósito sem jargão corporativo/CLT
 * 3. Calibragem sutil por Idade e Fase de Vida (ou universal quando ausente)
 * 4. Leitura obrigatória de Gênero e Flexão Gramatical (ou 2ª pessoa neutra)
 * 5. Anti-Determinismo (livre-arbítrio, cenários e convites à ação)
 * 6. Desduplicação de Textos em Perfis Parecidos (cruzamento Sol + Lua + Ascendente)
 * 7. Trava rígida de Limite de Caracteres e Estrutura Visual antes de gravar
 */

import { collection, doc, setDoc, deleteDoc, writeBatch, onSnapshot } from 'firebase/firestore';
import { db, isFirebaseReady } from './firebase';
import bussolaTransitosData from '../data/bussola_transitos.json';
import bussolaTextosBaseData from '../data/bussola_textos_base.json';
import { CRMContactDetail } from './crmService';
import {
  generateAmorosaPdf,
  generateProfissionalPdf,
  generateReconexaoPdf
} from './bussolaPdfGenerator';
import {
  BussolaBriefingSubmission,
  buildAstroBriefingSummaryForContact,
  resolveAnswerLabels
} from './bussolaBriefingService';
import {
  buildDirectWhatsAppUrl,
  resolveNormalizedWhatsAppPhone,
  triggerPdfDownloadAndOpenWhatsApp
} from '../utils/whatsappHelper';

export type BussolaType = 'pessoal' | 'amorosa' | 'profissional' | 'reconexao';

export function getBussolaTypeLabel(tipo: BussolaType): string {
  if (tipo === 'amorosa') return 'Bússola Amorosa';
  if (tipo === 'profissional') return 'Bússola Profissional';
  if (tipo === 'reconexao') return 'Bússola de Reconexão';
  return 'Bússola Pessoal';
}
export type GenderMode = 'feminino' | 'masculino' | 'neutro';
export type AgeBracket = '20-30' | '31-59' | '60+' | 'ausente';

export interface AstrologicalTransitMonth {
  ano: number;
  mes: number;
  competencia: string; // ex: '11/2026', '12/2026'
  interpretacaoMes: string; // Interpretação oficial do Céu do Mês da Bianca
  primeiraQuinzena?: string;
  segundaQuinzena?: string;
  aspectosRaw: string;
}

export interface BussolaValidationCheck {
  ruleId: number;
  ruleName: string;
  passed: boolean;
  message: string;
}

export interface BussolaValidationResult {
  isValid: boolean;
  passedCount: number;
  totalRules: number;
  checks: BussolaValidationCheck[];
  errors: string[];
}

export interface BussolaItem {
  id: string;
  tipo: BussolaType;
  competencia: string;
  clienteId?: string;
  nomeCliente: string;
  apelidoCliente: string;
  whatsapp?: string;
  email?: string;
  sol: string;
  lua: string;
  ascendente: string;
  casaAtivada?: number;
  generoCalibrado?: 'Feminino' | 'Masculino' | 'Neutro';
  idadeCalibrada?: number;
  faixaEtaria?: AgeBracket;
  focoMensal: string; // 360 a 400 caracteres
  focoPrimeiraQuinzena?: string;
  focoSegundaQuinzena?: string;
  cuidados: string; // Exatamente 3 linhas, 60 a 70 caracteres cada, sem bullets/hífens
  diasAstrais: string; // 50 a 80 caracteres
  diasAtencao: string; // 50 a 80 caracteres
  direcionamentoPratico: string; // Exatamente 3 linhas, 60 a 70 caracteres cada, sem bullets/hífens
  perguntaDiario: string; // 120 a 160 caracteres
  palavraOrdem: string; // Exatamente 1 palavra
  resumoBianca?: string; // Resumo e observações livres escritas pela Bianca para o PDF
  checkpointsBianca?: string; // Checkpoints personalizados escritos pela Bianca (1 por linha)
  gerarStatus: 'gerado' | 'pendente' | 'enviado';
  gerarFlag?: string; // 'S' ou vazio
  dataEnvioEmail?: string;
  dataEnvioWhatsapp?: string;
  briefingSnapshot?: any;
  isAvulso?: boolean;
  origem?: 'avulso' | 'patota' | 'site';
  updatedAt?: string;
}

export interface BatchGenerationContext {
  ascCounts: Record<string, number>;
  usedOpeningIds: Set<string>;
  usedQuestionIds: Set<string>;
  usedCuidadosCombos: Set<string>;
  usedPassosCombos: Set<string>;
  usedFocoSignatures: Set<string>;
  usedPalavrasByAsc: Record<string, Set<string>>;
}

export const BUSSOLA_LIMITS = {
  focoMensal: { min: 360, max: 400 },
  cuidadosLines: 3,
  cuidadosLineChars: { min: 60, max: 70 },
  direcionamentoLines: 3,
  direcionamentoLineChars: { min: 60, max: 70 },
  diasAstrais: { min: 50, max: 80 },
  diasAtencao: { min: 50, max: 80 },
  perguntaDiario: { min: 120, max: 160 },
  palavraOrdemWords: 1
} as const;

const LOCAL_STORAGE_TRANSITOS = 'casa6_bussola_transitos';
const LOCAL_STORAGE_ITENS = 'casa6_bussola_itens';
const FIRESTORE_BUSSOLA_TRANSITOS = 'bussola_transitos';
const FIRESTORE_BUSSOLA_ITENS = 'bussola_itens';

const ZODIAC_SIGNS = [
  'Áries',
  'Touro',
  'Gêmeos',
  'Câncer',
  'Leão',
  'Virgem',
  'Libra',
  'Escorpião',
  'Sagitário',
  'Capricórnio',
  'Aquário',
  'Peixes'
] as const;

/**
 * Palavras de Ordem (exatamente 1 substantivo forte, sem espaços)
 */
const PALAVRAS_DE_ORDEM = [
  'Segurança',
  'Discernimento',
  'Posicionamento',
  'Renovação',
  'Foco',
  'Limite',
  'Paciência',
  'Leveza',
  'Autonomia',
  'Presença',
  'Autoestima',
  'Estrutura',
  'Pragmatismo',
  'Descanso',
  'Firmeza',
  'Centramento',
  'Clareza',
  'Direção',
  'Confiança',
  'Cuidado',
  'Constância',
  'Vitalidade',
  'Verdade',
  'Equilíbrio'
];

/**
 * Temas das 12 Casas Astrológicas (sem artigos iniciais e sem presunções conjugais ou corporativas)
 */
const HOUSE_THEMES: Record<number, { pessoal: string; amorosa: string; profissional: string }> = {
  1: {
    pessoal: 'postura, vitalidade e escolhas pessoais',
    amorosa: 'autenticidade nos vínculos próximos',
    profissional: 'iniciativa e condução de projetos'
  },
  2: {
    pessoal: 'recursos, valores e estabilidade',
    amorosa: 'valor próprio e trocas afetivas',
    profissional: 'gestão de recursos e valorização'
  },
  3: {
    pessoal: 'comunicação, trocas e organização',
    amorosa: 'diálogos francos e escuta próxima',
    profissional: 'clareza em conversas e estudos'
  },
  4: {
    pessoal: 'lar, raízes e acolhimento interno',
    amorosa: 'pertencimento em laços de confiança',
    profissional: 'base emocional para seus afazeres'
  },
  5: {
    pessoal: 'criatividade, prazer e expressão',
    amorosa: 'espontaneidade e afeto mais leve',
    profissional: 'autoria criativa e novas ideias'
  },
  6: {
    pessoal: 'rotina, saúde física e hábitos',
    amorosa: 'cuidado diário e combinados simples',
    profissional: 'método, afazeres e ritmo de rotina'
  },
  7: {
    pessoal: 'vínculos próximos e combinados',
    amorosa: 'parcerias, trocas e acordos reais',
    profissional: 'alianças e combinados claros'
  },
  8: {
    pessoal: 'encerramentos e renovação interna',
    amorosa: 'confiança mútua e limites íntimos',
    profissional: 'reestruturação de projetos e planos'
  },
  9: {
    pessoal: 'visão de futuro, estudos e sentido',
    amorosa: 'afinidade de valores nas conexões',
    profissional: 'expansão de repertório e metas'
  },
  10: {
    pessoal: 'metas pessoais e reconhecimento',
    amorosa: 'maturidade e coerência nos laços',
    profissional: 'metas de destaque e reconhecimento'
  },
  11: {
    pessoal: 'grupos, amizades e planos futuros',
    amorosa: 'amizade e liberdade nas conexões',
    profissional: 'redes de apoio e projetos em grupo'
  },
  12: {
    pessoal: 'recolhimento, descanso e intuição',
    amorosa: 'cura emocional e pausas internas',
    profissional: 'planejamento silencioso e revisão'
  }
};

/**
 * Tempero narrativo conciso por signo (Cruzamento obrigatório Sol + Lua + Ascendente)
 */
const SUN_NUANCE: Record<string, string> = {
  Áries: 'coragem direta',
  Touro: 'constância firme',
  Gêmeos: 'mente ágil',
  Câncer: 'sensibilidade atenta',
  Leão: 'presença criativa',
  Virgem: 'olhar criterioso',
  Libra: 'senso de equilíbrio',
  Escorpião: 'profundidade honesta',
  Sagitário: 'busca por sentido',
  Capricórnio: 'foco consistente',
  Aquário: 'visão independente',
  Peixes: 'intuição apurada'
};

const MOON_NUANCE: Record<string, string> = {
  Áries: 'franqueza emocional',
  Touro: 'conforto e ritmo calmo',
  Gêmeos: 'diálogo claro',
  Câncer: 'acolhimento seguro',
  Leão: 'calor e reconhecimento',
  Virgem: 'ordem na rotina',
  Libra: 'trocas serenas',
  Escorpião: 'confiança verdadeira',
  Sagitário: 'respiro e horizonte',
  Capricórnio: 'limites maduros',
  Aquário: 'espaço mental livre',
  Peixes: 'silêncio restaurador'
};

const ASC_NUANCE: Record<string, string> = {
  Áries: 'iniciativa direta',
  Touro: 'passo sereno',
  Gêmeos: 'curiosidade leve',
  Câncer: 'cuidado intuitivo',
  Leão: 'postura luminosa',
  Virgem: 'zelo prático',
  Libra: 'tato diplomático',
  Escorpião: 'leitura profunda',
  Sagitário: 'abertura sincera',
  Capricórnio: 'firmeza estruturada',
  Aquário: 'liberdade autoral',
  Peixes: 'escuta sensível'
};

/**
 * Resolve o modo de gênero lendo obrigatoriamente a coluna `genero` do cadastro.
 * Se ausente ou vazio, opera em modo neutro (2ª pessoa sem flexão de gênero).
 */
export function resolveGenderMode(genero?: string): GenderMode {
  const normalized = (genero || '').trim().toLowerCase();
  if (normalized === 'feminino' || normalized === 'f') return 'feminino';
  if (normalized === 'masculino' || normalized === 'm') return 'masculino';
  return 'neutro';
}

export function formatGenderLabel(mode: GenderMode): 'Feminino' | 'Masculino' | 'Neutro' {
  if (mode === 'feminino') return 'Feminino';
  if (mode === 'masculino') return 'Masculino';
  return 'Neutro';
}

/**
 * Helper de flexão gramatical (Regra 4)
 */
function flex(mode: GenderMode, fem: string, masc: string, neut: string): string {
  if (mode === 'feminino') return fem;
  if (mode === 'masculino') return masc;
  return neut;
}

/**
 * Resolve a idade real do contato (da coluna `idade` ou calculada pela `dataNascimento`)
 */
export function resolveContactAge(contact: CRMContactDetail): number | undefined {
  if (typeof contact.idade === 'number' && !Number.isNaN(contact.idade) && contact.idade > 0 && contact.idade < 120) {
    return Math.floor(contact.idade);
  }
  if (contact.dataNascimento) {
    const parts = contact.dataNascimento.trim().split(/[\/\-\.]/);
    if (parts.length === 3) {
      let day = parseInt(parts[0], 10);
      let month = parseInt(parts[1], 10);
      let year = parseInt(parts[2], 10);
      if (parts[0].length === 4) {
        year = parseInt(parts[0], 10);
        month = parseInt(parts[1], 10);
        day = parseInt(parts[2], 10);
      }
      if (year > 1900 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        const now = new Date();
        let age = now.getFullYear() - year;
        const mDiff = now.getMonth() + 1 - month;
        if (mDiff < 0 || (mDiff === 0 && now.getDate() < day)) {
          age--;
        }
        if (age > 0 && age < 120) return age;
      }
    }
  }
  return undefined;
}

/**
 * Classifica a faixa etária para calibragem sutil (Regra 3)
 */
export function resolveAgeBracket(age?: number): AgeBracket {
  if (age === undefined) return 'ausente';
  if (age <= 30) return '20-30';
  if (age >= 60) return '60+';
  return '31-59';
}

function normalizeSign(sign?: string, fallback = 'Touro'): string {
  if (!sign) return fallback;
  const clean = sign.trim().toLowerCase();
  const found = ZODIAC_SIGNS.find((s) => s.toLowerCase() === clean);
  return found || fallback;
}

/**
 * Calcula a Casa ativada no mês contando os signos a partir do Ascendente (Casa 1) no sentido anti-horário
 */
export function calculateBussolaHouse(ascendente: string, targetSign: string): number {
  if (!ascendente || !targetSign) return 1;
  const cleanAsc = normalizeSign(ascendente, 'Áries');
  const cleanTarget = normalizeSign(targetSign, cleanAsc);

  const ascIndex = ZODIAC_SIGNS.indexOf(cleanAsc as typeof ZODIAC_SIGNS[number]);
  const targetIndex = ZODIAC_SIGNS.indexOf(cleanTarget as typeof ZODIAC_SIGNS[number]);

  return ((targetIndex - ascIndex + 12) % 12) + 1;
}

/**
 * Extrai o signo principal de um bloco de trânsitos
 */
function extractPrimarySignFromTransit(transitText: string): string {
  if (!transitText) return 'Sagitário';
  const lower = transitText.toLowerCase();
  for (const sign of ZODIAC_SIGNS) {
    if (lower.includes(`em ${sign.toLowerCase()}`)) {
      return sign;
    }
  }
  for (const sign of ZODIAC_SIGNS) {
    if (lower.includes(sign.toLowerCase())) {
      return sign;
    }
  }
  return 'Sagitário';
}

/**
 * Extrai datas reais (DD/MM) da interpretação e dos aspectos cadastrados pela Bianca
 */
function extractDatesFromTransit(transit: AstrologicalTransitMonth): { favorable: string; caution: string } {
  const combined =
    `${transit.interpretacaoMes || ''}\n${transit.aspectosRaw || ''}`.trim() ||
    `${transit.primeiraQuinzena || ''}\n${transit.segundaQuinzena || ''}`;
  const matches = Array.from(new Set(combined.match(/\b\d{2}\/\d{2}\b/g) || []));
  const mm = String(transit.mes || 11).padStart(2, '0');

  if (matches.length >= 4) {
    return {
      favorable: `${matches[1]} e ${matches[3]}`,
      caution: `${matches[0]} e ${matches[2]}`
    };
  }
  if (matches.length >= 2) {
    return {
      favorable: `${matches[0]} e ${matches[1]}`,
      caution: `${matches[1]}`
    };
  }
  return {
    favorable: `12/${mm} e 22/${mm}`,
    caution: `08/${mm} e 24/${mm}`
  };
}

/**
 * Extrai um tema/palavra-chave sutil da leitura da Bianca para enriquecer a narrativa
 */
function extractBiancaTheme(transit: AstrologicalTransitMonth): string {
  const raw = (
    `${transit.interpretacaoMes || ''} ${transit.aspectosRaw || ''}`.trim() ||
    `${transit.primeiraQuinzena || ''} ${transit.segundaQuinzena || ''}`
  ).toLowerCase();
  if (raw.includes('transforma') || raw.includes('cura') || raw.includes('encerramento')) {
    return 'renovação consciente';
  }
  if (raw.includes('expans') || raw.includes('horizontes') || raw.includes('sentido')) {
    return 'novos horizontes';
  }
  if (raw.includes('estrutura') || raw.includes('disciplina') || raw.includes('concret')) {
    return 'constância prática';
  }
  if (raw.includes('comunica') || raw.includes('diálogo') || raw.includes('ideias')) {
    return 'conversas francas';
  }
  return 'discernimento e presença';
}

/**
 * Hash determinístico simples para desduplicação reprodutível
 */
function stableHash(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) % 1000003;
  }
  return Math.abs(hash);
}

/**
 * Remove qualquer bullet, hífen ou numeração inicial de uma linha
 */
function stripListPrefixes(line: string): string {
  return line
    .replace(/^\s*(?:[-–—•*·]+|\d+[\.\)\-])\s*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Calibra o parágrafo principal `focoMensal` para pousar rigorosamente entre 360 e 400 caracteres,
 * preservando TODAS as 3 sentenças base (Abertura + Sol/Lua + Ascendente/Idade).
 */
function fitFocoMensalToRange(
  coreSentences: string[],
  tailCandidates: string[],
  min = BUSSOLA_LIMITS.focoMensal.min,
  max = BUSSOLA_LIMITS.focoMensal.max
): string {
  const cleanJoin = (arr: string[]) =>
    arr
      .map((s) => s.trim())
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

  const base = cleanJoin(coreSentences);
  if (base.length >= min && base.length <= max) {
    return base;
  }

  // Se o núcleo já estiver acima de max (raro), faz ajuste fino sem remover Sol/Lua/Ascendente
  if (base.length > max) {
    const compacted = base
      .replace(/, em sintonia com [^\.]+/g, '')
      .replace(/ com calma e presença/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (compacted.length >= min && compacted.length <= max) {
      return compacted;
    }
    if (compacted.length < min) {
      return fitFocoMensalToRange([compacted], tailCandidates, min, max);
    }
    return compacted.slice(0, max - 1).replace(/\s+\S*$/, '') + '.';
  }

  // Se está abaixo de min, escolhe uma cauda natural cuja soma caia exatamente em [360, 400]
  const orderedTails = [
    ...tailCandidates,
    'Vale caminhar com calma.',
    'Respeite seu ritmo agora.',
    'Siga com presença e leveza.',
    'Escolha clareza sem pressa.',
    'Honre seus limites neste mês.',
    'Escute seu tempo com serenidade.',
    'Pequenos passos sustentam a fase.',
    'Cada escolha consciente fortalece o mês.',
    'Permita que a constância guie suas ações.',
    'Confie na simplicidade para ganhar fôlego.',
    'Priorizar o essencial devolve paz e direção.',
    'Cuidar do ritmo abre espaço para mais fluidez.',
    'O momento convida a pausas conscientes e verdade.',
    'Manter acordos simples traz tranquilidade aos dias.',
    'Tratar sua energia com zelo favorece passos firmes.',
    'Trocar a pressa por constância traz alívio real agora.',
    'Acolher o que importa simplifica decisões do mês inteiro.',
    'Escutar o próprio ritmo evita desgastes e fortalece a clareza.',
    'Dar atenção ao básico bem feito sustenta escolhas mais maduras.',
    'Respirar antes de reagir abre espaço para respostas muito mais leves.',
    'Caminhar sem pressa e com limites claros favorece um mês bem mais sereno.'
  ];

  for (const tail of orderedTails) {
    const candidate = cleanJoin([base, tail]);
    if (candidate.length >= min && candidate.length <= max) {
      return candidate;
    }
  }

  // Se ainda precisar de duas caudas curtas combinadas
  for (let i = 0; i < orderedTails.length; i++) {
    const first = cleanJoin([base, orderedTails[i]]);
    if (first.length < min) {
      for (let j = i + 1; j < orderedTails.length; j++) {
        const second = cleanJoin([first, orderedTails[j]]);
        if (second.length >= min && second.length <= max) {
          return second;
        }
      }
    }
  }

  // Fallback preciso
  const best = cleanJoin([base, orderedTails[orderedTails.length - 1]]);
  if (best.length <= max) return best;
  const cut = best.slice(0, max - 1);
  const sp = cut.lastIndexOf(' ');
  return `${cut.slice(0, sp).replace(/[,;:\s]+$/, '')}.`;
}

/**
 * Calibra frase curta (Dias Astrais, Dias de Atenção ou Pergunta para o Diário) dentro de [min, max]
 */
function fitShortTextToRange(text: string, min: number, max: number, endChar: '.' | '?' = '.'): string {
  let clean = text.replace(/\s+/g, ' ').trim();
  if (!clean.endsWith(endChar)) {
    clean = `${clean.replace(/[\.\?!]+$/, '')}${endChar}`;
  }
  if (clean.length >= min && clean.length <= max) return clean;

  if (clean.length > max) {
    const cut = clean.slice(0, max - 1);
    const sp = cut.lastIndexOf(' ');
    return `${cut.slice(0, sp > min - 5 ? sp : max - 1).replace(/[,;:\s]+$/, '')}${endChar}`;
  }

  const base = clean.slice(0, -1);
  const pad = endChar === '?' ? ' neste momento da rotina?' : ' com calma e atenção.';
  const extended = `${base}${pad}`;
  if (extended.length <= max) return extended;
  const cut = extended.slice(0, max - 1);
  const sp = cut.lastIndexOf(' ');
  return `${cut.slice(0, sp).replace(/[,;:\s]+$/, '')}${endChar}`;
}

function stripUndefined<T extends Record<string, any>>(obj: T): T {
  const clean: Record<string, any> = {};
  Object.keys(obj).forEach((key) => {
    if (obj[key] !== undefined) {
      clean[key] = obj[key];
    }
  });
  return clean as T;
}

function transitDocId(competencia: string): string {
  return (competencia || '00_0000').replace(/[^a-zA-Z0-9_-]/g, '_');
}

function normalizeClientKey(name?: string): string {
  return (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function getBussolaCanonicalKey(item: Pick<BussolaItem, 'tipo' | 'competencia' | 'nomeCliente' | 'clienteId'>): string {
  const tipo = item.tipo || 'pessoal';
  const comp = (item.competencia || '').trim();
  const normName = normalizeClientKey(item.nomeCliente);
  if (normName) {
    return `${tipo}__${comp}__name:${normName}`;
  }
  return `${tipo}__${comp}__cid:${item.clienteId || 'unknown'}`;
}

function normalizeBussolaItemRecord(raw: any): BussolaItem {
  return {
    ...raw,
    tipo: (raw.tipo || 'pessoal') as BussolaType,
    gerarStatus: raw.gerarStatus || 'gerado',
    focoMensal:
      raw.focoMensal ||
      (raw.focoPrimeiraQuinzena && raw.focoSegundaQuinzena
        ? `${raw.focoPrimeiraQuinzena} ${raw.focoSegundaQuinzena}`
        : raw.focoPrimeiraQuinzena || '')
  } as BussolaItem;
}

function sortTransitosList(list: AstrologicalTransitMonth[]): AstrologicalTransitMonth[] {
  return [...list].sort((a, b) => {
    if (a.ano !== b.ano) return a.ano - b.ano;
    return a.mes - b.mes;
  });
}

/**
 * Desduplica registros da mesma pessoa na mesma competência e tipo de Bússola,
 * preservando datas de envio já realizadas e preferindo o registro mais atualizado / vinculado ao CRM.
 */
export function deduplicateBussolaItems(items: BussolaItem[]): {
  unique: BussolaItem[];
  duplicateIds: string[];
} {
  const byKey = new Map<string, BussolaItem>();
  const duplicateIds: string[] = [];

  for (const raw of items) {
    const item = normalizeBussolaItemRecord(raw);
    const key = getBussolaCanonicalKey(item);
    const existing = byKey.get(key);

    if (!existing) {
      byKey.set(key, item);
      continue;
    }

    const existingTs = existing.updatedAt ? Date.parse(existing.updatedAt) || 0 : 0;
    const candidateTs = item.updatedAt ? Date.parse(item.updatedAt) || 0 : 0;

    // Preferir registro mais recente; em empate, preferir o que possui clienteId vinculado ao CRM
    const candidateWins =
      candidateTs > existingTs ||
      (candidateTs === existingTs && Boolean(item.clienteId) && !existing.clienteId);

    const winner = candidateWins ? { ...item } : { ...existing };
    const loser = candidateWins ? existing : item;

    // Preservar histórico de envios e vínculo com CRM de qualquer uma das cópias
    if (!winner.dataEnvioWhatsapp && loser.dataEnvioWhatsapp) {
      winner.dataEnvioWhatsapp = loser.dataEnvioWhatsapp;
    }
    if (!winner.dataEnvioEmail && loser.dataEnvioEmail) {
      winner.dataEnvioEmail = loser.dataEnvioEmail;
    }
    if (!winner.clienteId && loser.clienteId) {
      winner.clienteId = loser.clienteId;
    }
    if (!winner.whatsapp && loser.whatsapp) {
      winner.whatsapp = loser.whatsapp;
    }
    if (!winner.email && loser.email) {
      winner.email = loser.email;
    }

    if (loser.id && loser.id !== winner.id) {
      duplicateIds.push(loser.id);
    }
    byKey.set(key, winner);
  }

  const unique = Array.from(byKey.values()).sort((a, b) =>
    (a.nomeCliente || '').localeCompare(b.nomeCliente || '', 'pt-BR')
  );

  return { unique, duplicateIds };
}

function sanitizeBussolaItem(item: BussolaItem): BussolaItem {
  const cleanCuidados = (item.cuidados || '')
    .split('\n')
    .map((l) => stripListPrefixes(l))
    .filter(Boolean)
    .join('\n');

  const cleanDirecionamento = (item.direcionamentoPratico || '')
    .split('\n')
    .map((l) => stripListPrefixes(l))
    .filter(Boolean)
    .join('\n');

  const cleanPalavra = (item.palavraOrdem || 'Clareza').trim().split(/\s+/)[0] || 'Clareza';

  return {
    ...item,
    tipo: (item.tipo || 'pessoal') as BussolaType,
    focoMensal: (item.focoMensal || '').trim(),
    cuidados: cleanCuidados,
    direcionamentoPratico: cleanDirecionamento,
    palavraOrdem: cleanPalavra,
    updatedAt: new Date().toISOString()
  };
}

/**
 * Recupera lista de Trânsitos Astrológicos (cache local com fallback do JSON oficial)
 */
export function getBussolaTransitosList(): AstrologicalTransitMonth[] {
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_TRANSITOS);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return sortTransitosList(parsed);
        }
      }
    } catch (e) {
      console.warn('Erro ao ler trânsitos do localStorage:', e);
    }
  }
  return sortTransitosList(
    (bussolaTransitosData as any[]).map((t) => ({
      ...t,
      interpretacaoMes: t.interpretacaoMes || t.primeiraQuinzena || t.aspectosRaw || ''
    })) as AstrologicalTransitMonth[]
  );
}

/**
 * Salva ou atualiza um mês de Trânsitos Astrológicos (localStorage + Firestore em tempo real)
 */
export function saveBussolaTransit(transit: AstrologicalTransitMonth): AstrologicalTransitMonth[] {
  const current = getBussolaTransitosList();
  const index = current.findIndex((t) => t.competencia === transit.competencia);
  const record: AstrologicalTransitMonth = {
    ...transit,
    interpretacaoMes:
      transit.interpretacaoMes ||
      [transit.primeiraQuinzena || '', transit.segundaQuinzena || ''].filter(Boolean).join('\n\n')
  };
  let updated: AstrologicalTransitMonth[];

  if (index >= 0) {
    updated = [...current];
    updated[index] = record;
  } else {
    updated = [record, ...current];
  }

  updated = sortTransitosList(updated);

  if (typeof window !== 'undefined') {
    localStorage.setItem(LOCAL_STORAGE_TRANSITOS, JSON.stringify(updated));
  }

  if (isFirebaseReady && db) {
    const docId = transitDocId(record.competencia);
    setDoc(
      doc(db, FIRESTORE_BUSSOLA_TRANSITOS, docId),
      stripUndefined({ ...record, updatedAt: new Date().toISOString() }),
      { merge: true }
    ).catch((err) => {
      console.warn('[BussolaService] Erro ao sincronizar trânsito no Firestore:', err);
    });
  }

  return updated;
}

/**
 * Escuta em tempo real (Firestore onSnapshot) todos os meses de Trânsitos / Análise da Bianca
 */
export function subscribeBussolaTransitos(
  onUpdate: (list: AstrologicalTransitMonth[]) => void,
  onSyncStatus?: (synced: boolean) => void
): () => void {
  const initialLocal = getBussolaTransitosList();
  onUpdate(initialLocal);

  let unsubFirestore: (() => void) | null = null;
  let seededOnce = false;

  if (isFirebaseReady && db) {
    unsubFirestore = onSnapshot(
      collection(db, FIRESTORE_BUSSOLA_TRANSITOS),
      async (snapshot) => {
        if (snapshot.empty) {
          if (!seededOnce) {
            seededOnce = true;
            const seedList = getBussolaTransitosList();
            try {
              const batch = writeBatch(db);
              for (const t of seedList) {
                batch.set(
                  doc(db, FIRESTORE_BUSSOLA_TRANSITOS, transitDocId(t.competencia)),
                  stripUndefined({ ...t, updatedAt: new Date().toISOString() }),
                  { merge: true }
                );
              }
              await batch.commit();
            } catch (err) {
              console.warn('[BussolaService] Erro ao fazer seed inicial de trânsitos no Firestore:', err);
            }
          }
          onSyncStatus?.(true);
          return;
        }

        const remoteList = sortTransitosList(
          snapshot.docs.map((d) => {
            const data = d.data() as any;
            return {
              ...data,
              interpretacaoMes: data.interpretacaoMes || data.primeiraQuinzena || data.aspectosRaw || ''
            } as AstrologicalTransitMonth;
          })
        );

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(LOCAL_STORAGE_TRANSITOS, JSON.stringify(remoteList));
          } catch {
            // ignora quota
          }
        }
        onUpdate(remoteList);
        onSyncStatus?.(true);
      },
      (err) => {
        console.warn('[BussolaService] Erro no listener realtime de trânsitos:', err);
        onSyncStatus?.(false);
      }
    );
  }

  const handleStorage = (e: StorageEvent) => {
    if (e.key === LOCAL_STORAGE_TRANSITOS) {
      onUpdate(getBussolaTransitosList());
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
  }

  return () => {
    if (unsubFirestore) unsubFirestore();
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage);
    }
  };
}

/**
 * Recupera todos os itens de Bússola salvos (já desduplicados, com fallback da Base Textos Mensais real)
 */
export function getBussolaItemsList(competencia?: string, tipo?: BussolaType): BussolaItem[] {
  let all: BussolaItem[] = [];

  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_ITENS);
      if (stored) {
        all = JSON.parse(stored);
      }
    } catch (e) {
      console.warn('Erro ao ler itens de bússola do localStorage:', e);
    }
  }

  if (!all || all.length === 0) {
    all = (bussolaTextosBaseData as any[]).map(normalizeBussolaItemRecord);
    const { unique } = deduplicateBussolaItems(all);
    all = unique;
    if (typeof window !== 'undefined') {
      localStorage.setItem(LOCAL_STORAGE_ITENS, JSON.stringify(all));
    }
  } else {
    const { unique, duplicateIds } = deduplicateBussolaItems(all);
    all = unique;
    if (duplicateIds.length > 0 && typeof window !== 'undefined') {
      localStorage.setItem(LOCAL_STORAGE_ITENS, JSON.stringify(all));
    }
  }

  return all.filter((item) => {
    if (competencia && item.competencia !== competencia) return false;
    if (tipo && item.tipo !== tipo) return false;
    return true;
  });
}

/**
 * Salva ou atualiza um item de Bússola (desduplicando e sincronizando no Firestore em tempo real)
 */
export function saveBussolaItem(item: BussolaItem): BussolaItem {
  const current = getBussolaItemsList();
  const sanitized = sanitizeBussolaItem(item);
  const canonicalKey = getBussolaCanonicalKey(sanitized);

  const idsToDeleteFromCloud: string[] = [];
  let preservedWhatsApp = sanitized.dataEnvioWhatsapp;
  let preservedEmail = sanitized.dataEnvioEmail;

  const remaining = current.filter((existing) => {
    const sameId = existing.id === sanitized.id;
    const samePerson = getBussolaCanonicalKey(existing) === canonicalKey;
    if (sameId || samePerson) {
      if (!preservedWhatsApp && existing.dataEnvioWhatsapp) {
        preservedWhatsApp = existing.dataEnvioWhatsapp;
      }
      if (!preservedEmail && existing.dataEnvioEmail) {
        preservedEmail = existing.dataEnvioEmail;
      }
      if (!sameId && existing.id) {
        idsToDeleteFromCloud.push(existing.id);
      }
      return false;
    }
    return true;
  });

  const itemToSave: BussolaItem = {
    ...sanitized,
    ...(preservedWhatsApp ? { dataEnvioWhatsapp: preservedWhatsApp } : {}),
    ...(preservedEmail ? { dataEnvioEmail: preservedEmail } : {})
  };

  const updated = [itemToSave, ...remaining];

  if (typeof window !== 'undefined') {
    localStorage.setItem(LOCAL_STORAGE_ITENS, JSON.stringify(updated));
  }

  if (isFirebaseReady && db) {
    setDoc(doc(db, FIRESTORE_BUSSOLA_ITENS, itemToSave.id), stripUndefined(itemToSave), {
      merge: true
    }).catch((err) => {
      console.warn('[BussolaService] Erro ao salvar item da Bússola no Firestore:', err);
    });

    idsToDeleteFromCloud.forEach((dupId) => {
      deleteDoc(doc(db, FIRESTORE_BUSSOLA_ITENS, dupId)).catch(() => {
        // ignora se não existia na nuvem
      });
    });
  }

  return itemToSave;
}

/**
 * Salva um lote completo de Bússolas geradas de forma atômica no Firestore (sem duplicar clientes)
 */
export async function saveBussolaItemsBatch(items: BussolaItem[]): Promise<BussolaItem[]> {
  if (items.length === 0) return getBussolaItemsList();

  const current = getBussolaItemsList();
  const sanitizedBatch = items.map(sanitizeBussolaItem);
  const incomingKeys = new Set(sanitizedBatch.map((it) => getBussolaCanonicalKey(it)));

  // Mapa de metadados de envio anteriores para preservar caso regenere o mesmo mês
  const prevMetaByKey = new Map<string, { w?: string; e?: string; oldIds: string[] }>();
  for (const existing of current) {
    const k = getBussolaCanonicalKey(existing);
    if (incomingKeys.has(k)) {
      const prev = prevMetaByKey.get(k) || { oldIds: [] };
      if (existing.dataEnvioWhatsapp) prev.w = existing.dataEnvioWhatsapp;
      if (existing.dataEnvioEmail) prev.e = existing.dataEnvioEmail;
      if (existing.id) prev.oldIds.push(existing.id);
      prevMetaByKey.set(k, prev);
    }
  }

  const idsToDeleteFromCloud = new Set<string>();
  const finalBatch: BussolaItem[] = sanitizedBatch.map((it) => {
    const k = getBussolaCanonicalKey(it);
    const prev = prevMetaByKey.get(k);
    if (prev) {
      prev.oldIds.forEach((oldId) => {
        if (oldId !== it.id) idsToDeleteFromCloud.add(oldId);
      });
    }
    return {
      ...it,
      ...(it.dataEnvioWhatsapp || prev?.w ? { dataEnvioWhatsapp: it.dataEnvioWhatsapp || prev?.w } : {}),
      ...(it.dataEnvioEmail || prev?.e ? { dataEnvioEmail: it.dataEnvioEmail || prev?.e } : {})
    };
  });

  const untouched = current.filter((existing) => !incomingKeys.has(getBussolaCanonicalKey(existing)));
  const merged = deduplicateBussolaItems([...finalBatch, ...untouched]).unique;

  if (typeof window !== 'undefined') {
    localStorage.setItem(LOCAL_STORAGE_ITENS, JSON.stringify(merged));
  }

  if (isFirebaseReady && db) {
    try {
      const chunkSize = 400;
      for (let i = 0; i < finalBatch.length; i += chunkSize) {
        const chunk = finalBatch.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        for (const item of chunk) {
          batch.set(doc(db, FIRESTORE_BUSSOLA_ITENS, item.id), stripUndefined(item), { merge: true });
        }
        await batch.commit();
      }

      const dupArray = Array.from(idsToDeleteFromCloud);
      for (let i = 0; i < dupArray.length; i += chunkSize) {
        const chunk = dupArray.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        for (const dupId of chunk) {
          batch.delete(doc(db, FIRESTORE_BUSSOLA_ITENS, dupId));
        }
        await batch.commit();
      }
    } catch (err) {
      console.warn('[BussolaService] Erro ao sincronizar lote de bússolas no Firestore:', err);
    }
  }

  return merged;
}

/**
 * Escuta em tempo real (Firestore onSnapshot) todos os itens de Bússola compartilhados entre todos os logins
 */
export function subscribeBussolaItems(
  onUpdate: (list: BussolaItem[]) => void,
  onSyncStatus?: (synced: boolean) => void
): () => void {
  const initialLocal = getBussolaItemsList();
  onUpdate(initialLocal);

  let unsubFirestore: (() => void) | null = null;
  let seededOnce = false;

  if (isFirebaseReady && db) {
    unsubFirestore = onSnapshot(
      collection(db, FIRESTORE_BUSSOLA_ITENS),
      async (snapshot) => {
        if (snapshot.empty) {
          if (!seededOnce) {
            seededOnce = true;
            const seedItems = getBussolaItemsList();
            try {
              const chunkSize = 400;
              for (let i = 0; i < seedItems.length; i += chunkSize) {
                const chunk = seedItems.slice(i, i + chunkSize);
                const batch = writeBatch(db);
                for (const item of chunk) {
                  batch.set(
                    doc(db, FIRESTORE_BUSSOLA_ITENS, item.id),
                    stripUndefined({ ...item, updatedAt: item.updatedAt || new Date().toISOString() }),
                    { merge: true }
                  );
                }
                await batch.commit();
              }
            } catch (err) {
              console.warn('[BussolaService] Erro ao fazer seed inicial de bússolas no Firestore:', err);
            }
          }
          onSyncStatus?.(true);
          return;
        }

        const remoteRaw = snapshot.docs.map((d) => normalizeBussolaItemRecord(d.data()));
        const { unique, duplicateIds } = deduplicateBussolaItems(remoteRaw);

        // Limpa duplicatas residuais da nuvem automaticamente para manter contagem única
        if (duplicateIds.length > 0) {
          const cleanupBatch = writeBatch(db);
          duplicateIds.slice(0, 400).forEach((dupId) => {
            cleanupBatch.delete(doc(db, FIRESTORE_BUSSOLA_ITENS, dupId));
          });
          cleanupBatch.commit().catch(() => {
            // ignora erro transitório de limpeza
          });
        }

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(LOCAL_STORAGE_ITENS, JSON.stringify(unique));
          } catch {
            // ignora quota
          }
        }

        onUpdate(unique);
        onSyncStatus?.(true);
      },
      (err) => {
        console.warn('[BussolaService] Erro no listener realtime de itens da Bússola:', err);
        onSyncStatus?.(false);
      }
    );
  }

  const handleStorage = (e: StorageEvent) => {
    if (e.key === LOCAL_STORAGE_ITENS) {
      onUpdate(getBussolaItemsList());
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
  }

  return () => {
    if (unsubFirestore) unsubFirestore();
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage);
    }
  };
}

/**
 * =========================================================================
 * BANCOS DE VARIAÇÃO CALIBRADOS (TODAS AS LINHAS NATIVAMENTE EM 60–70 CHARS)
 * =========================================================================
 */

function getCuidadosPool(tipo: BussolaType, ageBracket: AgeBracket, gender: GenderMode): string[] {
  const atentoPhrase = flex(
    gender,
    'Fique atenta aos sinais de cansaço antes de esticar sua rotina.',
    'Fique atento aos sinais de cansaço antes de esticar sua rotina.',
    'Observe seus sinais de cansaço antes de esticar a sua rotina.'
  );

  const universalPessoal = [
    'Evite guardar incômodos cotidianos apenas para manter paz aparente.',
    'Observe quando o excesso de tarefas rouba o tempo do seu descanso.',
    'Reduza a autocobrança rígida nos detalhes pequenos da sua rotina.',
    'Pense duas vezes antes de assumir demandas que pertencem a outros.',
    'Atenção para não apressar decisões quando o cansaço estiver alto.',
    'Evite transformar divergências simples em desgaste desnecessário.',
    'Cuide para não prometer mais presença do que sua energia comporta.',
    atentoPhrase,
    'Não deixe conversas importantes para depois por medo de atrito.',
    'Evite comparar o seu ritmo pessoal com a pressa das outras pessoas.'
  ];

  const universalAmorosa = [
    'Evite transformar diálogos de alinhamento em cobranças muito duras.',
    'Cuidado para não projetar nos vínculos inseguranças bem internas.',
    'Observe se você cede demais apenas para evitar um atrito simples.',
    'Evite ler silêncios breves como distância sem perguntar antes.',
    'Não adie combinados claros nos vínculos esperando adivinhação.',
    'Atenção para não confundir cuidado genuíno com excesso de controle.',
    'Respeite o tempo de resposta nas conexões sem alimentar ansiedade.',
    'Evite aceitar trocas desequilibradas por receio de desagradar.',
    'Cuide do tom das palavras quando a sensibilidade estiver elevada.',
    'Observe se suas expectativas nas parcerias foram bem comunicadas.'
  ];

  const universalProfissional = [
    'Evite dispersar sua energia em frentes demais sem definir o foco.',
    'Cuidado para não assumir afazeres extras sem revisar seu tempo.',
    'Contenha a pressa ansiosa de exigir retorno imediato nos projetos.',
    'Evite adiar decisões práticas esperando condições bem perfeitas.',
    'Atenção para não confundir produtividade com excesso de ocupação.',
    'Não deixe acordos sobre projetos ou entregas sem registro claro.',
    'Observe se a autocrítica excessiva trava o seu reconhecimento.',
    'Evite responder demandas fora do horário reservado ao descanso.',
    'Cuidado para não diminuir o valor do que você faz com constância.',
    'Fique longe de disputas de vaidade que drenam o foco das metas.'
  ];

  const ageExtras: Record<AgeBracket, string[]> = {
    '20-30': [
      'Evite exigir respostas definitivas enquanto testa novos caminhos.',
      'Atenção para não trocar a construção da sua base por pressa alheia.'
    ],
    '31-59': [
      'Observe onde o acúmulo de papéis comprime o seu espaço pessoal.',
      'Evite sustentar agendas apertadas sem pausas reais para respirar.'
    ],
    '60+': [
      'Preserve sua vitalidade dizendo não a compromissos desgastantes.',
      'Evite abrir mão da sua autonomia para atender cobranças externas.'
    ],
    ausente: [
      'Evite deixar o cansaço mental ditar o tom das suas trocas diárias.',
      'Observe quais hábitos simples pedem ajuste para gerar mais leveza.'
    ]
  };

  const base =
    tipo === 'amorosa'
      ? universalAmorosa
      : tipo === 'profissional'
      ? universalProfissional
      : universalPessoal;

  return [...base, ...ageExtras[ageBracket]].map((l) => stripListPrefixes(l));
}

function getPassosPool(tipo: BussolaType, ageBracket: AgeBracket): string[] {
  const universalPessoal = [
    'Envie uma mensagem clara para alinhar um assunto pendente hoje.',
    'Organize uma gaveta ou canto da casa que acumula excessos à toa.',
    'Reserve trinta minutos à noite longe das telas para descansar bem.',
    'Anote em um papel as três prioridades reais desta semana com calma.',
    'Faça uma caminhada leve ou alongamento para soltar a tensão física.',
    'Revise seus compromissos do mês e libere um bloco livre na agenda.',
    'Beba água com regularidade e respeite seus horários de refeição.',
    'Tire quinze minutos em silêncio para ouvir o que seu corpo pede.',
    'Resolva hoje uma pendência pequena que ocupa sua cabeça sem razão.',
    'Escolha uma atividade prazerosa na semana apenas para desfrutar.'
  ];

  const universalAmorosa = [
    'Expresse uma necessidade afetiva com delicadeza e sem cobranças.',
    'Faça um gesto simples de carinho para alguém querido na rotina.',
    'Convide uma pessoa de confiança para um papo tranquilo e presente.',
    'Escreva quais combinados trazem segurança e leveza aos vínculos.',
    'Reserve uma noite da semana para cuidar da autoestima com prazer.',
    'Pratique a escuta atenta em uma troca próxima sem interromper.',
    'Agradeça de forma sincera por um apoio recebido nos últimos dias.',
    'Estabeleça com gentileza um limite necessário em um vínculo atual.',
    'Retome o contato com uma amizade querida que faz bem ao coração.',
    'Dedique um tempo sem pressa para nutrir suas conexões próximas.'
  ];

  const universalProfissional = [
    'Documente com clareza os próximos combinados de um projeto atual.',
    'Organize suas metas pessoais do mês em três etapas bem viáveis.',
    'Defina um horário fixo para encerrar afazeres e respeite a pausa.',
    'Revise suas pendências práticas e priorize o que dá mais retorno.',
    'Reserve um bloco de foco sem interrupções para concluir entregas.',
    'Liste três conquistas recentes para reconhecer seu próprio valor.',
    'Ajuste seu cronograma semanal deixando margem para imprevistos.',
    'Compartilhe uma ideia ou projeto com alguém de confiança e troque.',
    'Simplifique uma tarefa repetitiva da rotina para ganhar fôlego.',
    'Separe uma hora na semana para estudar um tema útil aos projetos.'
  ];

  const ageExtras: Record<AgeBracket, string[]> = {
    '20-30': [
      'Teste uma nova forma de organizar sua rotina e avalie os ganhos.',
      'Anote um aprendizado prático desta semana para firmar sua base.'
    ],
    '31-59': [
      'Delegue ou adie uma tarefa secundária para proteger seu descanso.',
      'Revise suas prioridades mensais equilibrando rotina e tempo livre.'
    ],
    '60+': [
      'Dedique tempo a um projeto pessoal guiado por prazer e vitalidade.',
      'Inclua na semana um encontro leve com pessoas que trazem alegria.'
    ],
    ausente: [
      'Adote um hábito simples de organização que traga calma aos dias.',
      'Cuide da qualidade do sono criando um ritual tranquilo à noite.'
    ]
  };

  const base =
    tipo === 'amorosa'
      ? universalAmorosa
      : tipo === 'profissional'
      ? universalProfissional
      : universalPessoal;

  return [...base, ...ageExtras[ageBracket]].map((l) => stripListPrefixes(l));
}

function getPerguntasPool(tipo: BussolaType, ageBracket: AgeBracket, gender: GenderMode): string[] {
  const escutado = flex(gender, 'escutada', 'escutado', 'com escuta genuína');
  const respeitado = flex(gender, 'respeitada', 'respeitado', 'com respeito real');
  const sobrecarregado = flex(gender, 'sobrecarregada', 'sobrecarregado', 'em sobrecarga');

  const pessoal = [
    'Onde você tem buscado controlar cada detalhe da rotina quando o momento convida a respirar, confiar no seu ritmo e soltar excessos?',
    `Qual limite simples, se colocado com firmeza neste mês, abriria mais espaço para você descansar sem se sentir ${sobrecarregado}?`,
    'O que na sua rotina atual ainda faz sentido para quem você é hoje e o que pede um encerramento gentil para abrir novo fôlego?',
    'Quando você escuta o cansaço do seu corpo com honestidade, qual prioridade real pede sua atenção antes de todas as outras?',
    'De que maneira você pode honrar a própria verdade nas conversas cotidianas sem precisar se justificar o tempo inteiro?',
    'Qual hábito simples, repetido com constância ao longo das próximas semanas, tende a devolver mais paz e clareza para os seus dias?',
    'Quais demandas você segue carregando no automático e que poderiam ser simplificadas agora para devolver leveza à sua semana?',
    'Se você tratasse o próprio descanso como um compromisso inegociável neste ciclo, qual decisão prática tomaria ainda hoje?'
  ];

  const amorosa = [
    `Em quais trocas afetivas você tem cedido além da conta e onde vale expressar com calma o que precisa para se sentir ${escutado}?`,
    'Quanto do que você espera dos seus vínculos próximos já foi dito com clareza e quanto ainda aguarda um combinado franco e maduro?',
    'O que muda na qualidade das suas parcerias quando você escolhe presença e escuta verdadeira em vez de antecipar cenários de defesa?',
    'Quais conexões nutrem genuinamente o seu bem-estar hoje e como você pode cultivar esses vínculos com mais leveza e reciprocidade?',
    'Onde você pode praticar o cuidado com quem importa sem abrir mão da sua individualidade, do seu espaço e da sua paz emocional?',
    `Qual conversa sincera, conduzida com serenidade, abre espaço para relações mais leves onde você se sinta ${respeitado} por inteiro?`,
    'De que forma você pode equilibrar entrega e autonomia nas suas relações próximas sem esperar que o outro adivinhe o que sente?',
    'Qual gesto simples de sinceridade e afeto abriria espaço para mais confiança e proximidade nas suas conexões neste mês?'
  ];

  const profissional = [
    'Onde você pode reconhecer com mais maturidade o valor do que realiza hoje sem depender da validação constante de quem está fora?',
    'Qual projeto ou meta pessoal merece o melhor da sua energia neste mês e o que pode ser simplificado para liberar espaço na rotina?',
    'De que maneira uma organização mais gentil e realista dos seus afazeres favorece entregas melhores sem comprometer a sua vitalidade?',
    'Quais combinados práticos precisam de mais clareza agora para que seus projetos avancem com autonomia, foco e reconhecimento real?',
    'O que ganha fôlego na sua trajetória quando você troca a pressa por constância e escolhe priorizar o que realmente gera resultado?',
    'Qual talento ou repertório seu pede mais espaço de expressão neste ciclo para transformar esforço disperso em direção concreta?',
    'Onde a exigência por perfeição tem atrasado seus planos e qual primeiro passo simples já coloca seu projeto em movimento real?',
    'Como você pode estruturar seus horários e prioridades neste mês para entregar valor com constância e preservar o seu bem-estar?'
  ];

  const ageBonus: Record<AgeBracket, string> = {
    '20-30':
      'Quais experimentos e aprendizados desta fase merecem mais paciência para que você construa uma base sólida no seu próprio tempo?',
    '31-59':
      'Como reorganizar suas prioridades neste mês para sustentar seus projetos e vínculos com presença, sem sacrificar o próprio descanso?',
    '60+':
      'Quais projetos pessoais, afetos e escolhas de autonomia merecem o centro do seu tempo agora para honrar sua vitalidade e legado?',
    ausente:
      'Qual pequeno ajuste na forma como você organiza seu tempo e comunica seus limites tende a trazer mais leveza para o mês inteiro?'
  };

  const list = tipo === 'amorosa' ? amorosa : tipo === 'profissional' ? profissional : pessoal;
  return [...list, ageBonus[ageBracket]].map((q) => fitShortTextToRange(q, 120, 160, '?'));
}

/**
 * Cria um novo contexto de controle de desduplicação para geração em lote (Regra 6)
 */
export function createBatchGenerationContext(): BatchGenerationContext {
  return {
    ascCounts: {},
    usedOpeningIds: new Set<string>(),
    usedQuestionIds: new Set<string>(),
    usedCuidadosCombos: new Set<string>(),
    usedPassosCombos: new Set<string>(),
    usedFocoSignatures: new Set<string>(),
    usedPalavrasByAsc: {}
  };
}

/**
 * Seleciona 3 itens únicos de um pool com variação deliberada para evitar clones (Regra 6)
 */
function pickThreeDistinctLines(
  pool: string[],
  seed: number,
  usedCombos?: Set<string>
): string {
  const n = pool.length;
  if (n <= 3) return pool.slice(0, 3).join('\n');

  for (let attempt = 0; attempt < n * 3; attempt++) {
    const i1 = (seed + attempt) % n;
    const i2 = (i1 + 2 + (attempt % Math.max(1, n - 3))) % n;
    let i3 = (i2 + 3 + Math.floor(attempt / 2)) % n;
    while (i3 === i1 || i3 === i2) {
      i3 = (i3 + 1) % n;
    }
    const key = [i1, i2, i3].sort((a, b) => a - b).join('-');
    if (!usedCombos || !usedCombos.has(key)) {
      usedCombos?.add(key);
      return [pool[i1], pool[i2], pool[i3]].join('\n');
    }
  }

  const a = seed % n;
  const b = (seed + 1) % n;
  const c = (seed + 2) % n;
  return [pool[a], pool[b], pool[c]].join('\n');
}

/**
 * Monta 12 aberturas concisas, anti-determinísticas e gramaticalmente naturais (sem clones)
 */
function buildOpeningVariations(
  apelido: string,
  casa: number,
  houseTheme: string,
  biancaTheme: string,
  tipo: BussolaType
): string[] {
  if (tipo === 'amorosa') {
    return [
      `${apelido}, o céu do mês abre espaço para ${houseTheme} na Casa ${casa}.`,
      `${apelido}, este ciclo favorece ${houseTheme} na sua Casa ${casa} com mais verdade.`,
      `${apelido}, os movimentos do mês convidam você a cuidar de ${houseTheme} (Casa ${casa}).`,
      `${apelido}, a leitura mensal traz fôlego para ${biancaTheme} e ${houseTheme} (Casa ${casa}).`,
      `${apelido}, sua Casa ${casa} ganha destaque agora e pede atenção com ${houseTheme}.`,
      `${apelido}, com o foco na Casa ${casa}, o período tende a favorecer ${houseTheme}.`,
      `${apelido}, o mês cria terreno fértil para alinhar ${houseTheme} na sua Casa ${casa}.`,
      `${apelido}, este período sugere conversas mais serenas sobre ${houseTheme} (Casa ${casa}).`,
      `${apelido}, sua Casa ${casa} se ilumina neste mês e convida a nutrir ${houseTheme}.`,
      `${apelido}, o céu atual favorece escolhas afetivas mais claras em ${houseTheme} (Casa ${casa}).`,
      `${apelido}, a energia da Casa ${casa} pede escuta gentil em torno de ${houseTheme}.`,
      `${apelido}, este ciclo abre caminho para cultivar ${houseTheme} (Casa ${casa}) com leveza.`
    ];
  }

  if (tipo === 'profissional') {
    return [
      `${apelido}, o céu do mês favorece organização voltada a ${houseTheme} na Casa ${casa}.`,
      `${apelido}, este ciclo abre espaço para amadurecer ${houseTheme} (Casa ${casa}).`,
      `${apelido}, a leitura mensal pede foco prático em ${houseTheme} e ${biancaTheme} (Casa ${casa}).`,
      `${apelido}, sua Casa ${casa} ganha fôlego agora e convida a estruturar ${houseTheme}.`,
      `${apelido}, os trânsitos tendem a iluminar ${houseTheme} na sua Casa ${casa} com calma.`,
      `${apelido}, com a energia na Casa ${casa}, o mês sugere priorizar ${houseTheme}.`,
      `${apelido}, este ciclo cria terreno fértil para fortalecer ${houseTheme} (Casa ${casa}).`,
      `${apelido}, o período convida a conduzir ${houseTheme} (Casa ${casa}) com constância.`,
      `${apelido}, sua Casa ${casa} entra em evidência e favorece clareza em ${houseTheme}.`,
      `${apelido}, o céu atual pede atenção aos detalhes práticos de ${houseTheme} (Casa ${casa}).`,
      `${apelido}, a movimentação na Casa ${casa} abre margem para revisar ${houseTheme}.`,
      `${apelido}, este mês favorece passos consistentes voltados a ${houseTheme} (Casa ${casa}).`
    ];
  }

  // pessoal
  return [
    `${apelido}, o céu do mês abre espaço para cuidar de ${houseTheme} na Casa ${casa}.`,
    `${apelido}, este ciclo ganha fôlego na Casa ${casa} e convida a olhar ${houseTheme}.`,
    `${apelido}, a leitura mensal pede atenção gentil com ${houseTheme} e ${biancaTheme} (Casa ${casa}).`,
    `${apelido}, os movimentos celestes tendem a iluminar ${houseTheme} na sua Casa ${casa}.`,
    `${apelido}, sua Casa ${casa} ganha destaque agora e favorece ajustes em ${houseTheme}.`,
    `${apelido}, com o foco na Casa ${casa}, o mês sugere simplificar ${houseTheme}.`,
    `${apelido}, este período cria terreno fértil para reorganizar ${houseTheme} (Casa ${casa}).`,
    `${apelido}, o céu convida a conduzir ${houseTheme} (Casa ${casa}) sem pressa excessiva.`,
    `${apelido}, sua Casa ${casa} se destaca neste mês e pede presença em ${houseTheme}.`,
    `${apelido}, a energia do período favorece escolhas mais leves em ${houseTheme} (Casa ${casa}).`,
    `${apelido}, o mês traz convite claro para equilibrar ${houseTheme} na sua Casa ${casa}.`,
    `${apelido}, este ciclo abre margem para renovar ${houseTheme} (Casa ${casa}) com serenidade.`
  ];
}

/**
 * Motor Gerador Calibrado no Estilo Editorial da Bianca Tófoli (7 Diretrizes Oficiais)
 */
export function generateBussolaContentForClient(
  contact: CRMContactDetail,
  transit: AstrologicalTransitMonth,
  tipo: BussolaType = 'pessoal',
  batchCtx?: BatchGenerationContext
): BussolaItem {
  const nomeCompleto =
    contact.fullName || `${contact.nome || ''} ${contact.sobrenome || ''}`.trim() || 'Consulente';
  const apelido =
    (contact.apelido || '').trim() ||
    (contact.nome || '').trim() ||
    nomeCompleto.split(' ')[0] ||
    'Você';

  // Regra 4: Leitura obrigatória da coluna de gênero (nunca chutar)
  const genderMode = resolveGenderMode(contact.genero);
  const generoCalibrado = formatGenderLabel(genderMode);

  // Regra 3: Leitura / cálculo da idade e faixa etária
  const idadeCalibrada = resolveContactAge(contact);
  const faixaEtaria = resolveAgeBracket(idadeCalibrada);

  // Tríade obrigatória (Sol + Lua + Ascendente)
  const sol = normalizeSign(contact.sol, 'Touro');
  const lua = normalizeSign(contact.lua, 'Escorpião');
  const asc = normalizeSign(contact.ascendente, 'Virgem');

  // Diretrizes específicas para Bússola Amorosa, Profissional e Reconexão (NÃO usam o briefing mensal da Bússola Pessoal!)
  if (tipo === 'amorosa' || tipo === 'profissional' || tipo === 'reconexao') {
    const briefing: BussolaBriefingSubmission | undefined = contact.bussolaBriefings?.[tipo];
    const summary = buildAstroBriefingSummaryForContact(contact, tipo);
    const id = `bussola_${tipo}_${contact.id || Date.now()}_${transit.competencia.replace('/', '_')}`;

    if (tipo === 'amorosa') {
      const q1 = resolveAnswerLabels('amorosa', 'q1', briefing?.answers?.q1) || 'a sua forma de amar';
      const q2 = resolveAnswerLabels('amorosa', 'q2', briefing?.answers?.q2) || 'o seu momento afetivo atual';
      const q3 = resolveAnswerLabels('amorosa', 'q3', briefing?.answers?.q3) || 'atenção de verdade e cuidado';
      const q4 = resolveAnswerLabels('amorosa', 'q4', briefing?.answers?.q4) || 'falta de conversa clara';
      const q5 = resolveAnswerLabels('amorosa', 'q5', briefing?.answers?.q5);
      const c6Dim =
        summary.c6Affection && summary.c6Affection.status !== 'nao_identificavel'
          ? summary.c6Affection.dimensoes.join(' e ')
          : 'expressão afetiva genuína';
      const modoLabel = summary.amorosaModo === 'parcial' ? 'Modo Parcial (5 páginas)' : 'Modo Completo (6 páginas)';

      const focoAmor = `${apelido}, sua Bússola Amorosa (${modoLabel}) cruza Vênus em ${contact.venus || sol}, Lua em ${lua} e seu foco em ${q1.toLowerCase()}. No momento que você vive (${q2.toLowerCase()}), sua leitura destaca ${c6Dim.toLowerCase()} e convida a alinhar o jeito que você oferece carinho com o que precisa receber (${q3.toLowerCase()}).`;
      const cuidadosAmor = [
        `Observar cedo o desgaste ligado a ${q4.toLowerCase()} antes de acumular peso`,
        q5 ? `Perceber com lucidez o padrão: ${q5.toLowerCase()}` : 'Evitar supor expectativas sem conversar com clareza',
        'Equilibrar entrega afetiva e autonomia pessoal sem se anular no vínculo'
      ].join('\n');
      const passosAmor = [
        `Nomear em conversa calma o que faz você se sentir valorizada com ${q3.toLowerCase()}`,
        `Estabelecer limite claro sempre que notar sinais de ${q4.toLowerCase()}`,
        'Praticar um gesto concreto de autocuidado emocional nesta semana'
      ].join('\n');

      return {
        id,
        tipo,
        competencia: transit.competencia,
        clienteId: contact.id,
        nomeCliente: nomeCompleto,
        apelidoCliente: apelido,
        whatsapp: contact.whatsapp || contact.telefone || '',
        email: contact.email || '',
        sol,
        lua,
        ascendente: asc,
        casaAtivada: 7,
        generoCalibrado,
        idadeCalibrada,
        faixaEtaria,
        focoMensal: focoAmor,
        focoPrimeiraQuinzena: focoAmor,
        focoSegundaQuinzena: focoAmor,
        cuidados: cuidadosAmor,
        diasAstrais: `Pilares: Vênus em ${contact.venus || sol}, Lua em ${lua} e Casa 7 (${modoLabel}).`,
        diasAtencao: `Ponto central do quiz: ${q4}.`,
        direcionamentoPratico: passosAmor,
        perguntaDiario: `O que mudaria na sua vida afetiva hoje se você pedisse com clareza o mesmo cuidado que costuma oferecer?`,
        palavraOrdem: 'Reciprocidade',
        gerarStatus: 'gerado',
        gerarFlag: 'S',
        ...(briefing ? { briefingSnapshot: briefing } : {})
      };
    }

    if (tipo === 'profissional') {
      const q1 = String(briefing?.answers?.q1 || 'clarear o próximo passo da carreira');
      const q5 = resolveAnswerLabels('profissional', 'q5', briefing?.answers?.q5) || 'momento de ajuste profissional';
      const q7 = resolveAnswerLabels('profissional', 'q7', briefing?.answers?.q7) || 'autonomia e clareza de metas';
      const q8 = resolveAnswerLabels('profissional', 'q8', briefing?.answers?.q8) || 'sobrecarga e falta de clareza';
      const b8 = summary.b8Plan;

      const focoProf = `${apelido}, seu Dossiê da Bússola Profissional (11 páginas + Onepage) cruza Ascendente em ${asc}, Sol em ${sol}, Meio do Céu em ${contact.meioDoCeu || sol} e sua fase atual (${q5.toLowerCase()}). O plano de 5 passos foi calibrado para ${b8?.horasSemanaLabel || 'sua rotina real'} com foco em responder à sua questão: ${q1.slice(0, 120)}.`;
      const cuidadosProf = [
        `Proteger a rotina contra os principais drenos: ${q8.toLowerCase()}`,
        'Evitar decisões bruscas sem testar o próximo passo em pequena escala',
        'Respeitar o ritmo sustentável do corpo e das suas expectativas financeiras'
      ].join('\n');
      const passosProf = [
        `Estruturar ambiente de trabalho alinhado a ${q7.toLowerCase()}`,
        'Mapear talentos naturais e documentar resultados concretos para posicionamento',
        `Executar o ${b8?.tituloPlano || 'Plano Estratégico em 5 Passos'} em blocos semanais`
      ].join('\n');

      return {
        id,
        tipo,
        competencia: transit.competencia,
        clienteId: contact.id,
        nomeCliente: nomeCompleto,
        apelidoCliente: apelido,
        whatsapp: contact.whatsapp || contact.telefone || '',
        email: contact.email || '',
        sol,
        lua,
        ascendente: asc,
        casaAtivada: 10,
        generoCalibrado,
        idadeCalibrada,
        faixaEtaria,
        focoMensal: focoProf,
        focoPrimeiraQuinzena: focoProf,
        focoSegundaQuinzena: focoProf,
        cuidados: cuidadosProf,
        diasAstrais: `Dossiê 11 págs · ${b8?.duracaoTotal || '4 meses'} (${b8?.horasSemanaLabel || '2h a 5h/sem'}).`,
        diasAtencao: `Drenos mapeados: ${q8}.`,
        direcionamentoPratico: passosProf,
        perguntaDiario: `Qual é o menor experimento prático que você pode fazer nesta semana para avançar na sua decisão profissional?`,
        palavraOrdem: 'Direção',
        gerarStatus: 'gerado',
        gerarFlag: 'S',
        ...(briefing ? { briefingSnapshot: briefing } : {})
      };
    }

    // Bússola de Reconexão (Voltar para Si — 10 páginas)
    const r1 = resolveAnswerLabels('reconexao', 'r1', briefing?.answers?.r1) || 'carregar sobrecarga em silêncio';
    const r2 = String(briefing?.answers?.r2 || 'clareza emocional, descanso e limites na rotina');
    const r3 = String(briefing?.answers?.r3 || 'como voltar para o meu eixo com gentileza');

    const focoRec = `${apelido}, sua Bússola de Reconexão (Voltar para Si, 10 páginas) traduz Lua em ${lua}, Sol em ${sol} e Ascendente em ${asc} em um GPS prático de cuidado. Olhando para o que você deseja recuperar agora (${r2.slice(0, 120)}), o guia organiza 4 eixos personalizados, Plano em 3 Momentos e Plano suave de 7 Dias.`;
    const cuidadosRec = [
      `Perceber cedo quando entra no padrão de ${r1.toLowerCase()}`,
      'Não tentar resolver toda a rotina de uma só vez sob pressão',
      'Proteger pausas reais longe de telas para acalmar o sistema nervoso'
    ].join('\n');
    const passosRec = [
      'Momento 1 (Acolher): reservar dez minutos diários de pausa consciente sem telas',
      'Momento 2 (Reorganizar): escolher apenas três prioridades reais por manhã',
      'Momento 3 (Retomar): seguir o Plano de 7 Dias e usar o Roteiro de Resgate'
    ].join('\n');

    return {
      id,
      tipo,
      competencia: transit.competencia,
      clienteId: contact.id,
      nomeCliente: nomeCompleto,
      apelidoCliente: apelido,
      whatsapp: contact.whatsapp || contact.telefone || '',
      email: contact.email || '',
      sol,
      lua,
      ascendente: asc,
      casaAtivada: 6,
      generoCalibrado,
      idadeCalibrada,
      faixaEtaria,
      focoMensal: focoRec,
      focoPrimeiraQuinzena: focoRec,
      focoSegundaQuinzena: focoRec,
      cuidados: cuidadosRec,
      diasAstrais: `Guia 10 págs · Lua em ${lua}, Casa 6 e Casa 12 + Plano de 7 Dias.`,
      diasAtencao: `Sinal de alerta mapeado: ${r1}.`,
      direcionamentoPratico: passosRec,
      perguntaDiario: `Qual é o menor gesto possível de cuidado comigo hoje para responder com calma à questão: ${r3.slice(0, 90)}?`,
      palavraOrdem: 'Acolhimento',
      gerarStatus: 'gerado',
      gerarFlag: 'S',
      ...(briefing ? { briefingSnapshot: briefing } : {})
    };
  }

  const transitSourceText = `${transit.interpretacaoMes || ''} ${transit.aspectosRaw || ''}`.trim() ||
    `${transit.primeiraQuinzena || ''} ${transit.segundaQuinzena || ''}`.trim();
  const primaryTransitSign = extractPrimarySignFromTransit(transitSourceText);
  const casaAtivada = calculateBussolaHouse(asc, primaryTransitSign);
  const houseInfo = HOUSE_THEMES[casaAtivada] || HOUSE_THEMES[1];
  const activeTipo = tipo as BussolaType;
  const houseTheme =
    activeTipo === 'reconexao'
      ? houseInfo.pessoal
      : houseInfo[activeTipo as 'pessoal' | 'amorosa' | 'profissional'];
  const biancaTheme = extractBiancaTheme(transit);
  const dates = extractDatesFromTransit(transit);

  // Controle de desduplicação em lote para perfis com mesmo Ascendente (Regra 6)
  const ascKey = `${tipo}_${asc}_C${casaAtivada}`;
  const ascOccurrence = batchCtx ? batchCtx.ascCounts[ascKey] || 0 : 0;
  if (batchCtx) {
    batchCtx.ascCounts[ascKey] = ascOccurrence + 1;
  }

  const personalSeed =
    stableHash(
      `${nomeCompleto}|${sol}|${lua}|${asc}|${transit.competencia}|${tipo}|${ascOccurrence}|${transitSourceText.slice(0, 140)}`
    ) +
    ascOccurrence * 13;

  // 1. Abertura variada sem clones
  const openings = buildOpeningVariations(apelido, casaAtivada, houseTheme, biancaTheme, tipo);
  let openingIdx = personalSeed % openings.length;
  if (batchCtx) {
    for (let i = 0; i < openings.length; i++) {
      const idx = (personalSeed + i) % openings.length;
      const opKey = `${ascKey}_op_${idx}`;
      if (!batchCtx.usedOpeningIds.has(opKey)) {
        batchCtx.usedOpeningIds.add(opKey);
        openingIdx = idx;
        break;
      }
    }
  }

  // 2. Cruzamento obrigatório de Sol + Lua (conciso para sempre preservar Ascendente dentro de 360–400 chars)
  const solNuance = SUN_NUANCE[sol];
  const luaNuance = MOON_NUANCE[lua];
  const ascNuance = ASC_NUANCE[asc];

  const triadSentences = [
    `Seu Sol em ${sol} traz ${solNuance}, enquanto a Lua em ${lua} pede ${luaNuance}.`,
    `Com Sol em ${sol} e Lua em ${lua}, vale equilibrar ${solNuance} e ${luaNuance}.`,
    `A soma do Sol em ${sol} com a Lua em ${lua} favorece unir ${solNuance} com ${luaNuance}.`,
    `Enquanto seu Sol em ${sol} ativa ${solNuance}, a Lua em ${lua} busca ${luaNuance}.`,
    `Unir ${solNuance} do Sol em ${sol} com ${luaNuance} da Lua em ${lua} traz direção.`
  ];

  // 3. Sentença do Ascendente + Calibragem por Idade/Fase (SEMPRE nomeia "Ascendente em ${asc}")
  const ageGuidanceByBracket: Record<AgeBracket, string[]> = {
    '20-30': [
      `Pelo Ascendente em ${asc}, o período favorece experimentação e construção de base com ${ascNuance}.`,
      `No seu Ascendente em ${asc}, vale aprender na prática usando ${ascNuance} sem pressa externa.`,
      `Com Ascendente em ${asc}, este ciclo convida a testar caminhos e firmar sua base com ${ascNuance}.`
    ],
    '31-59': [
      `Pelo Ascendente em ${asc}, o céu sugere filtrar prioridades com ${ascNuance} para sustentar sua rotina.`,
      `No seu Ascendente em ${asc}, agir com ${ascNuance} ajuda a equilibrar demandas sem perder o descanso.`,
      `Com Ascendente em ${asc}, vale aplicar ${ascNuance} para proteger foco e clareza no dia a dia.`
    ],
    '60+': [
      `Pelo Ascendente em ${asc}, o ciclo favorece autonomia, vitalidade e projetos pessoais com ${ascNuance}.`,
      `No seu Ascendente em ${asc}, vale priorizar bem-estar, legado e vínculos com ${ascNuance}.`,
      `Com Ascendente em ${asc}, o mês convida a honrar seu tempo, vitalidade e escolhas com ${ascNuance}.`
    ],
    ausente: [
      `Pelo Ascendente em ${asc}, o momento convida a cuidar da rotina e comunicação com ${ascNuance}.`,
      `No seu Ascendente em ${asc}, agir com ${ascNuance} favorece organização simples e autocuidado diário.`,
      `Com Ascendente em ${asc}, vale respeitar limites claros na rotina usando ${ascNuance}.`
    ]
  };
  const ageOptions = ageGuidanceByBracket[faixaEtaria];

  const tailPool = [
    'Caminhe no seu ritmo, escolhendo clareza em vez de pressa.',
    'Respeitar limites simples abre espaço para mais fluidez agora.',
    'Pequenos acordos claros tendem a trazer serenidade aos dias.',
    'Honrar o que importa devolve fôlego e direção prática ao mês.',
    'Permita que a constância suave guie suas próximas escolhas.',
    'Escutar o próprio tempo favorece passos mais firmes e leves.',
    'Trocar a pressa por atenção real sustenta um ciclo mais calmo.',
    'Priorizar o essencial libera espaço mental para respirar melhor.'
  ];

  // Escolhe combinação única de (abertura, tríade, ascendente/idade, cauda) para ZERO clones no lote
  let focoMensal = '';
  for (let attempt = 0; attempt < 24; attempt++) {
    const op = openings[(openingIdx + attempt) % openings.length];
    const tr = triadSentences[(personalSeed + ascOccurrence + attempt) % triadSentences.length];
    const ag = ageOptions[(personalSeed + ascOccurrence + Math.floor(attempt / 2)) % ageOptions.length];
    const rotatedTails = [
      ...tailPool.slice((personalSeed + attempt) % tailPool.length),
      ...tailPool.slice(0, (personalSeed + attempt) % tailPool.length)
    ];

    const candidate = fitFocoMensalToRange(
      [op, tr, ag],
      rotatedTails,
      BUSSOLA_LIMITS.focoMensal.min,
      BUSSOLA_LIMITS.focoMensal.max
    );

    const sig = candidate.replace(apelido, '__NAME__');
    if (!batchCtx || !batchCtx.usedFocoSignatures.has(sig) || attempt === 23) {
      batchCtx?.usedFocoSignatures.add(sig);
      focoMensal = candidate;
      break;
    }
  }

  // 4. Cuidados (exatamente 3 linhas de 60–70 chars, sem bullets/hífens, sem clones)
  const cuidadosPool = getCuidadosPool(tipo, faixaEtaria, genderMode);
  const cuidados = pickThreeDistinctLines(cuidadosPool, personalSeed + 3, batchCtx?.usedCuidadosCombos);

  // 5. Direcionamento Prático (exatamente 3 linhas de 60–70 chars, sem bullets/hífens, sem clones)
  const passosPool = getPassosPool(tipo, faixaEtaria);
  const direcionamentoPratico = pickThreeDistinctLines(passosPool, personalSeed + 11, batchCtx?.usedPassosCombos);

  // 6. Dias Astrais & Dias de Atenção (50–80 chars, datas reais do mês, anti-determinístico)
  const astralTemplates =
    activeTipo === 'amorosa'
      ? [
          `${dates.favorable}: Favorece trocas afetivas leves e escuta. Puxe conversa boa.`,
          `${dates.favorable}: Abre espaço para combinados claros nos vínculos. Aproxime-se.`,
          `${dates.favorable}: Ganha fôlego a sintonia com pessoas queridas. Celebre junto.`
        ]
      : activeTipo === 'profissional'
      ? [
          `${dates.favorable}: Favorece foco em metas e organização. Avance em um projeto.`,
          `${dates.favorable}: Abre espaço para conversas produtivas e clareza. Alinhe etapas.`,
          `${dates.favorable}: Ganha fôlego a entrega prática e reconhecimento. Mostre valor.`
        ]
      : [
          `${dates.favorable}: Favorece acordos serenos e clareza mental. Resolva pendências.`,
          `${dates.favorable}: Abre espaço para reorganizar a rotina com leveza. Cuide de si.`,
          `${dates.favorable}: Ganha fôlego sua disposição física e foco. Priorize o essencial.`
        ];

  const cautionTemplates =
    activeTipo === 'amorosa'
      ? [
          `${dates.caution}: Pede atenção com ruídos nas trocas afetivas. Respire antes.`,
          `${dates.caution}: Sugere cautela com cobranças apressadas. Prefira a calma.`,
          `${dates.caution}: Convida ao recolhimento se o clima pesar. Escute primeiro.`
        ]
      : activeTipo === 'profissional'
      ? [
          `${dates.caution}: Pede atenção com excesso de demandas na agenda. Faça pausas.`,
          `${dates.caution}: Sugere cautela ao fechar prazos apertados. Revise com calma.`,
          `${dates.caution}: Convida a segurar a pressa em decisões práticas. Reavalie.`
        ]
      : [
          `${dates.caution}: Pede atenção com mente acelerada e cansaço. Reduza o ritmo.`,
          `${dates.caution}: Sugere cautela em conversas sensíveis. Evite reagir no calor.`,
          `${dates.caution}: Convida ao silêncio e descanso físico. Proteja sua energia.`
        ];

  const diasAstrais = fitShortTextToRange(
    astralTemplates[(personalSeed + ascOccurrence) % astralTemplates.length],
    BUSSOLA_LIMITS.diasAstrais.min,
    BUSSOLA_LIMITS.diasAstrais.max,
    '.'
  );

  const diasAtencao = fitShortTextToRange(
    cautionTemplates[(personalSeed + ascOccurrence) % cautionTemplates.length],
    BUSSOLA_LIMITS.diasAtencao.min,
    BUSSOLA_LIMITS.diasAtencao.max,
    '.'
  );

  // 7. Pergunta para o Diário (120–160 chars, variada para evitar clones)
  const perguntasPool = getPerguntasPool(tipo, faixaEtaria, genderMode);
  let perguntaDiario = perguntasPool[(personalSeed + ascOccurrence) % perguntasPool.length];
  if (batchCtx) {
    for (let i = 0; i < perguntasPool.length; i++) {
      const idx = (personalSeed + ascOccurrence + i) % perguntasPool.length;
      const qKey = `${ascKey}_q_${idx}`;
      if (!batchCtx.usedQuestionIds.has(qKey)) {
        batchCtx.usedQuestionIds.add(qKey);
        perguntaDiario = perguntasPool[idx];
        break;
      }
    }
  }

  // 8. Palavra de Ordem (1 palavra única, variada entre perfis do mesmo Ascendente)
  let palavraOrdem = PALAVRAS_DE_ORDEM[(personalSeed + ascOccurrence) % PALAVRAS_DE_ORDEM.length];
  if (batchCtx) {
    if (!batchCtx.usedPalavrasByAsc[ascKey]) {
      batchCtx.usedPalavrasByAsc[ascKey] = new Set<string>();
    }
    for (let i = 0; i < PALAVRAS_DE_ORDEM.length; i++) {
      const candidate = PALAVRAS_DE_ORDEM[(personalSeed + ascOccurrence + i) % PALAVRAS_DE_ORDEM.length];
      if (!batchCtx.usedPalavrasByAsc[ascKey].has(candidate)) {
        batchCtx.usedPalavrasByAsc[ascKey].add(candidate);
        palavraOrdem = candidate;
        break;
      }
    }
  }

  const id = `bussola_${tipo}_${contact.id || Date.now()}_${transit.competencia.replace('/', '_')}`;

  return {
    id,
    tipo,
    competencia: transit.competencia,
    clienteId: contact.id,
    nomeCliente: nomeCompleto,
    apelidoCliente: apelido,
    whatsapp: contact.whatsapp || contact.telefone || '',
    email: contact.email || '',
    sol,
    lua,
    ascendente: asc,
    casaAtivada,
    generoCalibrado,
    idadeCalibrada,
    faixaEtaria,
    focoMensal,
    focoPrimeiraQuinzena: focoMensal,
    focoSegundaQuinzena: focoMensal,
    cuidados,
    diasAstrais,
    diasAtencao,
    direcionamentoPratico,
    perguntaDiario,
    palavraOrdem,
    gerarStatus: 'gerado',
    gerarFlag: 'S',
    ...(contact.bussolaBriefings?.[tipo] ? { briefingSnapshot: contact.bussolaBriefings[tipo] } : {})
  };
}

/**
 * Gera um lote completo com desduplicação ativa para perfis parecidos (Regra 6)
 */
export function generateBussolaBatch(
  contacts: CRMContactDetail[],
  transit: AstrologicalTransitMonth,
  tipo: BussolaType = 'pessoal'
): BussolaItem[] {
  const ctx = createBatchGenerationContext();
  return contacts.map((contact) => generateBussolaContentForClient(contact, transit, tipo, ctx));
}

/**
 * =========================================================================
 * AUDITORIA E VALIDADOR AUTOMÁTICO DAS 7 DIRETRIZES
 * =========================================================================
 */
const FORBIDDEN_RELATIONSHIP_REGEX =
  /\b(seu parceiro|sua parceira|no parceiro|na parceira|casamento|marido|esposa|namorado|namorada|noite romântica|jantar romântico|quem divide o teto|quem divide a vida)\b/i;

const FORBIDDEN_CORPORATE_REGEX =
  /\b(seu chefe|sua chefe|escritório|peça aumento|pedir aumento|clt|responsabilidades executivas|sobrecarga na equipe|reunião chave|corporativo|ambiente de trabalho)\b/i;

const FORBIDDEN_DETERMINISM_REGEX =
  /\b(você vai|vai acontecer|vai ganhar|vai conseguir|vai trazer|acordos saem|portas profissionais abertas|certamente|com certeza|sem dúvida vai)\b/i;

const FEMININE_PERSON_ADJECTIVES =
  /\b(fique atenta|se sentir sobrecarregada|se sentir escutada|se sinta respeitada|ser escolhida|esteja cansada|sozinha|minha querida|pressionada|valorizada)\b/i;

const MASCULINE_PERSON_ADJECTIVES =
  /\b(fique atento|se sentir sobrecarregado|se sentir escutado|se sinta respeitado|ser escolhido|esteja cansado|sozinho|pressionado|valorizado)\b/i;

const LIST_PREFIX_REGEX = /^\s*(?:[-–—•*·]+|\d+[\.\)\-])\s*/;

export function validateBussolaItem(
  item: BussolaItem,
  contact?: CRMContactDetail
): BussolaValidationResult {
  const fullText = [
    item.focoMensal,
    item.cuidados,
    item.diasAstrais,
    item.diasAtencao,
    item.direcionamentoPratico,
    item.perguntaDiario
  ]
    .filter(Boolean)
    .join('\n');

  const checks: BussolaValidationCheck[] = [];

  // Regra 1: Relacionamentos e Parcerias
  const r1Match = fullText.match(FORBIDDEN_RELATIONSHIP_REGEX);
  checks.push({
    ruleId: 1,
    ruleName: 'Relacionamentos Abertos (Casa 7)',
    passed: !r1Match,
    message: r1Match
      ? `Termo presumindo estado civil encontrado: "${r1Match[0]}". Use vínculos próximos ou parcerias.`
      : 'Vocabulário inclusivo para vínculos e parcerias.'
  });

  // Regra 2: Carreira, Trabalho e Propósito
  const r2Match = fullText.match(FORBIDDEN_CORPORATE_REGEX);
  checks.push({
    ruleId: 2,
    ruleName: 'Propósito e Rotina Sem CLT (Casas 6/10)',
    passed: !r2Match,
    message: r2Match
      ? `Jargão corporativo encontrado: "${r2Match[0]}". Use projetos, metas ou rotina.`
      : 'Sem presunções corporativas ou CLT.'
  });

  // Regra 3: Idade e Fase de Vida
  const resolvedAge = contact ? resolveContactAge(contact) : item.idadeCalibrada;
  const ageBracket = resolveAgeBracket(resolvedAge);
  const badAgeRef =
    (ageBracket === '60+' && /\b(balada|paquera|ascensão corporativa|primeiro emprego)\b/i.test(fullText)) ||
    (ageBracket === 'ausente' && /\b(aposentad|meia-idade|juventude|terceira idade)\b/i.test(fullText));
  checks.push({
    ruleId: 3,
    ruleName: 'Calibragem por Idade / Fase',
    passed: !badAgeRef,
    message: badAgeRef
      ? 'Referência etária incompatível com a faixa cadastrada.'
      : resolvedAge
      ? `Calibrado para ${resolvedAge} anos (faixa ${ageBracket}).`
      : 'Idade ausente: ancorado em hábitos universais.'
  });

  // Regra 4: Gênero e Flexão Gramatical
  const genderMode = contact
    ? resolveGenderMode(contact.genero)
    : resolveGenderMode(item.generoCalibrado === 'Neutro' ? '' : item.generoCalibrado);

  let genderError = '';
  if (genderMode === 'masculino') {
    const m = fullText.match(FEMININE_PERSON_ADJECTIVES);
    if (m) genderError = `Flexão feminina ("${m[0]}") em cadastro Masculino.`;
  } else if (genderMode === 'feminino') {
    const m = fullText.match(MASCULINE_PERSON_ADJECTIVES);
    if (m) genderError = `Flexão masculina ("${m[0]}") em cadastro Feminino.`;
  } else {
    const mf = fullText.match(FEMININE_PERSON_ADJECTIVES);
    const mm = fullText.match(MASCULINE_PERSON_ADJECTIVES);
    if (mf || mm) {
      genderError = `Flexão de gênero ("${(mf || mm)![0]}") em cadastro sem gênero. Use 2ª pessoa neutra.`;
    }
  }
  checks.push({
    ruleId: 4,
    ruleName: 'Gênero e Flexão Gramatical',
    passed: !genderError,
    message: genderError || `Concordância validada (${formatGenderLabel(genderMode)}).`
  });

  // Regra 5: Anti-Determinismo
  const r5Match = fullText.match(FORBIDDEN_DETERMINISM_REGEX);
  checks.push({
    ruleId: 5,
    ruleName: 'Anti-Determinismo (Livre-Arbítrio)',
    passed: !r5Match,
    message: r5Match
      ? `Expressão determinista detectada: "${r5Match[0]}". Troque por convite à ação ou tendência.`
      : 'Linguagem de cenário, tendência e livre-arbítrio.'
  });

  // Regra 6: Tríade Completa na Narrativa
  const hasSol = item.sol ? item.focoMensal.toLowerCase().includes(item.sol.toLowerCase()) : false;
  const hasLua = item.lua ? item.focoMensal.toLowerCase().includes(item.lua.toLowerCase()) : false;
  const hasAsc = item.ascendente
    ? item.focoMensal.toLowerCase().includes(item.ascendente.toLowerCase())
    : false;
  const r6Passed = hasSol && hasLua && hasAsc;
  checks.push({
    ruleId: 6,
    ruleName: 'Tríade Completa e Desduplicação',
    passed: r6Passed,
    message: r6Passed
      ? `Sol (${item.sol}), Lua (${item.lua}) e Ascendente (${item.ascendente}) cruzados no texto.`
      : 'Foco Mensal deve cruzar explicitamente Sol, Lua e Ascendente.'
  });

  // Regra 7: Travas de Caracteres e Estrutura Visual
  const r7Issues: string[] = [];
  const focoLen = (item.focoMensal || '').trim().length;
  if (focoLen < BUSSOLA_LIMITS.focoMensal.min || focoLen > BUSSOLA_LIMITS.focoMensal.max) {
    r7Issues.push(`Foco Mensal com ${focoLen} chars (meta: 360–400)`);
  }

  const cuidadosLines = (item.cuidados || '').split('\n').filter((l) => l.trim().length > 0);
  if (cuidadosLines.length !== 3) {
    r7Issues.push(`Cuidados tem ${cuidadosLines.length} linha(s) (meta: exatamente 3)`);
  }
  cuidadosLines.forEach((line, i) => {
    if (LIST_PREFIX_REGEX.test(line)) {
      r7Issues.push(`Cuidados L${i + 1} contém bullet/hífen/número`);
    }
    const len = line.trim().length;
    if (len < 60 || len > 70) {
      r7Issues.push(`Cuidados L${i + 1} com ${len} chars (meta: 60–70)`);
    }
  });

  const dirLines = (item.direcionamentoPratico || '').split('\n').filter((l) => l.trim().length > 0);
  if (dirLines.length !== 3) {
    r7Issues.push(`Direcionamento tem ${dirLines.length} linha(s) (meta: exatamente 3)`);
  }
  dirLines.forEach((line, i) => {
    if (LIST_PREFIX_REGEX.test(line)) {
      r7Issues.push(`Direcionamento L${i + 1} contém bullet/hífen/número`);
    }
    const len = line.trim().length;
    if (len < 60 || len > 70) {
      r7Issues.push(`Direcionamento L${i + 1} com ${len} chars (meta: 60–70)`);
    }
  });

  const daLen = (item.diasAstrais || '').trim().length;
  if (daLen < 50 || daLen > 80) {
    r7Issues.push(`Dias Astrais com ${daLen} chars (meta: 50–80)`);
  }

  const dtLen = (item.diasAtencao || '').trim().length;
  if (dtLen < 50 || dtLen > 80) {
    r7Issues.push(`Dias de Atenção com ${dtLen} chars (meta: 50–80)`);
  }

  const pqLen = (item.perguntaDiario || '').trim().length;
  if (pqLen < 120 || pqLen > 160) {
    r7Issues.push(`Pergunta com ${pqLen} chars (meta: 120–160)`);
  }

  const palavras = (item.palavraOrdem || '').trim().split(/\s+/).filter(Boolean);
  if (palavras.length !== 1) {
    r7Issues.push(`Palavra de Ordem deve ter exatamente 1 palavra`);
  }

  checks.push({
    ruleId: 7,
    ruleName: 'Trava de Caracteres e Estrutura Visual',
    passed: r7Issues.length === 0,
    message: r7Issues.length === 0 ? 'Todos os blocos dentro dos limites de layout.' : r7Issues.join(' • ')
  });

  const errors = checks.filter((c) => !c.passed).map((c) => `Regra ${c.ruleId}: ${c.message}`);
  const passedCount = checks.filter((c) => c.passed).length;

  return {
    isValid: errors.length === 0,
    passedCount,
    totalRules: checks.length,
    checks,
    errors
  };
}

/**
 * URL da Logo Oficial Branca/Dourada da Casa 6 (para cabeçalho escuro #282566)
 */
const CASA6_LOGO_PATH = '/assets/brand/logo-quadrado-branco.png';

function resolveCasa6LogoUrl(override?: string): string {
  if (override) return override;
  if (typeof window !== 'undefined' && window.location && window.location.origin) {
    return `${window.location.origin}${CASA6_LOGO_PATH}`;
  }
  return CASA6_LOGO_PATH;
}

/**
 * Converte a logo oficial em Data URL (base64) para embutir direto no PDF sem falhas de carregamento
 */
async function loadCasa6LogoDataUrl(): Promise<string> {
  const url = resolveCasa6LogoUrl();
  try {
    const response = await fetch(url);
    if (!response.ok) return url;
    const blob = await response.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : url);
      reader.onerror = () => resolve(url);
      reader.readAsDataURL(blob);
    });
  } catch {
    return url;
  }
}

/**
 * Renderiza o HTML oficial da Bússola Mobile (largura 440px, altura exata ao conteúdo sem espaço em branco)
 */
export function renderBussolaMobileHTML(item: BussolaItem, logoSrcOverride?: string): string {
  const cuidadosLinhas = (item.cuidados || '').split('\n').filter((l) => l.trim().length > 0);
  const cuidadosHTML = cuidadosLinhas
    .map(
      (linha) =>
        `<p style="margin-bottom: 7px; text-align: justify;">${stripListPrefixes(linha)}</p>`
    )
    .join('');

  const dirLinhas = (item.direcionamentoPratico || '').split('\n').filter((l) => l.trim().length > 0);
  const dirHTML = dirLinhas
    .map(
      (linha) =>
        `<p style="margin-bottom: 7px; text-align: justify;">${stripListPrefixes(linha)}</p>`
    )
    .join('');

  const tipoLabel =
    item.tipo === 'amorosa'
      ? 'Bússola Amorosa'
      : item.tipo === 'profissional'
      ? 'Bússola Profissional'
      : 'Bússola Pessoal';

  const origin =
    typeof window !== 'undefined' && window.location && window.location.origin
      ? window.location.origin
      : '';
  const logoSrc = resolveCasa6LogoUrl(logoSrcOverride);

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
${origin ? `<base href="${origin}/">` : ''}
<title>${item.nomeCliente} — ${tipoLabel} (${item.competencia})</title>
<style id="base-page-style">
  @page {
    size: 440px 1280px;
    margin: 0;
    background-color: #F4EFE6;
  }
  @media print {
    html, body {
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
      background-color: #F4EFE6;
    }
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background-color: #F4EFE6;
    width: 440px;
    max-width: 440px;
  }
  body {
    font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
    color: #282566;
    font-size: 13.5px;
    line-height: 1.45;
    margin: 0 auto;
  }
  .page-wrapper {
    width: 440px;
    background-color: #F4EFE6;
    overflow: hidden;
  }
  .header {
    background-color: #282566;
    color: #FFFFFF;
    padding: 34px 24px 28px 24px;
  }
  .header-table { width: 100%; border-collapse: collapse; }
  .header-text-col { width: 70%; vertical-align: middle; padding-right: 10px; }
  .header-logo-col { width: 30%; vertical-align: middle; text-align: right; }
  .marca-topo {
    color: #F0B55E;
    font-size: 9px;
    letter-spacing: 2px;
    text-transform: uppercase;
    font-weight: bold;
    margin-bottom: 5px;
  }
  .cliente-nome {
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 31px;
    margin: 4px 0 8px 0;
    font-weight: normal;
    color: #FFFFFF;
    line-height: 1.12;
  }
  .subtitulo {
    font-size: 12px;
    color: #E6E3F1;
    font-weight: 500;
  }
  .logo-img {
    height: 62px;
    width: auto;
    max-width: 100%;
    display: inline-block;
    vertical-align: middle;
    object-fit: contain;
  }
  .triade {
    background-color: #E6E3F1;
    color: #282566;
    text-align: left;
    padding: 11px 24px;
    font-size: 10.5px;
    font-weight: bold;
    letter-spacing: 1.3px;
    text-transform: uppercase;
  }
  .content { padding: 20px 24px 18px 24px; }
  .box-branca {
    background-color: #FFFFFF;
    border: 1px solid #D5D8CC;
    border-radius: 8px;
    padding: 14px 16px;
    margin-bottom: 12px;
    box-shadow: 0 1px 3px rgba(0,0,0,0.03);
  }
  .box-title-gold {
    color: #F0B55E;
    font-size: 10.5px;
    font-weight: bold;
    text-transform: uppercase;
    margin-bottom: 6px;
    letter-spacing: 0.6px;
  }
  p { margin: 0 0 8px 0; text-align: justify; }
  .section-title-serif {
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 19px;
    color: #282566;
    margin: 18px 0 10px 0;
  }
  .section-title-green {
    font-size: 10.5px;
    color: #8C987F;
    text-transform: uppercase;
    letter-spacing: 1.2px;
    font-weight: bold;
    margin: 18px 0 9px 0;
  }
  .box-pergunta {
    background-color: #F7E6CD;
    color: #282566;
    font-weight: 600;
    padding: 16px;
    border-radius: 8px;
    margin: 16px 0;
    text-align: justify;
    font-size: 13px;
    line-height: 1.48;
    border-left: 4px solid #F0B55E;
  }
  .box-final {
    background-color: #282566;
    border: 2px solid #F0B55E;
    border-radius: 8px;
    text-align: center;
    padding: 22px 16px;
    margin-top: 12px;
    color: #FFFFFF;
  }
  .palavra-label {
    font-family: Georgia, serif;
    font-size: 17px;
    color: #FFFFFF;
    margin-bottom: 10px;
    line-height: 1.3;
  }
  .palavra-destaque {
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 38px;
    color: #F0B55E;
    font-style: italic;
    letter-spacing: 1px;
    font-weight: bold;
  }
  .footer-marca {
    text-align: center;
    font-size: 9px;
    color: #8C8E82;
    text-transform: uppercase;
    letter-spacing: 1.5px;
    margin-top: 18px;
    margin-bottom: 4px;
  }
</style>
</head>
<body>
  <div id="bussola-page" class="page-wrapper">
    <div class="header">
      <table class="header-table">
        <tr>
          <td class="header-text-col">
            <div class="marca-topo">CASA 6 • PATOTA ASTRAL</div>
            <h1 class="cliente-nome">${item.nomeCliente}</h1>
            <div class="subtitulo">${tipoLabel} • ${item.competencia}</div>
          </td>
          <td class="header-logo-col">
            <img id="casa6-header-logo" src="${logoSrc}" alt="Casa 6" class="logo-img" />
          </td>
        </tr>
      </table>
    </div>

    <div class="triade">
      SOL: ${item.sol.toUpperCase()} &nbsp;&nbsp;|&nbsp;&nbsp; ASC: ${item.ascendente.toUpperCase()} &nbsp;&nbsp;|&nbsp;&nbsp; LUA: ${item.lua.toUpperCase()}
    </div>

    <div class="content">
      <div class="box-branca" style="margin-top: 2px;">
        <div class="box-title-gold">FOCO ASTROLÓGICO DO MÊS</div>
        <p style="margin: 0; line-height: 1.5; text-align: justify;">${item.focoMensal || item.focoPrimeiraQuinzena}</p>
      </div>

      <h2 class="section-title-serif">Cuidados & Pontos de Atenção</h2>
      <div style="margin-bottom: 12px;">
        ${cuidadosHTML}
      </div>

      <div class="box-branca" style="margin-top: 12px;">
        <div class="box-title-gold">DIAS ASTRAIS</div>
        <p style="margin: 0;">${item.diasAstrais}</p>
      </div>

      <div class="box-branca">
        <div class="box-title-gold">DIAS DE ATENÇÃO</div>
        <p style="margin: 0;">${item.diasAtencao}</p>
      </div>

      <div class="section-title-green">DIRECIONAMENTO PRÁTICO</div>
      ${dirHTML}

      <div class="box-pergunta">
        ${item.perguntaDiario}
      </div>

      ${(() => {
        const transit = resolveBiancaTransitForCompetencia(item.competencia);
        const escapeLocal = (s: string) =>
          (s || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
        const extraBlocks: string[] = [];

        if ((item.resumoBianca || '').trim()) {
          const paras = (item.resumoBianca || '')
            .split(/\n+/)
            .map((l) => l.trim())
            .filter(Boolean)
            .map((l) => `<p style="margin:0 0 6px 0;line-height:1.5;text-align:justify;">${escapeLocal(l)}</p>`)
            .join('');
          extraBlocks.push(`<div class="box-branca"><div class="box-title-gold">RESUMO DA BIANCA</div>${paras}</div>`);
        }

        if ((item.checkpointsBianca || '').trim()) {
          const cps = (item.checkpointsBianca || '')
            .split(/\n+/)
            .map((l) => l.replace(/^[-•*]\s*/, '').trim())
            .filter(Boolean)
            .map(
              (l, idx) =>
                `<p style="margin:0 0 6px 0;line-height:1.45;"><strong>Checkpoint ${String(idx + 1).padStart(2, '0')}:</strong> ${escapeLocal(l)}</p>`
            )
            .join('');
          extraBlocks.push(`<div class="box-branca"><div class="box-title-gold">CHECKPOINTS DA BIANCA</div>${cps}</div>`);
        }

        if (transit) {
          const p1 = (transit.primeiraQuinzena || '').trim();
          const p2 = (transit.segundaQuinzena || '').trim();
          const interp = (transit.interpretacaoMes || '').trim();
          const isReal = (txt: string) =>
            txt.length > 0 && !txt.startsWith('Geração baseada na Ficha Técnica oficial');

          if (isReal(p1)) {
            extraBlocks.push(
              `<div class="box-branca"><div class="box-title-gold">ANÁLISE DA BIANCA • 1ª QUINZENA</div><p style="margin:0;line-height:1.5;text-align:justify;">${escapeLocal(p1).replace(/\n+/g, '<br/>')}</p></div>`
            );
          }
          if (isReal(p2)) {
            extraBlocks.push(
              `<div class="box-branca"><div class="box-title-gold">ANÁLISE DA BIANCA • 2ª QUINZENA</div><p style="margin:0;line-height:1.5;text-align:justify;">${escapeLocal(p2).replace(/\n+/g, '<br/>')}</p></div>`
            );
          } else if (!isReal(p1) && isReal(interp)) {
            extraBlocks.push(
              `<div class="box-branca"><div class="box-title-gold">RESUMO DO CÉU DO MÊS (BIANCA)</div><p style="margin:0;line-height:1.5;text-align:justify;">${escapeLocal(interp).replace(/\n+/g, '<br/>')}</p></div>`
            );
          }
        }

        return extraBlocks.join('');
      })()}

      <div class="box-final">
        <div class="palavra-label">A sua principal chave do mês se resume<br>em</div>
        <div class="palavra-destaque">${item.palavraOrdem}</div>
      </div>

      <div class="footer-marca">CASA 6 • DIRECIONAMENTO E PRÁTICA NA ROTINA</div>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Baixa diretamente o arquivo PDF oficial (.pdf) da Bússola com todas as informações,
 * resumo e checkpoints escritos pela Bianca (para todos os 4 tipos de Bússola).
 */
export function downloadBussolaPDF(item: BussolaItem, contact?: CRMContactDetail): void {
  generateBussolaPdfFile(item, contact)
    .then(({ blob, fileName }) => {
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
    })
    .catch((err) => {
      console.error('[BussolaService] Erro ao gerar PDF oficial da Bússola:', err);
    });
}

/**
 * Formata o texto completo da Bússola para envio via WhatsApp
 */
export function formatBussolaWhatsAppMessage(item: BussolaItem): string {
  const tipoLabel = getBussolaTypeLabel(item.tipo);
  return `✨ *${tipoLabel.toUpperCase()} — CASA 6* ✨
*Mês:* ${item.competencia}
*Consulente:* ${item.nomeCliente} (${item.apelidoCliente})
*Tríade:* Sol em ${item.sol} | Ascendente em ${item.ascendente} | Lua em ${item.lua}
${item.casaAtivada ? `*Casa Ativada:* Casa ${item.casaAtivada}` : ''}

━━━━━━━━━━━━━━━━━━━━
✨ *FOCO ASTROLÓGICO DO MÊS:*
${item.focoMensal || item.focoPrimeiraQuinzena}

⚠️ *CUIDADOS & PONTOS DE ATENÇÃO:*
${item.cuidados}

🟢 *DIAS ASTRAIS:*
${item.diasAstrais}

🛑 *DIAS DE ATENÇÃO:*
${item.diasAtencao}

🌿 *DIRECIONAMENTO PRÁTICO:*
${item.direcionamentoPratico}

📖 *PERGUNTA PARA O SEU DIÁRIO:*
"${item.perguntaDiario}"

🔑 *A SUA PALAVRA DE ORDEM:*
*${item.palavraOrdem.toUpperCase()}*
━━━━━━━━━━━━━━━━━━━━
_Com carinho e direção,_
_Bianca Tófoli • Casa 6_`;
}

function resolveBiancaTransitForCompetencia(competencia?: string): AstrologicalTransitMonth | undefined {
  if (!competencia) return undefined;
  const list = getBussolaTransitosList();
  const found = list.find((t) => t.competencia === competencia);
  if (!found) return undefined;
  const hasRealContent = [
    found.primeiraQuinzena || '',
    found.segundaQuinzena || '',
    found.interpretacaoMes || ''
  ].some((txt) => {
    const t = txt.trim();
    return t.length > 0 && !t.startsWith('Geração baseada na Ficha Técnica oficial');
  });
  return hasRealContent ? found : undefined;
}

/**
 * Gera um arquivo PDF real (.pdf) formatado com a identidade visual da Casa 6
 * pronto para anexar e enviar pelo WhatsApp (File + Blob + nome do arquivo).
 */
export async function generateBussolaPdfFile(
  item: BussolaItem,
  contact?: CRMContactDetail,
  transitOverride?: AstrologicalTransitMonth
): Promise<{
  file: File;
  blob: Blob;
  fileName: string;
}> {
  const activeTransit = transitOverride || resolveBiancaTransitForCompetencia(item.competencia);

  if (item.tipo === 'amorosa') {
    return generateAmorosaPdf(item, contact, activeTransit);
  }
  if (item.tipo === 'profissional') {
    return generateProfissionalPdf(item, contact, activeTransit);
  }
  if (item.tipo === 'reconexao') {
    return generateReconexaoPdf(item, contact, activeTransit);
  }

  const { jsPDF } = await import('jspdf');

  const tipoLabel = getBussolaTypeLabel(item.tipo);
  const cleanLine = (s?: string) => (s || '').replace(/\s*[—–]\s*/g, ', ').replace(/\s+/g, ' ').trim();

  const safeNameSlug = (item.nomeCliente || 'Cliente')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  const safeComp = (item.competencia || 'Mes').replace(/[^0-9]+/g, '_');
  const tipoSlug = 'Pessoal';
  const fileName = `Bussola_${tipoSlug}_${safeNameSlug}_${safeComp}.pdf`;

  const docPdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageW = 210;
  const pageH = 297;
  const margin = 16;
  const contentW = pageW - margin * 2;
  const maxY = 278;
  let pageNumber = 1;

  const drawFooterChrome = () => {
    docPdf.setTextColor(110, 103, 138);
    docPdf.setFont('helvetica', 'normal');
    docPdf.setFontSize(8.2);
    docPdf.text('Com carinho e direção, Bianca Tofoli  •  Casa 6  •  casa6.com.br', margin, pageH - 8);
    docPdf.text(`Página ${pageNumber}`, pageW - margin, pageH - 8, { align: 'right' });
  };

  const addContinuationPage = (subtitle = 'Continuação') => {
    docPdf.addPage();
    pageNumber += 1;

    docPdf.setFillColor(250, 248, 245);
    docPdf.rect(0, 0, pageW, pageH, 'F');

    docPdf.setFillColor(43, 37, 102);
    docPdf.rect(0, 0, pageW, 22, 'F');
    docPdf.setFillColor(240, 181, 94);
    docPdf.rect(0, 22, pageW, 1.4, 'F');

    docPdf.setTextColor(240, 181, 94);
    docPdf.setFont('helvetica', 'bold');
    docPdf.setFontSize(8.5);
    docPdf.text(`CASA 6  •  ${tipoLabel.toUpperCase()}  •  ${item.competencia}`, margin, 9);

    docPdf.setTextColor(255, 255, 255);
    docPdf.setFont('times', 'bold');
    docPdf.setFontSize(12.5);
    docPdf.text(cleanLine(item.nomeCliente || item.apelidoCliente || 'Consulente'), margin, 17);

    docPdf.setTextColor(225, 220, 240);
    docPdf.setFont('helvetica', 'normal');
    docPdf.setFontSize(8.5);
    docPdf.text(cleanLine(subtitle), pageW - margin, 17, { align: 'right' });

    drawFooterChrome();
    return 31;
  };

  // Página 1: Fundo pergaminho suave + Cabeçalho Roxo Cósmico
  docPdf.setFillColor(250, 248, 245);
  docPdf.rect(0, 0, pageW, pageH, 'F');

  docPdf.setFillColor(43, 37, 102);
  docPdf.rect(0, 0, pageW, 50, 'F');

  docPdf.setFillColor(240, 181, 94);
  docPdf.rect(0, 50, pageW, 2.2, 'F');

  docPdf.setTextColor(240, 181, 94);
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(9.5);
  docPdf.text('CASA 6  •  BIANCA TOFOLI', pageW / 2, 13, { align: 'center' });

  docPdf.setTextColor(255, 255, 255);
  docPdf.setFont('times', 'bold');
  docPdf.setFontSize(22);
  docPdf.text(`${tipoLabel.toUpperCase()}  •  ${item.competencia}`, pageW / 2, 24, { align: 'center' });

  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(12);
  docPdf.setTextColor(240, 181, 94);
  docPdf.text(cleanLine(item.nomeCliente || item.apelidoCliente || 'Consulente'), pageW / 2, 34, { align: 'center' });

  const triadeLine = `Sol em ${item.sol}   |   Lua em ${item.lua}   |   Ascendente em ${item.ascendente}${
    item.casaAtivada ? `   |   Casa ${item.casaAtivada}` : ''
  }`;
  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(9.5);
  docPdf.setTextColor(225, 220, 240);
  docPdf.text(triadeLine, pageW / 2, 43, { align: 'center' });
  drawFooterChrome();

  let y = 59;

  // Desenha qualquer card com paginação automática linha a linha (nunca corta nem sobrepõe)
  const drawCard = (
    title: string,
    paragraphs: string[],
    accentRgb: [number, number, number] = [240, 181, 94],
    continueSubtitle = 'Análise & Direcionamento'
  ) => {
    docPdf.setFont('helvetica', 'normal');
    docPdf.setFontSize(10.1);
    const wrapped: string[] = [];
    paragraphs.forEach((raw, idx) => {
      const cleaned = cleanLine(raw);
      if (!cleaned) return;
      const split = docPdf.splitTextToSize(cleaned, contentW - 14) as string[];
      wrapped.push(...split);
      if (idx < paragraphs.length - 1 && paragraphs.length > 1 && !cleaned.startsWith('•')) {
        wrapped.push('');
      }
    });
    if (wrapped.length === 0) return;

    const lineH = 5.0;
    const headerH = 14;
    const bottomPad = 5.5;
    let cursor = 0;
    let isContinuation = false;

    while (cursor < wrapped.length) {
      let available = maxY - y;
      if (available < headerH + lineH * 2 + bottomPad) {
        y = addContinuationPage(continueSubtitle);
        available = maxY - y;
      }

      const maxLinesHere = Math.max(1, Math.floor((available - headerH - bottomPad) / lineH));
      const chunk = wrapped.slice(cursor, cursor + maxLinesHere);
      const cardH = Math.max(22, headerH + chunk.length * lineH + bottomPad);

      docPdf.setFillColor(255, 255, 255);
      docPdf.setDrawColor(232, 223, 209);
      docPdf.roundedRect(margin, y, contentW, cardH, 4, 4, 'FD');

      docPdf.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
      docPdf.rect(margin, y + 3, 1.8, cardH - 6, 'F');

      docPdf.setTextColor(184, 115, 20);
      docPdf.setFont('helvetica', 'bold');
      docPdf.setFontSize(8.5);
      const displayTitle = isContinuation ? `${title.toUpperCase()} (CONTINUAÇÃO)` : title.toUpperCase();
      docPdf.text(displayTitle, margin + 6, y + 8);

      docPdf.setTextColor(43, 37, 102);
      docPdf.setFont('helvetica', 'normal');
      docPdf.setFontSize(10.1);
      docPdf.text(chunk, margin + 6, y + 14.5);

      y += cardH + 5;
      cursor += chunk.length;
      isContinuation = true;
    }
  };

  // 1. Foco Astrológico do Mês (incluindo 2ª quinzena caso distinta)
  const focoMain = cleanLine(item.focoMensal || item.focoPrimeiraQuinzena || '');
  const focoSec = cleanLine(item.focoSegundaQuinzena || '');
  const focoParas = [focoMain];
  if (focoSec && focoSec !== focoMain) {
    focoParas.push(`2ª Quinzena: ${focoSec}`);
  }
  drawCard('1. Foco Astrológico do Mês', focoParas);

  // 2. Cuidados e Pontos de Atenção
  const cuidadosLines = (item.cuidados || '')
    .split('\n')
    .map((l) => l.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean)
    .map((l) => `•  ${l}`);
  drawCard('2. Cuidados e Pontos de Atenção', cuidadosLines.length > 0 ? cuidadosLines : ['—']);

  // 3. Dias Astrais & Dias de Atenção (lado a lado com proteção de quebra de página)
  const halfW = (contentW - 5) / 2;
  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(9.8);
  const astraisWrapped = docPdf.splitTextToSize(cleanLine(item.diasAstrais) || '—', halfW - 10) as string[];
  const atencaoWrapped = docPdf.splitTextToSize(cleanLine(item.diasAtencao) || '—', halfW - 10) as string[];
  const dualH = Math.max(24, 14 + Math.max(astraisWrapped.length, atencaoWrapped.length) * 4.8 + 4);

  if (y + dualH > maxY) {
    y = addContinuationPage('Datas-Chave do Ciclo');
  }

  // Esquerda: Dias Astrais
  docPdf.setFillColor(236, 253, 245);
  docPdf.setDrawColor(167, 243, 208);
  docPdf.roundedRect(margin, y, halfW, dualH, 4, 4, 'FD');
  docPdf.setTextColor(6, 95, 70);
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(8.5);
  docPdf.text('3. DIAS ASTRAIS FAVORÁVEIS', margin + 5, y + 8);
  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(9.8);
  docPdf.setTextColor(6, 78, 59);
  docPdf.text(astraisWrapped, margin + 5, y + 14.5);

  // Direita: Dias de Atenção
  const rightX = margin + halfW + 5;
  docPdf.setFillColor(255, 247, 237);
  docPdf.setDrawColor(254, 215, 170);
  docPdf.roundedRect(rightX, y, halfW, dualH, 4, 4, 'FD');
  docPdf.setTextColor(154, 52, 18);
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(8.5);
  docPdf.text('4. DIAS DE ATENÇÃO', rightX + 5, y + 8);
  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(9.8);
  docPdf.setTextColor(124, 45, 18);
  docPdf.text(atencaoWrapped, rightX + 5, y + 14.5);

  y += dualH + 5;

  // 4. Direcionamento Prático
  const dirLines = (item.direcionamentoPratico || '')
    .split('\n')
    .map((l) => l.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean)
    .map((l) => `•  ${l}`);
  drawCard('5. Direcionamento Prático', dirLines.length > 0 ? dirLines : ['—'], [43, 37, 102]);

  // 5. Pergunta para o seu Diário (com quebra de página segura)
  docPdf.setFont('times', 'italic');
  docPdf.setFontSize(11.3);
  const qWrapped = docPdf.splitTextToSize(`"${cleanLine(item.perguntaDiario)}"`, contentW - 14) as string[];
  const qH = Math.max(22, 14 + qWrapped.length * 5.2 + 4);
  if (y + qH > maxY) {
    y = addContinuationPage('Reflexão & Checkpoints da Bianca');
  }
  docPdf.setFillColor(252, 249, 244);
  docPdf.setDrawColor(232, 223, 209);
  docPdf.roundedRect(margin, y, contentW, qH, 4, 4, 'FD');
  docPdf.setTextColor(110, 103, 138);
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(8.5);
  docPdf.text('6. PERGUNTA PARA O SEU DIÁRIO', margin + 6, y + 8);
  docPdf.setTextColor(43, 37, 102);
  docPdf.setFont('times', 'italic');
  docPdf.setFontSize(11.3);
  docPdf.text(qWrapped, margin + 6, y + 15);

  y += qH + 5.5;

  // 6. Resumo Personalizado da Bianca (quando preenchido no item)
  const resumoBiancaParas = (item.resumoBianca || '')
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (resumoBiancaParas.length > 0) {
    drawCard('Resumo Personalizado da Bianca', resumoBiancaParas, [43, 37, 102], 'Resumo & Checkpoints da Bianca');
  }

  // 7. Checkpoints da Bianca (quando preenchido no item)
  const checkpointsBiancaLines = (item.checkpointsBianca || '')
    .split(/\n+/)
    .map((l) => l.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean)
    .map((l, idx) => `•  Checkpoint ${String(idx + 1).padStart(2, '0')}: ${l}`);
  if (checkpointsBiancaLines.length > 0) {
    drawCard('Checkpoints da Bianca', checkpointsBiancaLines, [240, 181, 94], 'Resumo & Checkpoints da Bianca');
  }

  // 8. Análise do Céu do Mês escrita pela Bianca (1ª Quinzena, 2ª Quinzena ou Resumo Geral)
  if (activeTransit) {
    const isReal = (txt?: string) => {
      const t = (txt || '').trim();
      return t.length > 0 && !t.startsWith('Geração baseada na Ficha Técnica oficial');
    };
    const p1Paras = isReal(activeTransit.primeiraQuinzena)
      ? (activeTransit.primeiraQuinzena || '').split(/\n+/).map((l) => l.trim()).filter(Boolean)
      : [];
    const p2Paras = isReal(activeTransit.segundaQuinzena)
      ? (activeTransit.segundaQuinzena || '').split(/\n+/).map((l) => l.trim()).filter(Boolean)
      : [];
    const interpParas =
      p1Paras.length === 0 && p2Paras.length === 0 && isReal(activeTransit.interpretacaoMes)
        ? (activeTransit.interpretacaoMes || '').split(/\n+/).map((l) => l.trim()).filter(Boolean)
        : [];

    if (p1Paras.length > 0) {
      drawCard(
        `Análise da Bianca • 1ª Quinzena (${item.competencia})`,
        p1Paras,
        [43, 37, 102],
        'Análise da Bianca'
      );
    }
    if (p2Paras.length > 0) {
      drawCard(
        `Análise da Bianca • 2ª Quinzena (${item.competencia})`,
        p2Paras,
        [43, 37, 102],
        'Análise da Bianca'
      );
    }
    if (interpParas.length > 0) {
      drawCard(
        `Resumo Astrológico do Mês pela Bianca (${item.competencia})`,
        interpParas,
        [43, 37, 102],
        'Análise da Bianca'
      );
    }
  }

  // 9. Banner Final: Palavra de Ordem (nunca sobrepõe conteúdo anterior!)
  const bannerH = 26;
  if (y + bannerH > maxY) {
    y = addContinuationPage('Palavra de Ordem');
  }
  docPdf.setFillColor(43, 37, 102);
  docPdf.roundedRect(margin, y, contentW, bannerH, 5, 5, 'F');

  docPdf.setTextColor(216, 211, 232);
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(8.5);
  docPdf.text('A SUA PALAVRA DE ORDEM DO MÊS', pageW / 2, y + 9, { align: 'center' });

  docPdf.setTextColor(240, 181, 94);
  docPdf.setFont('times', 'bold');
  docPdf.setFontSize(18);
  docPdf.text((item.palavraOrdem || 'CLAREZA').toUpperCase(), pageW / 2, y + 19.5, { align: 'center' });

  const blob = docPdf.output('blob');
  const file = new File([blob], fileName, { type: 'application/pdf' });
  return { file, blob, fileName };
}

/**
 * Normaliza e resolve o número de WhatsApp cadastrado do(a) cliente a partir da Bússola e do CRM.
 * Retorna string vazia caso não exista um telefone válido no cadastro.
 */
export function resolveClientWhatsAppPhone(
  item: BussolaItem,
  contact?: CRMContactDetail
): string {
  return resolveNormalizedWhatsAppPhone(
    [item.whatsapp, contact?.whatsapp, contact?.telefone],
    contact?.ddd
  );
}

/**
 * Envia o ARQUIVO PDF da Bússola diretamente para o WhatsApp cadastrado do(a) cliente:
 * - Sempre resolve o número específico do cadastro (Bússola ou CRM), sem abrir seletor avulso de contatos.
 * - Baixa o arquivo .pdf oficial e abre o WhatsApp Web diretamente na conversa do contato com a mensagem pronta.
 */
export async function sendBussolaPdfViaWhatsApp(
  item: BussolaItem,
  contact?: CRMContactDetail
): Promise<{
  mode: 'download_and_whatsapp' | 'missing_phone';
  fileName: string;
  phone?: string;
}> {
  const cleanPhone = resolveClientWhatsAppPhone(item, contact);
  if (!cleanPhone) {
    return { mode: 'missing_phone', fileName: '' };
  }

  const { blob, fileName } = await generateBussolaPdfFile(item, contact);

  const tipoLabel = getBussolaTypeLabel(item.tipo);

  const introMessage = `Olá, ${item.apelidoCliente || item.nomeCliente}! ✨\n\nSegue em anexo o PDF oficial da sua *${tipoLabel}* de *${item.competencia}*, preparada com muito carinho pela Bianca Tofoli • Casa 6.\n\nSua palavra de ordem do mês: *${(item.palavraOrdem || '').toUpperCase()}* 🧭`;

  saveBussolaItem({
    ...item,
    whatsapp: item.whatsapp || cleanPhone,
    dataEnvioWhatsapp: new Date().toLocaleDateString('pt-BR')
  });

  triggerPdfDownloadAndOpenWhatsApp(blob, fileName, cleanPhone, introMessage);

  return { mode: 'download_and_whatsapp', fileName, phone: cleanPhone };
}

/**
 * Disparo direto para o WhatsApp cadastrado do(a) consulente (texto corrido)
 */
export function sendBussolaViaWhatsApp(
  item: BussolaItem,
  contact?: CRMContactDetail
): { ok: boolean; phone?: string } {
  const cleanPhone = resolveClientWhatsAppPhone(item, contact);
  if (!cleanPhone) {
    return { ok: false };
  }

  const text = formatBussolaWhatsAppMessage(item);

  saveBussolaItem({
    ...item,
    whatsapp: item.whatsapp || cleanPhone,
    dataEnvioWhatsapp: new Date().toLocaleDateString('pt-BR')
  });

  window.open(buildDirectWhatsAppUrl(cleanPhone, text), '_blank', 'noopener,noreferrer');
  return { ok: true, phone: cleanPhone };
}

/**
 * Disparo por E-mail (mailto ou webhook)
 */
export function sendBussolaViaEmail(item: BussolaItem): void {
  const tipoLabel = getBussolaTypeLabel(item.tipo);
  const subject = encodeURIComponent(`Sua ${tipoLabel} do Mês (${item.competencia}) — Casa 6`);
  const bodyText = formatBussolaWhatsAppMessage(item);
  const encodedBody = encodeURIComponent(bodyText);

  saveBussolaItem({
    ...item,
    dataEnvioEmail: new Date().toLocaleDateString('pt-BR')
  });

  const email = item.email || '';
  window.open(`mailto:${email}?subject=${subject}&body=${encodedBody}`, '_blank');
}
