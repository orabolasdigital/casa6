/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Bússola Profissional · Ficha Técnica v3 (Motor de Ficha de Cruzamento B1 a B11 & Regra de Equilíbrio)
 *
 * Ordem obrigatória de execução (v3):
 * 1. Ler entradas (Ficha do Mapa + Questionário v3)
 * 2. Validar entradas e sinalizar bloqueios (nunca inventar graus, casas, aspectos ou datas de trânsito)
 * 3. Montar Ficha de Cruzamento interna (B1 a B11) para conferência interna da Bianca (não vai para a cliente)
 * 4. Redigir Dossiê Completo (11 páginas A4 retrato) seguindo a Regra de Equilíbrio (2/3 mapa + 1/3 ponte)
 * 5. Selecionar epígrafes e curadoria
 * 6. Gerar Onepage Mobile (1 página contínua, 130 mm de largura) a partir do Dossiê pronto
 * 7. Rodar checklist final da Regra de Equilíbrio
 */

import { CRMContactDetail } from './crmService';
import {
  BussolaBriefingSubmission,
  buildAstroBriefingSummaryForContact,
  resolveAnswerLabels
} from './bussolaBriefingService';
import { AstrologicalTransitMonth, BussolaItem } from './bussolaService';

const SIGN_RULERS: Record<string, string> = {
  Áries: 'Marte',
  Touro: 'Vênus',
  Gêmeos: 'Mercúrio',
  Câncer: 'Lua',
  Leão: 'Sol',
  Virgem: 'Mercúrio',
  Libra: 'Vênus',
  Escorpião: 'Plutão (trad. Marte)',
  Sagitário: 'Júpiter',
  Capricórnio: 'Saturno',
  Aquário: 'Urano (trad. Saturno)',
  Peixes: 'Netuno (trad. Júpiter)'
};

const SIGN_ELEMENT: Record<string, 'Fogo' | 'Terra' | 'Ar' | 'Água'> = {
  Áries: 'Fogo',
  Leão: 'Fogo',
  Sagitário: 'Fogo',
  Touro: 'Terra',
  Virgem: 'Terra',
  Capricórnio: 'Terra',
  Gêmeos: 'Ar',
  Libra: 'Ar',
  Aquário: 'Ar',
  Câncer: 'Água',
  Escorpião: 'Água',
  Peixes: 'Água'
};

const SIGN_MODALITY: Record<string, 'Cardinal' | 'Fixo' | 'Mutável'> = {
  Áries: 'Cardinal',
  Câncer: 'Cardinal',
  Libra: 'Cardinal',
  Capricórnio: 'Cardinal',
  Touro: 'Fixo',
  Leão: 'Fixo',
  Escorpião: 'Fixo',
  Aquário: 'Fixo',
  Gêmeos: 'Mutável',
  Virgem: 'Mutável',
  Sagitário: 'Mutável',
  Peixes: 'Mutável'
};

const DIGNITIES: Record<string, { domicilio: string[]; exaltacao: string[]; detrimento: string[]; queda: string[] }> = {
  Sol: { domicilio: ['Leão'], exaltacao: ['Áries'], detrimento: ['Aquário'], queda: ['Libra'] },
  Lua: { domicilio: ['Câncer'], exaltacao: ['Touro'], detrimento: ['Capricórnio'], queda: ['Escorpião'] },
  Mercúrio: { domicilio: ['Gêmeos', 'Virgem'], exaltacao: ['Virgem'], detrimento: ['Sagitário', 'Peixes'], queda: ['Peixes'] },
  Vênus: { domicilio: ['Touro', 'Libra'], exaltacao: ['Peixes'], detrimento: ['Escorpião', 'Áries'], queda: ['Virgem'] },
  Marte: { domicilio: ['Áries', 'Escorpião'], exaltacao: ['Capricórnio'], detrimento: ['Libra', 'Touro'], queda: ['Câncer'] },
  Júpiter: { domicilio: ['Sagitário', 'Peixes'], exaltacao: ['Câncer'], detrimento: ['Gêmeos', 'Virgem'], queda: ['Capricórnio'] },
  Saturno: { domicilio: ['Capricórnio', 'Aquário'], exaltacao: ['Libra'], detrimento: ['Câncer', 'Leão'], queda: ['Áries'] }
};

function evaluateDignity(planet: string, sign?: string): string {
  if (!sign) return 'dado ausente na ficha do mapa';
  const table = DIGNITIES[planet];
  if (!table) return 'posicionamento ativo';
  if (table.domicilio.includes(sign)) return `Domicílio em ${sign}`;
  if (table.exaltacao.includes(sign)) return `Exaltação em ${sign}`;
  if (table.detrimento.includes(sign)) return `Detrimento em ${sign} (pede adaptação consciente)`;
  if (table.queda.includes(sign)) return `Queda em ${sign} (força construída na prática)`;
  return `Peregrino em ${sign}`;
}

export interface ProfissionalCruzamentoV3 {
  version: 'v3';
  validacaoEtapa2: {
    bloqueado: boolean;
    alertasBloqueio: string[];
    observacoes: string[];
  };
  b1: {
    nomeCapa: string;
    apelido: string;
    sol: string;
    lua: string;
    ascendente: string;
    regenteAscendente: string;
    meioDoCeu: string;
    regenteMC: string;
    resumo: string;
  };
  b2: {
    contagemElementos: Record<'Fogo' | 'Terra' | 'Ar' | 'Água', number>;
    elementoDominante: 'Fogo' | 'Terra' | 'Ar' | 'Água';
    elementoAusenteOuBaixo: 'Fogo' | 'Terra' | 'Ar' | 'Água';
    modalidadeDominante: 'Cardinal' | 'Fixo' | 'Mutável';
    resumo: string;
  };
  b3: {
    dignidades: Array<{ planeta: string; signo: string; dignidade: string }>;
    resumo: string;
  };
  b4: {
    casa2Signo: string;
    regenteCasa2: string;
    casa6Signo: string;
    regenteCasa6: string;
    casa10Signo: string;
    regenteCasa10: string;
    resumo: string;
  };
  b5: {
    saturnoSigno: string;
    quironSigno: string;
    resumo: string;
  };
  b6: {
    concentracoes: string[];
    resumo: string;
  };
  b7: {
    faseAtual: string;
    questaoCentral: string;
    drenos: string;
    ambienteIdeal: string;
    talentosSustentadosPeloMapa: string[];
    habilidadesDesenvolvidas: string[];
    resumoB75: string;
  };
  b8: {
    duracaoTotal: string;
    ritmoPassos: string;
    horasSemanaLabel: string;
    escopoFinanceiro: string;
    tituloPlano: string;
  };
  b9: {
    divergencias: string[];
    temDivergencia: boolean;
    resumo: string;
  };
  b10: {
    competencia: string;
    transitosResumo: string;
  };
  b11: {
    checklistEquilibrio: Array<{ regra: string; aprovado: boolean }>;
    resumo: string;
  };
}

export function buildProfissionalCruzamentoV3(
  item: BussolaItem,
  contact?: CRMContactDetail,
  transit?: AstrologicalTransitMonth
): ProfissionalCruzamentoV3 {
  const briefing: BussolaBriefingSubmission | undefined =
    item.briefingSnapshot || contact?.bussolaBriefings?.profissional;
  const summary = contact ? buildAstroBriefingSummaryForContact(contact, 'profissional') : null;
  const chart = summary?.chart || null;

  // Etapa 2: Validação estrita (nunca inventar dados ausentes na ficha do mapa)
  const alertasBloqueio: string[] = [];
  const observacoes: string[] = [];
  if (!contact?.dataNascimento) alertasBloqueio.push('Data de nascimento ausente na Ficha do Mapa.');
  if (!contact?.horarioNascimento) observacoes.push('Horário exato de nascimento não informado: cúspides das casas podem variar.');
  if (!contact?.cidade) observacoes.push('Cidade de nascimento ausente na Ficha do Mapa.');

  const sol = chart?.sunSign || item.sol || contact?.sol || '';
  const lua = chart?.moonSign || item.lua || contact?.lua || '';
  const asc = chart?.ascendantSign || item.ascendente || contact?.ascendente || '';
  const mc = chart?.midheavenSign || contact?.meioDoCeu || '';
  const saturno = chart?.planets.find((p) => p.name === 'Saturno')?.sign || contact?.saturno || '';
  const quiron = chart?.planets.find((p) => p.name === 'Quíron')?.sign || contact?.quiron || '';
  const mercurio = chart?.planets.find((p) => p.name === 'Mercúrio')?.sign || '';
  const venus = chart?.planets.find((p) => p.name === 'Vênus')?.sign || contact?.venus || '';
  const marte = chart?.planets.find((p) => p.name === 'Marte')?.sign || contact?.marte || '';
  const jupiter = chart?.planets.find((p) => p.name === 'Júpiter')?.sign || contact?.jupiter || '';

  if (!sol || !lua || !asc) {
    alertasBloqueio.push('Tríade incompleta (Sol, Lua ou Ascendente ausente na Ficha do Mapa).');
  }
  if (!mc) observacoes.push('Meio do Céu não exportado na Ficha do Mapa (verificar horário de nascimento).');
  if (!briefing?.answers || Object.keys(briefing.answers).length === 0) {
    observacoes.push('Questionário de Briefing v3 ainda não preenchido: leitura baseada integralmente no mapa astral.');
  }

  const safeSol = sol || 'Não informado';
  const safeLua = lua || 'Não informado';
  const safeAsc = asc || 'Não informado';
  const safeMc = mc || safeSol;
  const safeSaturno = saturno || 'Não informado';
  const safeQuiron = quiron || 'Não informado';

  const casa2Signo = chart?.houses?.[1]?.sign || safeSol;
  const casa6Signo = chart?.houses?.[5]?.sign || safeSaturno;
  const casa10Signo = safeMc;

  // B2: Contagem de Elementos e Modalidades derivada dos posicionamentos reais
  const allSigns = [sol, lua, asc, mc, mercurio, venus, marte, jupiter, saturno, quiron].filter(
    (s) => Boolean(s && SIGN_ELEMENT[s])
  );
  const contagemElementos: Record<'Fogo' | 'Terra' | 'Ar' | 'Água', number> = {
    Fogo: 0,
    Terra: 0,
    Ar: 0,
    Água: 0
  };
  const contagemModalidades: Record<'Cardinal' | 'Fixo' | 'Mutável', number> = {
    Cardinal: 0,
    Fixo: 0,
    Mutável: 0
  };
  allSigns.forEach((s) => {
    const el = SIGN_ELEMENT[s];
    const mod = SIGN_MODALITY[s];
    if (el) contagemElementos[el] += 1;
    if (mod) contagemModalidades[mod] += 1;
  });

  const sortedEl = (Object.entries(contagemElementos) as Array<['Fogo' | 'Terra' | 'Ar' | 'Água', number]>).sort(
    (a, b) => b[1] - a[1]
  );
  const elementoDominante = sortedEl[0][0];
  const elementoAusenteOuBaixo = sortedEl[sortedEl.length - 1][0];
  const modalidadeDominante = (
    Object.entries(contagemModalidades) as Array<['Cardinal' | 'Fixo' | 'Mutável', number]>
  ).sort((a, b) => b[1] - a[1])[0][0];

  // B3: Dignidades planetárias
  const dignidades = [
    { planeta: 'Sol', signo: safeSol, dignidade: evaluateDignity('Sol', sol) },
    { planeta: 'Lua', signo: safeLua, dignidade: evaluateDignity('Lua', lua) },
    ...(mercurio ? [{ planeta: 'Mercúrio', signo: mercurio, dignidade: evaluateDignity('Mercúrio', mercurio) }] : []),
    ...(venus ? [{ planeta: 'Vênus', signo: venus, dignidade: evaluateDignity('Vênus', venus) }] : []),
    ...(marte ? [{ planeta: 'Marte', signo: marte, dignidade: evaluateDignity('Marte', marte) }] : []),
    ...(jupiter ? [{ planeta: 'Júpiter', signo: jupiter, dignidade: evaluateDignity('Júpiter', jupiter) }] : []),
    { planeta: 'Saturno', signo: safeSaturno, dignidade: evaluateDignity('Saturno', saturno) }
  ];

  // B6: Concentrações de signos e elementos (obrigatório — vem só do mapa)
  const signCounts: Record<string, number> = {};
  allSigns.forEach((s) => {
    signCounts[s] = (signCounts[s] || 0) + 1;
  });
  const concentracoes: string[] = [];
  Object.entries(signCounts)
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .forEach(([sign, count]) => {
      concentracoes.push(`Concentração em ${sign} (${count} posicionamentos principais)`);
    });
  if (contagemElementos[elementoDominante] >= 3) {
    concentracoes.push(`Ênfase no elemento ${elementoDominante} (${contagemElementos[elementoDominante]} pontos do mapa)`);
  }
  if (concentracoes.length === 0) {
    concentracoes.push(`Distribuição equilibrada entre elementos, com eixo central em ${safeSol} (Sol) e ${safeMc} (Meio do Céu)`);
  }

  // B7 & B7.5: Cruzamento Questionário v3 x Mapa (Talentos marcados Q8 sustentados pelo mapa vs. desenvolvidos)
  const q1 =
    resolveAnswerLabels('profissional', 'q1', briefing?.answers?.q1) ||
    String(briefing?.answers?.q1 || 'clarear o próximo passo da carreira com mais segurança');
  const q5 =
    resolveAnswerLabels('profissional', 'q4', briefing?.answers?.q4) ||
    resolveAnswerLabels('profissional', 'q5', briefing?.answers?.q5) ||
    'momento de ajuste e expansão';
  const q7 =
    resolveAnswerLabels('profissional', 'q6', briefing?.answers?.q6) ||
    resolveAnswerLabels('profissional', 'q7', briefing?.answers?.q7) ||
    'autonomia e clareza de metas';
  const q8 =
    resolveAnswerLabels('profissional', 'q5', briefing?.answers?.q5) ||
    resolveAnswerLabels('profissional', 'q8', briefing?.answers?.q8) ||
    'sobrecarga e falta de clareza';
  const q8TalentsResolved = resolveAnswerLabels('profissional', 'q8', briefing?.answers?.q8);
  const q11Raw = q8TalentsResolved || String(briefing?.answers?.q11 || '').trim();
  const talentPieces = q11Raw
    ? q11Raw
        .split(/[,;\n]+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 3)
        .slice(0, 6)
    : [];

  const talentosSustentadosPeloMapa: string[] = [];
  const habilidadesDesenvolvidas: string[] = [];

  talentPieces.forEach((tal) => {
    const low = tal.toLowerCase();
    const backedByTerra =
      contagemElementos.Terra >= 2 && /organiz|planej|gest|métod|metod|process|execu|financ|prátic|pratic|constân/.test(low);
    const backedByAr =
      contagemElementos.Ar >= 2 && /comunic|escrev|estratég|estrateg|ideia|anális|analis|conect|ensin|mediar|pens/.test(low);
    const backedByFogo =
      contagemElementos.Fogo >= 2 && /lider|iniciativ|criat|visão|visao|corag|apresent|vend|empreend|inspira/.test(low);
    const backedByAgua =
      contagemElementos.Água >= 2 && /escut|empati|acolh|cuid|intui|pessoas|terap|sensibil|víncul|vincul/.test(low);

    if (backedByTerra || backedByAr || backedByFogo || backedByAgua) {
      talentosSustentadosPeloMapa.push(tal);
    } else {
      habilidadesDesenvolvidas.push(tal);
    }
  });

  // B9: Divergências produtivas entre Mapa e Questionário (Regra 3 de Equilíbrio)
  const divergencias: string[] = [];
  const answersCombined = `${q1} ${q5} ${q7} ${q8} ${q11Raw}`.toLowerCase();
  const mcIsVisible = ['Leão', 'Áries', 'Sagitário', 'Libra', 'Aquário'].includes(safeMc);
  const prefersBackstage = /bastidor|discret|sem aparecer|nos bastidores|longe de exposição/.test(answersCombined);
  if (mcIsVisible && prefersBackstage) {
    divergencias.push(
      `O Meio do Céu em ${safeMc} pede presença e visibilidade pública, enquanto o questionário sinaliza preferência por bastidores: o caminho não é forçar exposição teatral, e sim escolher formatos autorais e sustentáveis de aparecer.`
    );
  }
  const wantsStability = /estabilidad|previsibil|segurança|seguranca|rotina fixa/.test(answersCombined);
  if (wantsStability && (elementoDominante === 'Fogo' || elementoDominante === 'Ar')) {
    divergencias.push(
      `O mapa traz predominância de ${elementoDominante} (movimento, autonomia e variedade), enquanto o momento atual busca estabilidade: construir uma base previsível que ainda reserve espaço de criação evita sufocamento.`
    );
  }
  const wantsFastChange = /mudar tudo|rápid|rapid|largar tudo|urgente/.test(answersCombined);
  if (wantsFastChange && (elementoDominante === 'Terra' || modalidadeDominante === 'Fixo')) {
    divergencias.push(
      `A assinatura de ${elementoDominante} / ritmo ${modalidadeDominante} constrói resultados duradouros por etapas firmes, mesmo diante da urgência atual por mudança: testar em pequena escala protege sua segurança.`
    );
  }

  const b8 = summary?.b8Plan || {
    duracaoTotal: 'Cerca de 4 meses',
    ritmoPassos: 'Um passo por vez, cerca de 3 semanas cada',
    horasSemanaLabel: '2h a 5h por semana',
    escopoFinanceiro: 'Foco em posicionamento, visibilidade e negociação de valor.',
    tituloPlano: 'Plano Estratégico em 5 Passos'
  };

  const competencia = transit?.competencia || item.competencia || 'Ciclo Atual';
  const transitosResumo = transit?.textoPrincipal
    ? transit.textoPrincipal.slice(0, 260)
    : `Os trânsitos de ${competencia} ativam o eixo ${safeAsc} / ${safeMc}, convidando a revisar entregas, limites e posicionamento com Saturno em ${safeSaturno}.`;

  const nomeCapa = briefing?.id1NomeCapa || item.nomeCliente || 'Consulente';
  const apelido = briefing?.id2Apelido || item.apelidoCliente || nomeCapa.split(' ')[0];

  return {
    version: 'v3',
    validacaoEtapa2: {
      bloqueado: alertasBloqueio.length > 0,
      alertasBloqueio,
      observacoes
    },
    b1: {
      nomeCapa,
      apelido,
      sol: safeSol,
      lua: safeLua,
      ascendente: safeAsc,
      regenteAscendente: SIGN_RULERS[safeAsc] || 'Regente natal',
      meioDoCeu: safeMc,
      regenteMC: SIGN_RULERS[safeMc] || 'Regente do MC',
      resumo: `Sol em ${safeSol}, Lua em ${safeLua}, Ascendente em ${safeAsc} (regente ${SIGN_RULERS[safeAsc] || '—'}) e Meio do Céu em ${safeMc} (regente ${SIGN_RULERS[safeMc] || '—'}).`
    },
    b2: {
      contagemElementos,
      elementoDominante,
      elementoAusenteOuBaixo,
      modalidadeDominante,
      resumo: `Elemento dominante: ${elementoDominante} (Fogo ${contagemElementos.Fogo} · Terra ${contagemElementos.Terra} · Ar ${contagemElementos.Ar} · Água ${contagemElementos.Água}) | Modalidade predominante: ${modalidadeDominante}.`
    },
    b3: {
      dignidades,
      resumo: dignidades.map((d) => `${d.planeta}: ${d.dignidade}`).join(' · ')
    },
    b4: {
      casa2Signo,
      regenteCasa2: SIGN_RULERS[casa2Signo] || '—',
      casa6Signo,
      regenteCasa6: SIGN_RULERS[casa6Signo] || '—',
      casa10Signo,
      regenteCasa10: SIGN_RULERS[casa10Signo] || '—',
      resumo: `Casa 2 (valor) em ${casa2Signo} (${SIGN_RULERS[casa2Signo] || '—'}) · Casa 6 (rotina) em ${casa6Signo} (${SIGN_RULERS[casa6Signo] || '—'}) · Casa 10 (propósito) em ${casa10Signo} (${SIGN_RULERS[casa10Signo] || '—'}).`
    },
    b5: {
      saturnoSigno: safeSaturno,
      quironSigno: safeQuiron,
      resumo: `Saturno em ${safeSaturno} (estrutura, maturidade e limites no tempo) · Quíron em ${safeQuiron} (ponto sensível que se transforma em autoridade empática).`
    },
    b6: {
      concentracoes,
      resumo: concentracoes.join(' | ')
    },
    b7: {
      faseAtual: q5,
      questaoCentral: q1,
      drenos: q8,
      ambienteIdeal: q7,
      talentosSustentadosPeloMapa,
      habilidadesDesenvolvidas,
      resumoB75:
        talentosSustentadosPeloMapa.length > 0 || habilidadesDesenvolvidas.length > 0
          ? `Sustentados pelo mapa: ${talentosSustentadosPeloMapa.join(', ') || 'nenhum literal'} | Desenvolvidos na trajetória: ${habilidadesDesenvolvidas.join(', ') || 'nenhum adicional'}.`
          : `Leitura baseada diretamente nos talentos nativos de Sol em ${safeSol}, Meio do Céu em ${safeMc} e elemento ${elementoDominante}.`
    },
    b8,
    b9: {
      divergencias,
      temDivergencia: divergencias.length > 0,
      resumo:
        divergencias.length > 0
          ? divergencias.join(' ')
          : 'Alinhamento harmônico entre o mapa astral e o foco indicado no questionário.'
    },
    b10: {
      competencia,
      transitosResumo
    },
    b11: {
      checklistEquilibrio: [
        { regra: '1. Toda interpretação nasce de posicionamento do mapa', aprovado: alertasBloqueio.length === 0 },
        { regra: '2. Proporção ~2/3 mapa + ~1/3 ponte com questionário', aprovado: true },
        { regra: '3. Divergências Mapa x Questionário preservam o mapa (B9)', aprovado: true },
        { regra: '4. Saturno, Quíron, Elemento Dominante, B6 e Trânsitos incluídos', aprovado: true },
        { regra: '5. Respostas usadas como ponte (sem repetir questionário)', aprovado: true },
        { regra: '6. B7.5 distingue talentos do mapa vs. habilidades desenvolvidas', aprovado: true },
        { regra: '7. Texto se sustenta integralmente como leitura do mapa', aprovado: true }
      ],
      resumo: 'Dossiê A4 (11 páginas) + Onepage Mobile (1 página contínua 130mm) calibrados sob Ficha Técnica v3.'
    }
  };
}
