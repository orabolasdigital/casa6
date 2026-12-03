/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Configuração do Quiz Pós-Pagamento de Personalização das Bússolas
 * (5 perguntas por tipo: Profissional, Amorosa e Pessoal)
 *
 * Estrutura preparada para atualização direta das perguntas definitivas de cada Bússola.
 */

export type BussolaType = 'profissional' | 'amorosa' | 'pessoal';

export interface BussolaQuizQuestion {
  id: string;
  number: number;
  question: string;
  placeholder: string;
  quickOptions: string[];
}

export interface BussolaQuizMeta {
  type: BussolaType;
  label: string;
  subtitle: string;
  questions: BussolaQuizQuestion[];
}

export const BUSSOLA_QUIZ_CONFIG: Record<BussolaType, BussolaQuizMeta> = {
  profissional: {
    type: 'profissional',
    label: 'Bússola Profissional',
    subtitle:
      'Responda às 5 perguntas rápidas abaixo para personalizarmos sua leitura de carreira, talentos e rotina de trabalho.',
    questions: [
      {
        id: 'prof_1',
        number: 1,
        question: 'Como você descreveria o seu momento profissional atual?',
        placeholder: 'Ex: Em transição de carreira, crescendo no cargo atual, empreendendo...',
        quickOptions: [
          'Em transição de carreira',
          'Buscando crescimento na área atual',
          'Empreendendo ou iniciando projeto próprio',
          'Sentindo estagnação ou desgaste na rotina'
        ]
      },
      {
        id: 'prof_2',
        number: 2,
        question: 'Qual é hoje o seu maior desafio ou dúvida no trabalho?',
        placeholder: 'Conte brevemente o que mais pede clareza neste momento...',
        quickOptions: [
          'Decidir o próximo passo profissional',
          'Equilibrar trabalho, rotina e saúde mental',
          'Reconhecer meus talentos e me posicionar melhor',
          'Lidar com liderança, equipe ou cobranças'
        ]
      },
      {
        id: 'prof_3',
        number: 3,
        question: 'Que tipo de ambiente ou ritmo de trabalho faz mais sentido para você hoje?',
        placeholder: 'Ex: Mais autonomia, estabilidade, criatividade, propósito...',
        quickOptions: [
          'Mais autonomia e flexibilidade',
          'Estabilidade e estrutura clara',
          'Espaço criativo e projetos dinâmicos',
          'Trabalho com impacto humano e propósito'
        ]
      },
      {
        id: 'prof_4',
        number: 4,
        question: 'Existe alguma decisão profissional importante que você precisa tomar em breve?',
        placeholder: 'Ex: Aceitar uma proposta, mudar de área, lançar um serviço...',
        quickOptions: [
          'Sim, mudar de emprego ou área',
          'Sim, estruturar ou expandir meu negócio',
          'Sim, negociar reconhecimento ou promoção',
          'Ainda estou explorando possibilidades'
        ]
      },
      {
        id: 'prof_5',
        number: 5,
        question: 'O que você mais deseja conquistar ou destravar na sua carreira nos próximos meses?',
        placeholder: 'Escreva sua principal intenção profissional...',
        quickOptions: [
          'Clareza de direção e propósito',
          'Mais retorno financeiro e valorização',
          'Leveza e organização na rotina',
          'Coragem para tirar um plano do papel'
        ]
      }
    ]
  },
  amorosa: {
    type: 'amorosa',
    label: 'Bússola Amorosa',
    subtitle:
      'Responda às 5 perguntas rápidas abaixo para personalizarmos sua leitura sobre afeto, vínculos e relacionamentos.',
    questions: [
      {
        id: 'amor_1',
        number: 1,
        question: 'Qual é o seu momento afetivo atual?',
        placeholder: 'Ex: Solteira(o), em um relacionamento sério, conhecendo alguém...',
        quickOptions: [
          'Solteira(o) e aberta(o) a um novo amor',
          'Em um relacionamento estável',
          'Conhecendo alguém especial',
          'Em fase de cura, pausa ou encerramento'
        ]
      },
      {
        id: 'amor_2',
        number: 2,
        question: 'Qual padrão ou desafio você sente que mais se repete na sua vida amorosa?',
        placeholder: 'Conte brevemente o que você gostaria de compreender melhor...',
        quickOptions: [
          'Dificuldade de confiar ou me entregar',
          'Expectativas altas ou medo de rejeição',
          'Comunicação e limites dentro da relação',
          'Atrair pessoas indisponíveis emocionalmente'
        ]
      },
      {
        id: 'amor_3',
        number: 3,
        question: 'O que mais faz você se sentir acolhida(o) e amada(o) em um vínculo?',
        placeholder: 'Ex: Presença, diálogo sincero, carinho no dia a dia, parceria...',
        quickOptions: [
          'Diálogo aberto e escuta genuína',
          'Presença, cuidado e gestos no dia a dia',
          'Liberdade com lealdade e confiança',
          'Cumplicidade para construir planos juntos'
        ]
      },
      {
        id: 'amor_4',
        number: 4,
        question: 'Existe alguma dúvida ou situação afetiva específica que pede clareza hoje?',
        placeholder: 'Compartilhe o tema que mais ocupa seu coração neste momento...',
        quickOptions: [
          'Entender melhor o momento da minha relação',
          'Saber como me abrir para um vínculo saudável',
          'Fortalecer o amor-próprio e meus limites',
          'Compreender minha linguagem afetiva'
        ]
      },
      {
        id: 'amor_5',
        number: 5,
        question: 'O que você mais deseja viver ou transformar no amor a partir de agora?',
        placeholder: 'Escreva sua principal intenção afetiva...',
        quickOptions: [
          'Construir uma parceria leve e madura',
          'Renovar a conexão no relacionamento atual',
          'Viver o amor com mais segurança emocional',
          'Me conhecer melhor antes de um novo ciclo'
        ]
      }
    ]
  },
  pessoal: {
    type: 'pessoal',
    label: 'Bússola Pessoal',
    subtitle:
      'Responda às 5 perguntas rápidas abaixo para personalizarmos as orientações do seu mês com foco na sua vida real.',
    questions: [
      {
        id: 'pess_1',
        number: 1,
        question: 'Qual área da sua vida está pedindo mais atenção neste mês?',
        placeholder: 'Ex: Trabalho, relacionamentos, saúde, família, finanças...',
        quickOptions: [
          'Carreira, trabalho e finanças',
          'Amor, família e relacionamentos',
          'Saúde, rotina e bem-estar emocional',
          'Autoconhecimento e novos projetos'
        ]
      },
      {
        id: 'pess_2',
        number: 2,
        question: 'Como você tem sentido a sua energia e a sua rotina nos últimos dias?',
        placeholder: 'Conte brevemente como você está chegando para este novo ciclo...',
        quickOptions: [
          'Com vontade de mudar e recomeçar',
          'Um pouco cansada(o) ou sobrecarregada(o)',
          'Em fase de organização e foco',
          'Sensível e buscando mais equilíbrio'
        ]
      },
      {
        id: 'pess_3',
        number: 3,
        question: 'Existe alguma decisão, conversa ou mudança importante prevista para este período?',
        placeholder: 'Ex: Mudança de casa, conversa decisiva, início de projeto...',
        quickOptions: [
          'Sim, uma decisão profissional ou financeira',
          'Sim, uma conversa ou ajuste pessoal importante',
          'Sim, começar um novo hábito ou projeto',
          'Não, quero apenas fluir melhor com o mês'
        ]
      },
      {
        id: 'pess_4',
        number: 4,
        question: 'O que você mais gostaria de destravar, cuidar ou acolher em si neste ciclo?',
        placeholder: 'Escreva o que faz sentido olhar com mais carinho agora...',
        quickOptions: [
          'Diminuir a ansiedade e ganhar clareza',
          'Ter mais disciplina e constância na rotina',
          'Impor limites com leveza e firmeza',
          'Confiar mais na minha própria intuição'
        ]
      },
      {
        id: 'pess_5',
        number: 5,
        question: 'Qual é a sua principal intenção ou palavra de desejo para este mês?',
        placeholder: 'Ex: Leveza, coragem, prosperidade, equilíbrio, clareza...',
        quickOptions: [
          'Clareza para decidir com calma',
          'Leveza e presença no dia a dia',
          'Coragem para avançar nos meus planos',
          'Equilíbrio entre cuidar dos outros e de mim'
        ]
      }
    ]
  }
};

export function detectBussolaType(itemTitle: string, explicitType?: BussolaType): BussolaType {
  if (explicitType && BUSSOLA_QUIZ_CONFIG[explicitType]) {
    return explicitType;
  }
  const normalized = (itemTitle || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (normalized.includes('profissional')) return 'profissional';
  if (normalized.includes('amoros')) return 'amorosa';
  return 'pessoal';
}
