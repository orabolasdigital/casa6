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

import type { AstrologicalTransitMonth, BussolaItem } from './bussolaService';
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
    ctaUrl: 'https://casa6.com.br/atendimentos',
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

  const pdf = await MobilePdfBuilder.create({
    headerLabel: `Casa 6 · Bússola Profissional · ${mesAno}`,
    clientShortName: nomeCapa,
    footerLeft: 'Casa 6 · Bússola Profissional · @tofoli.bianca'
  });

  pdf.drawCoverHeader({
    kicker: 'CASA 6 · MAPEAMENTO ESTRATÉGICO DE CARREIRA',
    title: 'BÚSSOLA PROFISSIONAL',
    subtitle: 'Mapeamento Astral de Carreira & Propósito',
    clientName: nomeCapa,
    metaLine: mesAno,
    triadeLine: `Sol em ${solSign}  |  Lua em ${luaSign}  |  Ascendente em ${ascSign}  |  MC em ${mcSign}`
  });

  const sections = [
    {
      kicker: 'SEÇÃO 01',
      title: 'Introdução & O Seu GPS Astrológico',
      epigrafe: PROF_EPIGRAFES[0],
      paragraphs: [
        `O seu Ascendente no signo de ${ascSign} funciona como a sua capa profissional e define como você se apresenta logo nos primeiros contatos de trabalho. Nada da bagagem que você construiu (${q3.slice(0, 140)}) foi em vão: ela já expressa a força desse posicionamento.`,
        'A regência do seu Ascendente mostra para onde a sua energia tende a fluir quando você toma iniciativa. O elemento dominante do seu mapa reforça a sua assinatura natural de entrega e pede cuidado com excessos de ritmo.',
        `Na fase que você vive agora (${q5Label.toLowerCase()}), este dossiê funciona como um GPS prático para responder à sua grande questão: ${q1}.`
      ],
      topics: [
        `• A força da sua capa: Seu Ascendente em ${ascSign} sustenta presença clara e iniciativa nos ambientes em que atua.`,
        '• Síntese entre bagagem e mapa: Sua experiência acumulada serve de base sólida para a próxima etapa sem precisar recomeçar do zero.',
        '• Direção geral: Alinhar ritmo de trabalho, valorização e escolhas concretas que caibam na sua semana real.'
      ]
    },
    {
      kicker: 'SEÇÃO 02',
      title: 'Sua Essência Profissional & Liderança',
      epigrafe: PROF_EPIGRAFES[1],
      paragraphs: [
        `O seu Sol no signo de ${solSign} representa o núcleo da sua presença profissional e dialoga diretamente com aquilo que as pessoas já reconhecem em você: ${q11.slice(0, 150)}.`,
        'A forma como você organiza ideias, comunica decisões e conduz projetos tende a ganhar força quando existe clareza de papel e espaço para exercitar sua autoria com constância.',
        'Sobre visibilidade e liderança, o seu mapa mostra que autoridade verdadeira nasce da consistência do seu trabalho e não de teatro corporativo. Assumir o espaço que faz sentido para o seu momento reduz o desgaste.'
      ],
      topics: [
        `• Estilo de liderança: Com Sol em ${solSign}, você influencia melhor pela coerência, clareza de critério e presença firme.`,
        '• Força de execução: Seus talentos naturais geram mais impacto quando aplicados em problemas reais e objetivos claros.',
        '• Comunicação: Traduzir prioridades em combinados diretos fortalece o respeito profissional ao seu redor.'
      ]
    },
    {
      kicker: 'SEÇÃO 03',
      title: 'Segurança Emocional no Trabalho',
      epigrafe: PROF_EPIGRAFES[2],
      paragraphs: [
        `A sua Lua no signo de ${luaSign} mostra o que acalma o seu sistema nervoso na rotina profissional. Respeitar essa necessidade emocional é o que sustenta a sua clareza ao longo dos meses.`,
        `Quando o incômodo atual (${q6.slice(0, 140)}) se acumula junto aos seus principais drenos (${q8Label.toLowerCase()}), o corpo sinaliza que o modelo atual pede ajuste de limites.`,
        `Cruzar o ambiente em que você rende melhor (${q7Label.toLowerCase()}) com a sua Lua ajuda a desenhar condições de trabalho que protegem a sua energia em vez de drená-la.`
      ],
      topics: [
        `• Necessidade emocional central: Sua Lua em ${luaSign} pede segurança prática e respeito ao seu ritmo interno de processamento.`,
        '• Como lidar com o gatilho: Reconhecer cedo os sinais de sobrecarga evita decisões impulsivas no pico do cansaço.',
        '• Força emocional no time: Quando está segura, você leva estabilidade, leitura lúcida e confiança para o ambiente.'
      ]
    },
    {
      kicker: 'SEÇÃO 04',
      title: 'Seu Jeito de Trabalhar & A Rotina',
      epigrafe: PROF_EPIGRAFES[3],
      paragraphs: [
        `A sua Casa seis está no signo de ${casa6Sign} e descreve o seu escritório interno, os seus rituais diários e o cuidado com o corpo durante a semana de trabalho.`,
        `Na sua atuação atual (${q4Cargo}), o choque entre o seu ritmo natural (${q7Label.toLowerCase()}) e drenos como ${q8Label.toLowerCase()} explica boa parte da fadiga recente.`,
        'Três rituais práticos para testar já nesta semana: proteger um bloco de foco profundo de 90 minutos sem interrupções, revisar prioridades na sexta-feira e incluir pausas curtas entre reuniões.'
      ],
      topics: [
        `• Ritmo natural: A Casa seis em ${casa6Sign} favorece método limpo, entregas com começo e fim e menos ruído operacional.`,
        '• Gestão de energia: Agrupar tarefas parecidas reduz o custo mental de trocar de contexto o dia inteiro.',
        '• Organização que sustenta: Combinados claros de prazo e escopo protegem sua rotina de urgências artificiais.'
      ]
    },
    {
      kicker: 'SEÇÃO 05',
      title: 'O Seu Valor, Dinheiro & Talentos Naturais',
      epigrafe: PROF_EPIGRAFES[4],
      paragraphs: [
        `A sua Casa dois está no signo de ${casa2Sign} e revela como você gera valor, organiza recursos e sustenta a própria segurança material ao longo do tempo.`,
        `Ligando essa base aos talentos que você entrega com naturalidade (${q11.slice(0, 140)}), fica claro que o seu diferencial está no que você resolve sem esforço aparente.`,
        'O seu mapa mostra espaço para um novo ciclo profissional, com um movimento estruturado e alinhado às suas expectativas financeiras e de qualidade de vida, sustentado por conversas claras sobre valor de mercado.'
      ],
      topics: [
        `• Base de segurança: A Casa dois em ${casa2Sign} pede decisões materiais consistentes e planejamento sem pressa.`,
        '• Talento mais valioso: O que as pessoas já pedem com frequência para você é um ativo concreto de carreira.',
        '• Ajuste na valorização: Documentar resultados concretos fortalece sua segurança ao negociar remuneração compatível.'
      ]
    },
    {
      kicker: 'SEÇÃO 06',
      title: 'Saturno: O Mestre do Tempo & Seus Desafios',
      epigrafe: PROF_EPIGRAFES[5],
      paragraphs: [
        `O seu Saturno no signo de ${saturnoSign} atua como o cobrador de maturidade do seu mapa, mostrando onde a vida pede paciência, estrutura e construção passo a passo.`,
        `Já Quíron no signo de ${quironSign} aponta a ferida curadora: aquilo que às vezes gera insegurança ou autocobrança excessiva se transforma em autoridade genuína para orientar e acolher outras pessoas.`,
        'Integrar Saturno e Quíron significa trocar o perfeccionismo paralisante por progresso verificável. A consistência semanal vence qualquer tentativa de resolver tudo de uma só vez.'
      ],
      topics: [
        `• A lição de Saturno: Saturno em ${saturnoSign} recompensa método, constância e escolhas maduras de longo prazo.`,
        '• Transformação do medo: Testar em pequena escala reduz a cobrança interna e traz dados reais para decidir.',
        '• Diferencial da experiência: O que você aprendeu superando limites vira clareza prática no seu posicionamento.'
      ]
    },
    {
      kicker: 'SEÇÃO 07',
      title: 'Carreira & Caminhos de Propósito',
      epigrafe: PROF_EPIGRAFES[6],
      paragraphs: [
        `A sua Casa dez está no signo de ${mcSign} e aponta o seu legado, o tipo de impacto que traz orgulho e o caminho pelo qual você constrói respeito profissional duradouro.`,
        `Cruzando o Meio do Céu em ${mcSign} com sua visão de futuro (${q13.slice(0, 150)}), destacam-se caminhos concretos que unem autoria, aplicação prática do seu repertório e autonomia compatível com a sua rotina.`,
        "Recomendações de conteúdos: Livro 'Trabalho Focado' (Cal Newport), para proteger blocos de concentração na rotina; Livro 'Essencialismo' (Greg McKeown), para cortar excessos e escolher prioridades reais; Filme 'Estrelas Além do Tempo' (Theodore Melfi), para inspirar posicionamento firme em momentos de virada."
      ],
      topics: [
        `• O seu legado: O Meio do Céu em ${mcSign} convida uma carreira reconhecida pela qualidade e constância.`,
        '• Convergência de competências: Unir repertório técnico com clareza humana diferencia sua entrega no mercado.',
        '• Impacto com sentido: Escolher projetos que dialogam com os seus valores sustenta energia no médio prazo.'
      ]
    },
    {
      kicker: 'SEÇÃO 08 · PARTE 1',
      title: 'O Momento Atual & Diagnóstico Astral',
      epigrafe: PROF_EPIGRAFES[7],
      paragraphs: [
        `Os trânsitos dos próximos meses ativam temas ligados a estruturação, expansão de repertório e revisão de prioridades, explicando por que a fase atual (${q5Label.toLowerCase()}) ganhou tanta força agora.`,
        'Júpiter abre portas onde há movimento intencional, enquanto Saturno pede corte do que já não serve e foco no que realmente sustenta o seu próximo ciclo.',
        `Retomando a sua pergunta central (${q1.slice(0, 130)}), o seu mapa e as suas respostas apontam com mais força para um movimento estruturado em etapas, preservando sua estabilidade enquanto você testa e consolida o próximo passo, desde que respeite o ritmo que cabe na sua semana.`
      ],
      topics: [
        '• Ciclo de estruturação: Organizar prioridades, proteger a rotina e consolidar critérios antes de grandes mudanças.',
        '• Janela de visibilidade: Aproveitar os meses de maior fluxo para conversar com pessoas-chave e apresentar propostas.',
        '• Foco de decisão: Usar experimentos pequenos para validar caminhos com dados reais e sem pressa.'
      ]
    }
  ];

  sections.forEach((sec, idx) => {
    pdf.addSectionHeading(sec.kicker, sec.title, idx > 0);
    pdf.addEpigraph(sec.epigrafe.texto, sec.epigrafe.autor);
    pdf.addCard({
      title: 'Leitura Estratégica',
      paragraphs: sec.paragraphs,
      accent: MOBILE_PDF_COLORS.NOITE,
      variant: 'white'
    });
    pdf.addCard({
      title: 'Síntese Prática da Seção',
      paragraphs: sec.topics,
      accent: MOBILE_PDF_COLORS.SOL,
      variant: 'warm'
    });
  });

  // SEÇÃO 08 (PARTE 2): PLANO ESTRATÉGICO EM 5 PASSOS
  pdf.addSectionHeading('SEÇÃO 08 · PARTE 2', b8.tituloPlano, true);
  pdf.addEpigraph(PROF_EPIGRAFES[8].texto, PROF_EPIGRAFES[8].autor);

  pdf.addCard({
    title: 'Guia de Ancoragem',
    paragraphs: [
      `Este plano foi desenhado exclusivamente com ações que dependem de você, no ritmo de ${b8.horasSemanaLabel} (${b8.duracaoTotal}). ${b8.escopoFinanceiro}`
    ],
    variant: 'tint'
  });

  const passos = [
    {
      titulo: `Passo 01 · Mapear base e proteger rotina (${b8.horasSemanaLabel})`,
      texto: 'Listar suas entregas de maior impacto, identificar os principais drenos da semana e reservar um bloco fixo de foco para conduzir o seu plano.'
    },
    {
      titulo: `Passo 02 · Posicionar repertório e valor (${b8.horasSemanaLabel})`,
      texto: 'Revisar currículo, portfólio ou apresentação profissional destacando resultados concretos ligados aos seus talentos naturais e ao objetivo deste ciclo.'
    },
    {
      titulo: `Passo 03 · Conectar e abrir conversas estratégicas (${b8.horasSemanaLabel})`,
      texto: 'Agendar três conversas exploratórias com pessoas que já atuam nos ambientes de interesse para coletar referências reais de mercado.'
    },
    {
      titulo: `Passo 04 · Testar em pequena escala (${b8.horasSemanaLabel})`,
      texto: 'Executar um projeto piloto, proposta interna ou experimento controlado para validar a aderência do novo caminho antes de qualquer virada definitiva.'
    },
    {
      titulo: `Passo 05 · Propor e negociar o próximo ciclo (${b8.horasSemanaLabel})`,
      texto: 'Consolidar aprendizados dos passos anteriores e apresentar uma proposta clara de escopo, responsabilidades e remuneração compatível com o seu valor.'
    }
  ];

  passos.forEach((p) => {
    pdf.addCard({
      title: p.titulo,
      paragraphs: [p.texto],
      accent: MOBILE_PDF_COLORS.NOITE,
      variant: 'white'
    });
  });

  const protagonista = formatPronoun(trat, 'a protagonista', 'o protagonista', 'protagonista');
  pdf.addCard({
    title: 'MUITO IMPORTANTE',
    paragraphs: [
      `Este plano é uma proposta para apoiar o seu processo, com janelas sugeridas para tornar tudo mais possível na sua rotina. Você é ${protagonista} da sua vida e precisa ver se ele faz sentido para a sua realidade. Não precisa seguir à risca, mas não ignore. Adapte a seu favor e use como mais uma ferramenta para os seus objetivos.`
    ],
    variant: 'warm'
  });

  // Resumo, Checkpoints & Análise da Bianca
  appendBiancaNotesAndCheckpointsMobile(pdf, item, transit);

  // Contracapa Mobile
  pdf.addEpigraph(PROF_EPIGRAFES[9].texto, PROF_EPIGRAFES[9].autor);
  pdf.addClosingBanner({
    kicker: 'Para sua reflexão...',
    headline: 'Você tem repertório e direção',
    body: `${apelido}, o seu mapa confirma que você tem repertório, critério e recursos internos para conduzir este ciclo com lucidez. A resposta para o seu momento não exige pressa, e sim passos coerentes com o seu ritmo e os seus valores. Confie na constância das pequenas escolhas semanais.`,
    signature: 'Com carinho, Bianca Tofoli · www.casa6.com.br'
  });

  const fileName = `Bussola_Profissional_${slugifyPdfName(nomeCapa)}.pdf`;
  return pdf.outputFile(fileName);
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
