/**
 * @license
 * Casa 6 - Bianca Tofoli
 * Gerador Oficial de PDFs Multipáginas das 4 Bússolas (jsPDF A4 Retrato)
 *
 * Implementa fielmente as Fichas Técnicas oficiais:
 * - Bússola Amorosa (Ficha Técnica v1): 6 páginas completo / 5 páginas parcial
 *   Paleta: Azul Profundo #0E1329, Dourado #CBA24B, Azul Claro #E3E8F2, Roxo Escuro #2B2566
 * - Bússola Profissional (Ficha Técnica v2): Dossiê 11 páginas A4
 *   Paleta: Azul Marinho #0E1329, Ouro #CBA24B, Creme #FAF5EB
 * - Bússola de Reconexão - Voltar para Si (Ficha Técnica 06): 10 páginas A4
 *   Paleta: Noite #2B2566, Sol #F0B85E, Lua #F4EFE6, Névoa #E6E3F1, Oliva #8C987F
 *
 * Regras editoriais aplicadas:
 * - Zero travessões em todo texto corrido
 * - Casas por extenso ("Casa sete", "Casa dez", "Casa seis")
 * - Parceria sempre sem gênero na Amorosa
 * - Trava financeira absoluta na Profissional (nenhum valor em reais no texto)
 */

import type { jsPDF } from 'jspdf';
import type { AstrologicalTransitMonth, BussolaItem } from './bussolaService';
import { CRMContactDetail } from './crmService';
import {
  BussolaBriefingSubmission,
  HOUSE_THEMES_AFETIVO,
  HOUSE_THEMES_VOCACIONAL,
  NUMBER_EXTENSO,
  SIGN_METADATA,
  buildAstroBriefingSummaryForContact,
  resolveAnswerLabels,
  translateAspectForText
} from './bussolaBriefingService';

type RGB = [number, number, number];

function cleanNoEmDash(text: string): string {
  return (text || '')
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function monthYearPt(comp?: string): string {
  const months = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];
  if (comp && comp.includes('/')) {
    const [mStr, yStr] = comp.split('/');
    const m = parseInt(mStr, 10);
    if (m >= 1 && m <= 12 && yStr) return `${months[m - 1]} de ${yStr}`;
  }
  const now = new Date();
  return `${months[now.getMonth()]} de ${now.getFullYear()}`;
}

function formatPronoun(tratamento: string | undefined, fem: string, masc: string, neut: string): string {
  if (tratamento === 'masculino') return masc;
  if (tratamento === 'neutro') return neut;
  return fem;
}

function drawFooter(
  doc: jsPDF,
  leftText: string,
  centerText: string,
  pageNum: number,
  color: RGB = [113, 113, 122]
) {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(color[0], color[1], color[2]);
  doc.text(leftText, 20, 287);
  doc.text(centerText, 105, 287, { align: 'center' });
  doc.text(String(pageNum), 190, 287, { align: 'right' });
}

function cleanParagraphLines(raw?: string): string[] {
  return (raw || '')
    .split(/\n+/)
    .map((line) => cleanNoEmDash(line))
    .filter(Boolean);
}

function isMeaningfulBiancaTransitText(text?: string): boolean {
  const cleaned = (text || '').trim();
  if (!cleaned) return false;
  if (cleaned.startsWith('Geração baseada na Ficha Técnica oficial')) return false;
  return true;
}

/**
 * Adiciona 1 ou mais páginas paginadas com TODO o conteúdo escrito pela Bianca:
 * - Resumo personalizado da Bianca (item.resumoBianca)
 * - Checkpoints da Bianca (item.checkpointsBianca)
 * - Análise mensal do céu escrita pela Bianca (1ª Quinzena, 2ª Quinzena / Interpretação do Mês)
 * - Todos os campos editáveis da Bússola (Foco Mensal, Cuidados, Dias Astrais, Dias de Atenção,
 *   Direcionamento Prático, Pergunta para o Diário e Palavra de Ordem)
 */
function appendBiancaNotesAndCheckpointsPages(
  doc: jsPDF,
  opts: {
    item: BussolaItem;
    transit?: AstrologicalTransitMonth;
    startPageNum: number;
    footerLeft: string;
    sectionTitle?: string;
    palette: {
      bg: RGB;
      primary: RGB;
      accent: RGB;
      cardBg: RGB;
      text: RGB;
    };
  }
): number {
  const { item, transit, footerLeft, palette } = opts;
  const resumoBiancaLines = cleanParagraphLines(item.resumoBianca);
  const checkpointsList = cleanParagraphLines(item.checkpointsBianca).map((line) =>
    line.replace(/^[-•*]\s*/, '').trim()
  );

  const primeiraQ = isMeaningfulBiancaTransitText(transit?.primeiraQuinzena)
    ? cleanParagraphLines(transit?.primeiraQuinzena)
    : [];
  const segundaQ = isMeaningfulBiancaTransitText(transit?.segundaQuinzena)
    ? cleanParagraphLines(transit?.segundaQuinzena)
    : [];
  const interpMes =
    primeiraQ.length === 0 && segundaQ.length === 0 && isMeaningfulBiancaTransitText(transit?.interpretacaoMes)
      ? cleanParagraphLines(transit?.interpretacaoMes)
      : [];

  const focoPrincipal = cleanNoEmDash(item.focoMensal || item.focoPrimeiraQuinzena || '');
  const focoSegunda =
    item.focoSegundaQuinzena &&
    cleanNoEmDash(item.focoSegundaQuinzena) &&
    cleanNoEmDash(item.focoSegundaQuinzena) !== focoPrincipal
      ? cleanNoEmDash(item.focoSegundaQuinzena)
      : '';
  const cuidados = cleanParagraphLines(item.cuidados).map((l) => `• ${l.replace(/^[-•*]\s*/, '')}`);
  const diasAstrais = cleanNoEmDash(item.diasAstrais || '');
  const diasAtencao = cleanNoEmDash(item.diasAtencao || '');
  const direcionamento = cleanParagraphLines(item.direcionamentoPratico).map(
    (l) => `• ${l.replace(/^[-•*]\s*/, '')}`
  );
  const pergunta = cleanNoEmDash(item.perguntaDiario || '');
  const palavra = cleanNoEmDash(item.palavraOrdem || '');

  const blocks: Array<{ title: string; lines: string[]; accent?: RGB }> = [];

  if (resumoBiancaLines.length > 0) {
    const out: string[] = [];
    resumoBiancaLines.forEach((p, idx) => {
      out.push(...doc.splitTextToSize(p, 158));
      if (idx < resumoBiancaLines.length - 1) out.push('');
    });
    blocks.push({ title: 'Resumo Personalizado da Bianca', lines: out, accent: palette.primary });
  }

  if (checkpointsList.length > 0) {
    const out: string[] = [];
    checkpointsList.forEach((cp, idx) => {
      const label = `Checkpoint ${String(idx + 1).padStart(2, '0')}: ${cp}`;
      out.push(...doc.splitTextToSize(label, 158));
      if (idx < checkpointsList.length - 1) out.push('');
    });
    blocks.push({ title: 'Checkpoints da Bianca', lines: out, accent: palette.accent });
  }

  if (primeiraQ.length > 0) {
    const out: string[] = [];
    primeiraQ.forEach((p, idx) => {
      out.push(...doc.splitTextToSize(p, 158));
      if (idx < primeiraQ.length - 1) out.push('');
    });
    blocks.push({
      title: `Análise da Bianca · 1ª Quinzena (${item.competencia})`,
      lines: out,
      accent: palette.primary
    });
  }

  if (segundaQ.length > 0) {
    const out: string[] = [];
    segundaQ.forEach((p, idx) => {
      out.push(...doc.splitTextToSize(p, 158));
      if (idx < segundaQ.length - 1) out.push('');
    });
    blocks.push({
      title: `Análise da Bianca · 2ª Quinzena (${item.competencia})`,
      lines: out,
      accent: palette.primary
    });
  }

  if (interpMes.length > 0) {
    const out: string[] = [];
    interpMes.forEach((p, idx) => {
      out.push(...doc.splitTextToSize(p, 158));
      if (idx < interpMes.length - 1) out.push('');
    });
    blocks.push({
      title: `Resumo Astrológico do Mês pela Bianca (${item.competencia})`,
      lines: out,
      accent: palette.primary
    });
  }

  if (focoPrincipal) {
    const out = doc.splitTextToSize(focoPrincipal, 158) as string[];
    if (focoSegunda) {
      out.push('');
      out.push(...(doc.splitTextToSize(`2ª Quinzena: ${focoSegunda}`, 158) as string[]));
    }
    blocks.push({ title: 'Foco Astrológico Personalizado', lines: out, accent: palette.accent });
  }

  if (cuidados.length > 0) {
    const out: string[] = [];
    cuidados.forEach((c) => out.push(...(doc.splitTextToSize(c, 158) as string[])));
    blocks.push({ title: 'Cuidados e Pontos de Atenção', lines: out, accent: palette.primary });
  }

  if (diasAstrais || diasAtencao) {
    const out: string[] = [];
    if (diasAstrais) {
      out.push(...(doc.splitTextToSize(`Dias Astrais Favoráveis: ${diasAstrais}`, 158) as string[]));
    }
    if (diasAstrais && diasAtencao) out.push('');
    if (diasAtencao) {
      out.push(...(doc.splitTextToSize(`Dias de Atenção: ${diasAtencao}`, 158) as string[]));
    }
    blocks.push({ title: 'Datas-Chave do Ciclo', lines: out, accent: palette.accent });
  }

  if (direcionamento.length > 0) {
    const out: string[] = [];
    direcionamento.forEach((d) => out.push(...(doc.splitTextToSize(d, 158) as string[])));
    blocks.push({ title: 'Direcionamento Prático', lines: out, accent: palette.primary });
  }

  if (pergunta || palavra) {
    const out: string[] = [];
    if (pergunta) {
      out.push(...(doc.splitTextToSize(`Pergunta para o Diário: "${pergunta}"`, 158) as string[]));
    }
    if (pergunta && palavra) out.push('');
    if (palavra) {
      out.push(`Palavra de Ordem: ${palavra.toUpperCase()}`);
    }
    blocks.push({ title: 'Chave de Reflexão & Palavra de Ordem', lines: out, accent: palette.accent });
  }

  if (blocks.length === 0) {
    return opts.startPageNum;
  }

  let currentPageNum = opts.startPageNum;
  let y = 38;
  const maxY = 276;
  const lineH = 4.9;

  const startBiancaPage = (isContinuation: boolean) => {
    doc.addPage();
    doc.setFillColor(...palette.bg);
    doc.rect(0, 0, 210, 297, 'F');

    doc.setTextColor(...palette.primary);
    doc.setFont('times', 'bold');
    doc.setFontSize(15.5);
    const title = opts.sectionTitle || 'ANÁLISE, RESUMO & CHECKPOINTS DA BIANCA';
    doc.text(isContinuation ? `${title} (Continuação)` : title, 20, 25);
    doc.setDrawColor(...palette.accent);
    doc.setLineWidth(0.6);
    doc.line(20, 29, 190, 29);

    drawFooter(doc, footerLeft, '@tofoli.bianca', currentPageNum);
    currentPageNum += 1;
    y = 37;
  };

  startBiancaPage(false);

  blocks.forEach((blk) => {
    let cursor = 0;
    let isPart = false;

    while (cursor < blk.lines.length) {
      const headerH = 12.5;
      const bottomPad = 5.5;
      let available = maxY - y;

      if (available < headerH + lineH * 2 + bottomPad) {
        startBiancaPage(true);
        available = maxY - y;
      }

      const maxLinesHere = Math.max(1, Math.floor((available - headerH - bottomPad) / lineH));
      const chunk = blk.lines.slice(cursor, cursor + maxLinesHere);
      const cardH = Math.max(22, headerH + chunk.length * lineH + bottomPad);

      doc.setFillColor(...palette.cardBg);
      doc.roundedRect(20, y, 170, cardH, 3, 3, 'F');
      doc.setFillColor(...(blk.accent || palette.accent));
      doc.rect(20, y, 1.8, cardH, 'F');

      doc.setFont('times', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(...palette.primary);
      doc.text(isPart ? `${blk.title} (Continuação)` : blk.title, 26, y + 7.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.8);
      doc.setTextColor(...palette.text);
      doc.text(chunk, 26, y + 13.5);

      y += cardH + 5;
      cursor += chunk.length;
      isPart = true;
    }
  });

  return currentPageNum;
}

// ============================================================================
// 1. BÚSSOLA AMOROSA (FICHA TÉCNICA v1: 6 PÁGINAS COMPLETO / 5 PARCIAL)
// ============================================================================
const AMOROSA_EPIGRAFES = [
  { texto: 'Amar não é olhar um para o outro, mas olhar juntos na mesma direção.', autor: 'Antoine de Saint-Exupéry' },
  { texto: 'O amor verdadeiro começa quando nada é esperado em troca.', autor: 'Simone Weil' },
  { texto: 'Cuidar do que sentimos é o primeiro gesto de coragem diante de qualquer vínculo.', autor: 'Clarice Lispector' },
  { texto: 'A liberdade não é a ausência de vínculos, mas a escolha consciente de onde permanecer.', autor: 'bell hooks' }
];

export async function generateAmorosaPdf(
  item: BussolaItem,
  contact?: CRMContactDetail,
  transit?: AstrologicalTransitMonth
): Promise<{ file: File; blob: Blob; fileName: string }> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const briefing: BussolaBriefingSubmission | undefined =
    item.briefingSnapshot || contact?.bussolaBriefings?.amorosa;
  const summary = contact ? buildAstroBriefingSummaryForContact(contact, 'amorosa') : null;
  const chart = summary?.chart || null;
  const modo = summary?.amorosaModo || (briefing?.id6OrigemHorario === 'nao_sei' ? 'parcial' : 'completo');
  const isParcial = modo === 'parcial';

  const nomeCapa = briefing?.id1NomeCapa || item.nomeCliente || 'Consulente';
  const apelido = briefing?.id2Apelido || item.apelidoCliente || nomeCapa.split(' ')[0];
  const trat = briefing?.id3Tratamento || (item.generoCalibrado === 'Masculino' ? 'masculino' : 'feminino');
  const mesAno = monthYearPt(item.competencia);

  const venusObj = chart?.planets.find((p) => p.name === 'Vênus');
  const luaObj = chart?.planets.find((p) => p.name === 'Lua');
  const venusSign = venusObj?.sign || contact?.venus || item.sol || 'Touro';
  const venusHouse = venusObj?.house || 5;
  const luaSign = luaObj?.sign || contact?.lua || item.lua || 'Câncer';
  const luaHouse = luaObj?.house || 4;
  const ascSign = chart?.ascendantSign || contact?.ascendente || item.ascendente || 'Libra';
  const descSign = chart?.houses?.[6]?.sign || 'Áries';
  const casa7Sign = descSign;
  const regente7 = SIGN_METADATA[casa7Sign]?.regente || 'Vênus';
  const regente7Planet = chart?.planets.find((p) => p.name === regente7);
  const casaRegente7 = regente7Planet?.house || 7;
  const temaCasaRegente7 = HOUSE_THEMES_AFETIVO[casaRegente7] || 'parceria e compromisso';

  const q1Label = resolveAnswerLabels('amorosa', 'q1', briefing?.answers?.q1) || 'a sua forma de amar';
  const q2Label = resolveAnswerLabels('amorosa', 'q2', briefing?.answers?.q2) || 'o seu momento afetivo atual';
  const q3Label = resolveAnswerLabels('amorosa', 'q3', briefing?.answers?.q3) || 'atenção de verdade e cuidado presente';
  const q4Label = resolveAnswerLabels('amorosa', 'q4', briefing?.answers?.q4) || 'falta de conversa clara';
  const q5Label = resolveAnswerLabels('amorosa', 'q5', briefing?.answers?.q5);

  const c6 = summary?.c6Affection;
  const c6Text =
    c6 && c6.status !== 'nao_identificavel'
      ? `Linguagem de afeto: seu mapa aponta tendência para ${c6.dimensoes.join(' e ')}, mostrando como o seu carinho ganha forma concreta no dia a dia.`
      : null;

  const AZUL_PROFUNDO: RGB = [14, 19, 41]; // #0E1329
  const DOURADO: RGB = [203, 162, 75]; // #CBA24B
  const AZUL_CLARO: RGB = [227, 232, 242]; // #E3E8F2
  const ROXO_ESCURO: RGB = [43, 37, 102]; // #2B2566

  // ---------- PÁGINA 1: CAPA ----------
  doc.setFillColor(...AZUL_PROFUNDO);
  doc.rect(0, 0, 210, 297, 'F');
  doc.setDrawColor(...DOURADO);
  doc.setLineWidth(0.5);
  doc.rect(12, 12, 186, 273);

  // Lua e constelação delicada em traço dourado
  doc.setDrawColor(...DOURADO);
  doc.circle(105, 62, 14, 'S');
  doc.setFillColor(...AZUL_PROFUNDO);
  doc.circle(111, 59, 12, 'F');

  doc.setTextColor(...DOURADO);
  doc.setFont('times', 'bold');
  doc.setFontSize(28);
  doc.text('BÚSSOLA AMOROSA', 105, 112, { align: 'center' });

  doc.setTextColor(235, 235, 245);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.text('Descubra como você ama, o que procura e como se relaciona', 105, 125, { align: 'center' });

  doc.setTextColor(...DOURADO);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('PREPARADO ESPECIALMENTE PARA:', 105, 165, { align: 'center' });

  doc.setTextColor(255, 255, 255);
  doc.setFont('times', 'bold');
  doc.setFontSize(22);
  doc.text(cleanNoEmDash(nomeCapa), 105, 179, { align: 'center' });

  doc.setTextColor(...DOURADO);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text('Por Bianca Tofoli', 105, 198, { align: 'center' });

  doc.setTextColor(200, 205, 220);
  doc.setFontSize(9.5);
  doc.text(`${mesAno}  ·  @tofoli.bianca  ·  casa6`, 105, 272, { align: 'center' });

  // Helper de página de pilar
  const renderPillarPage = (opts: {
    pageNum: number;
    header: string;
    epigrafe: { texto: string; autor: string };
    aberturaParcial?: string;
    p1: string;
    p2: string;
    linguagemAfeto?: string | null;
    caracteristicas: { titulo: string; texto: string }[];
    pontoAtencao: string;
  }) => {
    doc.addPage();
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, 210, 297, 'F');

    doc.setTextColor(...AZUL_PROFUNDO);
    doc.setFont('times', 'bold');
    doc.setFontSize(17);
    doc.text(cleanNoEmDash(opts.header), 20, 26);

    doc.setDrawColor(...DOURADO);
    doc.setLineWidth(0.6);
    doc.line(20, 30, 190, 30);

    // Epígrafe alinhada à direita
    doc.setFont('times', 'italic');
    doc.setFontSize(11.5);
    doc.setTextColor(...AZUL_PROFUNDO);
    const epiLines = doc.splitTextToSize(`“${cleanNoEmDash(opts.epigrafe.texto)}”`, 135);
    doc.text(epiLines, 190, 40, { align: 'right' });
    let y = 40 + epiLines.length * 5.2;
    doc.setFont('times', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...DOURADO);
    doc.text(opts.epigrafe.autor, 190, y + 2, { align: 'right' });
    y += 12;

    if (opts.aberturaParcial) {
      doc.setFillColor(...AZUL_CLARO);
      const abLines = doc.splitTextToSize(cleanNoEmDash(opts.aberturaParcial), 160);
      const abH = abLines.length * 5.2 + 8;
      doc.roundedRect(20, y, 170, abH, 3, 3, 'F');
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(10);
      doc.setTextColor(...AZUL_PROFUNDO);
      doc.text(abLines, 25, y + 6.5);
      y += abH + 7;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11.5);
    doc.setTextColor(...AZUL_PROFUNDO);
    const p1Lines = doc.splitTextToSize(cleanNoEmDash(opts.p1), 170);
    doc.text(p1Lines, 20, y);
    y += p1Lines.length * 5.8 + 5;

    const p2Lines = doc.splitTextToSize(cleanNoEmDash(opts.p2), 170);
    doc.text(p2Lines, 20, y);
    y += p2Lines.length * 5.8 + 6;

    if (opts.linguagemAfeto) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(10.8);
      doc.setTextColor(...ROXO_ESCURO);
      const lfLines = doc.splitTextToSize(cleanNoEmDash(opts.linguagemAfeto), 170);
      doc.text(lfLines, 20, y);
      y += lfLines.length * 5.4 + 6;
    }

    // Cartão azul claro com barra dourada 4.5pt (1.6mm)
    const cardTextBlocks = opts.caracteristicas.map((c) =>
      doc.splitTextToSize(`${cleanNoEmDash(c.titulo)}: ${cleanNoEmDash(c.texto)}`, 158)
    );
    const cardTotalLines = cardTextBlocks.reduce((acc, b) => acc + b.length, 0);
    const cardH = Math.max(40, cardTotalLines * 5.2 + opts.caracteristicas.length * 4 + 10);
    doc.setFillColor(...AZUL_CLARO);
    doc.roundedRect(20, y, 170, cardH, 3, 3, 'F');
    doc.setFillColor(...DOURADO);
    doc.rect(20, y, 1.8, cardH, 'F');

    let cy = y + 8;
    opts.caracteristicas.forEach((c, idx) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(...AZUL_PROFUNDO);
      const lines = cardTextBlocks[idx];
      doc.setFont('helvetica', 'normal');
      doc.text(lines, 26, cy);
      cy += lines.length * 5.2 + 4;
    });
    y += cardH + 7;

    // Faixa Ponto de atenção com borda roxa fina
    const paLines = doc.splitTextToSize(`Ponto de atenção: ${cleanNoEmDash(opts.pontoAtencao)}`, 160);
    const paH = paLines.length * 5.2 + 10;
    doc.setDrawColor(...ROXO_ESCURO);
    doc.setLineWidth(0.5);
    doc.roundedRect(20, y, 170, paH, 3, 3, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...ROXO_ESCURO);
    doc.text(paLines, 25, y + 7);

    drawFooter(doc, 'casa6  ·  Bússola Amorosa', '@tofoli.bianca', opts.pageNum);
  };

  // ---------- PILAR 01: VÊNUS ----------
  const venusIntro = isParcial
    ? `A sua Vênus no signo de ${venusSign} mostra um jeito muito próprio de demonstrar carinho, criar interesse e valorizar a troca com quem está com você.`
    : `A sua Vênus no signo de ${venusSign}, na Casa ${NUMBER_EXTENSO[venusHouse] || venusHouse}, mostra como você demonstra afeto, se conecta e expressa o que valoriza numa parceria.`;

  const venusP2 = `No momento que você vive (${q2Label.toLowerCase()}), existe uma tendência a buscar coerência entre o que oferece e o que recebe. Como você contou que se sente mais ${formatPronoun(trat, 'amada', 'amado', 'valorizada(o)')} com ${q3Label.toLowerCase()}, vale observar se a sua forma de demonstrar carinho já comunica claramente essa necessidade para a outra pessoa.`;

  renderPillarPage({
    pageNum: 2,
    header: 'PILAR 01 | Vênus: Como Você Ama',
    epigrafe: AMOROSA_EPIGRAFES[0],
    aberturaParcial: isParcial
      ? 'Sem o horário de nascimento, não dá para calcular com segurança o seu Ascendente nem a casa dos relacionamentos. Por isso, esta Bússola traz a leitura de Vênus e da Lua pelos signos, que já dizem muito sobre como você ama e do que precisa.'
      : undefined,
    p1: venusIntro,
    p2: venusP2,
    linguagemAfeto: c6Text,
    caracteristicas: [
      { titulo: 'Jeito de demonstrar', texto: `Com Vênus em ${venusSign}, seu carinho aparece em gestos consistentes, atenção real e escolhas que refletem o seu valor.` },
      { titulo: 'O que você valoriza', texto: `Você tende a valorizar vínculos verdadeiros onde ${q3Label.toLowerCase()} faz parte da convivência cotidiana.` },
      { titulo: 'Como se conecta', texto: 'A aproximação cresce quando há espaço para autenticidade sem precisar performar ou adivinhar expectativas.' }
    ],
    pontoAtencao: `Vale observar o desgaste ligado a ${q4Label.toLowerCase()}, evitando silenciar o que importa ou assumir mais responsabilidade emocional do que cabe a uma só pessoa.`
  });

  if (!isParcial) {
    // ---------- PILAR 02: CASA 7 ----------
    renderPillarPage({
      pageNum: 3,
      header: 'PILAR 02 | Casa 7: Quem Você Busca',
      epigrafe: AMOROSA_EPIGRAFES[1],
      p1: `A sua Casa sete está no signo de ${casa7Sign}, com regência de ${regente7} na Casa ${NUMBER_EXTENSO[casaRegente7] || casaRegente7}. Esse posicionamento funciona como o espelho das suas parcerias e indica que o encontro com o outro tende a se fortalecer em contextos ligados a ${temaCasaRegente7}.`,
      p2: `Mais do que buscar um perfil pronto, existe uma tendência a se interessar por parcerias que tragam clareza, presença e movimento real. ${q5Label ? `Quanto ao padrão que você percebe (${q5Label.toLowerCase()}), vale observar como ele aparece antes mesmo de o vínculo se aprofundar.` : 'Observar com calma o ritmo da convivência ajuda a escolher parcerias que favorecem o seu crescimento.'}`,
      caracteristicas: [
        { titulo: 'O que desperta interesse', texto: `A energia de ${casa7Sign} na Casa sete convida vínculos com identidade própria, diálogo honesto e presença concreta.` },
        { titulo: 'Dinâmica buscada', texto: `A regência ligada a ${temaCasaRegente7} mostra que compartilhar valores e planos práticos fortalece a confiança.` },
        { titulo: 'O que favorece crescimento', texto: 'Parcerias em que cada pessoa sustenta o próprio espaço enquanto constrói combinados claros a dois.' }
      ],
      pontoAtencao: 'Evite confundir intensidade inicial com disponibilidade emocional real. Observe constância nos pequenos gestos antes de investir toda a sua energia.'
    });
  }

  // ---------- PILAR 03 (ou 02 no parcial): LUA ----------
  const luaP1 = isParcial
    ? `A sua Lua no signo de ${luaSign} é o seu porto seguro e revela o que acalma o seu coração quando você se sente vulnerável ou precisa de acolhimento.`
    : `A sua Lua no signo de ${luaSign}, na Casa ${NUMBER_EXTENSO[luaHouse] || luaHouse}, é o seu porto seguro e mostra o que faz você se sentir acolhida(o) e em paz dentro de um vínculo.`;

  const venusLuaAspect = chart?.aspects.find(
    (a) => (a.planet1 === 'Vênus' && a.planet2 === 'Lua') || (a.planet1 === 'Lua' && a.planet2 === 'Vênus')
  );
  const luaP2 = `Quando surge um conflito ou desgaste ligado a ${q4Label.toLowerCase()}, você pode perceber uma reação automática de proteção. ${venusLuaAspect ? `No seu mapa, Vênus ${translateAspectForText(venusLuaAspect.type)} a Lua, convidando você a nomear o que precisa antes que o cansaço acumule.` : 'Falar com clareza sobre o que acalma o seu ritmo ajuda a outra pessoa a cuidar melhor do vínculo.'}`;

  renderPillarPage({
    pageNum: isParcial ? 3 : 4,
    header: isParcial ? 'PILAR 02 | Lua: Suas Necessidades Emocionais' : 'PILAR 03 | Lua: Suas Necessidades Emocionais',
    epigrafe: AMOROSA_EPIGRAFES[2],
    p1: luaP1,
    p2: luaP2,
    caracteristicas: [
      { titulo: 'O que traz segurança', texto: `A Lua em ${luaSign} pede previsibilidade emocional, escuta sincera e um ambiente onde você pode baixar a guarda.` },
      { titulo: 'Como pede cuidado', texto: 'Em vez de esperar que a parceria adivinhe, transformar necessidades em pedidos simples evita mágoas silenciosas.' },
      { titulo: 'Como atravessa conflitos', texto: 'Fazer uma pausa breve para organizar o sentimento antes da conversa reduz ruídos e preserva o respeito.' }
    ],
    pontoAtencao: `Fique atenta(o) aos sinais de desgaste ligados a ${q4Label.toLowerCase()}. Nomear limites cedo protege o vínculo e o seu descanso emocional.`
  });

  if (!isParcial) {
    // ---------- PILAR 04: ASCENDENTE / DESCENDENTE ----------
    renderPillarPage({
      pageNum: 5,
      header: 'PILAR 04 | Ascendente: Como Você se Apresenta',
      epigrafe: AMOROSA_EPIGRAFES[3],
      p1: `O seu Ascendente no signo de ${ascSign} funciona como a sua capa e molda a primeira impressão que você transmite diante de novas conexões. Ele mostra o ritmo com que você se aproxima e testa o terreno antes de se abrir por inteiro.`,
      p2: `No eixo com o Descendente em ${descSign}, existe um convite constante de equilíbrio entre a sua individualidade e a vida em parceria. Você tende a buscar no outro qualidades complementares, e o vínculo fica mais leve quando você não precisa abrir mão de quem é para manter a paz.`,
      caracteristicas: [
        { titulo: 'Primeira impressão', texto: `O Ascendente em ${ascSign} transmite presença marcante e mostra rapidamente como você se posiciona no encontro.` },
        { titulo: 'Postura em novas conexões', texto: 'Respeitar o seu tempo de aproximação permite filtrar afinidades reais sem pressa.' },
        { titulo: 'Equilíbrio entre eu e nós', texto: `Integrar ${ascSign} com ${descSign} significa sustentar seus próprios projetos enquanto constrói parceria.` }
      ],
      pontoAtencao: 'Observe se você está se adaptando demais para evitar atrito ou fechando a porta rápido demais para não correr risco de frustração.'
    });
  } else {
    // ---------- PÁGINA 4 DO MODO PARCIAL: O QUE O HORÁRIO PODE REVELAR ----------
    doc.addPage();
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, 210, 297, 'F');
    doc.setTextColor(...AZUL_PROFUNDO);
    doc.setFont('times', 'bold');
    doc.setFontSize(17);
    doc.text('O que o seu horário pode revelar', 20, 32);
    doc.setDrawColor(...DOURADO);
    doc.line(20, 36, 190, 36);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11.5);
    const partialTxt = doc.splitTextToSize(
      'O horário exato de nascimento permite calcular com precisão o seu Ascendente, o Descendente e a Casa sete, que revelam a forma como você se apresenta nas conexões e a dinâmica que tende a buscar em uma parceria. Caso você ainda não tenha esse dado, é possível solicitar a certidão de nascimento de inteiro teor diretamente no cartório onde o registro foi feito. Assim que tiver o horário confirmado, vale revisitar esta leitura para completar os quatro pilares da sua Bússola Amorosa.',
      170
    );
    doc.text(partialTxt, 20, 50);
    drawFooter(doc, 'casa6  ·  Bússola Amorosa', '@tofoli.bianca', 4);
  }

  // ---------- PÁGINAS EXTRA: RESUMO, CHECKPOINTS & ANÁLISE PERSONALIZADA DA BIANCA ----------
  const nextAmorosaPage = appendBiancaNotesAndCheckpointsPages(doc, {
    item,
    transit,
    startPageNum: isParcial ? 5 : 6,
    footerLeft: 'casa6  ·  Bússola Amorosa',
    sectionTitle: 'ANÁLISE, RESUMO & CHECKPOINTS DA BIANCA',
    palette: {
      bg: [255, 255, 255],
      primary: AZUL_PROFUNDO,
      accent: DOURADO,
      cardBg: AZUL_CLARO,
      text: AZUL_PROFUNDO
    }
  });

  // ---------- PÁGINA FINAL: SÍNTESE + 3 PRÁTICAS + CONVITE FIXO ----------
  const synthPage = nextAmorosaPage;
  doc.addPage();
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, 210, 297, 'F');

  doc.setTextColor(...AZUL_PROFUNDO);
  doc.setFont('times', 'bold');
  doc.setFontSize(17);
  doc.text('SÍNTESE | A Sua Bússola Amorosa', 20, 25);
  doc.setDrawColor(...DOURADO);
  doc.line(20, 29, 190, 29);

  const synthBody = cleanNoEmDash(
    `${apelido}, olhando para o que você mais deseja compreender agora (${q1Label.toLowerCase()}), o seu mapa mostra uma combinação rica entre Vênus em ${venusSign} e Lua em ${luaSign}. Você tende a oferecer afeto com verdade e precisa de reciprocidade clara para se sentir em paz. Mais do que buscar perfeição, o caminho é observar como você expressa o que precisa no dia a dia e escolher vínculos que respeitem o seu ritmo emocional.`
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(...AZUL_PROFUNDO);
  const sLines = doc.splitTextToSize(synthBody, 170);
  doc.text(sLines, 20, 38);
  let y = 38 + sLines.length * 5.5 + 6;

  doc.setFont('times', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...ROXO_ESCURO);
  doc.text('Três práticas para os próximos dias', 20, y);
  y += 7;

  const praticas = [
    `1. Na próxima conversa importante sobre ${q1Label.toLowerCase()}, diga em uma frase simples o que você realmente sente antes de reagir.`,
    `2. Quando notar o desgaste ligado a ${q4Label.toLowerCase()}, faça uma pausa de dez minutos e nomeie qual limite precisa ser combinado.`,
    `3. Escolha um gesto concreto nesta semana para pedir claramente o que faz você se sentir valorizada(o), sem esperar que a outra pessoa adivinhe.`
  ];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(...AZUL_PROFUNDO);
  praticas.forEach((p) => {
    const pl = doc.splitTextToSize(cleanNoEmDash(p), 166);
    doc.text(pl, 22, y);
    y += pl.length * 5 + 3.5;
  });

  y += 3;
  doc.setFont('times', 'bolditalic');
  doc.setFontSize(11.5);
  doc.setTextColor(...ROXO_ESCURO);
  doc.text('Para refletir: O que mudaria nas suas relações se você pedisse com clareza o mesmo cuidado que oferece?', 20, y, { maxWidth: 170 });
  y += 14;

  if (modo === 'completo_com_aviso') {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(113, 113, 122);
    const avLines = doc.splitTextToSize(
      'Como o seu horário de nascimento é aproximado, o Ascendente e a Casa 7 podem ter alguma variação. Se um dia você confirmar o horário exato, vale revisitar essa leitura.',
      170
    );
    doc.text(avLines, 20, y);
    y += avLines.length * 4.6 + 4;
  }

  // Bloco fixo de convite para consulta (texto exato da Ficha Técnica v1)
  const boxY = Math.max(y + 2, 182);
  doc.setFillColor(...AZUL_PROFUNDO);
  doc.roundedRect(20, boxY, 170, 92, 4, 4, 'F');
  doc.setDrawColor(...DOURADO);
  doc.setLineWidth(0.5);
  doc.roundedRect(22, boxY + 2, 166, 88, 3, 3, 'S');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const conviteText =
    'Sua bússola aponta caminhos. Você escolhe como percorrê-los. Seu mapa astral tem muito mais a revelar sobre suas relações, seus padrões emocionais, suas escolhas e a maneira como você constrói vínculos. Esta Bússola é um primeiro passo para compreender sua dinâmica afetiva. Se deseja aprofundar essa leitura, explorar outros aspectos do seu mapa e compreender questões específicas da sua história, podemos fazer isso em uma consulta individual comigo. Vamos olhar para além da bússola?';
  const cLines = doc.splitTextToSize(conviteText, 154);
  doc.text(cLines, 28, boxY + 13);

  // Botão dourado clicável
  const btnY = boxY + 56;
  doc.setFillColor(...DOURADO);
  doc.roundedRect(55, btnY, 100, 12, 6, 6, 'F');
  doc.setTextColor(...AZUL_PROFUNDO);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.textWithLink('Agendar minha consulta', 105, btnY + 7.8, {
    align: 'center',
    url: 'https://casa6.com.br/atendimentos'
  });

  doc.setTextColor(220, 224, 238);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Bianca Tofoli · @tofoli.bianca · Casa6, Autoconhecimento através da astrologia.', 105, boxY + 80, {
    align: 'center'
  });

  drawFooter(doc, 'casa6  ·  Bússola Amorosa', '@tofoli.bianca', synthPage);

  const safeName = nomeCapa.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '_');
  const fileName = `Bussola_Amorosa_${safeName}.pdf`;
  const blob = doc.output('blob');
  return { file: new File([blob], fileName, { type: 'application/pdf' }), blob, fileName };
}

// ============================================================================
// 2. BÚSSOLA PROFISSIONAL (FICHA TÉCNICA v2: DOSSIÊ 11 PÁGINAS A4)
// ============================================================================
const PROF_EPIGRAFES = [
  { texto: 'O trabalho bem feito nasce quando reconhecemos o nosso ritmo antes de acelerar o passo.', autor: 'Hannah Arendt' },
  { texto: 'Liderar é criar clareza onde antes havia apenas pressa e ruído.', autor: 'Peter Drucker' },
  { texto: 'A coragem de ouvir o próprio cansaço é parte essencial de toda construção duradoura.', autor: 'Clarice Lispector' },
  { texto: 'A disciplina mais sustentável é aquela que respeita o corpo e a mente que a executam.', autor: 'Sêneca' },
  { texto: 'Valorizar o próprio ofício começa no instante em que você reconhece o que faz com naturalidade.', autor: 'Virginia Woolf' },
  { texto: 'O tempo não é obstáculo para quem constrói com método e paciência.', autor: 'Marco Aurélio' },
  { texto: 'O legado se revela na soma silenciosa das escolhas coerentes de cada semana.', autor: 'Viktor Frankl' },
  { texto: 'Toda transição pede menos pressa por garantias e mais fidelidade ao próximo passo viável.', autor: 'Simone de Beauvoir' },
  { texto: 'Planejar é transformar intenção em passos que cabem na semana real.', autor: 'Stephen Covey' },
  { texto: 'Você não precisa enxergar a estrada inteira para dar o próximo passo com firmeza.', autor: 'Martin Luther King Jr.' }
];

export async function generateProfissionalPdf(
  item: BussolaItem,
  contact?: CRMContactDetail,
  transit?: AstrologicalTransitMonth
): Promise<{ file: File; blob: Blob; fileName: string }> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const briefing: BussolaBriefingSubmission | undefined =
    item.briefingSnapshot || contact?.bussolaBriefings?.profissional;
  const summary = contact ? buildAstroBriefingSummaryForContact(contact, 'profissional') : null;
  const chart = summary?.chart || null;
  const b8 = summary?.b8Plan || {
    duracaoTotal: 'Cerca de 4 meses',
    ritmoPassos: 'Um passo por vez, cerca de 3 semanas cada',
    horasSemanaLabel: '2h a 5h por semana',
    escopoFinanceiro: 'Foco em posicionamento, visibilidade e negociação de valor.',
    tituloPlano: 'Plano Estratégico em 5 Passos'
  };

  const nomeCapa = briefing?.id1NomeCapa || item.nomeCliente || 'Consulente';
  const apelido = briefing?.id2Apelido || item.apelidoCliente || nomeCapa.split(' ')[0];
  const trat = briefing?.id3Tratamento || (item.generoCalibrado === 'Masculino' ? 'masculino' : 'feminino');
  const mesAno = monthYearPt(item.competencia);

  const solSign = chart?.sunSign || item.sol || 'Touro';
  const luaSign = chart?.moonSign || item.lua || 'Escorpião';
  const ascSign = chart?.ascendantSign || item.ascendente || 'Leão';
  const mcSign = chart?.midheavenSign || contact?.meioDoCeu || 'Touro';
  const casa2Sign = chart?.houses?.[1]?.sign || 'Virgem';
  const casa6Sign = chart?.houses?.[5]?.sign || 'Capricórnio';
  const saturnoSign = chart?.planets.find((p) => p.name === 'Saturno')?.sign || contact?.saturno || 'Capricórnio';
  const quironSign = chart?.planets.find((p) => p.name === 'Quíron')?.sign || contact?.quiron || 'Peixes';

  const q1 = String(briefing?.answers?.q1 || 'clarear o próximo passo da sua carreira com mais segurança');
  const q3 = String(briefing?.answers?.q3 || 'sua trajetória profissional construída até aqui');
  const q4Cargo = String(briefing?.answers?.q4_cargo || 'sua atuação atual');
  const q5Label = resolveAnswerLabels('profissional', 'q5', briefing?.answers?.q5) || 'momento de ajuste e expansão';
  const q6 = String(briefing?.answers?.q6 || 'o desgaste acumulado e a busca por mais sentido na rotina');
  const q7Label = resolveAnswerLabels('profissional', 'q7', briefing?.answers?.q7) || 'autonomia com clareza de metas';
  const q8Label = resolveAnswerLabels('profissional', 'q8', briefing?.answers?.q8) || 'sobrecarga e falta de clareza';
  const q11 = String(briefing?.answers?.q11 || 'sua capacidade de organizar ideias e resolver problemas complexos');
  const q13 = String(briefing?.answers?.q13 || 'construir um trabalho com impacto real e qualidade de vida');

  const MARINHO: RGB = [14, 19, 41]; // #0E1329
  const OURO: RGB = [203, 162, 75]; // #CBA24B
  const CREME: RGB = [250, 245, 235]; // #FAF5EB

  // ---------- PÁGINA 01: CAPA ----------
  doc.setFillColor(...MARINHO);
  doc.rect(0, 0, 210, 297, 'F');
  doc.setDrawColor(...OURO);
  doc.setLineWidth(0.5);
  doc.rect(10, 10, 190, 277);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('CASA6  ·  MAPEAMENTO ESTRATÉGICO DE CARREIRA', 22, 48);

  doc.setTextColor(...OURO);
  doc.setFont('times', 'bold');
  doc.setFontSize(30);
  doc.text('BÚSSOLA PROFISSIONAL', 22, 66);

  doc.setTextColor(235, 235, 242);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(13);
  doc.text('Mapeamento Astral de Carreira & Propósito', 22, 78);

  doc.setTextColor(...OURO);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('PREPARADO ESPECIALMENTE PARA:', 22, 130);

  doc.setTextColor(255, 255, 255);
  doc.setFont('times', 'bold');
  doc.setFontSize(22);
  doc.text(cleanNoEmDash(nomeCapa), 22, 144);

  doc.setTextColor(...OURO);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text('Por Bianca Tofoli', 22, 160);

  doc.setTextColor(200, 205, 220);
  doc.setFontSize(9.5);
  doc.text(`${mesAno}  ·  casa6 Astrologia`, 22, 274);

  const renderSectionPage = (opts: {
    pageNum: number;
    header: string;
    epigrafe: { texto: string; autor: string };
    paragraphs: string[];
    cardTopics: { title: string; text: string }[];
  }) => {
    doc.addPage();
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, 210, 297, 'F');

    doc.setTextColor(...MARINHO);
    doc.setFont('times', 'bold');
    doc.setFontSize(15.5);
    doc.text(cleanNoEmDash(opts.header), 20, 25);
    doc.setDrawColor(...OURO);
    doc.setLineWidth(0.5);
    doc.line(20, 29, 190, 29);

    doc.setFont('times', 'italic');
    doc.setFontSize(11);
    doc.setTextColor(...MARINHO);
    const epi = doc.splitTextToSize(`“${cleanNoEmDash(opts.epigrafe.texto)}”`, 138);
    doc.text(epi, 190, 38, { align: 'right' });
    let y = 38 + epi.length * 5;
    doc.setFont('times', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...OURO);
    doc.text(opts.epigrafe.autor, 190, y + 2, { align: 'right' });
    y += 12;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.8);
    doc.setTextColor(...MARINHO);
    opts.paragraphs.forEach((p) => {
      const lines = doc.splitTextToSize(cleanNoEmDash(p), 170);
      doc.text(lines, 20, y);
      y += lines.length * 5.2 + 5.5;
    });

    // Cartão ancorado no rodapé (fundo creme #FAF5EB + barra dourada 4.5pt)
    const blocks = opts.cardTopics.map((t) =>
      doc.splitTextToSize(`${cleanNoEmDash(t.title)}: ${cleanNoEmDash(t.text)}`, 158)
    );
    const totalL = blocks.reduce((a, b) => a + b.length, 0);
    const cardH = Math.max(46, totalL * 4.8 + opts.cardTopics.length * 4 + 10);
    const cardY = Math.max(y + 4, 275 - cardH);
    doc.setFillColor(...CREME);
    doc.roundedRect(20, cardY, 170, cardH, 3, 3, 'F');
    doc.setFillColor(...OURO);
    doc.rect(20, cardY, 1.8, cardH, 'F');

    let cy = cardY + 8;
    blocks.forEach((lines) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.8);
      doc.setTextColor(...MARINHO);
      doc.text(lines, 26, cy);
      cy += lines.length * 4.8 + 4;
    });

    drawFooter(doc, 'casa6  ·  Bússola Profissional', '@tofoli.bianca', opts.pageNum);
  };

  // Páginas 02 a 09 (Seções 01 a 08 Parte 1)
  renderSectionPage({
    pageNum: 2,
    header: 'SEÇÃO 01 | Introdução & O Seu GPS Astrológico',
    epigrafe: PROF_EPIGRAFES[0],
    paragraphs: [
      `O seu Ascendente no signo de ${ascSign} funciona como a sua capa profissional e define como você se apresenta logo nos primeiros contatos de trabalho. Nada da bagagem que você construiu (${q3.slice(0, 140)}) foi em vão: ela já expressa a força desse posicionamento.`,
      `A regência do seu Ascendente mostra para onde a sua energia tende a fluir quando você toma iniciativa. O elemento dominante do seu mapa reforça a sua assinatura natural de entrega e pede cuidado com excessos de ritmo.`,
      `Na fase que você vive agora (${q5Label.toLowerCase()}), este dossiê funciona como um GPS prático para responder à sua grande questão: ${q1}.`
    ],
    cardTopics: [
      { title: 'A força da sua capa', text: `Seu Ascendente em ${ascSign} sustenta presença clara e iniciativa nos ambientes em que atua.` },
      { title: 'Síntese entre bagagem e mapa', text: 'Sua experiência acumulada serve de base sólida para a próxima etapa sem precisar recomeçar do zero.' },
      { title: 'Direção geral', text: 'Alinhar ritmo de trabalho, valorização e escolhas concretas que caibam na sua semana real.' }
    ]
  });

  renderSectionPage({
    pageNum: 3,
    header: 'SEÇÃO 02 | Sua Essência Profissional & Liderança',
    epigrafe: PROF_EPIGRAFES[1],
    paragraphs: [
      `O seu Sol no signo de ${solSign} representa o núcleo da sua presença profissional e dialoga diretamente com aquilo que as pessoas já reconhecem em você: ${q11.slice(0, 150)}.`,
      'A forma como você organiza ideias, comunica decisões e conduz projetos tende a ganhar força quando existe clareza de papel e espaço para exercitar sua autoria com constância.',
      'Sobre visibilidade e liderança, o seu mapa mostra que autoridade verdadeira nasce da consistência do seu trabalho e não de teatro corporativo. Assumir o espaço que faz sentido para o seu momento reduz o desgaste.'
    ],
    cardTopics: [
      { title: 'Estilo de liderança', text: `Com Sol em ${solSign}, você influencia melhor pela coerência, clareza de critério e presença firme.` },
      { title: 'Força de execução', text: 'Seus talentos naturais geram mais impacto quando aplicados em problemas reais e objetivos claros.' },
      { title: 'Comunicação', text: 'Traduzir prioridades em combinados diretos fortalece o respeito profissional ao seu redor.' }
    ]
  });

  renderSectionPage({
    pageNum: 4,
    header: 'SEÇÃO 03 | Segurança Emocional no Trabalho',
    epigrafe: PROF_EPIGRAFES[2],
    paragraphs: [
      `A sua Lua no signo de ${luaSign} mostra o que acalma o seu sistema nervoso na rotina profissional. Respeitar essa necessidade emocional é o que sustenta a sua clareza ao longo dos meses.`,
      `Quando o incômodo atual (${q6.slice(0, 140)}) se acumula junto aos seus principais drenos (${q8Label.toLowerCase()}), o corpo sinaliza que o modelo atual pede ajuste de limites.`,
      `Cruzar o ambiente em que você rende melhor (${q7Label.toLowerCase()}) com a sua Lua ajuda a desenhar condições de trabalho que protegem a sua energia em vez de drená-la.`
    ],
    cardTopics: [
      { title: 'Necessidade emocional central', text: `Sua Lua em ${luaSign} pede segurança prática e respeito ao seu ritmo interno de processamento.` },
      { title: 'Como lidar com o gatilho', text: 'Reconhecer cedo os sinais de sobrecarga evita decisões impulsivas no pico do cansaço.' },
      { title: 'Força emocional no time', text: 'Quando está segura, você leva estabilidade, leitura lúcida e confiança para o ambiente.' }
    ]
  });

  renderSectionPage({
    pageNum: 5,
    header: 'SEÇÃO 04 | Seu Jeito de Trabalhar & A Rotina',
    epigrafe: PROF_EPIGRAFES[3],
    paragraphs: [
      `A sua Casa seis está no signo de ${casa6Sign} e descreve o seu escritório interno, os seus rituais diários e o cuidado com o corpo durante a semana de trabalho.`,
      `Na sua atuação atual (${q4Cargo}), o choque entre o seu ritmo natural (${q7Label.toLowerCase()}) e drenos como ${q8Label.toLowerCase()} explica boa parte da fadiga recente.`,
      'Três rituais práticos para testar já nesta semana: proteger um bloco de foco profundo de 90 minutos sem interrupções, revisar prioridades na sexta-feira e incluir pausas curtas entre reuniões.'
    ],
    cardTopics: [
      { title: 'Ritmo natural', text: `A Casa seis em ${casa6Sign} favorece método limpo, entregas com começo e fim e menos ruído operacional.` },
      { title: 'Gestão de energia', text: 'Agrupar tarefas parecidas reduz o custo mental de trocar de contexto o dia inteiro.' },
      { title: 'Organização que sustenta', text: 'Combinados claros de prazo e escopo protegem sua rotina de urgências artificiais.' }
    ]
  });

  renderSectionPage({
    pageNum: 6,
    header: 'SEÇÃO 05 | O Seu Valor, Dinheiro & Seus Talentos Naturais',
    epigrafe: PROF_EPIGRAFES[4],
    paragraphs: [
      `A sua Casa dois está no signo de ${casa2Sign} e revela como você gera valor, organiza recursos e sustenta a própria segurança material ao longo do tempo.`,
      `Ligando essa base aos talentos que você entrega com naturalidade (${q11.slice(0, 140)}), fica claro que o seu diferencial está no que você resolve sem esforço aparente.`,
      'O seu mapa mostra espaço para um novo ciclo profissional, com um movimento estruturado e alinhado às suas expectativas financeiras e de qualidade de vida, sustentado por conversas claras sobre valor de mercado.'
    ],
    cardTopics: [
      { title: 'Base de segurança', text: `A Casa dois em ${casa2Sign} pede decisões materiais consistentes e planejamento sem pressa.` },
      { title: 'Talento mais valioso', text: 'O que as pessoas já pedem com frequência para você é um ativo concreto de carreira.' },
      { title: 'Ajuste na valorização', text: 'Documentar resultados concretos fortalece sua segurança ao negociar remuneração compatível.' }
    ]
  });

  renderSectionPage({
    pageNum: 7,
    header: 'SEÇÃO 06 | Saturno: O Mestre do Tempo & Seus Desafios',
    epigrafe: PROF_EPIGRAFES[5],
    paragraphs: [
      `O seu Saturno no signo de ${saturnoSign} atua como o cobrador de maturidade do seu mapa, mostrando onde a vida pede paciência, estrutura e construção passo a passo.`,
      `Já Quíron no signo de ${quironSign} aponta a ferida curadora: aquilo que às vezes gera insegurança ou autocobrança excessiva se transforma em autoridade genuína para orientar e acolher outras pessoas.`,
      'Integrar Saturno e Quíron significa trocar o perfeccionismo paralisante por progresso verificável. A consistência semanal vence qualquer tentativa de resolver tudo de uma só vez.'
    ],
    cardTopics: [
      { title: 'A lição de Saturno', text: `Saturno em ${saturnoSign} recompensa método, constância e escolhas maduras de longo prazo.` },
      { title: 'Transformação do medo', text: 'Testar em pequena escala reduz a cobrança interna e traz dados reais para decidir.' },
      { title: 'Diferencial da experiência', text: 'O que você aprendeu superando limites vira clareza prática no seu posicionamento.' }
    ]
  });

  renderSectionPage({
    pageNum: 8,
    header: 'SEÇÃO 07 | Carreira & Caminhos de Propósito',
    epigrafe: PROF_EPIGRAFES[6],
    paragraphs: [
      `A sua Casa dez está no signo de ${mcSign} e aponta o seu legado, o tipo de impacto que traz orgulho e o caminho pelo qual você constrói respeito profissional duradouro.`,
      `Cruzando o Meio do Céu em ${mcSign} com sua visão de futuro (${q13.slice(0, 150)}), destacam-se caminhos concretos que unem autoria, aplicação prática do seu repertório e autonomia compatível com a sua rotina.`,
      'Recomendações de conteúdos que podem ser interessantes: Livro \'Trabalho Focado\' (Cal Newport), para proteger blocos de concentração na rotina; Livro \'Essencialismo\' (Greg McKeown), para cortar excessos e escolher prioridades reais; Filme \'Estrelas Além do Tempo\' (Theodore Melfi), para inspirar posicionamento firme em momentos de virada.'
    ],
    cardTopics: [
      { title: 'O seu legado', text: `O Meio do Céu em ${mcSign} convida uma carreira reconhecida pela qualidade e constância.` },
      { title: 'Convergência de competências', text: 'Unir repertório técnico com clareza humana diferencia sua entrega no mercado.' },
      { title: 'Impacto com sentido', text: 'Escolher projetos que dialogam com os seus valores sustenta energia no médio prazo.' }
    ]
  });

  renderSectionPage({
    pageNum: 9,
    header: 'SEÇÃO 08 (Parte 1) | O Momento Atual & Diagnóstico Astral',
    epigrafe: PROF_EPIGRAFES[7],
    paragraphs: [
      `Os trânsitos dos próximos meses ativam temas ligados a estruturação, expansão de repertório e revisão de prioridades, explicando por que a fase atual (${q5Label.toLowerCase()}) ganhou tanta força agora.`,
      'Júpiter abre portas onde há movimento intencional, enquanto Saturno pede corte do que já não serve e foco no que realmente sustenta o seu próximo ciclo.',
      `Retomando a sua pergunta central (${q1.slice(0, 130)}), o seu mapa e as suas respostas apontam com mais força para um movimento estruturado em etapas, preservando sua estabilidade enquanto você testa e consolida o próximo passo, desde que respeite o ritmo que cabe na sua semana.`
    ],
    cardTopics: [
      { title: 'Ciclo de estruturação', text: 'Organizar prioridades, proteger a rotina e consolidar critérios antes de grandes mudanças.' },
      { title: 'Janela de visibilidade', text: 'Aproveitar os meses de maior fluxo para conversar com pessoas-chave e apresentar propostas.' },
      { title: 'Foco de decisão', text: 'Usar experimentos pequenos para validar caminhos com dados reais e sem pressa.' }
    ]
  });

  // ---------- PÁGINA 10: SEÇÃO 08 (PARTE 2) | PLANO ESTRATÉGICO EM 5 PASSOS ----------
  doc.addPage();
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, 210, 297, 'F');
  doc.setTextColor(...MARINHO);
  doc.setFont('times', 'bold');
  doc.setFontSize(15.5);
  doc.text(`SEÇÃO 08 (Parte 2) | ${b8.tituloPlano}`, 20, 25);
  doc.setDrawColor(...OURO);
  doc.line(20, 29, 190, 29);

  let y10 = 38;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Guia de Ancoragem:', 20, y10);
  doc.setFont('helvetica', 'normal');
  const guiaLines = doc.splitTextToSize(
    `Este plano foi desenhado exclusivamente com ações que dependem de você, no ritmo de ${b8.horasSemanaLabel} (${b8.duracaoTotal}). ${b8.escopoFinanceiro}`,
    170
  );
  doc.text(guiaLines, 20, y10 + 5.5);
  y10 += guiaLines.length * 5 + 12;

  const passos = [
    {
      titulo: `Passo 01 | Mapear base e proteger rotina (${b8.horasSemanaLabel})`,
      texto: 'Listar suas entregas de maior impacto, identificar os principais drenos da semana e reservar um bloco fixo de foco para conduzir o seu plano.'
    },
    {
      titulo: `Passo 02 | Posicionar repertório e valor (${b8.horasSemanaLabel})`,
      texto: 'Revisar currículo, portfólio ou apresentação profissional destacando resultados concretos ligados aos seus talentos naturais e ao objetivo deste ciclo.'
    },
    {
      titulo: `Passo 03 | Conectar e abrir conversas estratégicas (${b8.horasSemanaLabel})`,
      texto: 'Agendar três conversas exploratórias com pessoas que já atuam nos ambientes de interesse para coletar referências reais de mercado.'
    },
    {
      titulo: `Passo 04 | Testar em pequena escala (${b8.horasSemanaLabel})`,
      texto: 'Executar um projeto piloto, proposta interna ou experimento controlado para validar a aderência do novo caminho antes de qualquer virada definitiva.'
    },
    {
      titulo: `Passo 05 | Propor e negociar o próximo ciclo (${b8.horasSemanaLabel})`,
      texto: 'Consolidar aprendizados dos passos anteriores e apresentar uma proposta clara de escopo, responsabilidades e remuneração compatível com o seu valor.'
    }
  ];

  passos.forEach((p) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.2);
    doc.setTextColor(...MARINHO);
    doc.text(p.titulo, 20, y10);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const pl = doc.splitTextToSize(p.texto, 170);
    doc.text(pl, 20, y10 + 5);
    y10 += pl.length * 4.8 + 10;
  });

  // Aviso fixo no cartão do rodapé (Ficha Técnica v2)
  const protagonista = formatPronoun(trat, 'a protagonista', 'o protagonista', 'protagonista');
  const aviso = `MUITO IMPORTANTE: Este plano é uma proposta para apoiar o seu processo, com janelas sugeridas para tornar tudo mais possível na sua rotina. Você é ${protagonista} da sua vida e precisa ver se ele faz sentido para a sua realidade. Não precisa seguir à risca, mas não ignore. Adapte a seu favor e use como mais uma ferramenta para os seus objetivos.`;
  const avLines = doc.splitTextToSize(aviso, 158);
  const avH = avLines.length * 4.5 + 10;
  const avY = Math.max(y10 + 4, 275 - avH);
  doc.setFillColor(...CREME);
  doc.roundedRect(20, avY, 170, avH, 3, 3, 'F');
  doc.setFillColor(...OURO);
  doc.rect(20, avY, 1.8, avH, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(...MARINHO);
  doc.text(avLines, 26, avY + 6.5);
  drawFooter(doc, 'casa6  ·  Bússola Profissional', '@tofoli.bianca', 10);

  // ---------- PÁGINAS EXTRA: RESUMO, CHECKPOINTS & ANÁLISE PERSONALIZADA DA BIANCA ----------
  appendBiancaNotesAndCheckpointsPages(doc, {
    item,
    transit,
    startPageNum: 11,
    footerLeft: 'casa6  ·  Bússola Profissional',
    sectionTitle: 'ANÁLISE, RESUMO & CHECKPOINTS DA BIANCA',
    palette: {
      bg: [255, 255, 255],
      primary: MARINHO,
      accent: OURO,
      cardBg: CREME,
      text: MARINHO
    }
  });

  // ---------- CONTRACAPA ----------
  doc.addPage();
  doc.setFillColor(...MARINHO);
  doc.rect(0, 0, 210, 297, 'F');
  doc.setDrawColor(...OURO);
  doc.setLineWidth(0.5);
  doc.rect(10, 10, 190, 277);

  doc.setFont('times', 'italic');
  doc.setFontSize(12);
  doc.setTextColor(...OURO);
  const epi11 = doc.splitTextToSize(`“${PROF_EPIGRAFES[9].texto}”`, 140);
  doc.text(epi11, 105, 68, { align: 'center' });
  doc.setFont('times', 'bold');
  doc.setFontSize(10.5);
  doc.text(PROF_EPIGRAFES[9].autor, 105, 68 + epi11.length * 6 + 4, { align: 'center' });

  doc.setFont('times', 'bold');
  doc.setFontSize(19);
  doc.setTextColor(...OURO);
  doc.text('Para sua reflexão...', 105, 118, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  const refP1 = doc.splitTextToSize(
    cleanNoEmDash(`${apelido}, o seu mapa confirma que você tem repertório, critério e recursos internos para conduzir este ciclo com lucidez. A resposta para o seu momento não exige pressa, e sim passos coerentes com o seu ritmo e os seus valores.`),
    145
  );
  doc.text(refP1, 105, 136, { align: 'center' });

  const refP2 = doc.splitTextToSize(
    'Confie na constância das pequenas escolhas semanais. Cada ajuste feito com consciência abre espaço para o trabalho que faz sentido para você.',
    145
  );
  doc.text(refP2, 105, 136 + refP1.length * 6 + 8, { align: 'center' });

  doc.setTextColor(...OURO);
  doc.setFont('times', 'italic');
  doc.setFontSize(12);
  doc.text('Com carinho', 105, 228, { align: 'center' });
  doc.setFont('times', 'bold');
  doc.setFontSize(14);
  doc.text('Bianca Tofoli', 105, 237, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(210, 214, 228);
  doc.text('www.casa6.com.br', 105, 246, { align: 'center' });

  const safeName = nomeCapa.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '_');
  const fileName = `Bussola_Profissional_${safeName}.pdf`;
  const blob = doc.output('blob');
  return { file: new File([blob], fileName, { type: 'application/pdf' }), blob, fileName };
}

// ============================================================================
// 3. BÚSSOLA DE RECONEXÃO: VOLTAR PARA SI (FICHA TÉCNICA 06: 10 PÁGINAS A4)
// ============================================================================
export async function generateReconexaoPdf(
  item: BussolaItem,
  contact?: CRMContactDetail,
  transit?: AstrologicalTransitMonth
): Promise<{ file: File; blob: Blob; fileName: string }> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const briefing: BussolaBriefingSubmission | undefined =
    item.briefingSnapshot || contact?.bussolaBriefings?.reconexao;
  const summary = contact ? buildAstroBriefingSummaryForContact(contact, 'reconexao') : null;
  const chart = summary?.chart || null;

  const nomeCapa = briefing?.id1NomeCapa || item.nomeCliente || 'Consulente';
  const apelido = briefing?.id2Apelido || item.apelidoCliente || nomeCapa.split(' ')[0];
  const mesAno = monthYearPt(item.competencia);

  const solSign = chart?.sunSign || item.sol || 'Touro';
  const luaSign = chart?.moonSign || item.lua || 'Peixes';
  const ascSign = chart?.ascendantSign || item.ascendente || 'Virgem';
  const casa6Sign = chart?.houses?.[5]?.sign || 'Aquário';
  const casa12Sign = chart?.houses?.[11]?.sign || 'Leão';

  const r1Label = resolveAnswerLabels('reconexao', 'r1', briefing?.answers?.r1) || 'carregar demandas em silêncio e acelerar a rotina';
  const r2 = String(briefing?.answers?.r2 || 'paz na rotina, clareza emocional e limites mais leves');
  const r3 = String(briefing?.answers?.r3 || 'como voltar para o meu eixo com gentileza no dia a dia');
  const r4 = String(briefing?.answers?.r4 || 'um momento que pede acolhimento, organização real e pausa para respirar');

  // Paleta Oficial Universal acasa6 (Ficha Técnica 06)
  const NOITE: RGB = [43, 37, 102]; // #2B2566
  const SOL: RGB = [240, 184, 94]; // #F0B85E
  const LUA: RGB = [244, 239, 230]; // #F4EFE6
  const OLIVA: RGB = [140, 152, 127]; // #8C987F
  const GRAFITE: RGB = [39, 39, 42]; // #27272A

  // Helper cartão branco com tarja lateral 4.5pt (1.6mm)
  const drawStripCard = (y: number, title: string, body: string, stripColor: RGB): number => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.2);
    const bLines = doc.splitTextToSize(cleanNoEmDash(body), 156);
    const h = Math.max(26, bLines.length * 4.9 + 14);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(20, y, 170, h, 3, 3, 'F');
    doc.setFillColor(...stripColor);
    doc.rect(20, y, 1.8, h, 'F');
    doc.setFont('times', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...NOITE);
    doc.text(cleanNoEmDash(title), 26, y + 7.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.2);
    doc.setTextColor(...GRAFITE);
    doc.text(bLines, 26, y + 14);
    return y + h + 5.5;
  };

  // ---------- PÁGINA 01: CAPA ----------
  doc.setFillColor(...NOITE);
  doc.rect(0, 0, 210, 297, 'F');
  doc.setDrawColor(...SOL);
  doc.setLineWidth(0.5);
  doc.rect(12, 12, 186, 273);

  doc.setTextColor(...SOL);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('ACASA6  ·  BIANCA TOFOLI', 105, 42, { align: 'center' });

  doc.setTextColor(255, 255, 255);
  doc.setFont('times', 'bold');
  doc.setFontSize(26);
  doc.text('BÚSSOLA DE RECONEXÃO', 105, 92, { align: 'center' });

  doc.setTextColor(...SOL);
  doc.setFont('times', 'italic');
  doc.setFontSize(17);
  doc.text('Voltar para Si', 105, 105, { align: 'center' });

  doc.setTextColor(232, 228, 240);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  const apoioLines = doc.splitTextToSize(
    cleanNoEmDash(`Um guia prático de cuidado para recuperar ${r2.slice(0, 110)} sem precisar se cobrar além da conta.`),
    140
  );
  doc.text(apoioLines, 105, 126, { align: 'center' });

  doc.setTextColor(255, 255, 255);
  doc.setFont('times', 'bold');
  doc.setFontSize(20);
  doc.text(cleanNoEmDash(nomeCapa), 105, 182, { align: 'center' });

  doc.setTextColor(...SOL);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`${mesAno}  ·  LEITURA CONFIDENCIAL`, 105, 266, { align: 'center' });

  // Helper página interna Fundo Lua (#F4EFE6)
  const startLuaPage = (pageNum: number, sectionLabel: string, title: string): number => {
    doc.addPage();
    doc.setFillColor(...LUA);
    doc.rect(0, 0, 210, 297, 'F');
    doc.setTextColor(...OLIVA);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(sectionLabel.toUpperCase(), 20, 22);
    doc.setTextColor(...NOITE);
    doc.setFont('times', 'bold');
    doc.setFontSize(17);
    doc.text(cleanNoEmDash(title), 20, 31);
    doc.setDrawColor(...SOL);
    doc.setLineWidth(0.7);
    doc.line(20, 35, 190, 35);
    drawFooter(doc, 'acasa6  ·  Bússola de Reconexão (Voltar para Si)', '@tofoli.bianca', pageNum);
    return 46;
  };

  // ---------- PÁGINA 02: SEÇÃO 01 INTRODUÇÃO ----------
  let y = startLuaPage(2, 'Seção 01 · Introdução', 'Este mapa é sobre você e o seu momento');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(...GRAFITE);
  [
    `${apelido}, antes de olhar para qualquer símbolo do seu mapa, respira fundo. Tudo o que você trouxe no seu relato (${r4.slice(0, 180)}) faz sentido quando olhamos para o volume de energia que você vem sustentando.`,
    'Na casa6, a gente parte de uma premissa simples: astrologia é cuidar. Este material não existe para te dar mais tarefas ou te cobrar perfeição, e sim para funcionar como um GPS prático de cuidado para o seu corpo, sua rotina e suas emoções.',
    `Ao longo das próximas páginas, vamos traduzir os pontos mais sensíveis do seu mapa natal em gestos pequenos, concretos e possíveis para ajudar você a responder à sua pergunta central: ${r3}.`
  ].forEach((p) => {
    const ls = doc.splitTextToSize(cleanNoEmDash(p), 170);
    doc.text(ls, 20, y);
    y += ls.length * 5.8 + 7;
  });

  // ---------- PÁGINA 03: SEÇÃO 02 DIAGNÓSTICO DO MOMENTO ----------
  y = startLuaPage(3, 'Seção 02 · Diagnóstico do Momento', 'O que merece sua atenção prioritária');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(...GRAFITE);
  const diagTxt = doc.splitTextToSize(
    cleanNoEmDash(`Quando o desgaste aperta, você contou que tende a ${r1Label.toLowerCase()}. O seu mapa com Sol em ${solSign}, Lua em ${luaSign} e Ascendente em ${ascSign} mostra que o seu corpo avisa antes da mente quando o limite foi ultrapassado. A prioridade agora não é dar conta de tudo, mas recuperar os três pontos mais urgentes que você nomeou: ${r2}.`),
    170
  );
  doc.text(diagTxt, 20, y);
  y += diagTxt.length * 5.8 + 10;
  y = drawStripCard(
    y,
    'Ponto Central de Atenção',
    `Reduzir a sobrecarga silenciosa ligada a ${r1Label.toLowerCase()} e proteger espaços diários reais de descanso e escuta interna.`,
    SOL
  );
  drawStripCard(
    y,
    'Pergunta de Ancoragem',
    `Qual é o menor cuidado que eu posso oferecer a mim mesma hoje para responder com calma à questão: ${r3}?`,
    NOITE
  );

  // ---------- PÁGINAS 04 A 07: 4 EIXOS ASTROLÓGICOS PERSONALIZADOS ----------
  const eixos = [
    {
      num: 4,
      label: 'Eixo 01 · Meu Mundo Emocional',
      title: `Lua em ${luaSign}: o que acalma o seu sistema nervoso`,
      p1: `A sua Lua em ${luaSign} mostra como você absorve o clima ao redor e o que faz o seu corpo relaxar de verdade. Quando essa necessidade fica em segundo plano, o cansaço aparece rápido.`,
      p2: 'Em vez de exigir calma na força, observar os sinais físicos de saturação permite acolher a emoção antes que ela vire peso ou autocobrança.',
      obs: `Notar em quais momentos do dia o peito aperta ou a mente acelera quando você tenta segurar tudo sem pausa.`,
      pratica: 'Reservar dez minutos no fim do dia longe de telas para escrever em três linhas o que pesou e o que pode esperar até amanhã.',
      ajuste: 'Se o sono melhorar ou a tensão nos ombros diminuir ao longo da semana, o ritmo está na direção certa.'
    },
    {
      num: 5,
      label: 'Eixo 02 · Minha Vida Cotidiana',
      title: `Casa seis em ${casa6Sign}: rotina como cuidado real`,
      p1: `A sua Casa seis em ${casa6Sign} fala da forma como você organiza o dia a dia, o trabalho e os cuidados básicos com o corpo. Rotina saudável para você é aquela que cabe na vida real.`,
      p2: 'Pequenos ajustes de agenda têm mais efeito do que grandes promessas. Simplificar o que está em excesso devolve energia para o que realmente importa.',
      obs: 'Perceber quais tarefas consomem tempo demais e podem ser simplificadas, adiadas ou divididas nesta semana.',
      pratica: 'Escolher apenas três prioridades reais por manhã e encerrar o expediente com um sinal físico claro de pausa.',
      ajuste: 'Avaliar na sexta-feira se sobrou mais fôlego no fim do dia; se ainda pesou, corte uma demanda não essencial.'
    },
    {
      num: 6,
      label: 'Eixo 03 · Meus Limites e Relações',
      title: `Sol em ${solSign} e seus acordos com o outro`,
      p1: `Com Sol em ${solSign}, a sua vitalidade cresce quando você sustenta combinados claros e não precisa se anular para manter a harmonia com quem está ao redor.`,
      p2: 'Dizer não com calma e educação não quebra vínculos verdadeiros: pelo contrário, cria espaço para trocas mais leves e honestas.',
      obs: 'Identificar pedidos que você costuma aceitar no automático mesmo quando já está no limite da sua energia.',
      pratica: 'Antes de responder sim a um novo pedido, usar a frase simples: vou olhar minha agenda e te confirmo mais tarde.',
      ajuste: 'Observe a sensação de alívio que surge cada vez que você respeita o próprio limite sem se justificar em excesso.'
    },
    {
      num: 7,
      label: 'Eixo 04 · Meu Espaço Interno & Próximo Passo',
      title: `Casa doze em ${casa12Sign} e Ascendente em ${ascSign}`,
      p1: `A Casa doze em ${casa12Sign} guarda o que trabalha em silêncio dentro de você, enquanto o Ascendente em ${ascSign} mostra como você retoma o movimento no mundo externo.`,
      p2: 'Respeitar breves momentos de recolhimento recarrega a sua clareza para que o próximo passo aconteça com leveza e presença, sem atropelar o seu tempo.',
      obs: 'Notar quando o silêncio te restaura e quando o isolamento começa a aumentar a ruminação mental.',
      pratica: 'Criar um pequeno ritual semanal de silêncio e reconexão (uma caminhada sem pressa ou um café sem celular).',
      ajuste: 'Quando a cabeça clareia e a vontade de agir volta sem peso, é sinal de que a reconexão está funcionando.'
    }
  ];

  eixos.forEach((ex) => {
    let ye = startLuaPage(ex.num, ex.label, ex.title);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.6);
    doc.setTextColor(...GRAFITE);
    [ex.p1, ex.p2].forEach((p) => {
      const ls = doc.splitTextToSize(cleanNoEmDash(p), 170);
      doc.text(ls, 20, ye);
      ye += ls.length * 5.4 + 5;
    });
    ye += 3;
    ye = drawStripCard(ye, '1. O que observar', ex.obs, SOL);
    ye = drawStripCard(ye, '2. Prática simples', ex.pratica, NOITE);
    drawStripCard(ye, '3. Como perceber se ajudou e ajuste', ex.ajuste, OLIVA);
  });

  // ---------- PÁGINA 08: PLANO PRÁTICO DE RECONEXÃO (3 MOMENTOS) ----------
  y = startLuaPage(8, 'Plano Prático de Reconexão', 'Estratégia integrada em três momentos realistas');
  y = drawStripCard(
    y,
    'Momento 1: Acolher',
    'Objetivo Central: baixar a pressão interna e validar o cansaço atual. Prática Diária: dez minutos de pausa consciente sem telas no fim do dia. Como Avaliar: menos rigidez física e respiração mais calma.',
    SOL
  );
  y = drawStripCard(
    y,
    'Momento 2: Reorganizar',
    'Objetivo Central: proteger energia na rotina e simplificar demandas. Prática Semanal: escolher três prioridades reais por dia e revisar combinados. Como Avaliar: sensação de clareza ao começar a manhã.',
    NOITE
  );
  drawStripCard(
    y,
    'Momento 3: Retomar o Movimento',
    'Objetivo Central: dar o próximo passo viável alinhado ao que você quer recuperar. Prática Semanal: uma ação concreta pequena por semana. Como Avaliar: avanço leve sem voltar para a sobrecarga.',
    OLIVA
  );

  // ---------- PÁGINA 09: PLANO DE 7 DIAS & ROTEIRO DE RESGATE ----------
  y = startLuaPage(9, 'Cronograma Suave & Resgate', 'Plano de 7 Dias & Roteiro de Resgate');
  y = drawStripCard(y, 'Dias 1 e 2 · Aterrar e Respirar', 'Reduzir excessos de agenda, observar sinais do corpo e manter o ritual de pausa de dez minutos à noite.', SOL);
  y = drawStripCard(y, 'Dias 3 e 4 · Organizar Limites', 'Escolher três prioridades por dia e praticar adiar respostas automáticas para pedidos fora do seu combinado.', NOITE);
  y = drawStripCard(y, 'Dia 5 · Revisão Gentil', 'Olhar com honestidade o que funcionou melhor na semana e ajustar o que ainda trouxe peso.', OLIVA);
  y = drawStripCard(y, 'Dias 6 e 7 · Descanso e Próximo Passo', 'Reservar tempo de qualidade para si e definir um único passo leve para a semana seguinte.', SOL);

  y += 2;
  doc.setFont('times', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...NOITE);
  doc.text('Roteiro de Resgate (para quando sentir que perdeu o eixo)', 20, y);
  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.2);
  doc.setTextColor(...GRAFITE);
  [
    '1. O que o meu corpo está precisando agora: água, pausa, alimento ou silêncio?',
    '2. O que de fato precisa acontecer hoje e o que pode esperar sem culpa?',
    '3. Qual é o menor gesto possível de cuidado comigo nos próximos quinze minutos?'
  ].forEach((q) => {
    doc.text(q, 22, y);
    y += 6;
  });

  // ---------- PÁGINAS EXTRA: RESUMO, CHECKPOINTS & ANÁLISE PERSONALIZADA DA BIANCA ----------
  appendBiancaNotesAndCheckpointsPages(doc, {
    item,
    transit,
    startPageNum: 10,
    footerLeft: 'acasa6  ·  Bússola de Reconexão (Voltar para Si)',
    sectionTitle: 'ANÁLISE, RESUMO & CHECKPOINTS DA BIANCA',
    palette: {
      bg: LUA,
      primary: NOITE,
      accent: SOL,
      cardBg: [255, 255, 255],
      text: GRAFITE
    }
  });

  // ---------- CONTRACAPA ----------
  doc.addPage();
  doc.setFillColor(...NOITE);
  doc.rect(0, 0, 210, 297, 'F');
  doc.setDrawColor(...SOL);
  doc.setLineWidth(0.5);
  doc.rect(12, 12, 186, 273);

  doc.setTextColor(...SOL);
  doc.setFont('times', 'bold');
  doc.setFontSize(22);
  doc.text('Seu Compromisso de Reconexão', 105, 54, { align: 'center' });

  const sinteses = [
    { t: 'O que preciso acolher', d: 'Meu ritmo real, meus limites e o direito de descansar antes de chegar à exaustão.' },
    { t: 'O que preciso reorganizar', d: 'Prioridades claras na rotina e combinados simples que protejam minha energia.' },
    { t: 'Meu próximo passo viável', d: `Sustentar o Plano de 7 Dias com gentileza para recuperar ${r2.slice(0, 90)}.` }
  ];

  let y10 = 78;
  sinteses.forEach((s) => {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(24, y10, 162, 28, 3, 3, 'F');
    doc.setFillColor(...SOL);
    doc.rect(24, y10, 2, 28, 'F');
    doc.setTextColor(...NOITE);
    doc.setFont('times', 'bold');
    doc.setFontSize(11.5);
    doc.text(s.t, 30, y10 + 9);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.8);
    doc.setTextColor(...GRAFITE);
    const sl = doc.splitTextToSize(cleanNoEmDash(s.d), 148);
    doc.text(sl, 30, y10 + 16);
    y10 += 35;
  });

  doc.setTextColor(235, 232, 245);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.8);
  const finalMsg = doc.splitTextToSize(
    `${apelido}, voltar para si é uma prática diária feita de gestos pequenos e verdadeiros. Sempre que precisar, volte a estas páginas no seu tempo.`,
    146
  );
  doc.text(finalMsg, 105, 212, { align: 'center' });

  doc.setTextColor(...SOL);
  doc.setFont('times', 'bold');
  doc.setFontSize(13);
  doc.text('Com todo carinho e apoio, Bianca Tofoli · acasa6', 105, 246, { align: 'center' });

  const safeName = nomeCapa.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '_');
  const fileName = `${safeName}_Bussola_de_Reconexao.pdf`;
  const blob = doc.output('blob');
  return { file: new File([blob], fileName, { type: 'application/pdf' }), blob, fileName };
}
