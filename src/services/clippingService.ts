/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Serviço e Acervo Oficial de Clipping & Imprensa (/clipping)
 * Contém as matérias publicadas em grandes portais nacionais com textos integrais,
 * chamadas editoriais, imagens ilustrativas e links diretos para os veículos originais.
 */

import { doc, getDoc } from 'firebase/firestore';
import { db } from './firebase';

import imgLuaCheiaGemeos from '../assets/images/press_lua_cheia_gemeos_1797613933543.jpg';
import imgExpectativas2026 from '../assets/images/press_expectativas_tempo_2026_1797613933700.jpg';
import imgMercurioPeixes from '../assets/images/press_mercurio_peixes_1797613934996.jpg';
import imgAstrosNovoPapa from '../assets/images/press_astros_novo_papa_1797613933896.jpg';
import imgMercurioGuiaRotina from '../assets/images/press_mercurio_guia_rotina_1797613934262.jpg';

export type PortalFilterKey = 'todos' | 'terra' | 'uol' | 'alto-astral' | 'bons-fluidos';

export interface ClippingSectionBlock {
  heading?: string;
  paragraphs?: string[];
  bullets?: Array<{ label?: string; text: string }>;
}

export interface ClippingArticleItem {
  id: string;
  slug: string;
  portalName: string;
  portalGroup: Exclude<PortalFilterKey, 'todos'>;
  portalDomain: string;
  byline?: string;
  publishedAt: string;
  isoDate: string;
  readTime: string;
  category: string;
  title: string;
  callout: string;
  pullQuote?: string;
  imageUrl: string;
  fallbackImageUrl: string;
  imageCaption?: string;
  externalUrl: string;
  featured?: boolean;
  sections: ClippingSectionBlock[];
}

export const OFFICIAL_CLIPPING_ARTICLES: ClippingArticleItem[] = [
  {
    id: 'terra-lua-cheia-gemeos-parcerias',
    slug: 'lua-cheia-em-gemeos-promete-clareza-e-parcerias-surpreendentes',
    portalName: 'Terra',
    portalGroup: 'terra',
    portalDomain: 'terra.com.br',
    byline: 'Vida e Estilo · Horóscopo',
    publishedAt: '25 Nov 2026',
    isoDate: '2026-11-25',
    readTime: '5 min de leitura',
    category: 'Astrologia & Negócios',
    title: 'Lua Cheia em Gêmeos promete clareza e parcerias surpreendentes',
    callout:
      'Astróloga Bianca Tofoli analisa a conjunção entre Lua Cheia em Gêmeos e Urano e orienta como transformar clareza mental em alianças estratégicas e novos caminhos.',
    pullQuote:
      'A astrologia não serve para a gente ficar esperando o destino acontecer de braços cruzados, ela é uma bússola estratégica.',
    imageUrl:
      'https://p2.trrsf.com/image/fget/cf/1200/630/middle/images.terra.com/2026/11/25/369283493-1795629364.jpg',
    fallbackImageUrl: imgLuaCheiaGemeos,
    imageCaption: 'Lua Cheia em Gêmeos em conjunção com Urano ativa comunicação autêntica e conexões estratégicas.',
    externalUrl:
      'https://www.terra.com.br/vida-e-estilo/horoscopo/lua-cheia-em-gemeos-promete-clareza-e-parcerias-surpreendentes,1bb844013da7c81205dc33a16f335de1ropfpidw.html',
    featured: true,
    sections: [
      {
        paragraphs: [
          'A semana começou com um movimento intenso e revelador no céu. A potente Lua Cheia em Gêmeos atingiu seu ápice em conjunção exata com Urano, o planeta das rupturas criativas, das inovações e das viradas de chave inesperadas.',
          'Na prática, esse trânsito abre uma janela de extrema clareza mental, favorecendo conversas decisivas, trocas, ideias fora da caixa e alianças estratégicas que fogem do óbvio.',
          'De olho nessa movimentação, a astróloga, palestrante e especialista em autoconhecimento Bianca Tofoli decidiu colocar o conhecimento astrológico em ação para impulsionar sua marca, a Casa 6, participando como uma das anfitriãs do jantar Encontro Entre Elas, projeto idealizado pela jornalista Stephanie Paula que reúne mulheres empreendedoras e formadoras de opinião para uma noite de trocas genuínas e ativação de marcas selecionadas.',
          'A escolha da data não foi por acaso. Com Ascendente em Sagitário, Bianca tem o signo de Gêmeos posicionado exatamente na sua Casa 7, o setor do mapa astral que rege as parcerias, as sociedades, os contratos e o encontro com o outro.',
          '“A astrologia não serve para a gente ficar esperando o destino acontecer de braços cruzados, ela é uma bússola estratégica. Quando entendi que essa Lua Cheia junto a Urano iluminaria exatamente a minha casa das parcerias, trabalho e do networking, soube que era o momento ideal para estar à mesa, cocriando com outras mulheres e apresentando a Casa 6 em um ambiente de troca tão potente quanto o Encontro Entre Elas”, explica Bianca.'
        ]
      },
      {
        heading: 'Como aproveitar o clima dessa Lua Cheia na prática',
        paragraphs: [
          'Para quem deseja surfá-la a favor da carreira e dos relacionamentos nos próximos dias, a astróloga destaca três movimentos essenciais:'
        ],
        bullets: [
          {
            label: 'Comunicação com propósito e sem filtros',
            text: 'Gêmeos rege a palavra e Urano pede autenticidade. É a hora perfeita para tirar projetos da gaveta, fazer apresentações, enviar aquela mensagem comercial pendente e falar a sua verdade sem medo de sair do roteiro tradicional.'
          },
          {
            label: 'Abertura para alianças inesperadas',
            text: 'O encontro da Lua com Urano costuma trazer surpresas positivas por meio de contatos. Esteja aberta para conversar com pessoas fora da sua bolha habitual; uma troca despretensiosa em um evento pode se transformar em uma parceria transformadora.'
          },
          {
            label: 'Leveza e sintonia mental no amor',
            text: 'Nos relacionamentos afetivos, o momento pede menos cobrança e mais diálogo, humor e admiração intelectual. Quebrar a rotina a dois com novos programas ou boas conversas renova a energia da relação.'
          }
        ]
      },
      {
        heading: 'Pílulas astrológicas: onde a Lua Cheia ativa a sua vida',
        paragraphs: [
          'Confira a orientação rápida de Bianca Tofoli para o seu signo Solar e para o seu Ascendente:'
        ],
        bullets: [
          { label: 'Áries', text: 'Comunicação, estudos rápidos, redes sociais e trocas com irmãos ou pessoas próximas. Ótimo momento para lançar ideias e movimentar seus canais digitais.' },
          { label: 'Touro', text: 'Dinheiro, finanças e autovalor. Hora de inovar na forma como você monetiza seus talentos e enxergar novas fontes de renda.' },
          { label: 'Gêmeos', text: 'Imagem pessoal, identidade e recomeços. O holofote está em você; aproveite para atualizar sua postura diante do mundo e bancar suas mudanças.' },
          { label: 'Câncer', text: 'Inconsciente, espiritualidade e bastidores. Preste atenção aos seus insights e sonhos; é tempo de encerrar ciclos silenciosos para abrir espaço ao novo.' },
          { label: 'Leão', text: 'Amizades, networking e projetos coletivos. Estar em grupo e trocar com pessoas que compartilham dos mesmos ideais destrava seus planos futuros.' },
          { label: 'Virgem', text: 'Carreira, propósito público e visibilidade. Uma virada de chave profissional pode acontecer; esteja pronta para assumir um novo patamar de liderança.' },
          { label: 'Libra', text: 'Expansão de horizontes, viagens e novos conhecimentos. O momento pede que você saia da zona de conforto mental e busque novas filosofias de vida.' },
          { label: 'Escorpião', text: 'Transformações profundas, finanças compartilhadas e intimidade. Hora de desapegar do controle e permitir que parcerias financeiras ou emocionais se renovem.' },
          { label: 'Sagitário', text: 'Parcerias, relacionamentos amorosos e sociedades. Assim como Bianca Tofoli, seu foco está no outro: o céu favorece acordos, contratos e conexões marcantes.' },
          { label: 'Capricórnio', text: 'Rotina, trabalho no dia a dia e saúde. Excelente fase para implementar novos hábitos, organizar a agenda e testar métodos mais ágeis de produtividade.' },
          { label: 'Aquário', text: 'Criatividade, romances e projetos autorais. Permita-se criar com mais liberdade, viver prazeres genuínos e colocar sua assinatura única no mundo.' },
          { label: 'Peixes', text: 'Casa, família e raízes emocionais. O movimento pede clareza nas relações familiares e novidades que tragam mais leveza e estrutura para a sua vida íntima.' }
        ]
      }
    ]
  },
  {
    id: 'alto-astral-lua-cheia-gemeos-signos',
    slug: 'lua-cheia-em-gemeos-veja-o-que-muda-na-vida-de-cada-signo',
    portalName: 'Alto Astral · João Bidu',
    portalGroup: 'alto-astral',
    portalDomain: 'altoastral.joaobidu.com.br',
    byline: 'Por Maria Eduarda Vieira · Astrologia',
    publishedAt: '25 Nov 2026',
    isoDate: '2026-11-25',
    readTime: '5 min de leitura',
    category: 'Ciclos Lunares',
    title: 'Lua Cheia em Gêmeos: veja o que muda na vida de cada signo',
    callout:
      'Em entrevista ao portal Alto Astral (João Bidu), Bianca Tofoli detalha como a lunação geminiana movimenta decisões, networking e relacionamentos nos 12 signos.',
    pullQuote:
      'Quando entendi que essa Lua Cheia junto a Urano iluminaria exatamente a casa das parcerias e do networking, soube que era o momento ideal de estar à mesa cocriando.',
    imageUrl: imgLuaCheiaGemeos,
    fallbackImageUrl: imgLuaCheiaGemeos,
    imageCaption: 'Especial sobre ciclos lunares publicado no portal Alto Astral · João Bidu.',
    externalUrl:
      'https://altoastral.joaobidu.com.br/astrologia/lua-cheia-em-gemeos-veja-o-que-muda-na-vida-de-cada-signo.phtml',
    sections: [
      {
        paragraphs: [
          'A astróloga Bianca Tofoli analisa as tendências do período de Lua Cheia em Gêmeos em conjunção exata com Urano e orienta como aproveitar o momento para fortalecer relações, destravar conversas importantes e abrir novos caminhos profissionais e pessoais.',
          'Segundo a especialista e fundadora da Casa 6, o trânsito inaugura uma janela de lucidez mental rara: Gêmeos governa a troca de informações e a curiosidade, enquanto Urano rompe padrões engessados e convida a escolhas mais autênticas.',
          'Na matéria especial publicada pelo portal Alto Astral (João Bidu), Bianca compartilha como aplicou a leitura estratégica do próprio mapa astral — com Gêmeos na Casa 7, regente de alianças e sociedades — para conduzir encontros entre mulheres empreendedoras e ativar parcerias de marca.'
        ]
      },
      {
        heading: 'Três movimentos-chave destacados na matéria',
        bullets: [
          {
            label: 'Palavra com intenção',
            text: 'Tirar apresentações e propostas da gaveta, retomar contatos estratégicos e comunicar projetos com clareza e originalidade.'
          },
          {
            label: 'Conexões fora da bolha',
            text: 'Permitir que diálogos espontâneos abram portas para colaborações e sociedades inesperadas.'
          },
          {
            label: 'Diálogo leve nas relações',
            text: 'Substituir cobranças rígidas por escuta ativa, bom humor e sintonia intelectual nos vínculos afetivos.'
          }
        ]
      },
      {
        heading: 'Mapa rápido dos 12 signos na lunação',
        bullets: [
          { label: 'Áries, Leão e Sagitário', text: 'Foco em expressão digital, grupos de afinidade e acordos estratégicos que ampliam o alcance profissional.' },
          { label: 'Touro, Virgem e Capricórnio', text: 'Inovação financeira, reposicionamento de carreira com visibilidade e métodos mais fluidos na rotina diária.' },
          { label: 'Gêmeos, Libra e Aquário', text: 'Renovação da identidade pessoal, expansão de repertório intelectual e liberdade em projetos autorais.' },
          { label: 'Câncer, Escorpião e Peixes', text: 'Escuta da intuição para encerrar ciclos silenciosos, regeneração de acordos íntimos e harmonia na base familiar.' }
        ]
      }
    ]
  },
  {
    id: 'jc-uol-mercurio-retrogrado-peixes',
    slug: 'o-que-mercurio-retrogrado-em-peixes-realmente-quer-de-voce',
    portalName: 'JC · UOL',
    portalGroup: 'uol',
    portalDomain: 'jc.uol.com.br',
    byline: 'Social1 · Signos',
    publishedAt: '01 Mar 2026',
    isoDate: '2026-03-01',
    readTime: '4 min de leitura',
    category: 'Trânsitos & Emoções',
    title: 'O que Mercúrio retrógrado em Peixes realmente quer de você',
    callout:
      'Muito além de atrasos ou falhas técnicas, Bianca Tofoli explica no JC/UOL por que a retrogradação em um signo de água pede revisão emocional e fim da autoilusão.',
    pullQuote:
      'Mercúrio retrógrado em Peixes não é sobre perder o controle. É sobre perceber onde você já vinha se enganando.',
    imageUrl: imgMercurioPeixes,
    fallbackImageUrl: imgMercurioPeixes,
    imageCaption: 'Em Peixes, Mercúrio retrógrado desloca a revisão da pressa cotidiana para o território das memórias e da intuição.',
    externalUrl:
      'https://jc.uol.com.br/social1/signo/2026/03/01/o-que-mercurio-retrogrado-em-peixes-realmente-quer-de-voce.html',
    sections: [
      {
        paragraphs: [
          'Sempre que Mercúrio entra em movimento retrógrado, o imaginário popular imediatamente associa o período a panes tecnológicas, mensagens trocadas e caos prático. Porém, segundo a análise da astróloga Bianca Tofoli, fundadora da Casa 6, publicada na coluna Social1 do Jornal do Commercio (JC / UOL), quando essa retrogradação acontece em Peixes o chamado é muito mais psicológico e sensível do que burocrático.',
          'Enquanto Mercúrio rege a mente analítica, a fala e a organização lógica, Peixes — signo de água regido por Netuno — dissolve certezas rígidas e conduz a atenção para o território das memórias afetivas, dos sonhos, das sutilezas e daquilo que ficou emocionalmente mal resolvido.',
          '“Mercúrio retrógrado em Peixes não é sobre perder o controle. É sobre perceber onde você já vinha se enganando”, destaca Bianca Tofoli.'
        ]
      },
      {
        heading: 'Os quatro aprendizados centrais do trânsito segundo Bianca Tofoli',
        bullets: [
          {
            label: 'Revisão emocional antes da pressa prática',
            text: 'Mais do que apenas revisar cláusulas e agendas, o céu convida a escutar sentimentos antigos, ressentimentos guardados e sinais internos que vinham sendo abafados pela rotina.'
          },
          {
            label: 'Atenção para não romantizar o que já doeu',
            text: 'Peixes enxerga beleza e potencial em tudo, mas o risco desse trânsito é idealizar pessoas ou histórias do passado que já mostraram seus limites, confundindo saudade com compatibilidade.'
          },
          {
            label: 'Honestidade com as próprias ilusões',
            text: 'O período atua como um espelho lúcido para revelar onde você insistia em ignorar fatos óbvios por medo de encerrar uma expectativa.'
          },
          {
            label: 'Intuição afiada para encerramentos conscientes',
            text: 'Ao acolher a sensibilidade sem perder o pé no chão, a retrogradação permite fechar portas emocionais com maturidade, compaixão e paz interna.'
          }
        ]
      }
    ]
  },
  {
    id: 'terra-expectativas-2026-tempo',
    slug: 'suas-expectativas-para-2026-estao-alinhadas-com-o-seu-tempo',
    portalName: 'Terra',
    portalGroup: 'terra',
    portalDomain: 'terra.com.br',
    byline: 'Vida e Estilo · Licenciado Bons Fluidos',
    publishedAt: '26 Jan 2026',
    isoDate: '2026-01-26',
    readTime: '6 min de leitura',
    category: 'Previsões & Ritmo Interior',
    title: 'Suas expectativas para 2026 estão alinhadas com o seu tempo?',
    callout:
      'Astróloga traz no portal Terra as tendências dos 12 signos e um convite profundo para trocar a pressa da comparação por intenções alinhadas ao seu compasso único.',
    pullQuote:
      'A grande pergunta não é “o que você quer alcançar?”, mas sim “o que você quer sentir enquanto vai alcançar?”.',
    imageUrl:
      'https://p2.trrsf.com/image/fget/cf/1200/630/middle/images.terra.com/2026/01/26/2011790098-expectativas-para-2026.jpg',
    fallbackImageUrl: imgExpectativas2026,
    imageCaption: 'Reflexão sobre tempo interno, maturidade emocional e tendências dos 12 signos para 2026.',
    externalUrl:
      'https://www.terra.com.br/vida-e-estilo/suas-expectativas-para-2026-estao-alinhadas-com-o-seu-tempo,0e8cb887cff568d9cf54012060b75ffdwb7gvh0n.html',
    sections: [
      {
        paragraphs: [
          'Entramos em 2026 com um convite profundo: você está vivendo no ritmo da sua própria verdade ou ainda se prende aos relógios, prazos e expectativas de outros? Vivemos em uma cultura que nos empurra para “fazer mais, rápido, melhor”. Mas e se o chamado deste ano for outro? E se a verdadeira questão não for o que você quer conquistar, mas como e em que tempo você deseja chegar lá?',
          '2026 não é apenas um novo número no calendário. É um ciclo que pede conexão com o ritmo natural de cada um, com a sua maturidade emocional, seus desafios pessoais e sua própria forma de florescer. É um ano que traz a energia da ação, mas com consciência, que vai pedir o seu protagonismo e a sua liderança, porém com coragem de se descobrir.',
          'As tendências astrológicas apontadas por Bianca Tofoli revelam que este ano tem um tom de amadurecimento, sensibilidade e foco no cuidado interior. E é a partir dessa conexão interna que o protagonismo pode florescer de forma genuína.'
        ]
      },
      {
        heading: 'O que isso quer dizer para você?',
        bullets: [
          { text: 'Não existe meta que valha mais do que consciência.' },
          { text: 'Não existe resultado que se compare à sensação de estar alinhado com seu próprio tempo.' },
          { text: 'Reduzir o ritmo da comparação automática e aceitar que cada trajetória tem seu compasso único.' },
          { text: 'Cultivar intenções que nascem de dentro, e não das cobranças externas.' }
        ]
      },
      {
        heading: 'Escolha a sua intenção para 2026 de acordo com o seu signo',
        bullets: [
          { label: 'Áries', text: 'Ano de priorizar tarefas com paciência, cuidar da saúde e alimentação e construir crescimento consistente no trabalho e presença no amor.' },
          { label: 'Touro', text: 'Expansão e maior estabilidade com a saída de Urano. Atenção aos gastos emocionais, foco em atividade física, estudos e relações verdadeiras.' },
          { label: 'Gêmeos', text: 'Início de um ciclo de 7 anos de transformação com a chegada de Urano: renovação de imagem, casa, maturidade profissional e liberdade afetiva.' },
          { label: 'Câncer', text: 'Chamado ao protagonismo, viagens, estudos, networking estratégico no trabalho e mais autonomia nos relacionamentos.' },
          { label: 'Leão', text: 'Foco em rotina, organização financeira, espiritualidade e conversas profundas em que vulnerabilidade se torna força.' },
          { label: 'Virgem', text: 'Mudanças internas, autenticidade, seletividade e diálogo claro nas parcerias, com reposicionamento importante na vida profissional.' },
          { label: 'Libra', text: 'Olhar atento às relações e à rotina sem tentar agradar a todos; recomeços profissionais pedem autoconfiança.' },
          { label: 'Escorpião', text: 'Aprender a ser justa consigo mesma, aliviar a autocobrança, filtrar amizades e ajustar acordos afetivos com equilíbrio.' },
          { label: 'Sagitário', text: 'Ano fértil mediante autovalorização e organização: redirecionamento positivo na carreira, possíveis viagens e busca por clareza no amor.' },
          { label: 'Capricórnio', text: 'Foco em família, lar e autocuidado na saúde, conciliando organização financeira com desejo de estudos e novos horizontes.' },
          { label: 'Aquário', text: 'Com Plutão no signo, mergulho em autoconhecimento, curas profundas, renovação no trabalho e permanência apenas de vínculos verdadeiros.' },
          { label: 'Peixes', text: 'Ano de se redescobrir por dentro e na própria imagem, estabelecer limites saudáveis na família, abrir-se a novos encontros e focar no trabalho.' }
        ],
        paragraphs: [
          '“Então, este ano, a grande pergunta não é ‘O que você quer alcançar?’, mas sim ‘O que você quer sentir enquanto vai alcançar?’. Em 2026, o universo não quer que você corra necessariamente mais rápido... Ele quer que você viva melhor, mais consciente, mais presente e mais inteiro.”'
        ]
      }
    ]
  },
  {
    id: 'bons-fluidos-astros-novo-papa',
    slug: 'o-que-os-astros-revelam-sobre-o-novo-papa',
    portalName: 'Bons Fluidos',
    portalGroup: 'bons-fluidos',
    portalDomain: 'bonsfluidos.com.br',
    byline: 'Por Caroline Lima · Esoterismo',
    publishedAt: '21 Mai 2025',
    isoDate: '2025-05-21',
    readTime: '4 min de leitura',
    category: 'Astrologia Mundial',
    title: 'O que os astros revelam sobre o novo Papa',
    callout:
      'Na revista Bons Fluidos, Bianca Tofoli analisa o mapa astral do instante do anúncio do Papa Leão XIV em Roma e aponta liderança marcada por transformação, carisma e equilíbrio.',
    pullQuote:
      'É um céu de virada, com muita força emocional, coragem para inovar e uma conexão espiritual que não se limita à religião.',
    imageUrl:
      'https://www.bonsfluidos.com.br/wp-content/uploads/2025/05/CAPA-BONS-FLUIDOS-80-1.png',
    fallbackImageUrl: imgAstrosNovoPapa,
    imageCaption: 'Leitura do céu de 8 de maio de 2025, às 19h14, em Roma, no anúncio do pontificado de Leão XIV.',
    externalUrl:
      'https://www.bonsfluidos.com.br/esoterismo/o-que-os-astros-revelam-sobre-o-novo-papa.phtml',
    sections: [
      {
        paragraphs: [
          'O céu do dia 8 de maio de 2025, às 19h14, em Roma, marcou o início de um novo ciclo espiritual com a escolha de Leão XIV como papa. Para além dos rituais e simbolismos que marcam esse momento, a astrologia também tem algo a dizer: ela aponta que este pontificado nasce sob o signo das transformações profundas, da coragem criativa e de uma missão espiritual que transcende fronteiras.',
          'A astróloga Bianca Tofoli, idealizadora da Casa 6, analisou o mapa do instante em que o nome foi anunciado e encontrou pistas sobre o tipo de liderança que se inicia. “É um céu de virada, com muita força emocional, coragem para inovar e uma conexão espiritual que não se limita à religião”, indica.',
          'O ascendente em Escorpião dá o tom do período: tempo de mudanças, quebra de padrões antigos e abertura para o que ainda está por vir. Além disso, o signo fala de renascimento, e seu regente, Marte, aparece posicionado em Leão. Neste último, o novo papa concentra uma série de planetas, reforçando a mensagem de coragem, brilho e fé inspiradora.',
          '“Urano, Júpiter, Netuno e a Lua estão todos em Leão. É um agrupamento raro, que indica um líder apaixonado, criativo e com enorme potencial de impacto simbólico. Ele não veio para repetir fórmulas”, explica a astróloga. “E o nome do papa, claro, não parece ter sido escolhido por acaso.”'
        ]
      },
      {
        heading: 'Diplomacia libriana, intensidade leonina e vocação virginiana de servir',
        paragraphs: [
          'Um dos pontos que mais chama a atenção no mapa do anúncio é a posição da Lua em Libra, signo da diplomacia, da justiça e da busca por equilíbrio, enquanto a Lua natal de Leão XIV está em Leão — sugerindo por fora uma figura conciliadora e, por dentro, um coração que pulsa com intensidade e autenticidade.',
          '“Ele vai mediar conflitos, sim, mas sem abrir mão do que acredita. É alguém que sente com profundidade e se posiciona com verdade”, analisa Bianca.',
          'O alinhamento entre os nodos lunares reforça essa missão: o Nodo Norte do papado está em Peixes, símbolo de compaixão e espiritualidade universal, enquanto o Nodo Norte natal do pontífice está em Sagitário, signo do magistério espiritual e da fé que atravessa culturas. “É o retrato de alguém que caminha entre a tradição e o místico, com capacidade de unir razão e espiritualidade”, detalha.',
          'Por fim, o Sol e Vênus natais do pontífice em Virgem revelam a essência prática do cuidado: “Isso revela um alinhamento total entre o espírito do tempo e a essência dele: alguém que ama servir, que valoriza a ética, a humildade e a cura dos pequenos gestos”, conclui Bianca Tofoli.'
        ]
      }
    ]
  },
  {
    id: 'social1-ne10-novo-papa-fronteiras',
    slug: 'o-que-os-astros-revelam-sobre-o-novo-papa-espiritualidade-coragem-e-uma-missao-que-atravessa-fronteiras',
    portalName: 'Social1 · NE10 UOL',
    portalGroup: 'uol',
    portalDomain: 'social1.ne10.uol.com.br',
    byline: 'Coluna Signos · Sistema Jornal do Commercio',
    publishedAt: '21 Mai 2025',
    isoDate: '2025-05-21',
    readTime: '4 min de leitura',
    category: 'Astrologia Mundial',
    title:
      'O que os astros revelam sobre o novo Papa: espiritualidade, coragem e uma missão que atravessa fronteiras',
    callout:
      'Matéria publicada no portal Social1 (NE10 / UOL) destaca a leitura de Bianca Tofoli sobre o Ascendente em Escorpião, a força em Leão e a diplomacia global do novo pontificado.',
    pullQuote:
      'É o retrato de alguém que caminha entre a tradição e o místico, com capacidade de unir razão, diplomacia e espiritualidade.',
    imageUrl: imgAstrosNovoPapa,
    fallbackImageUrl: imgAstrosNovoPapa,
    imageCaption: 'Análise astrológica da Casa 6 repercutida pelo portal Social1 · NE10 UOL.',
    externalUrl:
      'https://social1.ne10.uol.com.br/signos/2025/05/21/o-que-os-astros-revelam-sobre-o-novo-papa-espiritualidade-coragem-e-uma-missao-que-atravessa-fronteiras.html',
    sections: [
      {
        paragraphs: [
          'Publicada na editoria de Signos do portal Social1 (NE10 / UOL), a reportagem repercute o estudo astrológico conduzido por Bianca Tofoli, fundadora da Casa 6, sobre a configuração celeste do anúncio de Leão XIV em Roma e sua ressonância com o mapa natal de Robert Francis Prevost.',
          'Na análise, Bianca evidencia como a combinação entre o Ascendente em Escorpião do momento da proclamação e a forte presença planetária em Leão aponta para um ciclo histórico de renovação institucional, firmeza diante de crises globais e liderança simbólica carismática.',
          'A leitura também destaca a dimensão transcultural do pontificado — marcada pelo diálogo entre o Nodo Norte natal em Sagitário (a travessia de fronteiras, línguas e missões pastorais) e a assinatura virginiana de Sol e Vênus voltada ao serviço concreto, à escuta humilde e à construção de pontes diplomáticas.'
        ]
      },
      {
        heading: 'Destaques astrológicos da leitura na imprensa',
        bullets: [
          {
            label: 'Ascendente em Escorpião com Marte em Leão',
            text: 'Coragem para atravessar reformas profundas, regenerar estruturas antigas e inspirar fé viva.'
          },
          {
            label: 'Lua do anúncio em Libra e Lua natal em Leão',
            text: 'Habilidade conciliadora no diálogo internacional aliada à firmeza de princípios e presença calorosa.'
          },
          {
            label: 'Nodos Lunares em Sagitário e Peixes',
            text: 'Vocação pastoral sem fronteiras, unindo estudo filosófico, empatia social e acolhimento universal.'
          }
        ]
      }
    ]
  },
  {
    id: 'social1-ne10-mercurio-retrogrado-guia',
    slug: 'mercurio-retrogrado-como-se-preparar-e-o-que-evitar-durante-este-periodo',
    portalName: 'Social1 · NE10 UOL',
    portalGroup: 'uol',
    portalDomain: 'social1.ne10.uol.com.br',
    byline: 'Notícias · Astrologia & Cotidiano',
    publishedAt: '15 Mar 2025',
    isoDate: '2025-03-15',
    readTime: '4 min de leitura',
    category: 'Guia Prático',
    title: 'Mercúrio retrógrado: como se preparar e o que evitar durante este período',
    callout:
      'Guia prático no portal Social1 / NE10 UOL reúne orientações sobre desaceleração consciente, revisão de contratos, comunicação clara e organização da rotina durante a retrogradação.',
    pullQuote:
      'Mais do que temer imprevistos, Mercúrio retrógrado pede o exercício consciente do prefixo “re”: revisar, reorganizar, repensar e realinhar a rotina.',
    imageUrl: imgMercurioGuiaRotina,
    fallbackImageUrl: imgMercurioGuiaRotina,
    imageCaption: 'Orientações práticas para atravessar o ciclo de Mercúrio retrógrado com organização e clareza.',
    externalUrl:
      'https://social1.ne10.uol.com.br/noticias/2025/03/15/mercurio-retrogrado-como-se-preparar-e-o-que-evitar-durante-este-periodo.html',
    sections: [
      {
        paragraphs: [
          'Iniciado em 15 de março de 2025 — transitando entre o impulso de Áries e a sensibilidade de Peixes —, o primeiro grande ciclo de Mercúrio retrógrado do ano trouxe à tona a importância de desacelerar decisões precipitadas e cuidar da qualidade da comunicação no cotidiano.',
          'Longe de fatalismos, a abordagem prática da astrologia contemporânea defendida por Bianca Tofoli na Casa 6 enxerga a retrogradação de Mercúrio como um “freio de arrumação” essencial para ajustar agendas, revisar combinados e recuperar o foco no que realmente sustenta o bem-estar diário.'
        ]
      },
      {
        heading: 'O que evitar durante o ciclo de Mercúrio retrógrado',
        bullets: [
          {
            label: 'Decisões e assinaturas às pressas',
            text: 'Evite fechar contratos ou acordos definitivos no impulso sem revisar minuciosamente cada cláusula, prazo e condição.'
          },
          {
            label: 'Compras impulsivas de eletrônicos e alto valor',
            text: 'Equipamentos tecnológicos e sistemas de comunicação pedem pesquisa redobrada, nota fiscal guardada e avaliação real de necessidade.'
          },
          {
            label: 'Conversas decisivas no calor da emoção',
            text: 'Ruídos de interpretação são mais frequentes; confirme se a mensagem foi compreendida antes de tirar conclusões precipitadas.'
          },
          {
            label: 'Retomar ciclos antigos apenas por nostalgia',
            text: 'O reaparecimento de contatos do passado serve, antes de tudo, para compreender aprendizados pendentes com maturidade.'
          }
        ]
      },
      {
        heading: 'Como se preparar e usar o trânsito a seu favor',
        bullets: [
          {
            label: 'Ative os verbos de revisão',
            text: 'Excelente janela para revisar projetos engavetados, renegociar prazos, atualizar backups e concluir pendências.'
          },
          {
            label: 'Crie margem de tempo na rotina',
            text: 'Antecipe deslocamentos, cheque horários de voos e compromissos e preserve pausas de respiro na agenda.'
          },
          {
            label: 'Introspecção e ajuste de hábitos',
            text: 'Observe onde sua rotina diária está drenando energia e reorganize processos de trabalho e autocuidado com gentileza.'
          }
        ]
      }
    ]
  }
];

export const CLIPPING_PORTAL_FILTERS: Array<{ key: PortalFilterKey; label: string }> = [
  { key: 'todos', label: 'Todas as matérias' },
  { key: 'terra', label: 'Terra' },
  { key: 'uol', label: 'JC & Social1 · UOL' },
  { key: 'alto-astral', label: 'Alto Astral · João Bidu' },
  { key: 'bons-fluidos', label: 'Bons Fluidos' }
];

/**
 * Carrega o acervo oficial de Clipping mesclado com eventuais matérias adicionais
 * salvas no documento `admin_config/clipping_imprensa` do Firestore.
 */
export async function getClippingArticles(): Promise<ClippingArticleItem[]> {
  try {
    const snap = await getDoc(doc(db, 'admin_config', 'clipping_imprensa'));
    if (snap.exists()) {
      const data = snap.data();
      if (Array.isArray(data?.articles) && data.articles.length > 0) {
        const customArticles = data.articles as ClippingArticleItem[];
        const officialIds = new Set(OFFICIAL_CLIPPING_ARTICLES.map((a) => a.id));
        const extra = customArticles.filter((a) => a && a.id && !officialIds.has(a.id));
        return [...extra, ...OFFICIAL_CLIPPING_ARTICLES];
      }
    }
  } catch {
    // Mantém o acervo oficial garantido em caso de leitura offline
  }
  return OFFICIAL_CLIPPING_ARTICLES;
}
