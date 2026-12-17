/**
 * @license
 * Casa 6 - Bianca Tofoli
 * Serviço Oficial de Briefings (Quizzes pós-assinatura) e Fichas Técnicas das 4 Bússolas:
 * 1. Bússola Pessoal (Mensal)
 * 2. Bússola Amorosa (Briefing v1 + Ficha Técnica v1: C1 a C8, 6 págs completo / 5 págs parcial)
 * 3. Bússola Profissional (Briefing v2 + Ficha Técnica v2: V1 a V8, B1 a B10, Dossiê 11 págs + Onepage)
 * 4. Bússola de Reconexão - Voltar para Si (Ficha Técnica 06: 10 págs A4, Paleta Noite/Sol/Lua/Névoa/Oliva)
 */

import { calculateFullNatalChart, NatalChartData } from '../utils/astroEngine';
import {
  CRMContactDetail,
  getCRMContactsList,
  saveCRMContactDetail
} from './crmService';

export type BussolaLineType = 'pessoal' | 'amorosa' | 'profissional' | 'reconexao';
export type TratamentoPreferido = 'feminino' | 'masculino' | 'neutro';
export type HorarioOrigem = 'certidao' | 'familia' | 'nao_sei';

export interface BussolaBriefingQuestion {
  id: string;
  section: string;
  sectionSubtitle?: string;
  label: string;
  helper?: string;
  type: 'text' | 'textarea' | 'single' | 'multi' | 'checkbox';
  required: boolean;
  maxSelections?: number;
  minWords?: number;
  options?: { value: string; label: string }[];
  placeholder?: string;
}

export interface BussolaBriefingSubmission {
  tipo: BussolaLineType;
  submittedAt: string;
  orderId?: string;
  // Seção 1 comum (ID1 a ID8)
  id1NomeCapa: string;
  id2Apelido: string;
  id3Tratamento: TratamentoPreferido;
  id4DataNascimento: string;
  id5HorarioNascimento: string;
  id6OrigemHorario: HorarioOrigem;
  id7LocalNascimento: string;
  id8CidadeAtual?: string;
  // Respostas específicas do quiz (Q1..Q16, R1..R4, P1..P3)
  answers: Record<string, string | string[]>;
  consentimentoLGPD: boolean;
}

export interface BussolaGuidelineSpec {
  tipo: BussolaLineType;
  nomeOficial: string;
  subtitulo: string;
  versaoFicha: string;
  formatoEntrega: string;
  paginas: string;
  tempoQuiz: string;
  paleta: { nome: string; hex: string }[];
  pilaresOuSecoes: string[];
  regrasChave: string[];
}

// ============================================================================
// ESPECIFICAÇÕES OFICIAIS DAS 4 BÚSSOLAS (RESUMO DAS FICHAS TÉCNICAS)
// ============================================================================
export const BUSSOLA_GUIDELINES: Record<BussolaLineType, BussolaGuidelineSpec> = {
  pessoal: {
    tipo: 'pessoal',
    nomeOficial: 'Bússola Pessoal',
    subtitulo: 'Orientação Mensal Personalizada',
    versaoFicha: '7 Diretrizes Oficiais Casa 6',
    formatoEntrega: 'Guia PDF A4 + Versão Mobile + WhatsApp',
    paginas: '1 página A4 objetiva (foco mensal, cuidados, dias astrais, ações e palavra de ordem)',
    tempoQuiz: '2 minutos',
    paleta: [
      { nome: 'Noite', hex: '#2B2566' },
      { nome: 'Sol', hex: '#F0B85E' },
      { nome: 'Lua', hex: '#F4EFE6' }
    ],
    pilaresOuSecoes: [
      'Foco Astrológico do Mês (360 a 400 caracteres)',
      '3 Cuidados e Pontos de Atenção (60 a 70 caracteres cada)',
      'Dias Astrais Favoráveis e Dias de Atenção',
      '3 Passos de Direcionamento Prático',
      'Pergunta para o Diário + Palavra de Ordem (1 palavra)'
    ],
    regrasChave: [
      'Cruzamento obrigatório de Sol, Lua, Ascendente e Casa ativada pelos trânsitos do mês.',
      'Sem presunção conjugal, sem jargão corporativo e sem determinismo.',
      'Flexão gramatical conforme tratamento (feminino, masculino ou neutro).',
      'Zero travessões no texto corrido.'
    ]
  },
  amorosa: {
    tipo: 'amorosa',
    nomeOficial: 'Bússola Amorosa',
    subtitulo: 'Descubra como você ama, o que procura e como se relaciona',
    versaoFicha: 'Ficha Técnica v1 + Briefing v1 (C1 a C8)',
    formatoEntrega: 'Relatório PDF A4 Retrato (leitura otimizada para celular)',
    paginas: '6 páginas no modo completo (ou 5 páginas no modo parcial sem horário)',
    tempoQuiz: '3 minutos (todas de marcar)',
    paleta: [
      { nome: 'Azul Profundo', hex: '#0E1329' },
      { nome: 'Dourado', hex: '#CBA24B' },
      { nome: 'Azul Claro', hex: '#E3E8F2' },
      { nome: 'Roxo Escuro', hex: '#2B2566' }
    ],
    pilaresOuSecoes: [
      'Página 1: Capa Oficial (Bússola Amorosa)',
      'Página 2: PILAR 01 | Vênus: Como Você Ama (+ Linguagem de Afeto C6 e Q3)',
      'Página 3: PILAR 02 | Casa 7: Quem Você Busca (Regente C1, Ocupantes C2, Q5)',
      'Página 4: PILAR 03 | Lua: Suas Necessidades Emocionais (Aspectos C5, Q4)',
      'Página 5: PILAR 04 | Ascendente: Como Você se Apresenta (Eixo Ascendente/Descendente)',
      'Página 6: Síntese + 3 Práticas (C8) + Para Refletir + Convite de Consulta'
    ],
    regrasChave: [
      'Validação automática: Completo (6 págs), Completo com aviso (horário família < 2° de mudança) ou Parcial (5 págs só Vênus e Lua).',
      'Linguagem de afeto (C6) só aparece se somar 3+ pontos na Tabela A5; nunca usar o termo "as 5 linguagens do amor".',
      'Parceria sempre sem gênero ("parceria", "a outra pessoa"). Sem previsões, sem signos compatíveis e sem diagnósticos clínicos.',
      'Zero travessões, zero termos técnicos (cúspide, domicílio, quadratura) e zero menção à Patota Astral.'
    ]
  },
  profissional: {
    tipo: 'profissional',
    nomeOficial: 'Bússola Profissional',
    subtitulo: 'Mapeamento Astral de Carreira & Propósito',
    versaoFicha: 'Ficha Técnica v3 + Questionário de Briefing v3 (B1 a B11)',
    formatoEntrega: 'Dossiê A4 Retrato (11 páginas) + Onepage Mobile (130 mm)',
    paginas: '11 páginas A4 retrato + Resumo Onepage Mobile (130 mm)',
    tempoQuiz: 'cerca de 5 minutos',
    paleta: [
      { nome: 'Azul Marinho', hex: '#0E1329' },
      { nome: 'Ouro', hex: '#CBA24B' },
      { nome: 'Creme', hex: '#FAF5EB' }
    ],
    pilaresOuSecoes: [
      'Página 01: Capa Oficial (Bússola Profissional)',
      'Página 02: SEÇÃO 01 | Introdução & O Seu GPS Astrológico (Ascendente + Q3/Q5/Q1)',
      'Página 03: SEÇÃO 02 | Sua Essência Profissional & Liderança (Sol, Mercúrio, Q9/Q11)',
      'Página 04: SEÇÃO 03 | Segurança Emocional no Trabalho (Lua + B7.2 + Q6/Q8)',
      'Página 05: SEÇÃO 04 | Seu Jeito de Trabalhar & A Rotina (Casa 6 + Rituais + Q4/Q7/Q10)',
      'Página 06: SEÇÃO 05 | O Seu Valor, Dinheiro & Talentos Naturais (Casa 2, Vênus + Trava Financeira)',
      'Página 07: SEÇÃO 06 | Saturno: O Mestre do Tempo & Seus Desafios (Saturno + Quíron)',
      'Página 08: SEÇÃO 07 | Carreira & Caminhos de Propósito (Meio do Céu + Curadoria 3 itens)',
      'Página 09: SEÇÃO 08 (Parte 1) | Momento Atual & Diagnóstico Astral (Trânsitos B9 + Resposta Q1)',
      'Página 10: SEÇÃO 08 (Parte 2) | Plano Estratégico em 5 Passos (calibrado por Q14 e Q12)',
      'Página 11: Contracapa ("Para sua reflexão...") + Onepage Mobile (9 blocos)'
    ],
    regrasChave: [
      'Validação V1 a V8: depende de horário conhecido (Ascendente e Casas 1, 2, 6 e 10).',
      'Trava financeira absoluta: Q12b calibra o plano internamente, mas nenhum valor em reais aparece no texto.',
      'Plano em 5 Passos calibrado por horas/semana (Q14) e momento financeiro (Q12); cada passo depende só da cliente.',
      'Zero travessões, casas por extenso ("Casa dez"), zero vocabulário proibido e zero menção à Patota Astral.'
    ]
  },
  reconexao: {
    tipo: 'reconexao',
    nomeOficial: 'Bússola de Reconexão',
    subtitulo: 'Voltar para Si: Guia Prático e Terapêutico de Reconexão',
    versaoFicha: 'Ficha Técnica 06 (Padrão Universal acasa6)',
    formatoEntrega: 'Guia Digital A4 Retrato Vertical (10 páginas/lâminas em PDF)',
    paginas: '10 páginas A4 retrato (Capa + 8 lâminas internas Lua + Contracapa Noite)',
    tempoQuiz: '5 minutos',
    paleta: [
      { nome: 'Noite', hex: '#2B2566' },
      { nome: 'Sol', hex: '#F0B85E' },
      { nome: 'Lua', hex: '#F4EFE6' },
      { nome: 'Névoa', hex: '#E6E3F1' },
      { nome: 'Oliva', hex: '#8C987F' }
    ],
    pilaresOuSecoes: [
      'Página 01: Capa (Fundo Noite #2B2566, borda Sol 1.0pt, frase de apoio da dor central, selo Leitura Confidencial)',
      'Página 02: Seção 01 | Introdução ("Este mapa é sobre você e o seu momento")',
      'Página 03: Seção 02 | Diagnóstico do Momento (Ponto Central Sol + Pergunta de Ancoragem Noite)',
      'Páginas 04 a 07: 4 Eixos Astrológicos Personalizados (Lua, Casa 6, Limites/Relações, Casa 12/Ascendente + 3 cartões tarja 4.5pt)',
      'Página 08: Plano Prático de Reconexão (Momento 1 Acolher, Momento 2 Reorganizar, Momento 3 Retomar o Movimento)',
      'Página 09: Plano de 7 Dias (Dias 1-2, 3-4, 5, 6-7) + Roteiro de Resgate (3 perguntas práticas)',
      'Página 10: Contracapa ("Seu Compromisso de Reconexão": 3 sínteses + assinatura Bianca Tofoli)'
    ],
    regrasChave: [
      'Leitura baseada em Lua, Ascendente, Marte, Sol, Saturno, Casa 6 e Casa 12 traduzidos em sensações corporais e rotina prática.',
      'Tom de conversa íntima de café entre amigas ("Astrologia é cuidar").',
      'Cartões brancos com tarja lateral de 4.5pt: Sol (Bloco 1), Noite (Bloco 2) e Oliva (Bloco 3).',
      'Zero travessões, zero jargões de autoajuda ("virada de chave", "arquiteta da alma") e zero clichês de IA.'
    ]
  }
};

// ============================================================================
// PERGUNTAS OFICIAIS DOS 4 QUIZZES DE BRIEFING
// ============================================================================
export const AMOROSA_QUESTIONS: BussolaBriefingQuestion[] = [
  {
    id: 'q1',
    section: 'Seção 2 · A sua vida afetiva, em poucas marcações',
    sectionSubtitle: 'Não existem respostas certas. Marque o que mais se parece com você hoje.',
    label: 'Q1. O que você mais deseja compreender sobre a sua vida amorosa?',
    type: 'single',
    required: true,
    options: [
      { value: 'forma_de_amar', label: 'A minha forma de amar' },
      { value: 'escolhas_afetivas', label: 'As minhas escolhas afetivas' },
      { value: 'necessidades_emocionais', label: 'As minhas necessidades emocionais' },
      { value: 'relacionamentos_atuais', label: 'Os meus relacionamentos atuais' }
    ]
  },
  {
    id: 'q2',
    section: 'Seção 2 · A sua vida afetiva, em poucas marcações',
    label: 'Q2. Como está a sua vida afetiva hoje?',
    type: 'single',
    required: true,
    options: [
      { value: 'aberta_conhecer', label: 'Sem relacionamento e aberta a conhecer alguém' },
      { value: 'sem_foco', label: 'Sem relacionamento e sem foco nisso agora' },
      { value: 'em_relacionamento', label: 'Em um relacionamento' },
      { value: 'saindo_relacao', label: 'Saindo ou acabando de sair de uma relação' },
      { value: 'prefiro_nao_dizer', label: 'Prefiro não dizer' }
    ]
  },
  {
    id: 'q3',
    section: 'Seção 2 · A sua vida afetiva, em poucas marcações',
    label: 'Q3. Você se sente mais amada(o) quando...',
    helper: 'Obrigatória, marque até 2 opções.',
    type: 'multi',
    required: true,
    maxSelections: 2,
    options: [
      { value: 'palavras', label: 'Recebe palavras de carinho e reconhecimento' },
      { value: 'tempo', label: 'Tem tempo de qualidade e atenção de verdade' },
      { value: 'presentes', label: 'Recebe presentes ou lembranças pensadas para você' },
      { value: 'atos_servico', label: 'Alguém faz algo prático para facilitar a sua vida' },
      { value: 'toque', label: 'Tem toque, carinho físico e proximidade' }
    ]
  },
  {
    id: 'q4',
    section: 'Seção 2 · A sua vida afetiva, em poucas marcações',
    label: 'Q4. O que mais desgasta você numa relação?',
    helper: 'Obrigatória, marque até 2 opções.',
    type: 'multi',
    required: true,
    maxSelections: 2,
    options: [
      { value: 'falta_conversa', label: 'Falta de conversa clara' },
      { value: 'perder_liberdade', label: 'Sentir que estou perdendo a minha liberdade' },
      { value: 'distancia', label: 'Distância ou falta de presença' },
      { value: 'instabilidade', label: 'Instabilidade, não saber onde estou pisando' },
      { value: 'cobrancas', label: 'Cobranças e críticas' },
      { value: 'dar_mais', label: 'Sentir que dou mais do que recebo' }
    ]
  },
  {
    id: 'q5',
    section: 'Seção 2 · A sua vida afetiva, em poucas marcações',
    label: 'Q5. Você percebe algum padrão que se repete na sua vida amorosa?',
    helper: 'Opcional, marque até 2 opções.',
    type: 'multi',
    required: false,
    maxSelections: 2,
    options: [
      { value: 'indisponivel', label: 'Me interesso por quem não está disponível' },
      { value: 'adapta_demais', label: 'Me adapto demais ao outro e me perco de mim' },
      { value: 'afasta_serio', label: 'Me afasto quando a relação fica séria' },
      { value: 'dificuldade_pedir', label: 'Tenho dificuldade de pedir o que preciso' },
      { value: 'cabeca_emocao', label: 'Escolho com a cabeça e depois sinto falta de emoção' },
      { value: 'nao_percebo', label: 'Não percebo um padrão' }
    ]
  }
];

export const PROFISSIONAL_QUESTIONS: BussolaBriefingQuestion[] = [
  {
    id: 'q1',
    section: 'A sua grande questão',
    sectionSubtitle: 'São 13 perguntas de marcar e, no final, um espaço opcional para você contar o seu momento com as suas palavras. Leva cerca de 5 minutos.',
    label: 'Q1. Qual é a grande questão que você quer clarear com a sua Bússola?',
    helper: 'Obrigatória, marque uma.',
    type: 'single',
    required: true,
    options: [
      { value: 'mudar_de_area', label: 'Mudar de área ou continuar onde estou' },
      { value: 'empreender_ou_empresa', label: 'Empreender ou seguir trabalhando para uma empresa' },
      { value: 'lideranca_ou_especialista', label: 'Assumir uma posição de liderança ou crescer como especialista' },
      { value: 'descobrir_caminho', label: 'Descobrir qual caminho profissional faz sentido para mim' },
      { value: 'momento_mudanca', label: 'Entender se agora é o momento certo para uma mudança' },
      { value: 'valorizacao_cobrar', label: 'Ter o meu trabalho mais valorizado e cobrar o que é justo' },
      { value: 'sair_sobrecarga_rotina', label: 'Sair da sobrecarga e ter uma rotina que eu consiga sustentar' }
    ]
  },
  {
    id: 'q2_formacao',
    section: 'A sua trajetória e o seu momento',
    label: 'Q2. A sua trajetória — Área da sua formação principal:',
    helper: 'Obrigatória, marque uma.',
    type: 'single',
    required: true,
    options: [
      { value: 'saude', label: 'Saúde' },
      { value: 'exatas_engenharia', label: 'Exatas e engenharia' },
      { value: 'tecnologia', label: 'Tecnologia' },
      { value: 'adm_economia_financas', label: 'Administração, economia e finanças' },
      { value: 'direito', label: 'Direito' },
      { value: 'comunicacao_mkt_design', label: 'Comunicação, marketing e design' },
      { value: 'educacao', label: 'Educação' },
      { value: 'psicologia', label: 'Psicologia' },
      { value: 'humanas_sociais', label: 'Humanas e ciências sociais' },
      { value: 'artes', label: 'Artes' },
      { value: 'curso_tecnico', label: 'Curso técnico' },
      { value: 'sem_superior', label: 'Não tenho formação superior' },
      { value: 'outra', label: 'Outra' }
    ]
  },
  {
    id: 'q2_tempo',
    section: 'A sua trajetória e o seu momento',
    label: 'Q2. A sua trajetória — Tempo de carreira:',
    helper: 'Obrigatória, marque uma.',
    type: 'single',
    required: true,
    options: [
      { value: 'menos_3_anos', label: 'Menos de 3 anos' },
      { value: '3_a_10_anos', label: 'De 3 a 10 anos' },
      { value: '10_a_20_anos', label: 'De 10 a 20 anos' },
      { value: 'mais_20_anos', label: 'Mais de 20 anos' }
    ]
  },
  {
    id: 'q3_setor',
    section: 'A sua trajetória e o seu momento',
    label: 'Q3. O que você faz hoje — Setor em que você atua:',
    helper: 'Obrigatória, marque uma.',
    type: 'single',
    required: true,
    options: [
      { value: 'saude', label: 'Saúde' },
      { value: 'tecnologia', label: 'Tecnologia' },
      { value: 'financeiro', label: 'Financeiro' },
      { value: 'industria', label: 'Indústria' },
      { value: 'varejo_comercio', label: 'Varejo e comércio' },
      { value: 'educacao', label: 'Educação' },
      { value: 'servicos_consultoria', label: 'Serviços e consultoria' },
      { value: 'comunicacao_mkt', label: 'Comunicação e marketing' },
      { value: 'setor_publico', label: 'Setor público' },
      { value: 'terceiro_setor', label: 'Terceiro setor' },
      { value: 'outro', label: 'Outro' },
      { value: 'sem_trabalho', label: 'Não estou trabalhando no momento' }
    ]
  },
  {
    id: 'q3_posicao',
    section: 'A sua trajetória e o seu momento',
    label: 'Q3. O que você faz hoje — A sua posição hoje:',
    helper: 'Obrigatória, marque uma.',
    type: 'single',
    required: true,
    options: [
      { value: 'inicio_estagio', label: 'Início de carreira ou estágio' },
      { value: 'analista_especialista', label: 'Analista ou especialista' },
      { value: 'coordenacao_gerencia', label: 'Coordenação ou gerência' },
      { value: 'diretoria_alta_lideranca', label: 'Diretoria ou alta liderança' },
      { value: 'autonomo_liberal', label: 'Profissional autônomo ou liberal' },
      { value: 'negocio_proprio', label: 'Tenho o meu próprio negócio' },
      { value: 'sem_trabalho', label: 'Sem trabalho no momento' }
    ]
  },
  {
    id: 'q4',
    section: 'A sua trajetória e o seu momento',
    label: 'Q4. Como você descreve a sua fase profissional hoje?',
    helper: 'Obrigatória, pode marcar mais de uma.',
    type: 'multi',
    required: true,
    options: [
      { value: 'transicao', label: 'Em transição de carreira' },
      { value: 'recolocacao', label: 'Buscando recolocação' },
      { value: 'estruturando_negocio', label: 'Começando ou estruturando um negócio' },
      { value: 'estagnacao', label: 'Sentindo estagnação' },
      { value: 'sobrecarga', label: 'Com sobrecarga de trabalho' },
      { value: 'expansao', label: 'Em expansão, querendo crescer' },
      { value: 'voltando_pausa', label: 'Voltando depois de uma pausa' }
    ]
  },
  {
    id: 'q5',
    section: 'A sua trajetória e o seu momento',
    label: 'Q5. O que mais tem pesado no seu trabalho hoje?',
    helper: 'Obrigatória, marque até 3.',
    type: 'multi',
    required: true,
    maxSelections: 3,
    options: [
      { value: 'potencial_desperdicado', label: 'Sinto que o meu potencial ou a minha formação estão sendo desperdiçados' },
      { value: 'sem_sentido', label: 'Trabalho muito em algo que não faz sentido para mim' },
      { value: 'medo_recomecar', label: 'Medo de recomeçar e perder estabilidade' },
      { value: 'falta_reconhecimento', label: 'Falta de reconhecimento ou de remuneração justa' },
      { value: 'inseguranca_cobrar', label: 'Insegurança para me posicionar ou cobrar pelo meu trabalho' },
      { value: 'falta_clareza', label: 'Falta de clareza sobre o que esperam de mim' },
      { value: 'excesso_operacional', label: 'Excesso de operacional, reuniões ou microgerenciamento' },
      { value: 'isolamento', label: 'Isolamento ou falta de troca' },
      { value: 'cansaco_sobrecarga', label: 'Cansaço acumulado e sobrecarga' },
      { value: 'medo_errar', label: 'Medo de errar ou perfeccionismo' },
      { value: 'falta_crescimento', label: 'Falta de perspectiva de crescimento' }
    ]
  },
  {
    id: 'q6',
    section: 'Como você funciona',
    label: 'Q6. Em que ambiente e ritmo você rende melhor?',
    helper: 'Obrigatória, marque até 3.',
    type: 'multi',
    required: true,
    maxSelections: 3,
    options: [
      { value: 'autonomia', label: 'Autonomia total e liberdade de horários' },
      { value: 'estrutura', label: 'Estrutura clara, metas definidas e previsibilidade' },
      { value: 'solo_foco', label: 'Trabalho solo, com foco profundo' },
      { value: 'troca_equipe', label: 'Troca constante, equipe e colaboração' },
      { value: 'acolhedor_proposito', label: 'Ambiente acolhedor, com vínculo e propósito humano' },
      { value: 'intenso_dinamico', label: 'Ritmo intenso e dinâmico' },
      { value: 'cadenciado_pausas', label: 'Ritmo cadenciado, com pausas e sem pressão constante' }
    ]
  },
  {
    id: 'q7',
    section: 'Como você funciona',
    label: 'Q7. Como é a sua relação com visibilidade e liderança hoje?',
    helper: 'Obrigatória, marque uma.',
    type: 'single',
    required: true,
    options: [
      { value: 'protagonismo', label: 'Quero assumir mais protagonismo, liderança ou exposição' },
      { value: 'bastidores', label: 'Prefiro atuar nos bastidores, como especialista ou apoio estratégico' },
      { value: 'nao_sei', label: 'Ainda não sei o quanto quero me expor' }
    ]
  },
  {
    id: 'q8',
    section: 'Como você funciona',
    label: 'Q8. O que as pessoas costumam elogiar em você ou pedir a sua ajuda?',
    helper: 'Obrigatória, marque até 3.',
    type: 'multi',
    required: true,
    maxSelections: 3,
    options: [
      { value: 'resolver_problemas', label: 'Resolver problemas complexos' },
      { value: 'organizar_processos', label: 'Organizar, planejar e estruturar processos' },
      { value: 'explicar_simples', label: 'Explicar coisas difíceis de um jeito simples' },
      { value: 'liderar_motivar', label: 'Liderar e motivar pessoas' },
      { value: 'criar_inovar', label: 'Criar, inovar e ter ideias novas' },
      { value: 'analisar_dados', label: 'Analisar dados e detalhes com precisão' },
      { value: 'ouvir_cuidar', label: 'Ouvir, cuidar e acolher pessoas' },
      { value: 'negociar_conectar', label: 'Negociar e conectar pessoas e áreas' },
      { value: 'ensinar_desenvolver', label: 'Ensinar e desenvolver outras pessoas' },
      { value: 'convencer_vender', label: 'Convencer, vender e defender ideias' }
    ]
  },
  {
    id: 'q9',
    section: 'Como você funciona',
    label: 'Q9. Além do salário, o que dá sentido e orgulho ao seu trabalho?',
    helper: 'Obrigatória, marque até 2.',
    type: 'multi',
    required: true,
    maxSelections: 2,
    options: [
      { value: 'melhorar_vidas', label: 'Ver o meu trabalho melhorando a vida das pessoas' },
      { value: 'ser_referencia', label: 'Ser referência no que eu faço' },
      { value: 'construir_algo_meu', label: 'Construir algo meu' },
      { value: 'liderar_desenvolver', label: 'Liderar e desenvolver pessoas' },
      { value: 'estabilidade_seguranca', label: 'Ter estabilidade e segurança' },
      { value: 'liberdade_tempo_lugar', label: 'Ter liberdade de tempo e de lugar' },
      { value: 'criar_coisas_novas', label: 'Criar coisas novas' },
      { value: 'reconhecimento_entrega', label: 'Ter reconhecimento pelo que entrego' }
    ]
  },
  {
    id: 'q10',
    section: 'Dinheiro, tempo e condições',
    sectionSubtitle: 'Essas respostas definem o ritmo do seu plano. Nenhum valor aparece no relatório.',
    label: 'Q10. Como está o seu momento financeiro para os próximos 12 meses?',
    helper: 'Obrigatória, marque uma.',
    type: 'single',
    required: true,
    options: [
      { value: 'seguranca_imediata', label: 'Preciso de retorno financeiro rápido ou segurança imediata' },
      { value: 'estavel_crescer', label: 'Estou estável e quero aumentar os meus ganhos' },
      { value: 'margem_gradual', label: 'Tenho margem para investir numa mudança mais gradual' }
    ]
  },
  {
    id: 'q11',
    section: 'Dinheiro, tempo e condições',
    label: 'Q11. Qual é a sua principal meta financeira para o próximo ano?',
    helper: 'Obrigatória, marque uma.',
    type: 'single',
    required: true,
    options: [
      { value: 'manter_renda', label: 'Manter a minha renda atual, mesmo se mudar de caminho' },
      { value: 'aumentar_renda', label: 'Aumentar a minha renda' },
      { value: 'reserva_financeira', label: 'Montar uma reserva financeira' },
      { value: 'primeira_renda_negocio', label: 'Ter a primeira renda do meu negócio ou da nova área' },
      { value: 'trabalhar_menos', label: 'Trabalhar menos sem perder renda' },
      { value: 'sem_meta_agora', label: 'Não tenho uma meta financeira agora' }
    ]
  },
  {
    id: 'q12',
    section: 'Dinheiro, tempo e condições',
    label: 'Q12. Quantas horas por semana você consegue dedicar, de verdade, aos passos práticos de ajuste ou transição?',
    helper: 'Obrigatória, marque uma.',
    type: 'single',
    required: true,
    options: [
      { value: 'ate_2h', label: 'Até 2 horas por semana' },
      { value: '2_a_5h', label: 'De 2 a 5 horas por semana' },
      { value: '5_a_10h', label: 'De 5 a 10 horas por semana' },
      { value: 'mais_10h', label: 'Mais de 10 horas por semana' }
    ]
  },
  {
    id: 'q13',
    section: 'Dinheiro, tempo e condições',
    label: 'Q13. O seu plano precisa respeitar alguma destas condições?',
    helper: 'Opcional, pode marcar mais de uma.',
    type: 'multi',
    required: false,
    options: [
      { value: 'remoto_hibrido', label: 'Preciso de trabalho remoto ou híbrido' },
      { value: 'nao_mudar_cidade', label: 'Não posso mudar de cidade' },
      { value: 'noite_fins_semana', label: 'Só consigo me dedicar à noite ou nos fins de semana' },
      { value: 'nao_ficar_sem_renda', label: 'Não posso ficar sem renda em nenhum momento' },
      { value: 'cuidados_familia', label: 'Tenho cuidados com a família que limitam os meus horários' }
    ]
  },
  {
    id: 'q14',
    section: 'Para fechar, com as suas palavras',
    label: 'Q14. Tem algo que a Bianca precisa saber sobre o seu momento?',
    helper: 'Opcional. Fique à vontade para contar o que você faz, o que está te incomodando ou o que gostaria que mudasse. Esses detalhes deixam a sua Bússola ainda mais próxima da sua vida.',
    placeholder: 'Conte com as suas palavras qualquer detalhe do seu momento profissional (opcional)...',
    type: 'textarea',
    required: false
  }
];

export const RECONEXAO_QUESTIONS: BussolaBriefingQuestion[] = [
  {
    id: 'r1',
    section: 'Seção 2 · O seu momento emocional atual',
    sectionSubtitle: 'A Bússola de Reconexão (Voltar para Si) traduz seu mapa em cuidado prático para o momento que você está vivendo.',
    label: 'R1. Como você costuma reagir quando está emocionalmente abalada(o) ou fora do eixo?',
    helper: 'Obrigatória, pode marcar mais de uma opção.',
    type: 'multi',
    required: true,
    options: [
      { value: 'isolo_silencio', label: 'Me isolo, fico em silêncio e carrego tudo sozinha(o)' },
      { value: 'acelero_rotina', label: 'Acelero na rotina e tento resolver tudo no controle' },
      { value: 'cobranca_culpa', label: 'Entro em autocobrança pesada e sensação de culpa' },
      { value: 'cansaco_corpo', label: 'Sinto o cansaço direto no corpo, sono ou falta de energia' },
      { value: 'dificuldade_limites', label: 'Tenho dificuldade de dizer não e me perco nos pedidos dos outros' },
      { value: 'mente_agitada', label: 'Fico com a mente acelerada, remoendo cenários sem conseguir descansar' }
    ]
  },
  {
    id: 'r2',
    section: 'Seção 2 · O seu momento emocional atual',
    label: 'R2. Quais são os 3 pontos mais urgentes que você deseja recuperar agora?',
    helper: 'Obrigatória. Ex.: clareza mental, paz na rotina, limites nas relações, energia física.',
    placeholder: '1) ...  2) ...  3) ...',
    type: 'textarea',
    required: true
  },
  {
    id: 'r3',
    section: 'Seção 2 · O seu momento emocional atual',
    label: 'R3. Qual é a pergunta central que você deseja compreender neste momento?',
    helper: 'Obrigatória.',
    placeholder: 'Ex.: Como voltar para o meu eixo sem sentir que estou deixando tudo cair?',
    type: 'textarea',
    required: true
  },
  {
    id: 'r4',
    section: 'Seção 2 · O seu momento emocional atual',
    label: 'R4. Conte livremente o contexto do seu momento de vida atual.',
    helper: 'Obrigatória. Escreva como conversaria num café com uma amiga. Tudo é 100% confidencial.',
    placeholder: 'O que tem pesado mais nos últimos meses e o que você sente que pede cuidado urgente?',
    type: 'textarea',
    required: true
  }
];

export const PESSOAL_QUESTIONS: BussolaBriefingQuestion[] = [
  {
    id: 'p1',
    section: 'Seção 2 · Calibração do seu ciclo mensal',
    sectionSubtitle: 'Essas respostas ajudam a deixar a sua Bússola Pessoal ainda mais conectada ao que você vive neste mês.',
    label: 'P1. Qual área da sua vida mais pede atenção neste mês?',
    type: 'single',
    required: true,
    options: [
      { value: 'rotina_saude', label: 'Rotina, energia física e autocuidado' },
      { value: 'trabalho_projetos', label: 'Trabalho, projetos e organização prática' },
      { value: 'relacoes_vinculos', label: 'Relações, família e vínculos próximos' },
      { value: 'financas_valores', label: 'Finanças, estabilidade e decisões materiais' },
      { value: 'emocional_interno', label: 'Equilíbrio emocional e clareza interna' }
    ]
  },
  {
    id: 'p2',
    section: 'Seção 2 · Calibração do seu ciclo mensal',
    label: 'P2. O que mais tem tirado a sua paz ou energia nas últimas semanas?',
    helper: 'Opcional.',
    placeholder: 'Ex.: Excesso de demandas, dúvidas sobre uma decisão ou dificuldade de manter a rotina.',
    type: 'textarea',
    required: false
  },
  {
    id: 'p3',
    section: 'Seção 2 · Calibração do seu ciclo mensal',
    label: 'P3. Qual intenção ou foco você quer sustentar nos próximos 30 dias?',
    helper: 'Opcional.',
    placeholder: 'Ex.: Ter mais constância, colocar limites mais claros ou concluir um projeto importante.',
    type: 'text',
    required: false
  }
];

export function getQuestionsForBussola(tipo: BussolaLineType): BussolaBriefingQuestion[] {
  if (tipo === 'amorosa') return AMOROSA_QUESTIONS;
  if (tipo === 'profissional') return PROFISSIONAL_QUESTIONS;
  if (tipo === 'reconexao') return RECONEXAO_QUESTIONS;
  return PESSOAL_QUESTIONS;
}

// ============================================================================
// TABELAS ASTROLÓGICAS OFICIAIS (ANEXOS A1 A A6 DAS FICHAS TÉCNICAS)
// ============================================================================
export const SIGN_METADATA: Record<
  string,
  { elemento: 'Fogo' | 'Terra' | 'Ar' | 'Água'; modalidade: 'Cardinal' | 'Fixo' | 'Mutável'; regente: string; coregente?: string }
> = {
  Áries: { elemento: 'Fogo', modalidade: 'Cardinal', regente: 'Marte' },
  Touro: { elemento: 'Terra', modalidade: 'Fixo', regente: 'Vênus' },
  Gêmeos: { elemento: 'Ar', modalidade: 'Mutável', regente: 'Mercúrio' },
  Câncer: { elemento: 'Água', modalidade: 'Cardinal', regente: 'Lua' },
  Leão: { elemento: 'Fogo', modalidade: 'Fixo', regente: 'Sol' },
  Virgem: { elemento: 'Terra', modalidade: 'Mutável', regente: 'Mercúrio' },
  Libra: { elemento: 'Ar', modalidade: 'Cardinal', regente: 'Vênus' },
  Escorpião: { elemento: 'Água', modalidade: 'Fixo', regente: 'Marte', coregente: 'Plutão' },
  Sagitário: { elemento: 'Fogo', modalidade: 'Mutável', regente: 'Júpiter' },
  Capricórnio: { elemento: 'Terra', modalidade: 'Cardinal', regente: 'Saturno' },
  Aquário: { elemento: 'Ar', modalidade: 'Fixo', regente: 'Saturno', coregente: 'Urano' },
  Peixes: { elemento: 'Água', modalidade: 'Mutável', regente: 'Júpiter', coregente: 'Netuno' }
};

export const HOUSE_THEMES_AFETIVO: Record<number, string> = {
  1: 'a forma de se mostrar e de tomar iniciativa',
  2: 'segurança, valores e estabilidade',
  3: 'conversa, troca de ideias e convivência próxima',
  4: 'lar, família e intimidade do dia a dia',
  5: 'encantamento, romance, prazer e criatividade',
  6: 'rotina, cuidado prático e ambiente de trabalho',
  7: 'parceria, compromisso e o encontro com o outro',
  8: 'intimidade profunda, entrega e transformação',
  9: 'visão de mundo, estudo, viagens e diferenças que encantam',
  10: 'carreira, vida pública e reconhecimento',
  11: 'amizades, grupos e projetos em comum',
  12: 'bastidores, recolhimento e o que fica em silêncio'
};

export const HOUSE_THEMES_VOCACIONAL: Record<number, string> = {
  1: 'a sua capa, a forma de se apresentar e iniciar',
  2: 'recursos, talentos naturais e capacidade de gerar valor',
  3: 'comunicação, aprendizado e trocas do dia a dia',
  4: 'base, raízes e segurança interna',
  5: 'criatividade, expressão pessoal e prazer no que faz',
  6: 'o seu escritório, os rituais diários, a rotina e o cuidado com o corpo',
  7: 'parcerias, clientes e contratos',
  8: 'recursos compartilhados, gestão de risco e transformação',
  9: 'expansão, estudo e visão de mundo',
  10: 'o seu legado, a carreira e onde alcança respeito profissional',
  11: 'redes, grupos, projetos coletivos e visão de futuro',
  12: 'bastidores, recolhimento e o que trabalha em silêncio'
};

export const NUMBER_EXTENSO: Record<number, string> = {
  1: 'um',
  2: 'dois',
  3: 'três',
  4: 'quatro',
  5: 'cinco',
  6: 'seis',
  7: 'sete',
  8: 'oito',
  9: 'nove',
  10: 'dez',
  11: 'onze',
  12: 'doze'
};

export function translateAspectForText(aspectType: string): string {
  const norm = (aspectType || '').toLowerCase();
  if (norm.includes('conjun')) return 'ao lado de';
  if (norm.includes('sextil') || norm.includes('trígono') || norm.includes('trigono')) return 'conversa com facilidade com';
  if (norm.includes('quadrat')) return 'pede ajuste entre';
  if (norm.includes('oposi')) return 'busca equilíbrio com';
  return 'dialoga com';
}

// ============================================================================
// CÁLCULO C6: LINGUAGEM DE AFETO (TABELA A5 - BÚSSOLA AMOROSA)
// ============================================================================
export interface AffectionLanguageResult {
  status: 'predominante' | 'duas_dimensoes' | 'nao_identificavel';
  dimensoes: string[];
  scores: Record<string, number>;
}

export function calculateAffectionLanguageC6(
  chart: NatalChartData,
  isParcial: boolean
): AffectionLanguageResult {
  const scores: Record<string, number> = {
    'Palavras de afirmação': 0,
    'Tempo de qualidade': 0,
    'Presentes e demonstrações': 0,
    'Atos de serviço': 0,
    'Toque e intimidade': 0
  };

  const venus = chart.planets.find((p) => p.name === 'Vênus');
  const lua = chart.planets.find((p) => p.name === 'Lua');

  if (venus) {
    // Vênus no signo (+2)
    if (['Gêmeos', 'Sagitário', 'Aquário'].includes(venus.sign)) scores['Palavras de afirmação'] += 2;
    if (['Câncer', 'Libra', 'Peixes'].includes(venus.sign)) scores['Tempo de qualidade'] += 2;
    if (['Touro', 'Leão'].includes(venus.sign)) scores['Presentes e demonstrações'] += 2;
    if (['Virgem', 'Capricórnio'].includes(venus.sign)) scores['Atos de serviço'] += 2;
    if (['Áries', 'Escorpião'].includes(venus.sign)) scores['Toque e intimidade'] += 2;

    // Vênus na casa (+1, ignorar no modo parcial)
    if (!isParcial && venus.house) {
      if ([3, 9, 11].includes(venus.house)) scores['Palavras de afirmação'] += 1;
      if ([4, 5, 7].includes(venus.house)) scores['Tempo de qualidade'] += 1;
      if (venus.house === 2) scores['Presentes e demonstrações'] += 1;
      if ([6, 10].includes(venus.house)) scores['Atos de serviço'] += 1;
      if ([1, 8].includes(venus.house)) scores['Toque e intimidade'] += 1;
    }

    // Aspectos de Vênus (+1)
    const venusAspects = chart.aspects.filter(
      (a) => a.planet1 === 'Vênus' || a.planet2 === 'Vênus'
    );
    const hasAspectWith = (planetName: string) =>
      venusAspects.some((a) => a.planet1 === planetName || a.planet2 === planetName);

    if (hasAspectWith('Mercúrio')) scores['Palavras de afirmação'] += 1;
    if (hasAspectWith('Lua')) scores['Tempo de qualidade'] += 1;
    if (hasAspectWith('Júpiter')) scores['Presentes e demonstrações'] += 1;
    if (hasAspectWith('Saturno')) scores['Atos de serviço'] += 1;
    if (hasAspectWith('Marte')) scores['Toque e intimidade'] += 1;
  }

  // Lua (+1)
  if (lua) {
    const luaEl = SIGN_METADATA[lua.sign]?.elemento;
    if (luaEl === 'Ar') scores['Palavras de afirmação'] += 1;
    if (luaEl === 'Água') scores['Tempo de qualidade'] += 1;
    if (['Touro', 'Leão'].includes(lua.sign)) scores['Presentes e demonstrações'] += 1;
    if (luaEl === 'Terra') scores['Atos de serviço'] += 1;
    if (luaEl === 'Fogo') scores['Toque e intimidade'] += 1;
  }

  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [topName, topScore] = sorted[0];
  const [secondName, secondScore] = sorted[1];

  if (topScore >= 3 && topScore - secondScore >= 1) {
    return { status: 'predominante', dimensoes: [topName], scores };
  }
  if (topScore >= 3 && topScore === secondScore) {
    return { status: 'duas_dimensoes', dimensoes: [topName, secondName], scores };
  }
  return { status: 'nao_identificavel', dimensoes: [], scores };
}

// ============================================================================
// CÁLCULO B8: CALIBRAÇÃO DO PLANO EM 5 PASSOS (BÚSSOLA PROFISSIONAL)
// ============================================================================
export function calibrateProfessionalPlanB8(briefing?: BussolaBriefingSubmission): {
  duracaoTotal: string;
  ritmoPassos: string;
  horasSemanaLabel: string;
  escopoFinanceiro: string;
  tituloPlano: string;
} {
  const q14 = String(briefing?.answers?.q14 || '2_a_5h');
  const q12 = String(briefing?.answers?.q12 || 'estavel_crescer');
  const q5 = Array.isArray(briefing?.answers?.q5) ? briefing.answers.q5 : [];

  const ritmoMap: Record<string, { duracao: string; ritmo: string; horas: string }> = {
    ate_2h: { duracao: 'Cerca de 6 meses', ritmo: 'Um passo por vez, cerca de 5 semanas cada, uma entrega por passo', horas: 'até 2h por semana' },
    '2_a_5h': { duracao: 'Cerca de 4 meses', ritmo: 'Um passo por vez, cerca de 3 semanas cada', horas: '2h a 5h por semana' },
    '5_a_10h': { duracao: '2 a 3 meses', ritmo: 'Cerca de 2 semanas cada; dois passos podem correr juntos', horas: '5h a 10h por semana' },
    mais_10h: { duracao: '6 a 8 semanas', ritmo: 'Passos em paralelo com revisão semanal', horas: 'mais de 10h por semana' }
  };

  const escopoMap: Record<string, string> = {
    seguranca_imediata: 'Proteger a renda atual primeiro e estruturar a mudança em paralelo sem exigir investimento financeiro inicial.',
    estavel_crescer: 'Foco em posicionamento, visibilidade qualificada e negociação de valor no Passo 05.',
    margem_gradual: 'Incluir experimento controlado em pequena escala antes da decisão definitiva.'
  };

  const isTransition = q5.some((v) => ['transicao', 'recolocacao', 'voltando_pausa'].includes(v));
  const picked = ritmoMap[q14] || ritmoMap['2_a_5h'];

  return {
    duracaoTotal: picked.duracao,
    ritmoPassos: picked.ritmo,
    horasSemanaLabel: picked.horas,
    escopoFinanceiro: escopoMap[q12] || escopoMap.estavel_crescer,
    tituloPlano: isTransition
      ? 'Plano Estratégico de Transição em 5 Passos'
      : 'Plano Estratégico em 5 Passos'
  };
}

// ============================================================================
// CÁLCULO DE FICHAS DE CRUZAMENTO (AUXILIAR PARA CALCULADORA & PDF)
// ============================================================================
export function buildAstroBriefingSummaryForContact(
  contact: CRMContactDetail,
  tipo: BussolaLineType
): {
  chart: NatalChartData | null;
  briefing: BussolaBriefingSubmission | undefined;
  amorosaModo?: 'completo' | 'completo_com_aviso' | 'parcial';
  c6Affection?: AffectionLanguageResult;
  b8Plan?: ReturnType<typeof calibrateProfessionalPlanB8>;
  profissionalValidationErrors?: string[];
} {
  const briefing = contact.bussolaBriefings?.[tipo];
  const birthDate = briefing?.id4DataNascimento || contact.dataNascimento || '';
  const birthTime = briefing?.id5HorarioNascimento || contact.horarioNascimento || '12:00';
  const hasRealTime = Boolean(
    briefing?.id6OrigemHorario !== 'nao_sei' &&
      birthTime &&
      !birthTime.toLowerCase().includes('não sei') &&
      !birthTime.toLowerCase().includes('nao sei')
  );

  let chart: NatalChartData | null = null;
  if (birthDate) {
    try {
      chart = calculateFullNatalChart(
        briefing?.id1NomeCapa || contact.fullName,
        birthDate,
        hasRealTime ? birthTime : '12:00',
        contact.cidade || 'São Paulo',
        contact.uf || 'SP'
      );
    } catch {
      chart = null;
    }
  }

  if (tipo === 'amorosa') {
    const asc = chart?.houses?.[0];
    const nearSignChange = asc ? asc.degree <= 2 || asc.degree >= 28 : false;
    const amorosaModo: 'completo' | 'completo_com_aviso' | 'parcial' = !hasRealTime || !chart
      ? 'parcial'
      : briefing?.id6OrigemHorario === 'familia' && nearSignChange
      ? 'completo_com_aviso'
      : 'completo';

    const c6Affection = chart
      ? calculateAffectionLanguageC6(chart, amorosaModo === 'parcial')
      : undefined;

    return { chart, briefing, amorosaModo, c6Affection };
  }

  if (tipo === 'profissional') {
    const errors: string[] = [];
    if (!hasRealTime) {
      errors.push('Regra V4: Horário de nascimento desconhecido. A Bússola Profissional depende de Ascendente e Casas 1, 2, 6 e 10.');
    }
    if (!briefing) {
      errors.push('Briefing v2 ainda não preenchido pela cliente.');
    } else {
      const q1Words = String(briefing.answers.q1 || '').trim().split(/\s+/).filter(Boolean).length;
      if (q1Words < 10) errors.push('Regra V2: Q1 (Grande Pergunta) abaixo de 10 palavras.');
    }
    return {
      chart,
      briefing,
      b8Plan: calibrateProfessionalPlanB8(briefing),
      profissionalValidationErrors: errors
    };
  }

  return { chart, briefing };
}

// ============================================================================
// SALVAR BRIEFING NO CADASTRO DO CRM (LOCALSTORAGE + FIRESTORE)
// ============================================================================
export async function saveBussolaBriefingToCRM(params: {
  email: string;
  fullName: string;
  whatsapp?: string;
  submission: BussolaBriefingSubmission;
}): Promise<CRMContactDetail> {
  const { email, fullName, whatsapp, submission } = params;
  const contacts = await getCRMContactsList();
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanPhoneDigits = (whatsapp || '').replace(/\D/g, '');

  const existing = contacts.find(
    (c) =>
      (cleanEmail && c.email && c.email.toLowerCase() === cleanEmail) ||
      (cleanPhoneDigits.length >= 10 && (c.whatsapp || '').replace(/\D/g, '').endsWith(cleanPhoneDigits.slice(-9)))
  );

  const localParts = (submission.id7LocalNascimento || '').split(/[-/,]/).map((s) => s.trim()).filter(Boolean);
  const cidade = localParts[0] || existing?.cidade || '';
  const uf = (localParts[1] || existing?.uf || '').slice(0, 2).toUpperCase();

  const generoMapped: 'Feminino' | 'Masculino' =
    submission.id3Tratamento === 'masculino' ? 'Masculino' : 'Feminino';

  const tipoTagLabel =
    submission.tipo === 'amorosa'
      ? 'Bússola Amorosa'
      : submission.tipo === 'profissional'
      ? 'Bússola Profissional'
      : submission.tipo === 'reconexao'
      ? 'Bússola de Reconexão'
      : 'Bússola Pessoal';

  const mergedTags = Array.from(
    new Set([
      ...(existing?.tags || []),
      'Assinante Bússola',
      tipoTagLabel,
      `Quiz ${tipoTagLabel}`
    ])
  );

  const updatedBriefings = {
    ...(existing?.bussolaBriefings || {}),
    [submission.tipo]: submission
  };

  const saved = await saveCRMContactDetail({
    ...(existing || {}),
    id: existing?.id,
    fullName: submission.id1NomeCapa || fullName || existing?.fullName || 'Cliente Casa 6',
    apelido: submission.id2Apelido || existing?.apelido,
    genero: generoMapped,
    email: cleanEmail || existing?.email || '',
    whatsapp: whatsapp || existing?.whatsapp || '',
    dataNascimento: submission.id4DataNascimento || existing?.dataNascimento || '',
    horarioNascimento:
      submission.id6OrigemHorario === 'nao_sei'
        ? ''
        : submission.id5HorarioNascimento || existing?.horarioNascimento || '',
    cidade,
    uf,
    tags: mergedTags,
    bussolaBriefings: updatedBriefings
  });

  return saved;
}

/**
 * Formata um label legível para o valor de uma resposta do quiz (usado na Calculadora e nos PDFs)
 */
export function resolveAnswerLabels(
  tipo: BussolaLineType,
  questionId: string,
  value: string | string[] | undefined
): string {
  if (!value) return '';
  const questions = getQuestionsForBussola(tipo);
  const q = questions.find((item) => item.id === questionId);
  if (!q || !q.options) {
    return Array.isArray(value) ? value.join(', ') : String(value);
  }
  const vals = Array.isArray(value) ? value : [value];
  return vals
    .map((v) => q.options?.find((opt) => opt.value === v)?.label || v)
    .join('; ');
}
