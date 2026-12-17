/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Módulo Central de Configurações, Fluxos, Integrações e CMS do Painel
 * Coleções Firestore: 'admin_config', 'site_pages_cms', 'message_templates'
 */

import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, isFirebaseReady } from './firebase';

export interface PaymentCredentials {
  publicKey: string;
  accessToken: string;
  webhookSecret: string;
  isSandbox: boolean;
  updatedAt: string;
}

export interface TrackingSettings {
  googleTagManagerId: string;
  googleAnalytics4Id: string;
  metaPixelId: string;
  googleAdsId: string;
  googleBusinessUrl: string;
  tiktokPixelId: string;
  twitterPixelId: string;
  customHeadScript: string;
  customBodyScript: string;
  updatedAt: string;
}

export interface WhatsAppTemplate {
  id: string;
  title: string;
  category: 'agendamento' | 'bussola' | 'patota' | 'pos_consulta' | 'geral';
  content: string;
  variables: string[];
}

export type EmailTemplateId =
  | 'boas_vindas_novo_site'
  | 'cadastro_site'
  | 'compra_patota'
  | 'entrega_bussola'
  | 'entrega_mapa_natal'
  | 'agendamento_consulta'
  | 'compra_lojinha'
  | 'alerta_corporativo'
  | 'notificacao_patota'
  | 'aniversario_revolucao_solar';

export interface EmailTemplateConfig {
  id: EmailTemplateId;
  name: string;
  triggerLabel: string;
  badge: string;
  enabled: boolean;
  subject: string;
  preheader: string;
  headline: string;
  greeting: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
  footerNote: string;
  variables: string[];
}

export interface EmailAutomationSettings {
  schemaVersion?: number;
  activeProvider: 'gmail_native' | 'google_workspace';
  senderName: string;
  senderGmail: string; // Gmail nativo principal (bianca.tofoli@gmail.com)
  gmailAppPassword: string; // Senha de Aplicativo Google (16 caracteres, sem OAuth2)
  workspaceEmail: string; // Conta opcional com domínio próprio no Google Workspace
  workspaceAppPassword: string; // Senha de Aplicativo Google Workspace
  useWorkspaceForBulk: boolean; // Quando configurado, pode enviar lotes (Bússola) pelo Workspace
  smtpHost: string;
  smtpPort: number;
  dailyLimit: number; // Trava de segurança diária Gmail nativo (padrão 400/dia, abaixo do teto de 500)
  workspaceDailyLimit: number; // Trava de segurança diária Google Workspace (padrão 1500/dia)
  copyToBianca: boolean;
  biancaNotificationEmail: string;
  calendarEmail: string; // Conta Google Calendar vinculada (bianca.tofoli@gmail.com)
  calendarIcsSecretUrl: string; // Endereço secreto .ics para espelhar eventos externos na Agenda do Painel
  autoSyncCalendarOnOpen: boolean;
  sendCalendarInviteOnBooking: boolean; // Anexa .ics METHOD:REQUEST para cair direto na Agenda Google
  autoSendBussolaOnGenerate: boolean; // Dispara automaticamente os e-mails das bússolas ao gerar lote
  welcomeTemplateActive: boolean;
  orderNotificationActive: boolean;
  leadAlertActive: boolean;
  patotaNotificationsActive: boolean;
  smtpConnected: boolean;
  templates: EmailTemplateConfig[];
  updatedAt: string;
}

export interface PageCMSContent {
  slug: string;
  name: string;
  heroTag: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImage?: string;
  palettePrimaryColor: string;
  paletteAccentColor: string;
  sectionsCount: number;
  customNotes?: string;
  updatedAt: string;
}

export interface LojinhaShippingConfig {
  shippingType: 'fixo' | 'km' | 'estado';
  fixedPrice: number;
  pricePerKm: number;
  stateRates: Record<string, number>;
  freeShippingAbove: number;
}

const LOCAL_STORAGE_CONFIG_KEY = 'casa6_admin_full_settings';

export const DEFAULT_PAYMENT_CONFIG: PaymentCredentials = {
  publicKey: 'APP_USR-67890-PROD-PUBLIC-KEY-CASA6',
  accessToken: 'APP_USR-12345-PROD-ACCESS-TOKEN-CASA6',
  webhookSecret: 'whsec_casa6_mercadopago_prod',
  isSandbox: false,
  updatedAt: '2026-11-18T00:00:00.000Z'
};

export const DEFAULT_TRACKING_CONFIG: TrackingSettings = {
  googleTagManagerId: 'GTM-CASA6BR',
  googleAnalytics4Id: 'G-CASA6ANALYTICS',
  metaPixelId: '123456789012345',
  googleAdsId: 'AW-987654321',
  googleBusinessUrl: 'https://g.page/casa6astrologia',
  tiktokPixelId: '',
  twitterPixelId: '',
  customHeadScript: '',
  customBodyScript: '',
  updatedAt: '2026-11-18T00:00:00.000Z'
};

export const DEFAULT_WHATSAPP_TEMPLATES: WhatsAppTemplate[] = [
  {
    id: 'tmpl_lembrete_consulta',
    title: 'Lembrete de Consulta (24h antes)',
    category: 'agendamento',
    content: 'Olá, {nome}! ✨ Passando para confirmar nosso encontro astrológico de {servico} amanhã, dia {data} às {horario}.\n\nNosso link do Google Meet: {link_meet}\n\nRecomendo estar em um ambiente tranquilo. Qualquer dúvida, estou por aqui! Com carinho, Bianca Tofoli — Casa 6.',
    variables: ['{nome}', '{servico}', '{data}', '{horario}', '{link_meet}']
  },
  {
    id: 'tmpl_entrega_bussola',
    title: 'Entrega da Bússola em PDF',
    category: 'bussola',
    content: 'Olá, {nome}! ✨ Sua {bussola_tipo} calculada com base no seu mapa de nascimento já está pronta e disponível.\n\nSegue em anexo o seu PDF completo com todas as diretrizes dos trânsitos para o seu momento.\n\nVocê também já pode acessar na Área de Membros da Casa 6! Um abraço carinhoso, Bianca 💛',
    variables: ['{nome}', '{bussola_tipo}']
  },
  {
    id: 'tmpl_boas_vindas_patota',
    title: 'Boas-Vindas à Patota Astral',
    category: 'patota',
    content: 'Seja muito bem-vinda(o) à Patota Astral, {nome}! 🔮 É uma alegria ter você com a gente.\n\nAqui está seu link de entrada no nosso Grupo VIP do WhatsApp: {link_grupo}\n\nTodos os dias pela manhã você receberá os áudios e trânsitos da Lua. Aproveite cada ciclo!',
    variables: ['{nome}', '{link_grupo}']
  },
  {
    id: 'tmpl_pos_atendimento',
    title: 'Pós-Atendimento & Acolhimento',
    category: 'pos_consulta',
    content: 'Olá, {nome}! Como você está integrando as reflexões da nossa consulta de {servico}?\n\nLembre-se de respirar e respeitar o seu próprio tempo. A gravação e o material de apoio estão disponíveis no seu e-mail. Conte comigo na sua caminhada astral!',
    variables: ['{nome}', '{servico}']
  }
];

export const EMAIL_AUTOMATION_SCHEMA_VERSION = 4;

export const DEFAULT_EMAIL_TEMPLATES: EmailTemplateConfig[] = [
  {
    id: 'boas_vindas_novo_site',
    name: 'E-mail Geral: Bem-vindo ao Nosso Novo Site',
    triggerLabel: 'Comunicado oficial de lançamento do novo site e da Área de Membros Casa 6',
    badge: 'NOVO SITE • ÁREA DE MEMBROS CASA 6',
    enabled: true,
    subject: 'Bem-vindo ao nosso novo site, {nome}! Sua Área de Membros Casa 6 está no ar',
    preheader: 'Acesse com seu e-mail de cadastro e sua senha será sempre o seu CPF. Sua Bússola Pessoal já está lá!',
    headline: 'Bem-vindo ao nosso novo site!',
    greeting: 'Olá, {nome}!',
    body: 'É com muita alegria que te damos as boas-vindas ao nosso novo site da Casa 6 e à sua nova Área de Membros! Preparamos esse espaço com muito carinho para reunir todos os seus cadastros, suas Bússolas, seu Mapa Natal e todas as compras feitas no site em um só lugar.\n\nCOMO ACESSAR A SUA ÁREA DE MEMBROS:\n• Acesse: https://casa6-seven.vercel.app/membros\n• Login: o seu e-mail de cadastro ({email})\n• Senha: será sempre o seu CPF (somente números ou formatado).\nCaso seja o seu primeiro acesso e o seu CPF ainda não esteja vinculado ao seu cadastro antigo, basta digitá-lo normalmente na tela de entrada para que ele fique salvo com segurança como a sua senha permanente.\n\nUM AVISO CARINHOSO:\nComo estamos colocando tudo no ar agora, ainda podem acontecer algumas atualizações e pequenos ajustes nos próximos dias para deixar a sua experiência cada vez melhor.\n\nCOMO FUNCIONA CADA ESPAÇO LÁ DENTRO:\n• Minhas Bússolas: a sua Bússola Pessoal já está liberada para você ler e baixar em PDF Mobile! Você também encontra a prévia das Bússolas Amorosa, Profissional e de Reconexão, com opção de compra direta caso queira desbloquear.\n• Meu Mapa Natal & Atendimentos: confira os pontos iniciais do seu Mapa Astral e, sempre que quiser aprofundar com a Bianca Tofoli, você encontra ali as opções de Mapa Natal, Pronto Socorro Astrológico, Mapa Revolução Solar e Combo Astral.\n• Minhas Compras: todo o histórico de compras, pedidos e sua assinatura da Patota Astral ficam organizados e sincronizados neste espaço.\n• Meu Cadastro: você mesma(o) pode conferir e atualizar seus dados pessoais e de nascimento a qualquer momento — tudo se sincroniza automaticamente com as nossas calculadoras astrais.\n\nClique no botão abaixo para explorar a sua Área de Membros agora mesmo!',
    ctaLabel: 'Acessar minha Área de Membros',
    ctaUrl: 'https://casa6-seven.vercel.app/membros',
    footerNote: 'Com carinho, clareza e presença, Bianca Tofoli • Casa 6',
    variables: ['{nome}', '{email}', '{link}']
  },
  {
    id: 'cadastro_site',
    name: 'Boas-Vindas & Cadastro no Site',
    triggerLabel: 'Disparado quando alguém se cadastra ou envia contato pelo site',
    badge: 'CASA 6 • BOAS-VINDAS',
    enabled: true,
    subject: 'Que alegria ter você na Casa 6, {nome}!',
    preheader: 'Seu cadastro foi recebido com carinho na Casa 6.',
    headline: 'Boas-vindas à Casa 6',
    greeting: 'Olá, {nome}!',
    body: 'Que alegria receber o seu cadastro na Casa 6. Por aqui, unimos astrologia, autoconhecimento e vida real para trazer mais clareza, leveza e direção para a sua rotina.\n\nSempre que precisar consultar atendimentos individuais, a Patota Astral, a Bússola do mês ou nossos materiais, estaremos por perto para caminhar com você.',
    ctaLabel: 'Explorar a Casa 6',
    ctaUrl: 'https://casa6-seven.vercel.app',
    footerNote: 'Com carinho e presença, Bianca Tofoli',
    variables: ['{nome}', '{servico}', '{link}']
  },
  {
    id: 'compra_patota',
    name: 'Confirmação de Compra: Patota Astral',
    triggerLabel: 'Disparado imediatamente ao confirmar assinatura da Patota Astral',
    badge: 'PATOTA ASTRAL • GRUPO VIP',
    enabled: true,
    subject: 'Sua entrada na Patota Astral foi confirmada, {nome}!',
    preheader: 'Seu acesso ao grupo VIP no WhatsApp e à Área de Membros está liberado.',
    headline: 'Boas-vindas à Patota Astral!',
    greeting: 'Olá, {nome}!',
    body: 'Sua assinatura da Patota Astral ({plano}) no valor de {valor} foi confirmada com sucesso.\n\nA partir de agora, você faz parte da nossa comunidade VIP no WhatsApp com previsões diárias, materiais exclusivos, sorteios e trocas acolhedoras.\n\nUse o botão abaixo para entrar no nosso grupo oficial no WhatsApp. Caso tenha escolhido o Plano Anual, lembre-se de que você também ganha a sua Bússola Pessoal de presente.',
    ctaLabel: 'Entrar no Grupo VIP no WhatsApp',
    ctaUrl: '{link_grupo}',
    footerNote: 'Te espero no grupo, Bianca Tofoli',
    variables: ['{nome}', '{plano}', '{valor}', '{link_grupo}', '{link}']
  },
  {
    id: 'entrega_bussola',
    name: 'Entrega da Bússola Astrológica (PDF)',
    triggerLabel: 'Disparado mediante confirmação manual após gerar as Bússolas (todos ou selecionados)',
    badge: 'BÚSSOLA ASTROLÓGICA • CASA 6',
    enabled: true,
    subject: 'Sua {servico} de {competencia} chegou, {nome}!',
    preheader: 'Confira o foco astrológico, dias favoráveis e direcionamento prático do seu mês.',
    headline: 'Sua Bússola de {competencia} está pronta',
    greeting: 'Olá, {nome}!',
    body: 'Preparamos com muito cuidado a sua {servico} para {competencia}, calibrada com os trânsitos do céu do mês cruzados com o seu mapa natal.\n\nO seu PDF completo está anexado a este e-mail. Leia com calma, anote os dias favoráveis e os dias que pedem mais respiro na sua agenda e leve a sua palavra de ordem para a rotina.',
    ctaLabel: 'Acessar minha Área de Membros',
    ctaUrl: 'https://casa6-seven.vercel.app/membros',
    footerNote: 'Com carinho e direção, Bianca Tofoli',
    variables: ['{nome}', '{servico}', '{competencia}', '{link}']
  },
  {
    id: 'entrega_mapa_natal',
    name: 'Entrega do Mapa Natal Completo (PDF)',
    triggerLabel: 'Disparado mediante confirmação manual ao enviar o Mapa Natal (todos ou selecionados)',
    badge: 'MAPA NATAL • CASA 6',
    enabled: true,
    subject: 'Seu Mapa Natal Completo chegou, {nome}!',
    preheader: 'Seu dossiê completo de Mapa Natal com a mandala e os apontamentos da Bianca Tofoli está anexado.',
    headline: 'Seu Mapa Natal está pronto',
    greeting: 'Olá, {nome}!',
    body: 'É uma alegria entregar o seu {servico} preparado com muito carinho pela Bianca Tofoli.\n\nTríade principal: Sol em {sol} | Lua em {lua} | Ascendente em {ascendente}.\n\nO seu dossiê completo em PDF (formato mobile com mandala astrológica, checkpoints e resumo personalizado) segue anexado neste e-mail para você consultar sempre que desejar.',
    ctaLabel: 'Acessar minha Área de Membros',
    ctaUrl: 'https://casa6-seven.vercel.app/membros',
    footerNote: 'Com carinho e lucidez, Bianca Tofoli',
    variables: ['{nome}', '{servico}', '{sol}', '{lua}', '{ascendente}', '{link}']
  },
  {
    id: 'agendamento_consulta',
    name: 'Confirmação de Atendimento & Convite na Agenda',
    triggerLabel: 'Disparado ao comprar/agendar consulta (anexa convite .ics na agenda da Bianca)',
    badge: 'ATENDIMENTO INDIVIDUAL • AGENDA CONFIRMADA',
    enabled: true,
    subject: 'Atendimento confirmado: {servico} em {data} às {horario}',
    preheader: 'Seu encontro astrológico com Bianca Tofoli está confirmado e anexado na agenda.',
    headline: 'Nosso encontro está agendado!',
    greeting: 'Olá, {nome}!',
    body: 'Confirmamos o seu atendimento de {servico} com Bianca Tofoli.\n\nData: {data}\nHorário: {horario} (horário de Brasília)\nLink da sala online: {link_meet}\n\nEste e-mail já acompanha o convite oficial de agenda (.ics) vinculado à agenda de Bianca Tofoli para você salvar com 1 clique. Recomendamos estar em um ambiente tranquilo e com papel e caneta por perto.',
    ctaLabel: 'Abrir Link do Google Meet',
    ctaUrl: '{link_meet}',
    footerNote: 'Nos vemos em breve, Bianca Tofoli',
    variables: ['{nome}', '{servico}', '{data}', '{horario}', '{valor}', '{link_meet}']
  },
  {
    id: 'compra_lojinha',
    name: 'Confirmação de Pedido: Lojinha Casa 6',
    triggerLabel: 'Disparado ao concluir compra na Lojinha Casa 6 (Box Semeadura e produtos)',
    badge: 'LOJINHA CASA 6 • PEDIDO CONFIRMADO',
    enabled: true,
    subject: 'Pedido confirmado na Lojinha Casa 6, {nome}!',
    preheader: 'Recebemos seu pedido e estamos preparando tudo com muito carinho.',
    headline: 'Seu pedido foi confirmado!',
    greeting: 'Olá, {nome}!',
    body: 'Recebemos o seu pedido de {servico} no valor de {valor}.\n\nNossa equipe já está preparando tudo com cuidado para o envio. Assim que o pacote for despachado, você receberá o código de rastreio por e-mail e WhatsApp.',
    ctaLabel: 'Acompanhar na Área de Membros',
    ctaUrl: 'https://casa6-seven.vercel.app/membros',
    footerNote: 'Com carinho, Equipe Casa 6 e Bianca Tofoli',
    variables: ['{nome}', '{servico}', '{valor}', '{data}', '{link}']
  },
  {
    id: 'alerta_corporativo',
    name: 'Notificação de Palestras & Parcerias',
    triggerLabel: 'Disparado quando uma empresa solicita proposta em /palestras ou /parcerias',
    badge: 'PALESTRAS NR-1 & PARCERIAS',
    enabled: true,
    subject: 'Recebemos sua solicitação sobre {servico} | Casa 6',
    preheader: 'Obrigado pelo contato! A equipe da Bianca Tofoli retornará em breve.',
    headline: 'Solicitação recebida com sucesso',
    greeting: 'Olá, {nome}!',
    body: 'Recebemos a sua solicitação referente a {servico} ({empresa}).\n\nResumo enviado:\n{mensagem}\n\nA Bianca Tofoli e a equipe da Casa 6 já foram notificadas e retornarão em breve com uma proposta alinhada às necessidades do seu time ou marca.',
    ctaLabel: 'Conhecer mais sobre a Casa 6',
    ctaUrl: 'https://casa6-seven.vercel.app/palestras',
    footerNote: 'Atenciosamente, Bianca Tofoli • Casa 6',
    variables: ['{nome}', '{servico}', '{empresa}', '{mensagem}', '{data}']
  },
  {
    id: 'notificacao_patota',
    name: 'Notificações da Patota (Renovação & Marcos)',
    triggerLabel: 'Usado para avisos de vencimento, renovação e marcos de tempo na Patota',
    badge: 'PATOTA ASTRAL • NOTIFICAÇÃO',
    enabled: true,
    subject: 'Um recado especial da Patota Astral para você, {nome}!',
    preheader: 'Novidades e informações importantes sobre a sua assinatura na Patota Astral.',
    headline: 'Novidades da sua jornada na Patota',
    greeting: 'Olá, {nome}!',
    body: 'Passando para lembrar que a sua caminhada na Patota Astral ({plano}) é muito especial para nós.\n\n{mensagem}\n\nSe precisar renovar seu plano ou tirar qualquer dúvida sobre o seu acesso ao grupo VIP, basta clicar no botão abaixo.',
    ctaLabel: 'Acessar Patota Astral',
    ctaUrl: 'https://casa6-seven.vercel.app/patota',
    footerNote: 'Um abraço cósmico, Bianca Tofoli',
    variables: ['{nome}', '{plano}', '{data}', '{mensagem}', '{link}']
  },
  {
    id: 'aniversario_revolucao_solar',
    name: 'Aniversário (Revolução Solar — 1h antes do nascimento)',
    triggerLabel: 'Disparado automaticamente no dia do aniversário, 1 hora antes do horário de nascimento cadastrado',
    badge: 'ANIVERSÁRIO • REVOLUÇÃO SOLAR',
    enabled: true,
    subject: '🎂 Feliz Aniversário, {nome}! Seu novo ciclo começa em 1 hora · Casa 6',
    preheader: 'Falta 1 hora para o seu novo ciclo solar! Veja a prévia do seu Mapa Natal e seu presente especial.',
    headline: 'Feliz Aniversário, {nome}! ✨',
    greeting: 'Olá, {nome}!',
    body: 'Daqui a 1 hora (às {horario_nascimento}) você viverá oficialmente a virada do seu novo ciclo solar! Passando um pouquinho antes para te desejar um ano inteiro de saúde, leveza, clareza nas escolhas e bons encontros na vida real.\n\nPara celebrar essa virada especial, separei uma prévia do seu Mapa Natal (Sol em {sol}, Lua em {lua} e Ascendente em {ascendente}) lembrando as forças que você carrega.\n\nE como presente de aniversário (caso ainda não faça parte da Patota Astral), você tem 15% OFF na Bússola Pessoal usando o cupom {cupom} para navegar seu novo ciclo com clareza todos os meses.',
    ctaLabel: 'QUERO MINHA BÚSSOLA COM 15% OFF',
    ctaUrl: 'https://casa6-seven.vercel.app/bussola?cupom=NIVER15',
    footerNote: 'Feliz novo ciclo! Com carinho, Bianca Tofoli',
    variables: ['{nome}', '{sol}', '{lua}', '{ascendente}', '{horario_nascimento}', '{cupom}', '{link}']
  }
];

export const DEFAULT_EMAIL_AUTOMATION: EmailAutomationSettings = {
  schemaVersion: EMAIL_AUTOMATION_SCHEMA_VERSION,
  activeProvider: 'gmail_native',
  senderName: 'Bianca Tofoli • Casa 6',
  senderGmail: 'bianca.tofoli@gmail.com',
  gmailAppPassword: '',
  workspaceEmail: '',
  workspaceAppPassword: '',
  useWorkspaceForBulk: false,
  smtpHost: 'smtp.gmail.com',
  smtpPort: 465,
  dailyLimit: 400,
  workspaceDailyLimit: 1500,
  copyToBianca: true,
  biancaNotificationEmail: 'bianca.tofoli@gmail.com',
  calendarEmail: 'bianca.tofoli@gmail.com',
  calendarIcsSecretUrl: '',
  autoSyncCalendarOnOpen: true,
  sendCalendarInviteOnBooking: true,
  autoSendBussolaOnGenerate: false,
  welcomeTemplateActive: true,
  orderNotificationActive: true,
  leadAlertActive: true,
  patotaNotificationsActive: true,
  smtpConnected: false,
  templates: DEFAULT_EMAIL_TEMPLATES,
  updatedAt: '2026-12-03T00:00:00.000Z'
};

export const DEFAULT_SHIPPING_CONFIG: LojinhaShippingConfig = {
  shippingType: 'fixo',
  fixedPrice: 25.0,
  pricePerKm: 1.2,
  stateRates: {
    SP: 18.0,
    RJ: 22.0,
    MG: 24.0,
    PR: 26.0,
    SC: 28.0,
    RS: 29.0,
    OUTROS: 35.0
  },
  freeShippingAbove: 299.0
};

export const DEFAULT_PAGES_CMS: Record<string, PageCMSContent> = {
  inicio: {
    slug: 'inicio',
    name: 'Página Inicial (Início)',
    heroTag: 'ASTROLOGIA • AUTOCONHECIMENTO • VIDA REAL',
    heroTitle: 'Autoconhecimento, equilíbrio e transformação para sua vida.',
    heroSubtitle: 'Descubra a Casa 6 e se conecte com a sua essência através da astrologia com um olhar lúcido e acolhedor.',
    heroImage: 'https://video.wixstatic.com/video/02c8e0_bbdf46bd6f6f4c45937fb5989df57687/720p/mp4/file.mp4',
    palettePrimaryColor: '#2B2566',
    paletteAccentColor: '#F0B55E',
    sectionsCount: 8,
    updatedAt: '2026-11-18T00:00:00.000Z'
  },
  sobre: {
    slug: 'sobre',
    name: 'Sobre Bianca Tofoli',
    heroTag: 'QUEM CONDUZ A CASA 6',
    heroTitle: 'Cuidar de pessoas através da lucidez dos astros.',
    heroSubtitle: 'Enfermeira pela UNESP, gestora de saúde e astróloga. Um olhar contemporâneo sobre autoconhecimento.',
    heroImage: 'https://static.wixstatic.com/media/02c8e0_eebda8070c014b7e9e29291edb53c2c7~mv2.jpg',
    palettePrimaryColor: '#2B2566',
    paletteAccentColor: '#F0B55E',
    sectionsCount: 5,
    updatedAt: '2026-11-18T00:00:00.000Z'
  },
  atendimentos: {
    slug: 'atendimentos',
    name: 'Atendimentos & Consultas',
    heroTag: 'CONSULTAS INDIVIDUAIS',
    heroTitle: 'Encontros Astrais Individuais com Bianca Tofoli',
    heroSubtitle: 'Pronto Socorro Astrológico, Mapa Natal, Revolução Solar e Combos personalizados.',
    palettePrimaryColor: '#2B2566',
    paletteAccentColor: '#F0B55E',
    sectionsCount: 6,
    updatedAt: '2026-11-18T00:00:00.000Z'
  },
  palestras: {
    slug: 'palestras',
    name: 'Palestras & Workshops Corporativos',
    heroTag: 'DESENVOLVIMENTO HUMANO & CORPORATIVO',
    heroTitle: 'Palestras & Workshops Corporativos',
    heroSubtitle: 'Prevenção ao burnout e saúde psicossocial em alinhamento estrito com a NR-1.',
    palettePrimaryColor: '#2B2566',
    paletteAccentColor: '#F0B55E',
    sectionsCount: 5,
    updatedAt: '2026-11-18T00:00:00.000Z'
  },
  parcerias: {
    slug: 'parcerias',
    name: 'Parcerias & Permutas Comerciais',
    heroTag: 'CONEXÕES COM PROPÓSITO',
    heroTitle: 'Parcerias & Permutas Estratégicas',
    heroSubtitle: 'Conecte sua marca a um público consciente: publicidade, permutas, co-branding e eventos.',
    palettePrimaryColor: '#2B2566',
    paletteAccentColor: '#F0B55E',
    sectionsCount: 4,
    updatedAt: '2026-11-18T00:00:00.000Z'
  },
  bussola: {
    slug: 'bussola',
    name: 'Bússolas Astrológicas',
    heroTag: 'FAMÍLIA DE BÚSSOLAS ASTROLÓGICAS',
    heroTitle: 'O céu aponta caminhos. O autoconhecimento ajuda você a escolher a direção.',
    heroSubtitle: 'Bússolas Profissional, Amorosa, Pessoal e Materna por R$ 47,00 cada em PDF no WhatsApp.',
    palettePrimaryColor: '#2B2566',
    paletteAccentColor: '#F0B55E',
    sectionsCount: 6,
    updatedAt: '2026-11-18T00:00:00.000Z'
  },
  patota: {
    slug: 'patota',
    name: 'Patota Astral (Comunidade)',
    heroTag: 'ASTROLOGIA DIÁRIA POR ASSINATURA',
    heroTitle: 'Apenas R$ 1,50 por dia!',
    heroSubtitle: 'Grupo VIP com áudios matinais no WhatsApp, encontros ao vivo mensais e rituais de lunação.',
    palettePrimaryColor: '#2B2566',
    paletteAccentColor: '#F0B55E',
    sectionsCount: 6,
    updatedAt: '2026-11-18T00:00:00.000Z'
  },
  leituras: {
    slug: 'leituras',
    name: 'Leituras & Caderno Astral',
    heroTag: 'CADERNO ASTRAL • EDITORIAL',
    heroTitle: 'Leituras Astrais',
    heroSubtitle: 'Reflexões, trânsitos astrológicos e ensaios lúcidos de Bianca Tofoli.',
    palettePrimaryColor: '#2B2566',
    paletteAccentColor: '#F0B55E',
    sectionsCount: 4,
    updatedAt: '2026-11-18T00:00:00.000Z'
  },
  lojinha: {
    slug: 'lojinha',
    name: 'Lojinha Casa 6',
    heroTag: 'LOJINHA OFICIAL CASA 6 • RITUAIS & OBJETOS',
    heroTitle: 'Edições Limitadas',
    heroSubtitle: 'Curadorias rituais, Box Semeadura e amuletos desenhados para materializar os ciclos.',
    palettePrimaryColor: '#2B2566',
    paletteAccentColor: '#F0B55E',
    sectionsCount: 5,
    updatedAt: '2026-11-18T00:00:00.000Z'
  }
};

/**
 * Lê todas as configurações centralizadas
 */
export async function getAdminAllSettings(): Promise<{
  payment: PaymentCredentials;
  tracking: TrackingSettings;
  templates: WhatsAppTemplate[];
  emailAutomation: EmailAutomationSettings;
  shipping: LojinhaShippingConfig;
  pagesCMS: Record<string, PageCMSContent>;
}> {
  if (typeof window !== 'undefined') {
    try {
      const cached = localStorage.getItem(LOCAL_STORAGE_CONFIG_KEY);
      if (cached) {
        return JSON.parse(cached);
      }
    } catch {
      // Ignora erro
    }
  }

  const initial = {
    payment: DEFAULT_PAYMENT_CONFIG,
    tracking: DEFAULT_TRACKING_CONFIG,
    templates: DEFAULT_WHATSAPP_TEMPLATES,
    emailAutomation: DEFAULT_EMAIL_AUTOMATION,
    shipping: DEFAULT_SHIPPING_CONFIG,
    pagesCMS: DEFAULT_PAGES_CMS
  };

  if (typeof window !== 'undefined') {
    localStorage.setItem(LOCAL_STORAGE_CONFIG_KEY, JSON.stringify(initial));
  }

  return initial;
}

/**
 * Salva as configurações parciais
 */
export async function saveAdminSettingsSection<K extends 'payment' | 'tracking' | 'templates' | 'emailAutomation' | 'shipping' | 'pagesCMS'>(
  section: K,
  data: any
): Promise<void> {
  const all = await getAdminAllSettings();
  all[section] = data;

  if (typeof window !== 'undefined') {
    localStorage.setItem(LOCAL_STORAGE_CONFIG_KEY, JSON.stringify(all));
  }

  if (isFirebaseReady && db) {
    try {
      await setDoc(doc(db, 'admin_config', section), { data, updatedAt: new Date().toISOString() });
    } catch (err) {
      console.warn(`[AdminConfig] Erro ao sincronizar ${section} no Firestore:`, err);
    }
  }
}

// Helpers individuais para componentes
export async function getPaymentCredentials(): Promise<PaymentCredentials> {
  // Busca sempre do Firestore (admin_config/payment) para que qualquer visitante use o token oficial do PagBank
  if (isFirebaseReady && db) {
    try {
      const snap = await getDoc(doc(db, 'admin_config', 'payment'));
      if (snap.exists()) {
        const raw = snap.data() as any;
        const remote = (raw?.data || raw) as Partial<PaymentCredentials>;
        if (remote?.accessToken && !String(remote.accessToken).startsWith('APP_USR-')) {
          const merged: PaymentCredentials = {
            ...DEFAULT_PAYMENT_CONFIG,
            ...remote,
            isSandbox: Boolean(remote.isSandbox)
          };
          if (typeof window !== 'undefined') {
            try {
              const all = await getAdminAllSettings();
              all.payment = merged;
              localStorage.setItem(LOCAL_STORAGE_CONFIG_KEY, JSON.stringify(all));
            } catch {
              // ignora
            }
          }
          return merged;
        }
      }
    } catch (err) {
      console.warn('[AdminConfig] Erro ao ler payment do Firestore:', err);
    }
  }

  const all = await getAdminAllSettings();
  const localPayment = all.payment || DEFAULT_PAYMENT_CONFIG;
  if (String(localPayment.accessToken || '').startsWith('APP_USR-')) {
    return { ...DEFAULT_PAYMENT_CONFIG, accessToken: '', publicKey: '' };
  }
  return localPayment;
}

export async function savePaymentCredentials(payment: PaymentCredentials): Promise<void> {
  await saveAdminSettingsSection('payment', payment);
}

export async function getTrackingSettings(): Promise<TrackingSettings> {
  const all = await getAdminAllSettings();
  return all.tracking || DEFAULT_TRACKING_CONFIG;
}

export async function saveTrackingSettings(tracking: TrackingSettings): Promise<void> {
  await saveAdminSettingsSection('tracking', tracking);
}

export async function getWhatsAppTemplates(): Promise<WhatsAppTemplate[]> {
  const all = await getAdminAllSettings();
  return all.templates || DEFAULT_WHATSAPP_TEMPLATES;
}

export async function saveWhatsAppTemplates(templates: WhatsAppTemplate[]): Promise<void> {
  await saveAdminSettingsSection('templates', templates);
}

function mergeEmailAutomationSettings(raw?: Partial<EmailAutomationSettings>): EmailAutomationSettings {
  if (!raw) return DEFAULT_EMAIL_AUTOMATION;

  // Se for a versão antiga (v1 sem schemaVersion), migra automaticamente para bianca.tofoli@gmail.com
  const isLegacy = !raw.schemaVersion || raw.schemaVersion < EMAIL_AUTOMATION_SCHEMA_VERSION;
  const senderGmail =
    isLegacy && (!raw.senderGmail || raw.senderGmail === 'consultas.casa6@gmail.com')
      ? DEFAULT_EMAIL_AUTOMATION.senderGmail
      : raw.senderGmail || DEFAULT_EMAIL_AUTOMATION.senderGmail;

  const biancaNotificationEmail =
    isLegacy && (!raw.biancaNotificationEmail || raw.biancaNotificationEmail === 'bianca@casa6.com.br')
      ? DEFAULT_EMAIL_AUTOMATION.biancaNotificationEmail
      : raw.biancaNotificationEmail || DEFAULT_EMAIL_AUTOMATION.biancaNotificationEmail;

  const calendarEmail = raw.calendarEmail || senderGmail;

  // Garante que todos os 8 modelos padrão existam, preservando edições já salvas
  const savedTemplates = Array.isArray(raw.templates) ? raw.templates : [];
  const mergedTemplates: EmailTemplateConfig[] = DEFAULT_EMAIL_TEMPLATES.map((defTpl) => {
    const found = savedTemplates.find((s) => s.id === defTpl.id);
    return found ? { ...defTpl, ...found } : defTpl;
  });

  // Trava de segurança obrigatória (v3): nunca disparar e-mails automaticamente ao gerar Bússola
  return {
    ...DEFAULT_EMAIL_AUTOMATION,
    ...raw,
    schemaVersion: EMAIL_AUTOMATION_SCHEMA_VERSION,
    autoSendBussolaOnGenerate: false,
    senderGmail,
    biancaNotificationEmail,
    calendarEmail,
    dailyLimit: Math.min(400, Math.max(10, Number(raw.dailyLimit) || 400)),
    workspaceDailyLimit: Number(raw.workspaceDailyLimit) || 1500,
    templates: mergedTemplates
  };
}

export async function getEmailAutomationSettings(): Promise<EmailAutomationSettings> {
  if (isFirebaseReady && db) {
    try {
      const snap = await getDoc(doc(db, 'admin_config', 'emailAutomation'));
      if (snap.exists()) {
        const remote = snap.data()?.data as Partial<EmailAutomationSettings> | undefined;
        const merged = mergeEmailAutomationSettings(remote);
        const all = await getAdminAllSettings();
        all.emailAutomation = merged;
        if (typeof window !== 'undefined') {
          localStorage.setItem(LOCAL_STORAGE_CONFIG_KEY, JSON.stringify(all));
        }
        return merged;
      }
    } catch (err) {
      console.warn('[AdminConfig] Fallback local para emailAutomation:', err);
    }
  }

  const all = await getAdminAllSettings();
  return mergeEmailAutomationSettings(all.emailAutomation);
}

export async function saveEmailAutomationSettings(emailAutomation: EmailAutomationSettings): Promise<void> {
  const payload: EmailAutomationSettings = {
    ...mergeEmailAutomationSettings(emailAutomation),
    schemaVersion: EMAIL_AUTOMATION_SCHEMA_VERSION,
    updatedAt: new Date().toISOString()
  };
  await saveAdminSettingsSection('emailAutomation', payload);
}

export async function getLojinhaShippingConfig(): Promise<LojinhaShippingConfig> {
  const all = await getAdminAllSettings();
  return all.shipping || DEFAULT_SHIPPING_CONFIG;
}

export async function saveLojinhaShippingConfig(shipping: LojinhaShippingConfig): Promise<void> {
  await saveAdminSettingsSection('shipping', shipping);
}

export async function getPagesCMSList(): Promise<PageCMSContent[]> {
  const all = await getAdminAllSettings();
  const pagesRecord = all.pagesCMS || DEFAULT_PAGES_CMS;
  return Object.values(pagesRecord);
}

export async function savePageCMSContent(page: PageCMSContent): Promise<void> {
  const all = await getAdminAllSettings();
  const pages = { ...all.pagesCMS, [page.slug]: page };
  await saveAdminSettingsSection('pagesCMS', pages);
}

export async function restorePageCMSDefault(slug: string): Promise<PageCMSContent> {
  const defaultPage = DEFAULT_PAGES_CMS[slug] || {
    slug,
    name: slug,
    heroTag: 'CASA 6',
    heroTitle: 'Título Oficial',
    heroSubtitle: 'Subtítulo',
    palettePrimaryColor: '#2B2566',
    paletteAccentColor: '#F0B55E',
    sectionsCount: 4,
    updatedAt: new Date().toISOString()
  };
  await savePageCMSContent(defaultPage);
  return defaultPage;
}

