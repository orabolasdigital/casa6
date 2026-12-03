/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Módulo de Serviços Corporativos: Palestras Realizadas & Parcerias Comerciais
 * Coleções Firestore: 'palestras_portfolio' e 'parcerias_portfolio'
 */

import { collection, doc, setDoc, getDocs } from 'firebase/firestore';
import { PalestraItem, ParceriaItem } from '../types';
import { db, isFirebaseReady } from './firebase';

const LOCAL_STORAGE_PALESTRAS_KEY = 'casa6_palestras_portfolio';
const LOCAL_STORAGE_PARCERIAS_KEY = 'casa6_parcerias_portfolio';

/**
 * 4 Eventos e Palestras Realizadas Oficiais (Portfólio Atualizado)
 */
export const INITIAL_PALESTRAS: PalestraItem[] = [
  {
    id: 'palestra-prefeitura-virginia-mg',
    empresa: 'Prefeitura de Virgínia — MG',
    logoUrl: '',
    fotos: [
      'https://static.wixstatic.com/media/02c8e0_1f01cdecf2da4d7eac053556570eb16b~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_8fb7a13b82824283b77bec7af959f02a~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_1aee80e963844afa87ebbf79c2429e2f~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_764fa1e63260474890cb4e6f0edb7fe8~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_6ff99201c5af46dab5d4e38359271ac8~mv2.jpg'
    ],
    duracao: 'Palestra Presencial',
    descricao: 'Encontro presencial voltado a servidores públicos com foco em autocuidado, inteligência emocional, presença e bem-estar na rotina de trabalho.',
    conteudo: [
      'Autorregulação emocional e gestão do estresse no dia a dia',
      'Autoconhecimento como ferramenta de cuidado para si e para o outro',
      'Práticas leves de escuta, presença e fortalecimento de vínculos'
    ],
    tags: ['Setor Público', 'Saúde Mental', 'NR-1', 'Autoconhecimento'],
    destaque: true,
    createdAt: '2026-11-18T00:00:00.000Z'
  },
  {
    id: 'palestra-hermes-pardini',
    empresa: 'Laboratório Hermes Pardini',
    logoUrl: 'https://static.wixstatic.com/media/02c8e0_0b8081b7c7c14335b43abbc6a3653930~mv2.png',
    fotos: [
      'https://static.wixstatic.com/media/02c8e0_33a7ffae8b2146bb8010f3736842a672~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_d3159e855e264a4890772b9990ce45cd~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_339ccf3bee154838af5f6ef818a3b4bd~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_826ba73e4bd641a0869c3967a12b5f55~mv2.jpg'
    ],
    duracao: 'Palestra Corporativa',
    descricao: 'Palestra corporativa para equipes de saúde abordando autorregulação sob pressão, comunicação assertiva e prevenção de riscos psicossociais.',
    conteudo: [
      'Ferramentas práticas para clareza mental em rotinas de alta exigência',
      'Comunicação sem ruído e segurança psicológica nas equipes',
      'Saúde mental ocupacional alinhada às diretrizes da NR-1'
    ],
    tags: ['Saúde & Diagnóstico', 'NR-1', 'Inteligência Emocional'],
    destaque: true,
    createdAt: '2026-11-18T00:00:00.000Z'
  },
  {
    id: 'palestra-laboratorio-amais',
    empresa: 'Laboratório a+',
    logoUrl: 'https://static.wixstatic.com/media/02c8e0_368973d7ca9543d88d89379497662314~mv2.png',
    fotos: [
      'https://static.wixstatic.com/media/02c8e0_586eec23db054c2aab85ed1059da028d~mv2.jpeg',
      'https://static.wixstatic.com/media/02c8e0_e5140550d36a4c47a8ffe70a9bf877d0~mv2.jpeg',
      'https://static.wixstatic.com/media/02c8e0_18ebe8ad437f4e68ae449cddb1d99729~mv2.jpeg',
      'https://static.wixstatic.com/media/02c8e0_a3244a40903b434199b974d66c95e56c~mv2.jpeg'
    ],
    duracao: 'Palestra Corporativa',
    descricao: 'Encontro dedicado ao desenvolvimento humano, equilíbrio emocional e fortalecimento da cultura de cuidado junto aos times do Laboratório a+.',
    conteudo: [
      'Presença, respiração consciente e redução da sobrecarga diária',
      'Integração entre essência pessoal e atuação profissional',
      'Engajamento, pertencimento e bem-estar no ambiente corporativo'
    ],
    tags: ['Grupo Fleury', 'Bem-Estar', 'Cultura Organizacional'],
    destaque: true,
    createdAt: '2026-11-18T00:00:00.000Z'
  },
  {
    id: 'evento-vivencia-personalizada',
    empresa: 'Vivência Personalizada',
    logoUrl: '',
    fotos: [
      'https://static.wixstatic.com/media/02c8e0_52b04367cbc24a7395a276e2a45765d4~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_0d06d38508b84be984180bb28bca7e6~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_e08601306b76494286c59895a002e9da~mv2.jpg'
    ],
    duracao: 'Formato Sob Medida',
    descricao: 'Experiência imersiva construída sob medida para grupos e lideranças, combinando dinâmicas interativas, escuta ativa e ferramentas práticas de autoconhecimento.',
    conteudo: [
      'Desenho customizado para o momento e os objetivos do grupo',
      'Dinâmicas práticas de conexão, pausa consciente e alinhamento',
      'Aplicável em eventos presenciais, retiros corporativos ou encontros de equipe'
    ],
    tags: ['Vivência', 'Sob Medida', 'Team Building'],
    destaque: true,
    createdAt: '2026-11-18T00:00:00.000Z'
  }
];

/**
 * 4 Exemplos Iniciais de Parcerias Comerciais
 */
export const INITIAL_PARCERIAS: ParceriaItem[] = [
  {
    id: 'parceria-botanica',
    empresa: 'Botânica & Rituais Naturais',
    logoUrl: 'https://static.wixstatic.com/media/02c8e0_8af738fb419e424887681c32ca6a68a4~mv2.png',
    fotos: [
      'https://static.wixstatic.com/media/02c8e0_ba9bbb820abf45ceaf08609f65cdd001~mv2.jpeg',
      'https://static.wixstatic.com/media/02c8e0_bffe59c202114da5976eac816b4d7f14~mv2.jpeg'
    ],
    tipo: 'Permuta',
    descricao: 'Co-criação de curadorias botânicas e aromaterapia para as edições limitadas da Casa 6 e kits de eventos corporativos.',
    oQueOferece: 'Insumos botânicos puros, óleos essenciais e incensos de citrino em troca de divulgação qualificada e associação de marca autoral.',
    destaque: true,
    createdAt: '2026-11-18T00:00:00.000Z'
  },
  {
    id: 'parceria-florescer',
    empresa: 'Espaço & Clínica Florescer',
    logoUrl: 'https://static.wixstatic.com/media/02c8e0_deeebd7d569e49648f10569a657b530c~mv2.png',
    fotos: [
      'https://static.wixstatic.com/media/02c8e0_fe08bedd21184bf390fb985cae10f64f~mv2.jpeg',
      'https://static.wixstatic.com/media/02c8e0_a13640d454f24a28aa319aff4da6d884~mv2.jpeg'
    ],
    tipo: 'Divulgação',
    descricao: 'Realização de imersões presenciais com suporte de infraestrutura física, salas integradas e acolhimento dos participantes.',
    oQueOferece: 'Auditório premium para até 80 pessoas e condições de acesso exclusivas aos membros da comunidade Patota Astral.',
    destaque: true,
    createdAt: '2026-11-18T00:00:00.000Z'
  },
  {
    id: 'parceria-cravo',
    empresa: 'Cravo Cosméticos & Autocuidado',
    logoUrl: 'https://static.wixstatic.com/media/02c8e0_79bd2eb0deaf49888df17c53599c26a6~mv2.png',
    fotos: [
      'https://static.wixstatic.com/media/02c8e0_e81f0acbec8f4d0f81705da0870786e9~mv2.jpeg',
      'https://static.wixstatic.com/media/02c8e0_e4f2fc5649194eb98a6447eb737b0c1f~mv2.png'
    ],
    tipo: 'Publicidade',
    descricao: 'Campanhas editoriais nas redes sociais da Bianca Tofoli e no canal do YouTube conectando beleza limpa, rituais e autocuidado.',
    oQueOferece: 'Patrocínio de conteúdos no Caderno Astral, linhas de cuidados e amostras personalizadas para eventos presenciais.',
    destaque: true,
    createdAt: '2026-11-18T00:00:00.000Z'
  },
  {
    id: 'parceria-papelaria',
    empresa: 'Papelaria Fina & Cadernos Astrais',
    logoUrl: 'https://static.wixstatic.com/media/02c8e0_b033d99920454a7e90dd46c0059ac290~mv2.png',
    fotos: [
      'https://static.wixstatic.com/media/02c8e0_9dd6cf6b3ee04b91abaf08201cb06526~mv2.jpeg',
      'https://static.wixstatic.com/media/02c8e0_2086a601c1f7408bbd79045e0d8d7cfd~mv2.jpeg'
    ],
    tipo: 'Personalizado',
    descricao: 'Desenvolvimento conjunto de planners astrológicos, cadernos de intenções de lunação e materiais de apoio para empresas.',
    oQueOferece: 'Produção gráfica sob demanda com acabamento nobre em capa dura, fitas de cetim e comercialização compartilhada.',
    destaque: false,
    createdAt: '2026-11-18T00:00:00.000Z'
  }
];

/**
 * Obtém a lista de palestras realizadas (Firestore ou LocalStorage)
 */
export async function getPalestrasPortfolio(): Promise<PalestraItem[]> {
  if (isFirebaseReady && db) {
    try {
      const snapshot = await getDocs(collection(db, 'palestras_portfolio'));
      if (!snapshot.empty) {
        return snapshot.docs.map((d) => d.data() as PalestraItem);
      }
      // Se vazio, semeia os 4 exemplos
      for (const item of INITIAL_PALESTRAS) {
        await setDoc(doc(db, 'palestras_portfolio', item.id), item);
      }
      return INITIAL_PALESTRAS;
    } catch (err) {
      console.warn('[CorporateService] Erro ao buscar palestras do Firestore:', err);
    }
  }

  // Fallback LocalStorage
  if (typeof window !== 'undefined') {
    try {
      const cached = localStorage.getItem(LOCAL_STORAGE_PALESTRAS_KEY);
      if (cached) return JSON.parse(cached);
      localStorage.setItem(LOCAL_STORAGE_PALESTRAS_KEY, JSON.stringify(INITIAL_PALESTRAS));
    } catch {
      // Ignora erro de storage
    }
  }

  return INITIAL_PALESTRAS;
}

/**
 * Obtém a lista de parcerias comerciais (Firestore ou LocalStorage)
 */
export async function getParceriasPortfolio(): Promise<ParceriaItem[]> {
  if (isFirebaseReady && db) {
    try {
      const snapshot = await getDocs(collection(db, 'parcerias_portfolio'));
      if (!snapshot.empty) {
        return snapshot.docs.map((d) => d.data() as ParceriaItem);
      }
      // Se vazio, semeia os 4 exemplos
      for (const item of INITIAL_PARCERIAS) {
        await setDoc(doc(db, 'parcerias_portfolio', item.id), item);
      }
      return INITIAL_PARCERIAS;
    } catch (err) {
      console.warn('[CorporateService] Erro ao buscar parcerias do Firestore:', err);
    }
  }

  // Fallback LocalStorage
  if (typeof window !== 'undefined') {
    try {
      const cached = localStorage.getItem(LOCAL_STORAGE_PARCERIAS_KEY);
      if (cached) return JSON.parse(cached);
      localStorage.setItem(LOCAL_STORAGE_PARCERIAS_KEY, JSON.stringify(INITIAL_PARCERIAS));
    } catch {
      // Ignora erro de storage
    }
  }

  return INITIAL_PARCERIAS;
}

export async function savePalestraItem(item: Partial<PalestraItem>): Promise<PalestraItem> {
  const currentList = await getPalestrasPortfolio();
  const id = item.id || `palestra_${Date.now()}`;
  const fullItem: PalestraItem = {
    id,
    empresa: item.empresa || 'Nova Empresa',
    logoUrl: item.logoUrl || 'https://static.wixstatic.com/media/02c8e0_9faeeab290534345a6aaa65fddb10d0f~mv2.png',
    fotos: item.fotos && item.fotos.length > 0 ? item.fotos : ['https://static.wixstatic.com/media/02c8e0_fe08bedd21184bf390fb985cae10f64f~mv2.jpeg'],
    duracao: item.duracao || '1h30',
    descricao: item.descricao || 'Descrição da palestra corporativa.',
    conteudo: item.conteudo || ['Tópico 1', 'Tópico 2'],
    tags: item.tags || ['Bem-Estar', 'NR-1'],
    destaque: item.destaque ?? true,
    createdAt: item.createdAt || new Date().toISOString()
  };

  const idx = currentList.findIndex((p) => p.id === id);
  let updated: PalestraItem[];
  if (idx >= 0) {
    updated = [...currentList];
    updated[idx] = fullItem;
  } else {
    updated = [fullItem, ...currentList];
  }

  if (typeof window !== 'undefined') {
    localStorage.setItem(LOCAL_STORAGE_PALESTRAS_KEY, JSON.stringify(updated));
  }

  if (isFirebaseReady && db) {
    try {
      await setDoc(doc(db, 'palestras_portfolio', id), fullItem, { merge: true });
    } catch (err) {
      console.warn('[CorporateService] Erro ao salvar palestra no Firestore:', err);
    }
  }

  return fullItem;
}

export async function deletePalestraItem(id: string): Promise<void> {
  const currentList = await getPalestrasPortfolio();
  const filtered = currentList.filter((p) => p.id !== id);

  if (typeof window !== 'undefined') {
    localStorage.setItem(LOCAL_STORAGE_PALESTRAS_KEY, JSON.stringify(filtered));
  }

  if (isFirebaseReady && db) {
    try {
      const { deleteDoc } = await import('firebase/firestore');
      await deleteDoc(doc(db, 'palestras_portfolio', id));
    } catch (err) {
      console.warn('[CorporateService] Erro ao excluir palestra do Firestore:', err);
    }
  }
}

export async function saveParceriaItem(item: Partial<ParceriaItem>): Promise<ParceriaItem> {
  const currentList = await getParceriasPortfolio();
  const id = item.id || `parceria_${Date.now()}`;
  const fullItem: ParceriaItem = {
    id,
    empresa: item.empresa || 'Nova Empresa / Parceiro',
    logoUrl: item.logoUrl || 'https://static.wixstatic.com/media/02c8e0_8af738fb419e424887681c32ca6a68a4~mv2.png',
    fotos: item.fotos && item.fotos.length > 0 ? item.fotos : ['https://static.wixstatic.com/media/02c8e0_ba9bbb820abf45ceaf08609f65cdd001~mv2.jpeg'],
    tipo: item.tipo || 'Permuta',
    descricao: item.descricao || 'Descrição da parceria estratégica.',
    oQueOferece: item.oQueOferece || 'O que a parceria oferece para os clientes e comunidade Casa 6.',
    destaque: item.destaque ?? true,
    createdAt: item.createdAt || new Date().toISOString()
  };

  const idx = currentList.findIndex((p) => p.id === id);
  let updated: ParceriaItem[];
  if (idx >= 0) {
    updated = [...currentList];
    updated[idx] = fullItem;
  } else {
    updated = [fullItem, ...currentList];
  }

  if (typeof window !== 'undefined') {
    localStorage.setItem(LOCAL_STORAGE_PARCERIAS_KEY, JSON.stringify(updated));
  }

  if (isFirebaseReady && db) {
    try {
      await setDoc(doc(db, 'parcerias_portfolio', id), fullItem, { merge: true });
    } catch (err) {
      console.warn('[CorporateService] Erro ao salvar parceria no Firestore:', err);
    }
  }

  return fullItem;
}

export async function deleteParceriaItem(id: string): Promise<void> {
  const currentList = await getParceriasPortfolio();
  const filtered = currentList.filter((p) => p.id !== id);

  if (typeof window !== 'undefined') {
    localStorage.setItem(LOCAL_STORAGE_PARCERIAS_KEY, JSON.stringify(filtered));
  }

  if (isFirebaseReady && db) {
    try {
      const { deleteDoc } = await import('firebase/firestore');
      await deleteDoc(doc(db, 'parcerias_portfolio', id));
    } catch (err) {
      console.warn('[CorporateService] Erro ao excluir parceria do Firestore:', err);
    }
  }
}

