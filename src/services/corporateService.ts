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
 * 6 Cases Oficiais de Publicidade e Parcerias (Mídia Kit Atualizado)
 */
export const INITIAL_PARCERIAS: ParceriaItem[] = [
  {
    id: 'publi-nappo',
    empresa: 'Nappô (por Bia Napolitano)',
    logoUrl: '',
    fotos: [
      'https://static.wixstatic.com/media/02c8e0_af0a6a80ccdc4cc08f935f1664e59eaf~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_25622fe15555494581643d0f69b3c4fd~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_8dd43e3109014484a6cde496e6b73f05~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_3ca45bb227314df9a39f2831dfdcf564~mv2.jpg'
    ],
    tipo: 'Publicidade',
    descricao: 'Campanha de lançamento da coleção Zodíaco, assinada por Bia Napolitano (5M+ seguidores). Reels autoral traduzindo cada signo em peças de moda com 15,6 mil visualizações e retorno direto de R$ 10 mil (43 peças vendidas).',
    oQueOferece: 'Reels • 15,6 mil visualizações | 707 interações | 43 peças vendidas (R$ 10 mil de retorno direto).',
    destaque: true,
    createdAt: '2026-06-01T00:00:00.000Z'
  },
  {
    id: 'publi-miss-pijamas',
    empresa: 'Miss Pijamas',
    logoUrl: '',
    fotos: [
      'https://static.wixstatic.com/media/02c8e0_8582de53d4c24a12a55af19fae3a915a~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_e08eebdd059642b9a439c1c66d04153b~mv2.jpeg',
      'https://static.wixstatic.com/media/02c8e0_fc8d7cabd6674a67a8ef7d2955f4bf78~mv2.jpg'
    ],
    tipo: 'Publicidade',
    descricao: 'Campanha temática voltada ao universo da maternidade e do puerpério, celebrando conforto, acolhimento e autoestima no pós-parto com 24 vendas diretas rastreadas por cupom.',
    oQueOferece: 'Feed exclusivo • 5,4 mil visualizações | 283 interações | 24 vendas / cupons utilizados.',
    destaque: true,
    createdAt: '2025-07-28T00:00:00.000Z'
  },
  {
    id: 'publi-dani-klose',
    empresa: 'Dani Klose Boutiques',
    logoUrl: '',
    fotos: [
      'https://static.wixstatic.com/media/02c8e0_acc0d1dc865f4828a8030a8f029a2732~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_9d68a53a385b4fbfa397fdee21e45fce~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_50636860d1974b1bb1be7afefaf9b0cc~mv2.jpg'
    ],
    tipo: 'Publicidade',
    descricao: 'Campanha especial de Dia das Mães unindo moda e astrologia através da relação entre signos e estilos de bolsas, alcançando 7,2 mil visualizações e 15 vendas diretas.',
    oQueOferece: 'Reels • 7,2 mil visualizações | 403 interações | 15 vendas confirmadas.',
    destaque: true,
    createdAt: '2024-05-12T00:00:00.000Z'
  },
  {
    id: 'publi-alkymia-lab',
    empresa: 'Alkymia Lab',
    logoUrl: '',
    fotos: [
      'https://static.wixstatic.com/media/02c8e0_4a967bd19f174331806bdbf85ca71ddc~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_2aa0e01cf4954c0d8f285bd8fd3833e0~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_04110f3f2f2c424ba6b3798ea5d0cc78~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_aaaf5e45cb5346e3bcc3136472b9baa5~mv2.jpg'
    ],
    tipo: 'Publicidade',
    descricao: 'Campanha contínua multiformato (Reels + Feed) para as linhas Florais dos Signos e sprays terapêuticos de ambiente, ativa em modelo de comissão sobre vendas.',
    oQueOferece: 'Reels + Feed • 6,8 mil visualizações combinadas | Parceria ativa com comissão sobre vendas.',
    destaque: true,
    createdAt: '2024-06-15T00:00:00.000Z'
  },
  {
    id: 'parceria-pousada-mercedes',
    empresa: 'Pousada Boutique Mercedes',
    logoUrl: '',
    fotos: [
      'https://static.wixstatic.com/media/02c8e0_04dfa192330a4f3db2fec834f3efc0db~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_6c2729d344114439a69011eddac78fae~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_d9edfa5ac32a446f93d1bba4157e4d49~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_4bb519b724544073a6fd648f54541e46~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_abc87d34d0d0420082fedeb05d14d513~mv2.jpg'
    ],
    tipo: 'Divulgação',
    descricao: 'Produção de conteúdo e cobertura de experiência destacando o charme, a hospitalidade e os detalhes exclusivos da hospedagem para atrair novos hóspedes.',
    oQueOferece: 'Experiência & Hospitalidade • Cobertura editorial de turismo e estilo de vida.',
    destaque: true,
    createdAt: '2025-10-01T00:00:00.000Z'
  },
  {
    id: 'parceria-personal-pilates',
    empresa: 'Personal Pilates',
    logoUrl: '',
    fotos: [
      'https://static.wixstatic.com/media/02c8e0_48c173e7702242d1860c762a1f33a626~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_bbb9567368ca49b4a02433a2bd0f00ea~mv2.jpg',
      'https://static.wixstatic.com/media/02c8e0_d789c292ea3f406a8139e7ad94c6e88a~mv2.jpg'
    ],
    tipo: 'Personalizado',
    descricao: 'Ativação presencial exclusiva para 15 membros da comunidade Patota Astral, conectando autoconhecimento da mente, astrologia e consciência corporal através do pilates.',
    oQueOferece: 'Ativação Presencial • 15 vagas exclusivas integrando comunidade Patota Astral e bem-estar.',
    destaque: true,
    createdAt: '2025-11-01T00:00:00.000Z'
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

