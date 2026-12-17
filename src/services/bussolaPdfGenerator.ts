/**
 * @license
 * Casa 6 - Bianca Tofoli
 * Gerador Oficial de PDFs Mobile das Bússolas (Amorosa, Profissional e Reconexão)
 *
 * TODAS as Bússolas seguem o MESMO modelo oficial Mobile Casa 6 (116 x 206 mm, 9:16),
 * idêntico à Bússola Pessoal e ao Mapa Natal, para Download, WhatsApp e E-mail.
 *
 * Regras editoriais preservadas:
 * - Zero travessões em todo texto corrido
 * - Casas por extenso ("Casa sete", "Casa dez", "Casa seis")
 * - Parceria sempre sem gênero na Amorosa
 * - Trava financeira absoluta na Profissional (nenhum valor em reais no texto)
 * - Inclui sempre o Resumo da Bianca, Checkpoints da Bianca, Análise do Céu do Mês
 *   e todos os campos editáveis preenchidos na Bússola.
 */

import { jsPDF } from 'jspdf';
import type { AstrologicalTransitMonth, BussolaItem } from './bussolaService';
import { buildProfissionalCruzamentoV3 } from './bussolaProfissionalV3';
import { CRMContactDetail } from './crmService';
import {
  BussolaBriefingSubmission,
  HOUSE_THEMES_AFETIVO,
  NUMBER_EXTENSO,
  SIGN_METADATA,
  buildAstroBriefingSummaryForContact,
  resolveAnswerLabels,
  translateAspectForText
} from './bussolaBriefingService';
import {
  MOBILE_PDF_COLORS,
  MobilePdfBuilder,
  MobilePdfOutput,
  cleanEditorialText,
  cleanParagraphs,
  slugifyPdfName
} from './mobilePdfEngine';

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

function isMeaningfulBiancaTransitText(text?: string): boolean {
  const cleaned = (text || '').trim();
  if (!cleaned) return false;
  if (cleaned.startsWith('Geração baseada na Ficha Técnica oficial')) return false;
  return true;
}

/**
 * Adiciona TODO o conteúdo escrito pela Bianca em cartões mobile paginados:
 * - Resumo personalizado da Bianca (item.resumoBianca)
 * - Checkpoints da Bianca (item.checkpointsBianca)
 * - Análise mensal do céu escrita pela Bianca (1ª/2ª quinzena ou resumo do mês)
 * - Campos personalizados da Bússola (Foco, Cuidados, Dias Astrais, Dias de Atenção,
 *   Direcionamento Prático, Pergunta para o Diário e Palavra de Ordem)
 */
export function appendBiancaNotesAndCheckpointsMobile(
  pdf: MobilePdfBuilder,
  item: BussolaItem,
  transit?: AstrologicalTransitMonth
) {
  const resumoBiancaLines = cleanParagraphs(item.resumoBianca);
  const checkpointsList = cleanParagraphs(item.checkpointsBianca).map((line) =>
    line.replace(/^[-•*]\s*/, '').trim()
  );

  const primeiraQ = isMeaningfulBiancaTransitText(transit?.primeiraQuinzena)
    ? cleanParagraphs(transit?.primeiraQuinzena)
    : [];
  const segundaQ = isMeaningfulBiancaTransitText(transit?.segundaQuinzena)
    ? cleanParagraphs(transit?.segundaQuinzena)
    : [];
  const interpMes =
    primeiraQ.length === 0 && segundaQ.length === 0 && isMeaningfulBiancaTransitText(transit?.interpretacaoMes)
      ? cleanParagraphs(transit?.interpretacaoMes)
      : [];

  const focoPrincipal = cleanEditorialText(item.focoMensal || item.focoPrimeiraQuinzena || '');
  const focoSegunda =
    item.focoSegundaQuinzena &&
    cleanEditorialText(item.focoSegundaQuinzena) &&
    cleanEditorialText(item.focoSegundaQuinzena) !== focoPrincipal
      ? cleanEditorialText(item.focoSegundaQuinzena)
      : '';
  const cuidados = cleanParagraphs(item.cuidados).map((l) => `• ${l.replace(/^[-•*]\s*/, '')}`);
  const diasAstrais = cleanEditorialText(item.diasAstrais || '');
  const diasAtencao = cleanEditorialText(item.diasAtencao || '');
  const direcionamento = cleanParagraphs(item.direcionamentoPratico).map(
    (l) => `• ${l.replace(/^[-•*]\s*/, '')}`
  );
  const pergunta = cleanEditorialText(item.perguntaDiario || '');
  const palavra = cleanEditorialText(item.palavraOrdem || '');

  const hasAny =
    resumoBiancaLines.length > 0 ||
    checkpointsList.length > 0 ||
    primeiraQ.length > 0 ||
    segundaQ.length > 0 ||
    interpMes.length > 0 ||
    Boolean(focoPrincipal) ||
    cuidados.length > 0 ||
    Boolean(diasAstrais) ||
    Boolean(diasAtencao) ||
    direcionamento.length > 0 ||
    Boolean(pergunta) ||
    Boolean(palavra);

  if (!hasAny) return;

  pdf.addSectionHeading(
    'DEVOLUTIVA PERSONALIZADA',
    'Análise, Resumo & Checkpoints da Bianca',
    true
  );

  if (resumoBiancaLines.length > 0) {
    pdf.addCard({
      title: 'Resumo Personalizado da Bianca',
      paragraphs: resumoBiancaLines,
      accent: MOBILE_PDF_COLORS.NOITE,
      variant: 'white'
    });
  }

  if (checkpointsList.length > 0) {
    pdf.addCard({
      title: 'Checkpoints da Bianca',
      paragraphs: checkpointsList.map(
        (cp, idx) => `• Checkpoint ${String(idx + 1).padStart(2, '0')}: ${cp}`
      ),
      accent: MOBILE_PDF_COLORS.SOL,
      variant: 'warm'
    });
  }

  if (primeiraQ.length > 0) {
    pdf.addCard({
      title: `Análise da Bianca · 1ª Quinzena (${item.competencia})`,
      paragraphs: primeiraQ,
      accent: MOBILE_PDF_COLORS.NOITE,
      variant: 'white'
    });
  }

  if (segundaQ.length > 0) {
    pdf.addCard({
      title: `Análise da Bianca · 2ª Quinzena (${item.competencia})`,
      paragraphs: segundaQ,
      accent: MOBILE_PDF_COLORS.NOITE,
      variant: 'white'
    });
  }

  if (interpMes.length > 0) {
    pdf.addCard({
      title: `Resumo Astrológico do Mês pela Bianca (${item.competencia})`,
      paragraphs: interpMes,
      accent: MOBILE_PDF_COLORS.NOITE,
      variant: 'white'
    });
  }

  if (focoPrincipal) {
    const paras = [focoPrincipal];
    if (focoSegunda) paras.push(`2ª Quinzena: ${focoSegunda}`);
    pdf.addCard({
      title: 'Foco Astrológico Personalizado',
      paragraphs: paras,
      accent: MOBILE_PDF_COLORS.SOL,
      variant: 'white'
    });
  }

  if (cuidados.length > 0) {
    pdf.addCard({
      title: 'Cuidados e Pontos de Atenção',
      paragraphs: cuidados,
      accent: MOBILE_PDF_COLORS.NOITE,
      variant: 'white'
    });
  }

  if (diasAstrais) {
    pdf.addCard({
      title: 'Dias Astrais Favoráveis',
      paragraphs: [diasAstrais],
      variant: 'green'
    });
  }

  if (diasAtencao) {
    pdf.addCard({
      title: 'Dias de Atenção',
      paragraphs: [diasAtencao],
      variant: 'amber'
    });
  }

  if (direcionamento.length > 0) {
    pdf.addCard({
      title: 'Direcionamento Prático',
      paragraphs: direcionamento,
      accent: MOBILE_PDF_COLORS.NOITE,
      variant: 'white'
    });
  }

  if (pergunta) {
    pdf.addCard({
      title: 'Pergunta para o seu Diário',
      paragraphs: [`"${pergunta}"`],
      variant: 'warm',
      italicBody: true
    });
  }

  if (palavra) {
    pdf.addClosingBanner({
      kicker: 'A sua palavra de ordem',
      headline: palavra.toUpperCase()
    });
  }
}

// ============================================================================
// 1. BÚSSOLA AMOROSA — MODELO MOBILE OFICIAL CASA 6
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
): Promise<MobilePdfOutput> {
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

  const pdf = await MobilePdfBuilder.create({
    headerLabel: `Casa 6 · Bússola Amorosa · ${mesAno}`,
    clientShortName: nomeCapa,
    footerLeft: 'Casa 6 · Bússola Amorosa · @tofoli.bianca'
  });

  pdf.drawCoverHeader({
    kicker: 'CASA 6 · BIANCA TOFOLI',
    title: 'BÚSSOLA AMOROSA',
    subtitle: 'Descubra como você ama, o que procura e como se relaciona',
    clientName: nomeCapa,
    metaLine: mesAno,
    triadeLine: isParcial
      ? `Vênus em ${venusSign}  |  Lua em ${luaSign}  |  Leitura Parcial`
      : `Vênus em ${venusSign}  |  Lua em ${luaSign}  |  Ascendente em ${ascSign}`
  });

  const renderMobilePillar = (opts: {
    kicker: string;
    title: string;
    epigrafe: { texto: string; autor: string };
    aberturaParcial?: string;
    p1: string;
    p2: string;
    linguagemAfeto?: string | null;
    caracteristicas: { titulo: string; texto: string }[];
    pontoAtencao: string;
    forceNewPage?: boolean;
  }) => {
    pdf.addSectionHeading(opts.kicker, opts.title, Boolean(opts.forceNewPage));
    pdf.addEpigraph(opts.epigrafe.texto, opts.epigrafe.autor);

    if (opts.aberturaParcial) {
      pdf.addCard({
        title: 'Nota sobre o horário de nascimento',
        paragraphs: [opts.aberturaParcial],
        variant: 'tint',
        italicBody: true
      });
    }

    const bodyParas = [opts.p1, opts.p2];
    if (opts.linguagemAfeto) bodyParas.push(opts.linguagemAfeto);

    pdf.addCard({
      title: 'Leitura do seu Mapa',
      paragraphs: bodyParas,
      accent: MOBILE_PDF_COLORS.NOITE,
      variant: 'white'
    });

    pdf.addCard({
      title: 'Pontos-Chave desse Pilar',
      paragraphs: opts.caracteristicas.map((c) => `• ${c.titulo}: ${c.texto}`),
      accent: MOBILE_PDF_COLORS.SOL,
      variant: 'warm'
    });

    pdf.addCard({
      title: 'Ponto de Atenção',
      paragraphs: [opts.pontoAtencao],
      accent: MOBILE_PDF_COLORS.NOITE,
      variant: 'tint'
    });
  };

  // PILAR 01: VÊNUS
  const venusIntro = isParcial
    ? `A sua Vênus no signo de ${venusSign} mostra um jeito muito próprio de demonstrar carinho, criar interesse e valorizar a troca com quem está com você.`
    : `A sua Vênus no signo de ${venusSign}, na Casa ${NUMBER_EXTENSO[venusHouse] || venusHouse}, mostra como você demonstra afeto, se conecta e expressa o que valoriza numa parceria.`;

  const venusP2 = `No momento que você vive (${q2Label.toLowerCase()}), existe uma tendência a buscar coerência entre o que oferece e o que recebe. Como você contou que se sente mais ${formatPronoun(trat, 'amada', 'amado', 'valorizada(o)')} com ${q3Label.toLowerCase()}, vale observar se a sua forma de demonstrar carinho já comunica claramente essa necessidade para a outra pessoa.`;

  renderMobilePillar({
    kicker: 'PILAR 01',
    title: 'Vênus: Como Você Ama',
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
    renderMobilePillar({
      kicker: 'PILAR 02',
      title: 'Casa 7: Quem Você Busca',
      epigrafe: AMOROSA_EPIGRAFES[1],
      forceNewPage: true,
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

  // LUA
  const luaP1 = isParcial
    ? `A sua Lua no signo de ${luaSign} é o seu porto seguro e revela o que acalma o seu coração quando você se sente vulnerável ou precisa de acolhimento.`
    : `A sua Lua no signo de ${luaSign}, na Casa ${NUMBER_EXTENSO[luaHouse] || luaHouse}, é o seu porto seguro e mostra o que faz você se sentir acolhida(o) e em paz dentro de um vínculo.`;

  const venusLuaAspect = chart?.aspects.find(
    (a) => (a.planet1 === 'Vênus' && a.planet2 === 'Lua') || (a.planet1 === 'Lua' && a.planet2 === 'Vênus')
  );
  const luaP2 = `Quando surge um conflito ou desgaste ligado a ${q4Label.toLowerCase()}, você pode perceber uma reação automática de proteção. ${venusLuaAspect ? `No seu mapa, Vênus ${translateAspectForText(venusLuaAspect.type)} a Lua, convidando você a nomear o que precisa antes que o cansaço acumule.` : 'Falar com clareza sobre o que acalma o seu ritmo ajuda a outra pessoa a cuidar melhor do vínculo.'}`;

  renderMobilePillar({
    kicker: isParcial ? 'PILAR 02' : 'PILAR 03',
    title: 'Lua: Suas Necessidades Emocionais',
    epigrafe: AMOROSA_EPIGRAFES[2],
    forceNewPage: true,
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
    renderMobilePillar({
      kicker: 'PILAR 04',
      title: 'Ascendente: Como Você se Apresenta',
      epigrafe: AMOROSA_EPIGRAFES[3],
      forceNewPage: true,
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
    pdf.addSectionHeading('DICA ASTRAL', 'O que o seu horário pode revelar', true);
    pdf.addCard({
      title: 'Aprofundando seus 4 pilares',
      paragraphs: [
        'O horário exato de nascimento permite calcular com precisão o seu Ascendente, o Descendente e a Casa sete, que revelam a forma como você se apresenta nas conexões e a dinâmica que tende a buscar em uma parceria.',
        'Caso você ainda não tenha esse dado, é possível solicitar a certidão de nascimento de inteiro teor diretamente no cartório onde o registro foi feito. Assim que tiver o horário confirmado, vale revisitar esta leitura para completar os quatro pilares da sua Bússola Amorosa.'
      ],
      variant: 'white'
    });
  }

  // Resumo, Checkpoints & Análise da Bianca
  appendBiancaNotesAndCheckpointsMobile(pdf, item, transit);

  // Síntese + 3 Práticas + Convite Fixo
  pdf.addSectionHeading('SÍNTESE', 'A Sua Bússola Amorosa', true);
  pdf.addCard({
    title: 'Síntese Afetiva',
    paragraphs: [
      `${apelido}, olhando para o que você mais deseja compreender agora (${q1Label.toLowerCase()}), o seu mapa mostra uma combinação rica entre Vênus em ${venusSign} e Lua em ${luaSign}. Você tende a oferecer afeto com verdade e precisa de reciprocidade clara para se sentir em paz. Mais do que buscar perfeição, o caminho é observar como você expressa o que precisa no dia a dia e escolher vínculos que respeitem o seu ritmo emocional.`
    ],
    variant: 'white'
  });

  pdf.addCard({
    title: 'Três práticas para os próximos dias',
    paragraphs: [
      `• 1. Na próxima conversa importante sobre ${q1Label.toLowerCase()}, diga em uma frase simples o que você realmente sente antes de reagir.`,
      `• 2. Quando notar o desgaste ligado a ${q4Label.toLowerCase()}, faça uma pausa de dez minutos e nomeie qual limite precisa ser combinado.`,
      '• 3. Escolha um gesto concreto nesta semana para pedir claramente o que faz você se sentir valorizada(o), sem esperar que a outra pessoa adivinhe.'
    ],
    accent: MOBILE_PDF_COLORS.SOL,
    variant: 'white'
  });

  pdf.addCard({
    title: 'Para refletir',
    paragraphs: [
      '"O que mudaria nas suas relações se você pedisse com clareza o mesmo cuidado que oferece?"'
    ],
    variant: 'warm',
    italicBody: true
  });

  if (modo === 'completo_com_aviso') {
    pdf.addCard({
      title: 'Nota sobre horário aproximado',
      paragraphs: [
        'Como o seu horário de nascimento é aproximado, o Ascendente e a Casa 7 podem ter alguma variação. Se um dia você confirmar o horário exato, vale revisitar essa leitura.'
      ],
      variant: 'tint',
      italicBody: true
    });
  }

  pdf.addClosingBanner({
    kicker: 'Vamos olhar para além da bússola?',
    headline: 'Sua bússola aponta caminhos',
    body: 'Você escolhe como percorrê-los. Seu mapa astral tem muito mais a revelar sobre suas relações, seus padrões emocionais, suas escolhas e a maneira como você constrói vínculos. Esta Bússola é um primeiro passo para compreender sua dinâmica afetiva. Se deseja aprofundar essa leitura, podemos fazer isso em uma consulta individual comigo.',
    ctaLabel: 'Agendar minha consulta',
    ctaUrl: 'https://casa6-seven.vercel.app/atendimentos',
    signature: 'Bianca Tofoli · @tofoli.bianca · Casa 6'
  });

  const fileName = `Bussola_Amorosa_${slugifyPdfName(nomeCapa)}.pdf`;
  return pdf.outputFile(fileName);
}

// ============================================================================
// 2. BÚSSOLA PROFISSIONAL — MODELO MOBILE OFICIAL CASA 6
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
): Promise<MobilePdfOutput> {
  const briefing: BussolaBriefingSubmission | undefined =
    item.briefingSnapshot || contact?.bussolaBriefings?.profissional;
  const cruz = buildProfissionalCruzamentoV3(item, contact, transit);
  const b8 = cruz.b8;

  const nomeCapa = cruz.b1.nomeCapa;
  const apelido = cruz.b1.apelido;
  const trat = briefing?.id3Tratamento || (item.generoCalibrado === 'Masculino' ? 'masculino' : 'feminino');
  const mesAno = monthYearPt(item.competencia);
  const protagonista = formatPronoun(trat, 'a protagonista', 'o protagonista', 'protagonista');

  // Saída 2 oficial da Ficha Técnica v3: Dossiê Completo em 11 páginas A4 retrato (210 x 297 mm)
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const W = 210;
  const H = 297;
  const M = 18;
  const CW = W - M * 2;
  const C = MOBILE_PDF_COLORS;

  const drawA4Chrome = (pageNum: number, sectionLabel: string) => {
    doc.setFillColor(...C.LUA);
    doc.rect(0, 0, W, H, 'F');
    doc.setFillColor(...C.NOITE);
    doc.rect(0, 0, W, 11, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...C.SOL);
    doc.text(`CASA 6 · BÚSSOLA PROFISSIONAL (v3) · ${mesAno.toUpperCase()}`, M, 7.2);
    doc.setTextColor(255, 255, 255);
    doc.text(cleanEditorialText(sectionLabel).toUpperCase(), W - M, 7.2, { align: 'right' });
    doc.setDrawColor(...C.CARD_BORDER);
    doc.line(M, H - 12, W - M, H - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...C.MUTED);
    doc.text(`Casa 6 · Bianca Tofoli · ${nomeCapa}`, M, H - 7);
    doc.text(`Página ${pageNum} de 11`, W - M, H - 7, { align: 'right' });
  };

  const drawSectionPage = (
    pageNum: number,
    kicker: string,
    title: string,
    epigrafe: { texto: string; autor: string },
    paragraphs: string[],
    topics: string[],
    highlightBox?: { label: string; body: string }
  ) => {
    doc.addPage('a4', 'portrait');
    drawA4Chrome(pageNum, `${kicker} · ${title}`);

    let y = 22;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...C.SOL_ESCURO);
    doc.text(cleanEditorialText(kicker).toUpperCase(), M, y);
    y += 7;

    doc.setFont('times', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(...C.NOITE);
    const titleLines = doc.splitTextToSize(cleanEditorialText(title), CW);
    doc.text(titleLines, M, y);
    y += titleLines.length * 7.5 + 3;

    // Epígrafe editorial (Etapa 5)
    doc.setFillColor(...C.CREME_QUENTE);
    doc.roundedRect(M, y, CW, 17, 2.5, 2.5, 'F');
    doc.setFillColor(...C.SOL);
    doc.rect(M, y, 2, 17, 'F');
    doc.setFont('times', 'italic');
    doc.setFontSize(10);
    doc.setTextColor(...C.NOITE);
    const epiLines = doc.splitTextToSize(`"${cleanEditorialText(epigrafe.texto)}"`, CW - 10);
    doc.text(epiLines, M + 5, y + 6.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...C.SOL_ESCURO);
    doc.text(epigrafe.autor, W - M - 4, y + 14, { align: 'right' });
    y += 23;

    // Corpo analítico (Regra de Equilíbrio: ~2/3 mapa + ~1/3 ponte com questionário)
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...C.CARD_BORDER);
    const textBlocks = paragraphs.map((p) => doc.splitTextToSize(cleanEditorialText(p), CW - 12));
    const totalTextH = textBlocks.reduce((acc, lines) => acc + lines.length * 5.6 + 4.5, 10);
    doc.roundedRect(M, y, CW, Math.min(132, totalTextH), 3, 3, 'FD');

    let ty = y + 8;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(...C.TEXTO);
    textBlocks.forEach((lines) => {
      doc.text(lines, M + 6, ty);
      ty += lines.length * 5.6 + 4.5;
    });
    y += Math.min(132, totalTextH) + 6;

    if (topics.length > 0 && y < H - 52) {
      const topicBlocks = topics.map((t) => doc.splitTextToSize(cleanEditorialText(t), CW - 12));
      const topicsH = topicBlocks.reduce((acc, l) => acc + l.length * 5.2 + 3.5, 13);
      doc.setFillColor(...C.NEVOA);
      doc.roundedRect(M, y, CW, Math.min(H - 18 - y, topicsH), 3, 3, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...C.NOITE);
      doc.text('PONTOS-CHAVE DO MAPA NESTA SEÇÃO', M + 6, y + 7);
      let ky = y + 13;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(...C.TEXTO);
      topicBlocks.forEach((lines) => {
        if (ky < H - 22) {
          doc.text(lines, M + 6, ky);
          ky += lines.length * 5.2 + 3.2;
        }
      });
      y += Math.min(H - 18 - y, topicsH) + 5;
    }

    if (highlightBox && y < H - 36) {
      const boxLines = doc.splitTextToSize(cleanEditorialText(highlightBox.body), CW - 12);
      const bh = Math.min(H - 16 - y, boxLines.length * 5 + 13);
      doc.setFillColor(...C.CREME_QUENTE);
      doc.roundedRect(M, y, CW, bh, 3, 3, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...C.SOL_ESCURO);
      doc.text(cleanEditorialText(highlightBox.label).toUpperCase(), M + 6, y + 6.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.2);
      doc.setTextColor(...C.NOITE);
      doc.text(boxLines, M + 6, y + 12);
    }
  };

  // PÁGINA 1: CAPA EDITORIAL A4
  doc.setFillColor(...C.NOITE);
  doc.rect(0, 0, W, H, 'F');
  doc.setFillColor(...C.SOL);
  doc.rect(0, 0, W, 4, 'F');
  doc.rect(0, H - 4, W, 4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...C.SOL);
  doc.text('CASA 6 · BIANCA TOFOLI · DOSSIÊ COMPLETO (11 PÁGINAS A4)', W / 2, 42, { align: 'center' });

  doc.setFont('times', 'bold');
  doc.setFontSize(34);
  doc.setTextColor(255, 255, 255);
  doc.text('BÚSSOLA', W / 2, 74, { align: 'center' });
  doc.text('PROFISSIONAL', W / 2, 88, { align: 'center' });

  doc.setFont('times', 'italic');
  doc.setFontSize(14);
  doc.setTextColor(...C.SOL);
  doc.text('Leitura Astrológica Aplicada à Carreira, Ritmo e Propósito', W / 2, 102, { align: 'center' });

  doc.setFillColor(255, 255, 255);
  doc.roundedRect(M + 6, 124, CW - 12, 92, 4, 4, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...C.SOL_ESCURO);
  doc.text('PREPARADA EXCLUSIVAMENTE PARA', W / 2, 138, { align: 'center' });
  doc.setFont('times', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(...C.NOITE);
  doc.text(cleanEditorialText(nomeCapa), W / 2, 150, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...C.MUTED);
  doc.text(`Ciclo de referência: ${mesAno}`, W / 2, 159, { align: 'center' });

  doc.setDrawColor(...C.CARD_BORDER);
  doc.line(M + 18, 166, W - M - 18, 166);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...C.NOITE);
  doc.text(
    `Sol em ${cruz.b1.sol}  ·  Lua em ${cruz.b1.lua}  ·  Ascendente em ${cruz.b1.ascendente}`,
    W / 2,
    177,
    { align: 'center' }
  );
  doc.text(
    `Meio do Céu em ${cruz.b1.meioDoCeu} (Regente: ${cruz.b1.regenteMC})  ·  Saturno em ${cruz.b5.saturnoSigno}`,
    W / 2,
    186,
    { align: 'center' }
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...C.MUTED);
  doc.text(
    `Elemento Dominante: ${cruz.b2.elementoDominante}  ·  Modalidade: ${cruz.b2.modalidadeDominante}  ·  Quíron em ${cruz.b5.quironSigno}`,
    W / 2,
    196,
    { align: 'center' }
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(210, 206, 232);
  doc.text('Astrologia aplicada à vida real · @tofoli.bianca · casa6-seven.vercel.app', W / 2, H - 20, { align: 'center' });

  // PÁGINA 2: SEÇÃO 01
  drawSectionPage(
    2,
    'SEÇÃO 01 · O MAPA DECIDE O CONTEÚDO',
    'Introdução & O Seu GPS Astrológico',
    PROF_EPIGRAFES[0],
    [
      `O seu Ascendente no signo de ${cruz.b1.ascendente}, regido por ${cruz.b1.regenteAscendente}, define a sua porta de entrada profissional e o modo natural como você inicia projetos e ocupa espaços. Antes de qualquer escolha externa, é esse posicionamento que explica por que determinados ritmos de trabalho te energizam e outros te esgotam.`,
      `A distribuição elementar do seu mapa aponta predominância de ${cruz.b2.elementoDominante} e ritmo ${cruz.b2.modalidadeDominante} (Fogo ${cruz.b2.contagemElementos.Fogo}, Terra ${cruz.b2.contagemElementos.Terra}, Ar ${cruz.b2.contagemElementos.Ar}, Água ${cruz.b2.contagemElementos.Água}). Essa assinatura mostra de onde vem a sua constância e onde mora o risco de excesso quando você tenta operar contra a própria natureza.`,
      `Isso conversa diretamente com o momento que você sinalizou viver agora (${cruz.b7.faseAtual.toLowerCase()}): este dossiê usa o seu mapa como bússola principal para trazer critério prático à sua questão central sobre carreira.`
    ],
    [
      `• Ascendente em ${cruz.b1.ascendente} (regente ${cruz.b1.regenteAscendente}): sustenta iniciativa e presença autoral nos primeiros contatos.`,
      `• Elemento dominante ${cruz.b2.elementoDominante}: define a temperatura natural da sua entrega semanal.`,
      `• Ponto de equilíbrio: cultivar conscientemente o elemento ${cruz.b2.elementoAusenteOuBaixo} evita desgastes silenciosos.`
    ]
  );

  // PÁGINA 3: SEÇÃO 02 (SOL + DIGNIDADES + B7.5)
  const b75Text =
    cruz.b7.talentosSustentadosPeloMapa.length > 0 || cruz.b7.habilidadesDesenvolvidas.length > 0
      ? `No cruzamento entre mapa e repertório (B7.5), talentos como ${
          cruz.b7.talentosSustentadosPeloMapa.join(', ') || `a expressão solar em ${cruz.b1.sol}`
        } encontram sustentação direta nos seus posicionamentos natais.${
          cruz.b7.habilidadesDesenvolvidas.length > 0
            ? ` Já habilidades como ${cruz.b7.habilidadesDesenvolvidas.join(', ')} aparecem como competências que você desenvolveu com mérito ao longo da sua trajetória, não como obrigação fixa do mapa.`
            : ''
        }`
      : `Com Sol em ${cruz.b1.sol} e Meio do Céu em ${cruz.b1.meioDoCeu}, seus talentos naturais ganham mais força quando você ocupa funções de critério, autoria e clareza de entrega, sem precisar imitar estilos alheios.`;

  drawSectionPage(
    3,
    'SEÇÃO 02 · SOL, DIGNIDADES & TALENTOS (B7.5)',
    'Essência Profissional & Liderança',
    PROF_EPIGRAFES[1],
    [
      `O seu Sol em ${cruz.b1.sol} representa o núcleo da sua identidade profissional e a qualidade que mais gera reconhecimento quando você trabalha com coerência. Nas dignidades do seu mapa, esse posicionamento conversa com ${cruz.b3.dignidades.slice(0, 3).map((d) => `${d.planeta} (${d.dignidade})`).join(', ')}.`,
      b75Text,
      `Na liderança e na tomada de decisão, o seu Meio do Céu em ${cruz.b1.meioDoCeu} (regido por ${cruz.b1.regenteMC}) mostra que autoridade verdadeira nasce da consistência do seu critério e da clareza dos combinados, não de performance artificial.`
    ],
    [
      `• Sol em ${cruz.b1.sol}: centro de vitalidade, autoria e reconhecimento duradouro.`,
      `• Meio do Céu em ${cruz.b1.meioDoCeu}: aponta a direção de maturidade pública e reputação.`,
      `• Regra B7.5 aplicada: distinção clara entre talentos nativos do mapa e competências desenvolvidas na prática.`
    ]
  );

  // PÁGINA 4: SEÇÃO 03 (LUA & ROTINA)
  drawSectionPage(
    4,
    'SEÇÃO 03 · LUA & SUSTENTABILIDADE',
    'Segurança Emocional no Trabalho',
    PROF_EPIGRAFES[2],
    [
      `A sua Lua em ${cruz.b1.lua} indica exatamente o que regula o seu sistema nervoso na rotina profissional. Quando essa necessidade emocional é ignorada, mesmo um bom projeto começa a parecer pesado e sem sentido.`,
      `Com a Casa seis em ${cruz.b4.casa6Signo} (regida por ${cruz.b4.regenteCasa6}), o seu corpo responde melhor a uma rotina com previsibilidade de blocos de foco e pausas reais. Isso conversa com o que você marcou sobre drenos de energia (${cruz.b7.drenos.toLowerCase()}).`,
      `Ao cruzar a sua Lua em ${cruz.b1.lua} com o ambiente em que você sinalizou render melhor (${cruz.b7.ambienteIdeal.toLowerCase()}), fica claro que proteger limites de agenda não é luxo: é condição básica para manter discernimento.`
    ],
    [
      `• Lua em ${cruz.b1.lua}: define o clima emocional que sustenta a sua clareza ao longo dos meses.`,
      `• Casa seis em ${cruz.b4.casa6Signo}: orienta método, pausas e sustentabilidade do dia a dia.`,
      `• Antídoto ao desgaste: ajustar o ritmo antes de chegar ao ponto de exaustão.`
    ]
  );

  // PÁGINA 5: SEÇÃO 04 (EIXO VOCACIONAL B4)
  drawSectionPage(
    5,
    'SEÇÃO 04 · EIXO VOCACIONAL (B4)',
    'Valor, Rotina e Propósito (Casas dois, seis e dez)',
    PROF_EPIGRAFES[4],
    [
      `A Casa dois no signo de ${cruz.b4.casa2Signo}, regida por ${cruz.b4.regenteCasa2}, revela como você constrói valor, percebe o próprio merecimento e negocia remuneração. Reconhecer o valor do que você entrega com naturalidade é o primeiro passo para sair de acordos desequilibrados.`,
      `A Casa seis em ${cruz.b4.casa6Signo} (regente ${cruz.b4.regenteCasa6}) governa o ofício diário, a relação com entregas e o cuidado com o corpo no trabalho. É aqui que grandes intenções viram método viável na semana real.`,
      `No topo do mapa, a Casa dez (Meio do Céu) em ${cruz.b4.casa10Signo}, regida por ${cruz.b4.regenteCasa10}, mostra o tipo de contribuição pública que constrói legado ao longo dos anos. Quando Casas dois, seis e dez caminham juntas, trabalho e valor pessoal param de competir entre si.`
    ],
    [
      `• Casa dois em ${cruz.b4.casa2Signo} (${cruz.b4.regenteCasa2}): critério de valorização e recursos.`,
      `• Casa seis em ${cruz.b4.casa6Signo} (${cruz.b4.regenteCasa6}): método diário e organização sustentável.`,
      `• Casa dez em ${cruz.b4.casa10Signo} (${cruz.b4.regenteCasa10}): reputação, propósito e visibilidade madura.`
    ]
  );

  // PÁGINA 6: SEÇÃO 05 (SATURNO & QUÍRON — OBRIGATÓRIOS B5)
  drawSectionPage(
    6,
    'SEÇÃO 05 · LEITURA PROFUNDA DO MAPA (B5)',
    'Saturno e Quíron na Sua Carreira',
    PROF_EPIGRAFES[5],
    [
      `Saturno no signo de ${cruz.b5.saturnoSigno} aponta onde a vida pede maturidade, estrutura e compromisso de longo prazo. Mesmo quando não aparece como tema explícito nas perguntas do dia a dia, Saturno mostra o terreno onde os atalhos falham e a constância constrói autoridade sólida.`,
      `Quíron no signo de ${cruz.b5.quironSigno} ilumina a ferida-mestra ligada à autoconfiança e ao senso de suficiência no trabalho. É justamente no tema em que você já duvidou da própria medida que nasce a sua escuta mais fina e a sua capacidade de orientar e resolver problemas reais para outras pessoas.`,
      `Integrar Saturno em ${cruz.b5.saturnoSigno} com Quíron em ${cruz.b5.quironSigno} transforma autocrítica excessiva em critério lúcido: você deixa de se cobrar perfeição imediata e passa a sustentar evolução contínua.`
    ],
    [
      `• Saturno em ${cruz.b5.saturnoSigno}: exige método, limites claros e respeito ao tempo real de maturação.`,
      `• Quíron em ${cruz.b5.quironSigno}: transforma vulnerabilidade em repertório humano e diferencial profissional.`,
      `• Regra v3: ambos entram sempre na leitura por serem pilares estruturais do mapa.`
    ]
  );

  // PÁGINA 7: SEÇÃO 06 (CONCENTRAÇÕES B6 & ELEMENTO DOMINANTE B2)
  drawSectionPage(
    7,
    'SEÇÃO 06 · ASSINATURA DO MAPA (B2 & B6)',
    'Concentrações Planetárias e Equilíbrio dos Elementos',
    PROF_EPIGRAFES[3],
    [
      `As concentrações do seu mapa revelam onde a sua energia psíquica se acumula com maior intensidade: ${cruz.b6.resumo}. Esse foco natural funciona como um ímã profissional que aumenta sua profundidade quando bem direcionado.`,
      `Com predominância de ${cruz.b2.elementoDominante} e ritmo ${cruz.b2.modalidadeDominante}, você tende a resolver desafios profissionais recorrendo primeiro a essa linguagem. Por outro lado, o elemento ${cruz.b2.elementoAusenteOuBaixo} aparece em menor proporção no mapa e pede atenção deliberada para que não vire ponto cego em negociações ou prazos.`,
      `Conhecer essas concentrações evita comparar o seu ritmo de trabalho com o de colegas que possuem uma assinatura elementar completamente diferente da sua.`
    ],
    [
      ...cruz.b6.concentracoes.map((c) => `• ${c}.`),
      `• Equilíbrio prático: apoiar-se na força de ${cruz.b2.elementoDominante} criando rituais simples para nutrir ${cruz.b2.elementoAusenteOuBaixo}.`
    ]
  );

  // PÁGINA 8: SEÇÃO 07 (DIVERGÊNCIAS B9 & TRÂNSITOS B10)
  drawSectionPage(
    8,
    'SEÇÃO 07 · TENSÕES PRODUTIVAS & CÉU DO CICLO (B9 & B10)',
    'Mapa, Momento Atual e Trânsitos Relevantes',
    PROF_EPIGRAFES[7],
    [
      cruz.b9.temDivergencia
        ? `Quando observamos o seu mapa ao lado das escolhas que você marcou no momento atual, surge um contraste valioso: ${cruz.b9.resumo} Essa diferença não significa erro de percepção, e sim um convite para conciliar o que você precisa hoje com o potencial que o seu mapa sustenta.`
        : `O cruzamento entre o seu mapa astral (Sol em ${cruz.b1.sol}, Meio do Céu em ${cruz.b1.meioDoCeu}) e o foco do seu momento atual mostra coerência estrutural: o caminho agora é transformar clareza em experimentos concretos e sustentáveis.`,
      `Nos trânsitos de ${cruz.b10.competencia}, o céu movimenta o seu eixo profissional e convida a decisões graduais: ${cruz.b10.transitosResumo}`,
      `Combinar a leitura dos trânsitos com Saturno em ${cruz.b5.saturnoSigno} ajuda a distinguir o que pede ação imediata do que pede observação, preparo e conversa madura antes de fechar acordos.`
    ],
    [
      `• Ciclo de trânsitos (${cruz.b10.competencia}): janela propícia para revisar foco, escopo e posicionamento.`,
      `• Regra de equilíbrio: o mapa permanece visível mesmo quando o momento pede cautela ou adaptação.`,
      `• Próximo passo: traduzir esses sinais celestes no plano prático em 5 passos da página seguinte.`
    ]
  );

  // PÁGINA 9: SEÇÃO 08 (PLANO CALIBRADO B8)
  drawSectionPage(
    9,
    'SEÇÃO 08 · PLANO CALIBRADO (B8)',
    b8.tituloPlano,
    PROF_EPIGRAFES[8],
    [
      `Calibrado para o seu ritmo de ${b8.horasSemanaLabel} (${b8.duracaoTotal}) e ancorado na sua Casa seis em ${cruz.b4.casa6Signo} com Saturno em ${cruz.b5.saturnoSigno}, este plano reúne apenas ações que dependem diretamente de você. ${b8.escopoFinanceiro}`,
      `Passo 01 · Base e proteção de rotina: listar suas entregas de maior impacto ligadas ao Sol em ${cruz.b1.sol} e reservar um bloco semanal fixo longe dos principais drenos. Passo 02 · Posicionamento de valor: documentar resultados concretos alinhados à Casa dois em ${cruz.b4.casa2Signo}.`,
      `Passo 03 · Conversas estratégicas: abrir três trocas exploratórias com pessoas que atuam nos cenários desejados. Passo 04 · Experimento em pequena escala: testar o próximo passo sem ruptura brusca. Passo 05 · Negociação madura: consolidar aprendizados e propor o novo ciclo alinhado ao Meio do Céu em ${cruz.b1.meioDoCeu}.`
    ],
    [
      `• Duração sugerida: ${b8.duracaoTotal} · Ritmo: ${b8.ritmoPassos}.`,
      `• Dedicação calibrada: ${b8.horasSemanaLabel}.`,
      `• Trava de segurança: decisões testadas em pequena escala antes de grandes viradas.`
    ]
  );

  // PÁGINA 10: SEÇÃO 09 (CHECKPOINTS & CURADORIA)
  const biancaNotes = item.notasBianca?.trim()
    ? item.notasBianca.trim()
    : `Ao olhar o conjunto do seu mapa (${cruz.b1.sol}, ${cruz.b1.lua}, ${cruz.b1.ascendente} e MC em ${cruz.b1.meioDoCeu}), o recado mais importante é respeitar o seu ritmo de ${cruz.b2.elementoDominante} e transformar clareza em combinados simples a cada semana.`;
  const checkpoints =
    item.checkpointsBianca && item.checkpointsBianca.length > 0
      ? item.checkpointsBianca.map((cp) => `• ${cp}`)
      : [
          `• Honrar o ritmo de ${cruz.b2.elementoDominante} sem tentar operar no limite da exaustão.`,
          `• Dar visibilidade consistente às entregas ligadas ao Meio do Céu em ${cruz.b1.meioDoCeu}.`,
          `• Revisar o plano a cada 3 semanas ajustando prioridades com leveza.`
        ];

  drawSectionPage(
    10,
    'SEÇÃO 09 · CURADORIA & CHECKPOINTS DA BIANCA',
    'Notas Finais e Acordo de Protagonismo',
    PROF_EPIGRAFES[6],
    [
      biancaNotes,
      `Este plano é uma proposta para apoiar o seu processo, com janelas sugeridas para tornar tudo mais possível na sua rotina real. Você é ${protagonista} da sua vida e precisa sentir se cada passo faz sentido para o seu momento.`,
      'Não precisa seguir à risca, mas não ignore os sinais do seu mapa: adapte a seu favor e use este dossiê como ferramenta viva de decisão ao longo dos próximos meses.'
    ],
    checkpoints,
    {
      label: 'Pergunta para o seu diário profissional',
      body: item.perguntaDiario || 'Qual é o menor experimento prático que você pode fazer nesta semana para honrar o seu Meio do Céu?'
    }
  );

  // PÁGINA 11: CONTRACAPA A4
  doc.addPage('a4', 'portrait');
  doc.setFillColor(...C.NOITE);
  doc.rect(0, 0, W, H, 'F');
  doc.setFillColor(...C.SOL);
  doc.rect(0, 0, W, 4, 'F');
  doc.rect(0, H - 4, W, 4, 'F');

  doc.setFont('times', 'italic');
  doc.setFontSize(13);
  doc.setTextColor(...C.SOL);
  const finalEpi = doc.splitTextToSize(`"${PROF_EPIGRAFES[9].texto}"`, CW - 20);
  doc.text(finalEpi, W / 2, 72, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(220, 216, 238);
  doc.text(PROF_EPIGRAFES[9].autor, W / 2, 88, { align: 'center' });

  doc.setFillColor(255, 255, 255);
  doc.roundedRect(M + 8, 108, CW - 16, 98, 4, 4, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...C.SOL_ESCURO);
  doc.text('PARA SUA REFLEXÃO', W / 2, 123, { align: 'center' });
  doc.setFont('times', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(...C.NOITE);
  doc.text('Você tem repertório e direção', W / 2, 136, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(...C.TEXTO);
  const closingText = doc.splitTextToSize(
    `${apelido}, o seu mapa (${cruz.b1.sol}, ${cruz.b1.lua}, ${cruz.b1.ascendente} e MC em ${cruz.b1.meioDoCeu}) confirma que você tem repertório, critério e recursos internos para conduzir este ciclo com lucidez. A resposta para o seu momento não exige pressa, e sim passos coerentes com o seu ritmo e os seus valores.`,
    CW - 32
  );
  doc.text(closingText, W / 2, 150, { align: 'center' });

  doc.setFillColor(...C.NOITE);
  doc.roundedRect(W / 2 - 42, 180, 84, 16, 8, 8, 'F');
  doc.setFont('times', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...C.SOL);
  doc.text(`PALAVRA-GUIA: ${(item.palavraOrdem || 'DIREÇÃO').toUpperCase()}`, W / 2, 190.5, { align: 'center' });

  doc.setFont('times', 'italic');
  doc.setFontSize(13);
  doc.setTextColor(...C.SOL);
  doc.text('Com carinho, Bianca Tofoli', W / 2, 238, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(215, 211, 234);
  doc.text('Casa 6 · Astrologia, Autoconhecimento e Vida Real · casa6-seven.vercel.app', W / 2, 248, { align: 'center' });
  doc.text('Página 11 de 11', W / 2, H - 14, { align: 'center' });

  const fileName = `Bussola_Profissional_Dossie_11p_${slugifyPdfName(nomeCapa)}.pdf`;
  const blob = doc.output('blob');
  return { blob, fileName, pageCount: 11 };
}

/**
 * Saída 3 oficial da Ficha Técnica v3:
 * Onepage Mobile — 1 página contínua, 130 mm de largura, destilada do Dossiê Completo
 */
export async function generateProfissionalOnepageMobilePdf(
  item: BussolaItem,
  contact?: CRMContactDetail,
  transit?: AstrologicalTransitMonth
): Promise<MobilePdfOutput> {
  const cruz = buildProfissionalCruzamentoV3(item, contact, transit);
  const nomeCapa = cruz.b1.nomeCapa;
  const mesAno = monthYearPt(item.competencia);
  const W = 130; // 130 mm de largura conforme Ficha Técnica v3
  const M = 8;
  const CW = W - M * 2;
  const C = MOBILE_PDF_COLORS;

  const cards: Array<{ kicker: string; title: string; body: string }> = [
    {
      kicker: 'MAPA & EIXO VOCACIONAL',
      title: `${cruz.b1.sol} · ${cruz.b1.lua} · ASC ${cruz.b1.ascendente} · MC ${cruz.b1.meioDoCeu}`,
      body: `${cruz.b4.resumo} Elemento dominante: ${cruz.b2.elementoDominante} (ritmo ${cruz.b2.modalidadeDominante}).`
    },
    {
      kicker: 'SATURNO, QUÍRON & CONCENTRAÇÕES',
      title: `Saturno em ${cruz.b5.saturnoSigno} · Quíron em ${cruz.b5.quironSigno}`,
      body: `${cruz.b5.resumo} ${cruz.b6.resumo}.`
    },
    {
      kicker: 'TALENTOS & EQUILÍBRIO (B7.5 / B9)',
      title: 'Mapa x Momento Atual',
      body: `${cruz.b7.resumoB75} ${cruz.b9.resumo}`
    },
    {
      kicker: 'TRÂNSITOS DO CICLO (B10)',
      title: `Janela de ${cruz.b10.competencia}`,
      body: cruz.b10.transitosResumo
    },
    {
      kicker: `PLANO EM 5 PASSOS (${cruz.b8.horasSemanaLabel.toUpperCase()})`,
      title: `${cruz.b8.tituloPlano} · ${cruz.b8.duracaoTotal}`,
      body: `1. Proteger bloco semanal de foco (Sol em ${cruz.b1.sol}). 2. Documentar entregas e valor (Casa dois em ${cruz.b4.casa2Signo}). 3. Abrir 3 conversas estratégicas. 4. Rodar experimento em pequena escala. 5. Negociar o próximo ciclo alinhado ao MC em ${cruz.b1.meioDoCeu}.`
    },
    {
      kicker: 'PALAVRA-GUIA & PERGUNTA DO DIÁRIO',
      title: (item.palavraOrdem || 'DIREÇÃO').toUpperCase(),
      body: item.perguntaDiario || 'Qual é o menor experimento prático que você pode fazer nesta semana para avançar com leveza?'
    }
  ];

  const measurer = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [W, 400] });
  measurer.setFont('helvetica', 'normal');
  measurer.setFontSize(8.5);
  let computedH = 44;
  const measuredCards = cards.map((card) => {
    const lines = measurer.splitTextToSize(cleanEditorialText(card.body), CW - 8);
    const h = 14 + lines.length * 4.2 + 5;
    computedH += h + 4;
    return { ...card, lines, h };
  });
  computedH += 22;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [W, Math.max(190, Math.ceil(computedH))] });
  const totalH = doc.internal.pageSize.getHeight();

  doc.setFillColor(...C.LUA);
  doc.rect(0, 0, W, totalH, 'F');
  doc.setFillColor(...C.NOITE);
  doc.rect(0, 0, W, 38, 'F');
  doc.setFillColor(...C.SOL);
  doc.rect(0, 38, W, 1.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(...C.SOL);
  doc.text('CASA 6 · ONEPAGE MOBILE (130 MM) · BÚSSOLA PROFISSIONAL', W / 2, 10, { align: 'center' });
  doc.setFont('times', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(255, 255, 255);
  doc.text(cleanEditorialText(nomeCapa), W / 2, 21, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(225, 221, 242);
  doc.text(`${mesAno} · Sol ${cruz.b1.sol} · Lua ${cruz.b1.lua} · ASC ${cruz.b1.ascendente} · MC ${cruz.b1.meioDoCeu}`, W / 2, 30, {
    align: 'center'
  });

  let y = 44;
  measuredCards.forEach((card) => {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...C.CARD_BORDER);
    doc.roundedRect(M, y, CW, card.h, 2.5, 2.5, 'FD');
    doc.setFillColor(...C.SOL);
    doc.rect(M, y, 1.8, card.h, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(...C.SOL_ESCURO);
    doc.text(cleanEditorialText(card.kicker).toUpperCase(), M + 4.5, y + 5.5);

    doc.setFont('times', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...C.NOITE);
    doc.text(cleanEditorialText(card.title), M + 4.5, y + 10.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...C.TEXTO);
    doc.text(card.lines, M + 4.5, y + 15.5);

    y += card.h + 4;
  });

  doc.setFillColor(...C.NOITE);
  doc.rect(0, totalH - 16, W, 16, 'F');
  doc.setFont('times', 'italic');
  doc.setFontSize(9.5);
  doc.setTextColor(...C.SOL);
  doc.text('Com carinho, Bianca Tofoli · Casa 6', W / 2, totalH - 9, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(215, 211, 234);
  doc.text('@tofoli.bianca · casa6-seven.vercel.app', W / 2, totalH - 4, { align: 'center' });

  const fileName = `Bussola_Profissional_Onepage_130mm_${slugifyPdfName(nomeCapa)}.pdf`;
  const blob = doc.output('blob');
  return { blob, fileName, pageCount: 1 };
}

// ============================================================================
// 3. BÚSSOLA DE RECONEXÃO: VOLTAR PARA SI — MODELO MOBILE OFICIAL CASA 6
// ============================================================================
export async function generateReconexaoPdf(
  item: BussolaItem,
  contact?: CRMContactDetail,
  transit?: AstrologicalTransitMonth
): Promise<MobilePdfOutput> {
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

  const pdf = await MobilePdfBuilder.create({
    headerLabel: `Casa 6 · Bússola de Reconexão · ${mesAno}`,
    clientShortName: nomeCapa,
    footerLeft: 'Casa 6 · Bússola de Reconexão · @tofoli.bianca'
  });

  pdf.drawCoverHeader({
    kicker: 'ACASA6 · BIANCA TOFOLI · LEITURA CONFIDENCIAL',
    title: 'BÚSSOLA DE RECONEXÃO',
    subtitle: 'Voltar para Si · Um guia prático de cuidado e presença',
    clientName: nomeCapa,
    metaLine: mesAno,
    triadeLine: `Sol em ${solSign}  |  Lua em ${luaSign}  |  Ascendente em ${ascSign}`
  });

  // SEÇÃO 01: INTRODUÇÃO
  pdf.addSectionHeading('SEÇÃO 01 · INTRODUÇÃO', 'Este mapa é sobre você e o seu momento');
  pdf.addCard({
    title: 'Respira fundo',
    paragraphs: [
      `${apelido}, antes de olhar para qualquer símbolo do seu mapa, respira fundo. Tudo o que você trouxe no seu relato (${r4.slice(0, 180)}) faz sentido quando olhamos para o volume de energia que você vem sustentando.`,
      'Na casa6, a gente parte de uma premissa simples: astrologia é cuidar. Este material não existe para te dar mais tarefas ou te cobrar perfeição, e sim para funcionar como um GPS prático de cuidado para o seu corpo, sua rotina e suas emoções.',
      `Ao longo das próximas páginas, vamos traduzir os pontos mais sensíveis do seu mapa natal em gestos pequenos, concretos e possíveis para ajudar você a responder à sua pergunta central: ${r3}.`
    ],
    accent: MOBILE_PDF_COLORS.NOITE,
    variant: 'white'
  });

  // SEÇÃO 02: DIAGNÓSTICO DO MOMENTO
  pdf.addSectionHeading('SEÇÃO 02 · DIAGNÓSTICO DO MOMENTO', 'O que merece sua atenção prioritária', true);
  pdf.addCard({
    title: 'Leitura do seu momento',
    paragraphs: [
      `Quando o desgaste aperta, você contou que tende a ${r1Label.toLowerCase()}. O seu mapa com Sol em ${solSign}, Lua em ${luaSign} e Ascendente em ${ascSign} mostra que o seu corpo avisa antes da mente quando o limite foi ultrapassado. A prioridade agora não é dar conta de tudo, mas recuperar os pontos mais urgentes que você nomeou: ${r2}.`
    ],
    variant: 'white'
  });
  pdf.addCard({
    title: 'Ponto Central de Atenção',
    paragraphs: [
      `Reduzir a sobrecarga silenciosa ligada a ${r1Label.toLowerCase()} e proteger espaços diários reais de descanso e escuta interna.`
    ],
    accent: MOBILE_PDF_COLORS.SOL,
    variant: 'warm'
  });
  pdf.addCard({
    title: 'Pergunta de Ancoragem',
    paragraphs: [
      `"Qual é o menor cuidado que eu posso oferecer a mim mesma hoje para responder com calma à questão: ${r3}?"`
    ],
    variant: 'tint',
    italicBody: true
  });

  // 4 EIXOS ASTROLÓGICOS PERSONALIZADOS
  const eixos = [
    {
      label: 'EIXO 01 · MEU MUNDO EMOCIONAL',
      title: `Lua em ${luaSign}: o que acalma o seu sistema nervoso`,
      p1: `A sua Lua em ${luaSign} mostra como você absorve o clima ao redor e o que faz o seu corpo relaxar de verdade. Quando essa necessidade fica em segundo plano, o cansaço aparece rápido.`,
      p2: 'Em vez de exigir calma na força, observar os sinais físicos de saturação permite acolher a emoção antes que ela vire peso ou autocobrança.',
      obs: 'Notar em quais momentos do dia o peito aperta ou a mente acelera quando você tenta segurar tudo sem pausa.',
      pratica: 'Reservar dez minutos no fim do dia longe de telas para escrever em três linhas o que pesou e o que pode esperar até amanhã.',
      ajuste: 'Se o sono melhorar ou a tensão nos ombros diminuir ao longo da semana, o ritmo está na direção certa.'
    },
    {
      label: 'EIXO 02 · MINHA VIDA COTIDIANA',
      title: `Casa seis em ${casa6Sign}: rotina como cuidado real`,
      p1: `A sua Casa seis em ${casa6Sign} fala da forma como você organiza o dia a dia, o trabalho e os cuidados básicos com o corpo. Rotina saudável para você é aquela que cabe na vida real.`,
      p2: 'Pequenos ajustes de agenda têm mais efeito do que grandes promessas. Simplificar o que está em excesso devolve energia para o que realmente importa.',
      obs: 'Perceber quais tarefas consomem tempo demais e podem ser simplificadas, adiadas ou divididas nesta semana.',
      pratica: 'Escolher apenas três prioridades reais por manhã e encerrar o expediente com um sinal físico claro de pausa.',
      ajuste: 'Avaliar na sexta-feira se sobrou mais fôlego no fim do dia; se ainda pesou, corte uma demanda não essencial.'
    },
    {
      label: 'EIXO 03 · MEUS LIMITES E RELAÇÕES',
      title: `Sol em ${solSign} e seus acordos com o outro`,
      p1: `Com Sol em ${solSign}, a sua vitalidade cresce quando você sustenta combinados claros e não precisa se anular para manter a harmonia com quem está ao redor.`,
      p2: 'Dizer não com calma e educação não quebra vínculos verdadeiros: pelo contrário, cria espaço para trocas mais leves e honestas.',
      obs: 'Identificar pedidos que você costuma aceitar no automático mesmo quando já está no limite da sua energia.',
      pratica: 'Antes de responder sim a um novo pedido, usar a frase simples: vou olhar minha agenda e te confirmo mais tarde.',
      ajuste: 'Observe a sensação de alívio que surge cada vez que você respeita o próprio limite sem se justificar em excesso.'
    },
    {
      label: 'EIXO 04 · MEU ESPAÇO INTERNO & PRÓXIMO PASSO',
      title: `Casa doze em ${casa12Sign} e Ascendente em ${ascSign}`,
      p1: `A Casa doze em ${casa12Sign} guarda o que trabalha em silêncio dentro de você, enquanto o Ascendente em ${ascSign} mostra como você retoma o movimento no mundo externo.`,
      p2: 'Respeitar breves momentos de recolhimento recarrega a sua clareza para que o próximo passo aconteça com leveza e presença, sem atropelar o seu tempo.',
      obs: 'Notar quando o silêncio te restaura e quando o isolamento começa a aumentar a ruminação mental.',
      pratica: 'Criar um pequeno ritual semanal de silêncio e reconexão (uma caminhada sem pressa ou um café sem celular).',
      ajuste: 'Quando a cabeça clareia e a vontade de agir volta sem peso, é sinal de que a reconexão está funcionando.'
    }
  ];

  eixos.forEach((ex) => {
    pdf.addSectionHeading(ex.label, ex.title, true);
    pdf.addCard({
      title: 'Compreendendo este eixo',
      paragraphs: [ex.p1, ex.p2],
      accent: MOBILE_PDF_COLORS.NOITE,
      variant: 'white'
    });
    pdf.addCard({
      title: '1. O que observar',
      paragraphs: [ex.obs],
      accent: MOBILE_PDF_COLORS.SOL,
      variant: 'white'
    });
    pdf.addCard({
      title: '2. Prática simples',
      paragraphs: [ex.pratica],
      accent: MOBILE_PDF_COLORS.NOITE,
      variant: 'warm'
    });
    pdf.addCard({
      title: '3. Como perceber se ajudou e ajuste',
      paragraphs: [ex.ajuste],
      accent: MOBILE_PDF_COLORS.OLIVA,
      variant: 'white'
    });
  });

  // PLANO PRÁTICO EM 3 MOMENTOS
  pdf.addSectionHeading('PLANO PRÁTICO DE RECONEXÃO', 'Estratégia integrada em três momentos realistas', true);
  pdf.addCard({
    title: 'Momento 1 · Acolher',
    paragraphs: [
      'Objetivo Central: baixar a pressão interna e validar o cansaço atual.',
      'Prática Diária: dez minutos de pausa consciente sem telas no fim do dia.',
      'Como Avaliar: menos rigidez física e respiração mais calma.'
    ],
    accent: MOBILE_PDF_COLORS.SOL,
    variant: 'white'
  });
  pdf.addCard({
    title: 'Momento 2 · Reorganizar',
    paragraphs: [
      'Objetivo Central: proteger energia na rotina e simplificar demandas.',
      'Prática Semanal: escolher três prioridades reais por dia e revisar combinados.',
      'Como Avaliar: sensação de clareza ao começar a manhã.'
    ],
    accent: MOBILE_PDF_COLORS.NOITE,
    variant: 'white'
  });
  pdf.addCard({
    title: 'Momento 3 · Retomar o Movimento',
    paragraphs: [
      'Objetivo Central: dar o próximo passo viável alinhado ao que você quer recuperar.',
      'Prática Semanal: uma ação concreta pequena por semana.',
      'Como Avaliar: avanço leve sem voltar para a sobrecarga.'
    ],
    accent: MOBILE_PDF_COLORS.OLIVA,
    variant: 'white'
  });

  // PLANO DE 7 DIAS & ROTEIRO DE RESGATE
  pdf.addSectionHeading('CRONOGRAMA SUAVE & RESGATE', 'Plano de 7 Dias & Roteiro de Resgate', true);
  pdf.addCard({
    title: 'Dias 1 e 2 · Aterrar e Respirar',
    paragraphs: ['Reduzir excessos de agenda, observar sinais do corpo e manter o ritual de pausa de dez minutos à noite.'],
    accent: MOBILE_PDF_COLORS.SOL,
    variant: 'white'
  });
  pdf.addCard({
    title: 'Dias 3 e 4 · Organizar Limites',
    paragraphs: ['Escolher três prioridades por dia e praticar adiar respostas automáticas para pedidos fora do seu combinado.'],
    accent: MOBILE_PDF_COLORS.NOITE,
    variant: 'white'
  });
  pdf.addCard({
    title: 'Dia 5 · Revisão Gentil',
    paragraphs: ['Olhar com honestidade o que funcionou melhor na semana e ajustar o que ainda trouxe peso.'],
    accent: MOBILE_PDF_COLORS.OLIVA,
    variant: 'white'
  });
  pdf.addCard({
    title: 'Dias 6 e 7 · Descanso e Próximo Passo',
    paragraphs: ['Reservar tempo de qualidade para si e definir um único passo leve para a semana seguinte.'],
    accent: MOBILE_PDF_COLORS.SOL,
    variant: 'white'
  });
  pdf.addCard({
    title: 'Roteiro de Resgate (quando perder o eixo)',
    paragraphs: [
      '• 1. O que o meu corpo está precisando agora: água, pausa, alimento ou silêncio?',
      '• 2. O que de fato precisa acontecer hoje e o que pode esperar sem culpa?',
      '• 3. Qual é o menor gesto possível de cuidado comigo nos próximos quinze minutos?'
    ],
    variant: 'warm'
  });

  // Resumo, Checkpoints & Análise da Bianca
  appendBiancaNotesAndCheckpointsMobile(pdf, item, transit);

  // Compromisso de Reconexão
  pdf.addSectionHeading('FECHAMENTO', 'Seu Compromisso de Reconexão', true);
  pdf.addCard({
    title: 'O que preciso acolher',
    paragraphs: ['Meu ritmo real, meus limites e o direito de descansar antes de chegar à exaustão.'],
    accent: MOBILE_PDF_COLORS.SOL,
    variant: 'white'
  });
  pdf.addCard({
    title: 'O que preciso reorganizar',
    paragraphs: ['Prioridades claras na rotina e combinados simples que protejam minha energia.'],
    accent: MOBILE_PDF_COLORS.NOITE,
    variant: 'white'
  });
  pdf.addCard({
    title: 'Meu próximo passo viável',
    paragraphs: [`Sustentar o Plano de 7 Dias com gentileza para recuperar ${r2.slice(0, 90)}.`],
    accent: MOBILE_PDF_COLORS.OLIVA,
    variant: 'white'
  });

  pdf.addClosingBanner({
    kicker: 'Voltar para Si',
    headline: 'Um passo gentil de cada vez',
    body: `${apelido}, voltar para si é uma prática diária feita de gestos pequenos e verdadeiros. Sempre que precisar, volte a estas páginas no seu tempo.`,
    signature: 'Com todo carinho e apoio, Bianca Tofoli · acasa6'
  });

  const fileName = `${slugifyPdfName(nomeCapa)}_Bussola_de_Reconexao.pdf`;
  return pdf.outputFile(fileName);
}
