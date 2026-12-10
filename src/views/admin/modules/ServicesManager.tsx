/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Módulo: Serviços (Atendimento, Palestras, Parcerias, Patota, Bússola e Lojinha)
 * Sincronizado integralmente com o Firestore ('servicos_cms/*' e 'produtos_lojinha')
 * Tudo que é editado e salvo aqui reflete imediatamente nas páginas públicas do site.
 */

import React, { useState, useEffect } from 'react';
import {
  RotateCcw,
  Plus,
  Trash2,
  Edit2,
  Copy,
  CheckCircle2,
  AlertCircle,
  Truck,
  Image as ImageIcon,
  Layers,
  ShoppingBag,
  Save,
  Instagram,
  Presentation,
  MessageCircle,
  Compass,
  Users,
  Sparkles
} from 'lucide-react';
import {
  LojinhaShippingConfig,
  getLojinhaShippingConfig,
  saveLojinhaShippingConfig
} from '../../../services/adminConfigService';
import {
  CATALOG_LOJINHA,
  LojinhaProduct,
  getLojinhaProductsList,
  saveLojinhaProduct,
  toggleLojinhaProductActive,
  deleteLojinhaProduct
} from '../../../services/catalogService';
import {
  AtendimentosCMSData,
  PalestrasCMSData,
  ParceriasCMSData,
  PatotaCMSData,
  BussolaCMSData,
  DEFAULT_ATENDIMENTOS_CMS,
  DEFAULT_PALESTRAS_CMS,
  DEFAULT_PARCERIAS_CMS,
  DEFAULT_PATOTA_CMS,
  DEFAULT_BUSSOLA_CMS,
  getAtendimentosCMS,
  saveAtendimentosCMS,
  getPalestrasCMS,
  savePalestrasCMS,
  getParceriasCMS,
  saveParceriasCMS,
  getPatotaCMS,
  savePatotaCMS,
  getBussolaCMS,
  saveBussolaCMS
} from '../../../services/siteServicesCMS';

export type ServiceSubTab =
  | 'serv_atendimentos'
  | 'serv_palestras'
  | 'serv_parcerias'
  | 'serv_patota'
  | 'serv_bussola'
  | 'serv_lojinha';

interface ServicesManagerProps {
  initialSubTab?: ServiceSubTab;
  showInternalTabs?: boolean;
}

function formatBRL(value: number): string {
  return `R$ ${value.toFixed(2).replace('.', ',')}`;
}

export const ServicesManager: React.FC<ServicesManagerProps> = ({
  initialSubTab = 'serv_atendimentos',
  showInternalTabs = true
}) => {
  const [activeTab, setActiveTab] = useState<ServiceSubTab>(initialSubTab);
  const [isSaving, setIsSaving] = useState(false);

  // 1. ATENDIMENTOS (servicos_cms/atendimentos)
  const [atendimentosCMS, setAtendimentosCMS] = useState<AtendimentosCMSData>(DEFAULT_ATENDIMENTOS_CMS);

  // 2. PALESTRAS (servicos_cms/palestras)
  const [palestrasCMS, setPalestrasCMS] = useState<PalestrasCMSData>(DEFAULT_PALESTRAS_CMS);

  // 3. PARCERIAS (servicos_cms/parcerias)
  const [parceriasCMS, setParceriasCMS] = useState<ParceriasCMSData>(DEFAULT_PARCERIAS_CMS);

  // 4. PATOTA ASTRAL (servicos_cms/patota)
  const [patotaCMS, setPatotaCMS] = useState<PatotaCMSData>(DEFAULT_PATOTA_CMS);

  // 5. BÚSSOLAS (servicos_cms/bussola)
  const [bussolaCMS, setBussolaCMS] = useState<BussolaCMSData>(DEFAULT_BUSSOLA_CMS);

  // 6. LOJINHA & FRETE (produtos_lojinha + admin_configs/lojinha_shipping)
  const [lojinhaProducts, setLojinhaProducts] = useState<LojinhaProduct[]>(CATALOG_LOJINHA);
  const [editingLojinhaProduct, setEditingLojinhaProduct] = useState<LojinhaProduct | null>(null);
  const [isLojinhaModalOpen, setIsLojinhaModalOpen] = useState(false);
  const [lojinhaCollectionFilter, setLojinhaCollectionFilter] = useState<string>('all');
  const [lojinhaStatusFilter, setLojinhaStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [shippingConfig, setShippingConfig] = useState<LojinhaShippingConfig>({
    shippingType: 'fixo',
    fixedPrice: 25.0,
    pricePerKm: 1.8,
    stateRates: {
      SP: 18.0,
      RJ: 26.0,
      MG: 28.0,
      ES: 29.0,
      PR: 30.0,
      SC: 32.0,
      RS: 34.0,
      BA: 38.0,
      DF: 35.0,
      GO: 36.0,
      OUTROS: 42.0
    },
    freeShippingAbove: 250.0
  });
  const [newStateUf, setNewStateUf] = useState('');
  const [newStateRate, setNewStateRate] = useState('');

  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    getAtendimentosCMS().then(setAtendimentosCMS);
    getPalestrasCMS().then(setPalestrasCMS);
    getParceriasCMS().then(setParceriasCMS);
    getPatotaCMS().then(setPatotaCMS);
    getBussolaCMS().then(setBussolaCMS);
    getLojinhaShippingConfig().then(setShippingConfig);
    getLojinhaProductsList().then(setLojinhaProducts);
  }, []);

  useEffect(() => {
    if (initialSubTab) setActiveTab(initialSubTab);
  }, [initialSubTab]);

  // =========================================================================
  // SALVAMENTO UNIFICADO POR ABA (REFLETE IMEDIATAMENTE NO SITE PUBLICADO)
  // =========================================================================
  const handleSaveActiveTab = async () => {
    setIsSaving(true);
    setNotification(null);
    try {
      if (activeTab === 'serv_atendimentos') {
        const saved = await saveAtendimentosCMS(atendimentosCMS);
        setAtendimentosCMS(saved);
        setNotification({
          type: 'success',
          text: 'Atendimentos salvos no banco de dados! As alterações já estão refletidas em /atendimentos.'
        });
      } else if (activeTab === 'serv_palestras') {
        const saved = await savePalestrasCMS(palestrasCMS);
        setPalestrasCMS(saved);
        setNotification({
          type: 'success',
          text: 'Página de Palestras salva no banco de dados! Eventos, formatos, KPIs e NR-1 atualizados em /palestras.'
        });
      } else if (activeTab === 'serv_parcerias') {
        const saved = await saveParceriasCMS(parceriasCMS);
        setParceriasCMS(saved);
        setNotification({
          type: 'success',
          text: 'Mídia Kit & Parcerias salvos no banco de dados! Métricas e cases atualizados em /parcerias.'
        });
      } else if (activeTab === 'serv_patota') {
        const saved = await savePatotaCMS(patotaCMS);
        setPatotaCMS(saved);
        setNotification({
          type: 'success',
          text: 'Patota Astral salva no banco de dados! Planos, encontros presenciais e depoimentos atualizados em /patota.'
        });
      } else if (activeTab === 'serv_bussola') {
        const saved = await saveBussolaCMS(bussolaCMS);
        setBussolaCMS(saved);
        setNotification({
          type: 'success',
          text: 'Catálogo da Linha Bússola salvo no banco de dados! Alterações refletidas em /bussola.'
        });
      } else if (activeTab === 'serv_lojinha') {
        await saveLojinhaShippingConfig(shippingConfig);
        setNotification({
          type: 'success',
          text: 'Política de frete e coleção produtos_lojinha sincronizadas com sucesso!'
        });
      }
    } catch {
      setNotification({ type: 'error', text: 'Não foi possível salvar agora. Tente novamente.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRestoreDefault = async (tab: ServiceSubTab) => {
    if (!window.confirm('Deseja restaurar esta aba para o conteúdo oficial publicado atualmente no site?')) return;
    setIsSaving(true);
    try {
      if (tab === 'serv_atendimentos') {
        const saved = await saveAtendimentosCMS(DEFAULT_ATENDIMENTOS_CMS);
        setAtendimentosCMS(saved);
      } else if (tab === 'serv_palestras') {
        const saved = await savePalestrasCMS(DEFAULT_PALESTRAS_CMS);
        setPalestrasCMS(saved);
      } else if (tab === 'serv_parcerias') {
        const saved = await saveParceriasCMS(DEFAULT_PARCERIAS_CMS);
        setParceriasCMS(saved);
      } else if (tab === 'serv_patota') {
        const saved = await savePatotaCMS(DEFAULT_PATOTA_CMS);
        setPatotaCMS(saved);
      } else if (tab === 'serv_bussola') {
        const saved = await saveBussolaCMS(DEFAULT_BUSSOLA_CMS);
        setBussolaCMS(saved);
      }
      setNotification({ type: 'success', text: 'Conteúdo oficial restaurado e sincronizado no banco de dados!' });
    } finally {
      setIsSaving(false);
    }
  };

  // =========================================================================
  // HANDLERS LOJINHA (CRUD produtos_lojinha + frete)
  // =========================================================================
  const handleOpenNewLojinhaProduct = (presetCollection = 'COLEÇÃO PIJAMAS', defaultInactive = false) => {
    setEditingLojinhaProduct({
      id: '',
      title: '',
      image: '',
      images: [],
      description: '',
      collectionName: presetCollection,
      collectionDescription: '',
      boxItems: [],
      price: 0,
      priceFormatted: 'R$ 0,00',
      isActive: !defaultInactive,
      status: defaultInactive ? 'inactive' : 'available',
      statusBadge: defaultInactive ? 'Inativo / Parceria Encerrada' : 'Disponível',
      category: 'lojinha',
      ctaType: 'mercadopago'
    });
    setIsLojinhaModalOpen(true);
  };

  const handleSaveLojinhaProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLojinhaProduct) return;
    try {
      const saved = await saveLojinhaProduct(editingLojinhaProduct);
      const list = await getLojinhaProductsList();
      setLojinhaProducts(list);
      setIsLojinhaModalOpen(false);
      setEditingLojinhaProduct(null);
      setNotification({
        type: 'success',
        text: `Produto "${saved.title}" (${saved.isActive ? 'Ativo' : 'Inativo'}) salvo na coleção produtos_lojinha!`
      });
    } catch {
      setNotification({ type: 'error', text: 'Erro ao salvar produto da Lojinha.' });
    }
  };

  const handleToggleLojinhaStatus = async (product: LojinhaProduct) => {
    const nextActive = product.isActive === false;
    const updatedList = await toggleLojinhaProductActive(product.id, nextActive);
    setLojinhaProducts(updatedList);
    setNotification({
      type: 'success',
      text: `Produto "${product.title}" marcado como ${nextActive ? 'ATIVO na Lojinha' : 'INATIVO (arquivado no banco)'}.`
    });
  };

  const handleDeleteLojinhaProduct = async (product: LojinhaProduct) => {
    if (!window.confirm(`Deseja realmente remover "${product.title}" da coleção produtos_lojinha?`)) return;
    await deleteLojinhaProduct(product.id);
    const list = await getLojinhaProductsList();
    setLojinhaProducts(list);
    setNotification({ type: 'success', text: `Produto "${product.title}" removido do banco de dados.` });
  };

  const handleAddStateRate = () => {
    const uf = newStateUf.toUpperCase().trim();
    const rate = parseFloat(newStateRate);
    if (!uf || isNaN(rate)) {
      alert('Informe a sigla do Estado (UF) e o valor em R$ do frete.');
      return;
    }
    setShippingConfig({
      ...shippingConfig,
      stateRates: { ...shippingConfig.stateRates, [uf]: rate }
    });
    setNewStateUf('');
    setNewStateRate('');
  };

  const handleRemoveStateRate = (uf: string) => {
    const copy = { ...shippingConfig.stateRates };
    delete copy[uf];
    setShippingConfig({ ...shippingConfig, stateRates: copy });
  };

  return (
    <div className="space-y-6 animate-fadeIn text-[#22205A]">
      {/* CABEÇALHO GLOBAL + AÇÕES DE SINCRONIZAÇÃO */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-[#E5E0D8] pb-4">
        <div>
          <div className="flex items-center gap-2 text-[#D99426] text-xs font-bold uppercase tracking-widest">
            <Layers className="h-4 w-4" />
            <span>Serviços &bull; Espelho em Tempo Real com o Site Publicado</span>
          </div>
          <h2 className="text-2xl font-heading font-black text-[#22205A] mt-1">
            {activeTab === 'serv_atendimentos' && 'Atendimentos Individuais'}
            {activeTab === 'serv_palestras' && 'Palestras & Eventos Corporativos (NR-1)'}
            {activeTab === 'serv_parcerias' && 'Parcerias & Mídia Kit de Publicidade'}
            {activeTab === 'serv_patota' && 'Patota Astral (Planos, Encontros & Depoimentos)'}
            {activeTab === 'serv_bussola' && 'Linha Bússola (Compra Única)'}
            {activeTab === 'serv_lojinha' && 'Lojinha & Política de Frete'}
          </h2>
          <p className="text-xs sm:text-sm text-[#68638C]">
            Todos os itens abaixo espelham exatamente o que está publicado no site. Ao salvar, o site público é atualizado na hora.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => handleRestoreDefault(activeTab)}
            disabled={isSaving}
            className="py-2.5 px-3.5 rounded-xl border border-[#DCD6CC] bg-white hover:bg-[#FAF8F5] text-[#22205A] font-bold text-xs uppercase flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#D99426]" />
            <span>Restaurar Padrão</span>
          </button>

          <button
            type="button"
            onClick={handleSaveActiveTab}
            disabled={isSaving}
            className="py-2.5 px-5 rounded-xl bg-[#22205A] hover:bg-[#1B1948] text-[#F0B55E] font-extrabold text-xs uppercase tracking-wider flex items-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            <span>{isSaving ? 'Salvando...' : 'Salvar Alterações no Site'}</span>
          </button>
        </div>
      </div>

      {showInternalTabs && (
        <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-2xl border border-[#E5E0D8] shadow-2xs">
          {[
            { id: 'serv_atendimentos' as ServiceSubTab, label: 'Atendimento' },
            { id: 'serv_palestras' as ServiceSubTab, label: 'Palestras' },
            { id: 'serv_parcerias' as ServiceSubTab, label: 'Parcerias' },
            { id: 'serv_patota' as ServiceSubTab, label: 'Patota' },
            { id: 'serv_bussola' as ServiceSubTab, label: 'Bússolas' },
            { id: 'serv_lojinha' as ServiceSubTab, label: 'Lojinha & Frete' }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === t.id
                  ? 'bg-[#22205A] text-[#F0B55E] shadow-xs'
                  : 'text-[#68638C] hover:bg-[#FAF8F5] hover:text-[#22205A]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {notification && (
        <div
          className={`p-4 rounded-xl flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold transition-all ${
            notification.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {notification.type === 'success' ? (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="h-5 w-5 shrink-0 text-red-600" />
            )}
            <span>{notification.text}</span>
          </div>
          <button onClick={() => setNotification(null)} className="text-[#68638C] hover:text-[#22205A] cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* =========================================================================
          ABA 1: ATENDIMENTOS (servicos_cms/atendimentos <-> /atendimentos)
          ========================================================================= */}
      {activeTab === 'serv_atendimentos' && (
        <div className="space-y-6">
          {/* Cabeçalho da Página */}
          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 space-y-3 shadow-xs">
            <h3 className="font-heading text-sm font-black uppercase tracking-wider text-[#22205A]">
              Cabeçalho da Página /atendimentos
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-[#68638C]">Tag Superior</label>
                <input
                  type="text"
                  value={atendimentosCMS.eyebrow}
                  onChange={(e) => setAtendimentosCMS({ ...atendimentosCMS, eyebrow: e.target.value })}
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 text-[#22205A]"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-[#68638C]">Título Principal</label>
                <input
                  type="text"
                  value={atendimentosCMS.title}
                  onChange={(e) => setAtendimentosCMS({ ...atendimentosCMS, title: e.target.value })}
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 text-[#22205A] font-bold"
                />
              </div>
            </div>
            <div className="space-y-1 text-xs">
              <label className="font-bold text-[#68638C]">Subtítulo</label>
              <textarea
                rows={2}
                value={atendimentosCMS.subtitle}
                onChange={(e) => setAtendimentosCMS({ ...atendimentosCMS, subtitle: e.target.value })}
                className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl p-2.5 text-[#554F70]"
              />
            </div>
          </div>

          {/* Lista de Atendimentos */}
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-base font-bold text-[#22205A]">
              Atendimentos Publicados ({atendimentosCMS.items.length})
            </h3>
            <button
              type="button"
              onClick={() => {
                setAtendimentosCMS({
                  ...atendimentosCMS,
                  items: [
                    ...atendimentosCMS.items,
                    {
                      id: `atendimento-${Date.now()}`,
                      title: 'Novo Atendimento',
                      image: 'https://static.wixstatic.com/media/02c8e0_6f75e1ba77e0487b87f65a9c03f759a8~mv2.png',
                      description: 'Descrição completa do atendimento.',
                      features: ['Tópico 1', 'Tópico 2'],
                      price: 350,
                      priceFormatted: 'R$ 350,00',
                      category: 'atendimentos',
                      ctaType: 'mercadopago'
                    }
                  ]
                });
              }}
              className="py-2 px-3.5 rounded-xl bg-[#22205A] text-[#F0B55E] font-bold text-xs uppercase flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Adicionar Atendimento</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {atendimentosCMS.items.map((item, idx) => (
              <div key={item.id} className="bg-white border border-[#E5E0D8] rounded-2xl p-5 space-y-3 shadow-xs text-xs">
                <div className="flex items-center justify-between gap-2 border-b border-[#F0EBE1] pb-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {item.image && (
                      <img src={item.image} alt={item.title} className="w-10 h-10 object-contain shrink-0" />
                    )}
                    <strong className="text-sm font-heading text-[#22205A] truncate">{item.title}</strong>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const next = [...atendimentosCMS.items];
                        next.splice(idx + 1, 0, {
                          ...item,
                          id: `atendimento-${Date.now()}`,
                          title: `${item.title} (Cópia)`
                        });
                        setAtendimentosCMS({ ...atendimentosCMS, items: next });
                      }}
                      title="Duplicar"
                      className="p-1.5 text-[#554F70] hover:text-[#22205A] cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setAtendimentosCMS({
                          ...atendimentosCMS,
                          items: atendimentosCMS.items.filter((x) => x.id !== item.id)
                        })
                      }
                      title="Excluir"
                      className="p-1.5 text-red-500 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-2 space-y-1">
                    <label className="font-bold text-[#68638C]">Título</label>
                    <input
                      type="text"
                      value={item.title}
                      onChange={(e) => {
                        const next = [...atendimentosCMS.items];
                        next[idx] = { ...item, title: e.target.value };
                        setAtendimentosCMS({ ...atendimentosCMS, items: next });
                      }}
                      className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg px-2.5 py-1.5 text-[#22205A] font-bold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-[#68638C]">Valor (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={item.price}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value) || 0;
                        const next = [...atendimentosCMS.items];
                        next[idx] = { ...item, price: val, priceFormatted: formatBRL(val) };
                        setAtendimentosCMS({ ...atendimentosCMS, items: next });
                      }}
                      className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg px-2.5 py-1.5 text-[#D99426] font-bold"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#68638C]">URL da Imagem 3D</label>
                  <input
                    type="url"
                    value={item.image}
                    onChange={(e) => {
                      const next = [...atendimentosCMS.items];
                      next[idx] = { ...item, image: e.target.value };
                      setAtendimentosCMS({ ...atendimentosCMS, items: next });
                    }}
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg px-2.5 py-1.5 font-mono text-[11px]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#68638C]">Descrição</label>
                  <textarea
                    rows={3}
                    value={item.description}
                    onChange={(e) => {
                      const next = [...atendimentosCMS.items];
                      next[idx] = { ...item, description: e.target.value };
                      setAtendimentosCMS({ ...atendimentosCMS, items: next });
                    }}
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg p-2 text-[#554F70]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#68638C]">Destaques / Benefícios (1 por linha)</label>
                  <textarea
                    rows={3}
                    value={(item.features || []).join('\n')}
                    onChange={(e) => {
                      const next = [...atendimentosCMS.items];
                      next[idx] = {
                        ...item,
                        features: e.target.value
                          .split('\n')
                          .map((l) => l.trim())
                          .filter(Boolean)
                      };
                      setAtendimentosCMS({ ...atendimentosCMS, items: next });
                    }}
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg p-2 text-[#554F70]"
                  />
                </div>

                {item.options && item.options.length > 0 && (
                  <div className="space-y-1">
                    <label className="font-bold text-[#68638C]">Opções de Escolha (1 por linha)</label>
                    <textarea
                      rows={2}
                      value={item.options.join('\n')}
                      onChange={(e) => {
                        const next = [...atendimentosCMS.items];
                        next[idx] = {
                          ...item,
                          options: e.target.value
                            .split('\n')
                            .map((l) => l.trim())
                            .filter(Boolean)
                        };
                        setAtendimentosCMS({ ...atendimentosCMS, items: next });
                      }}
                      className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg p-2 text-[#554F70]"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =========================================================================
          ABA 2: PALESTRAS (servicos_cms/palestras <-> /palestras)
          ========================================================================= */}
      {activeTab === 'serv_palestras' && (
        <div className="space-y-6 text-xs">
          {/* 2.1 Banner Hero NR-1 & Bio */}
          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 space-y-4 shadow-xs">
            <h3 className="font-heading text-sm font-black uppercase tracking-wider text-[#22205A] flex items-center gap-2">
              <Presentation className="h-4 w-4 text-[#D99426]" />
              <span>1. Banner Principal (NR-1), Texto NR-1 &amp; Bio da Bianca</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-[#68638C]">Badge do Hero</label>
                <input
                  type="text"
                  value={palestrasCMS.heroBadge}
                  onChange={(e) => setPalestrasCMS({ ...palestrasCMS, heroBadge: e.target.value })}
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-[#68638C]">Trecho Dourado do Título</label>
                <input
                  type="text"
                  value={palestrasCMS.heroTitleHighlight}
                  onChange={(e) => setPalestrasCMS({ ...palestrasCMS, heroTitleHighlight: e.target.value })}
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 font-bold text-[#D99426]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-[#68638C]">Subtítulo do Banner Principal</label>
              <textarea
                rows={2}
                value={palestrasCMS.heroSubtitle}
                onChange={(e) => setPalestrasCMS({ ...palestrasCMS, heroSubtitle: e.target.value })}
                className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl p-2.5 text-[#554F70]"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[#F0EBE1]">
              <div className="space-y-1">
                <label className="font-bold text-[#68638C]">Título do Bloco NR-1</label>
                <input
                  type="text"
                  value={palestrasCMS.nr1Title}
                  onChange={(e) => setPalestrasCMS({ ...palestrasCMS, nr1Title: e.target.value })}
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 font-bold"
                />
                <label className="font-bold text-[#68638C] block pt-1">Descrição NR-1</label>
                <textarea
                  rows={3}
                  value={palestrasCMS.nr1Description}
                  onChange={(e) => setPalestrasCMS({ ...palestrasCMS, nr1Description: e.target.value })}
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl p-2.5 text-[#554F70]"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-[#68638C]">Frase Assinatura da Bianca</label>
                <input
                  type="text"
                  value={palestrasCMS.bioQuote}
                  onChange={(e) => setPalestrasCMS({ ...palestrasCMS, bioQuote: e.target.value })}
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 italic"
                />
                <label className="font-bold text-[#68638C] block pt-1">Credenciais da Bianca (1 por linha)</label>
                <textarea
                  rows={3}
                  value={palestrasCMS.bioCredentials.join('\n')}
                  onChange={(e) =>
                    setPalestrasCMS({
                      ...palestrasCMS,
                      bioCredentials: e.target.value.split('\n').map((l) => l.trim()).filter(Boolean)
                    })
                  }
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl p-2.5 text-[#554F70]"
                />
              </div>
            </div>
          </div>

          {/* 2.2 Principais Palestras e Eventos Realizados (Fotos + Nome) */}
          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0EBE1] pb-3">
              <div>
                <h3 className="font-heading text-sm font-black uppercase tracking-wider text-[#22205A]">
                  2. Principais Palestras &amp; Eventos Realizados ({palestrasCMS.events.length})
                </h3>
                <p className="text-[11px] text-[#68638C]">
                  Espelhado exatamente com a galeria de eventos publicada em /palestras.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setPalestrasCMS({
                    ...palestrasCMS,
                    events: [
                      ...palestrasCMS.events,
                      {
                        id: `evento-${Date.now()}`,
                        category: 'PALESTRA CORPORATIVA',
                        title: 'Novo Evento / Empresa',
                        iconType: 'corporate',
                        photos: []
                      }
                    ]
                  })
                }
                className="py-2 px-3.5 rounded-xl bg-[#22205A] text-[#F0B55E] font-bold uppercase flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Adicionar Evento</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {palestrasCMS.events.map((ev, idx) => (
                <div key={ev.id} className="rounded-2xl border border-[#E5E0D8] bg-[#FAF8F5] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase text-[#D99426]">
                      Evento #{idx + 1} • {ev.photos.length} fotos
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setPalestrasCMS({
                          ...palestrasCMS,
                          events: palestrasCMS.events.filter((x) => x.id !== ev.id)
                        })
                      }
                      className="p-1 text-red-500 hover:text-red-700 cursor-pointer"
                      title="Remover evento"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="font-bold text-[#68638C]">Nome do Evento / Empresa</label>
                      <input
                        type="text"
                        value={ev.title}
                        onChange={(e) => {
                          const next = [...palestrasCMS.events];
                          next[idx] = { ...ev, title: e.target.value };
                          setPalestrasCMS({ ...palestrasCMS, events: next });
                        }}
                        className="w-full bg-white border border-[#DCD6CC] rounded-lg px-2.5 py-1.5 font-bold"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold text-[#68638C]">Categoria / Selo</label>
                      <input
                        type="text"
                        value={ev.category}
                        onChange={(e) => {
                          const next = [...palestrasCMS.events];
                          next[idx] = { ...ev, category: e.target.value };
                          setPalestrasCMS({ ...palestrasCMS, events: next });
                        }}
                        className="w-full bg-white border border-[#DCD6CC] rounded-lg px-2.5 py-1.5"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-[#68638C]">Ícone do Card</label>
                    <select
                      value={ev.iconType}
                      onChange={(e) => {
                        const next = [...palestrasCMS.events];
                        next[idx] = { ...ev, iconType: e.target.value as any };
                        setPalestrasCMS({ ...palestrasCMS, events: next });
                      }}
                      className="w-full bg-white border border-[#DCD6CC] rounded-lg px-2.5 py-1.5"
                    >
                      <option value="public">Setor Público / Institucional (Prédio)</option>
                      <option value="corporate">Corporativo / Empresa (Maleta)</option>
                      <option value="experience">Vivência / Sob Medida (Brilho)</option>
                    </select>
                  </div>

                  {/* Miniaturas das Fotos */}
                  {ev.photos.length > 0 && (
                    <div className="flex gap-1.5 overflow-x-auto pb-1">
                      {ev.photos.map((url, pIdx) => (
                        <img
                          key={pIdx}
                          src={url}
                          alt={`${ev.title} ${pIdx + 1}`}
                          className="w-14 h-11 rounded-lg object-cover border border-[#DCD6CC] shrink-0"
                        />
                      ))}
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="font-bold text-[#68638C]">URLs das Fotos (1 link por linha)</label>
                    <textarea
                      rows={4}
                      value={ev.photos.join('\n')}
                      onChange={(e) => {
                        const next = [...palestrasCMS.events];
                        next[idx] = {
                          ...ev,
                          photos: e.target.value.split('\n').map((l) => l.trim()).filter(Boolean)
                        };
                        setPalestrasCMS({ ...palestrasCMS, events: next });
                      }}
                      className="w-full bg-white border border-[#DCD6CC] rounded-lg p-2 font-mono text-[10.5px]"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 2.3 Os 3 Formatos Pré-Moldados */}
          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0EBE1] pb-3">
              <div>
                <h3 className="font-heading text-sm font-black uppercase tracking-wider text-[#22205A]">
                  3. Palestras &amp; Workshops Pré-Moldados ({palestrasCMS.readyFormats.length})
                </h3>
                <p className="text-[11px] text-[#68638C]">
                  Os 3 formatos prontos exibidos na seção de catálogo de /palestras.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setPalestrasCMS({
                    ...palestrasCMS,
                    readyFormats: [
                      ...palestrasCMS.readyFormats,
                      {
                        id: `formato-${Date.now()}`,
                        badge: 'PALESTRA CORPORATIVA',
                        title: 'Novo Formato de Palestra',
                        iconUrl: 'https://static.wixstatic.com/media/02c8e0_b033d99920454a7e90dd46c0059ac290~mv2.png',
                        duration: 'Até 02 Horas',
                        summary: 'Resumo objetivo do formato.',
                        highlights: ['Tópico 1', 'Tópico 2'],
                        formTheme: 'Novo Formato de Palestra'
                      }
                    ]
                  })
                }
                className="py-2 px-3.5 rounded-xl bg-[#22205A] text-[#F0B55E] font-bold uppercase flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Adicionar Formato</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {palestrasCMS.readyFormats.map((fmt, idx) => (
                <div key={fmt.id} className="rounded-2xl border border-[#E5E0D8] bg-[#FAF8F5] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {fmt.iconUrl && <img src={fmt.iconUrl} alt={fmt.title} className="w-8 h-8 object-contain" />}
                      <span className="text-[10px] font-bold uppercase text-[#D99426]">{fmt.duration}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setPalestrasCMS({
                          ...palestrasCMS,
                          readyFormats: palestrasCMS.readyFormats.filter((x) => x.id !== fmt.id)
                        })
                      }
                      className="p-1 text-red-500 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-[#68638C]">Título</label>
                    <input
                      type="text"
                      value={fmt.title}
                      onChange={(e) => {
                        const next = [...palestrasCMS.readyFormats];
                        next[idx] = { ...fmt, title: e.target.value, formTheme: e.target.value };
                        setPalestrasCMS({ ...palestrasCMS, readyFormats: next });
                      }}
                      className="w-full bg-white border border-[#DCD6CC] rounded-lg px-2.5 py-1.5 font-bold"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="font-bold text-[#68638C]">Selo</label>
                      <input
                        type="text"
                        value={fmt.badge}
                        onChange={(e) => {
                          const next = [...palestrasCMS.readyFormats];
                          next[idx] = { ...fmt, badge: e.target.value };
                          setPalestrasCMS({ ...palestrasCMS, readyFormats: next });
                        }}
                        className="w-full bg-white border border-[#DCD6CC] rounded-lg px-2 py-1"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold text-[#68638C]">Duração</label>
                      <input
                        type="text"
                        value={fmt.duration}
                        onChange={(e) => {
                          const next = [...palestrasCMS.readyFormats];
                          next[idx] = { ...fmt, duration: e.target.value };
                          setPalestrasCMS({ ...palestrasCMS, readyFormats: next });
                        }}
                        className="w-full bg-white border border-[#DCD6CC] rounded-lg px-2 py-1"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-[#68638C]">Resumo</label>
                    <textarea
                      rows={3}
                      value={fmt.summary}
                      onChange={(e) => {
                        const next = [...palestrasCMS.readyFormats];
                        next[idx] = { ...fmt, summary: e.target.value };
                        setPalestrasCMS({ ...palestrasCMS, readyFormats: next });
                      }}
                      className="w-full bg-white border border-[#DCD6CC] rounded-lg p-2 text-[#554F70]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-[#68638C]">Pontos Abordados (1 por linha)</label>
                    <textarea
                      rows={4}
                      value={fmt.highlights.join('\n')}
                      onChange={(e) => {
                        const next = [...palestrasCMS.readyFormats];
                        next[idx] = {
                          ...fmt,
                          highlights: e.target.value.split('\n').map((l) => l.trim()).filter(Boolean)
                        };
                        setPalestrasCMS({ ...palestrasCMS, readyFormats: next });
                      }}
                      className="w-full bg-white border border-[#DCD6CC] rounded-lg p-2 text-[#554F70]"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 2.4 Temas Complementares & KPIs */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 space-y-3 shadow-xs">
              <h3 className="font-heading text-sm font-black uppercase tracking-wider text-[#22205A]">
                4. Temas Complementares Sob Medida ({palestrasCMS.additionalThemes.length})
              </h3>
              <div className="space-y-2.5">
                {palestrasCMS.additionalThemes.map((topic, idx) => (
                  <div key={idx} className="rounded-xl bg-[#FAF8F5] border border-[#E5E0D8] p-3 space-y-1.5">
                    <input
                      type="text"
                      value={topic.title}
                      onChange={(e) => {
                        const next = [...palestrasCMS.additionalThemes];
                        next[idx] = { ...topic, title: e.target.value };
                        setPalestrasCMS({ ...palestrasCMS, additionalThemes: next });
                      }}
                      className="w-full bg-white border border-[#DCD6CC] rounded-lg px-2.5 py-1 font-bold"
                    />
                    <input
                      type="text"
                      value={topic.desc}
                      onChange={(e) => {
                        const next = [...palestrasCMS.additionalThemes];
                        next[idx] = { ...topic, desc: e.target.value };
                        setPalestrasCMS({ ...palestrasCMS, additionalThemes: next });
                      }}
                      className="w-full bg-white border border-[#DCD6CC] rounded-lg px-2.5 py-1 text-[#554F70]"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 space-y-3 shadow-xs">
              <h3 className="font-heading text-sm font-black uppercase tracking-wider text-[#22205A]">
                5. Indicadores / KPIs Comprovados ({palestrasCMS.kpis.length})
              </h3>
              <div className="space-y-2.5">
                {palestrasCMS.kpis.map((kpi, idx) => (
                  <div key={idx} className="rounded-xl bg-[#FAF8F5] border border-[#E5E0D8] p-3 space-y-1.5">
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={kpi.stat}
                        onChange={(e) => {
                          const next = [...palestrasCMS.kpis];
                          next[idx] = { ...kpi, stat: e.target.value };
                          setPalestrasCMS({ ...palestrasCMS, kpis: next });
                        }}
                        className="bg-white border border-[#DCD6CC] rounded-lg px-2 py-1 font-black text-[#D99426]"
                      />
                      <input
                        type="text"
                        value={kpi.label}
                        onChange={(e) => {
                          const next = [...palestrasCMS.kpis];
                          next[idx] = { ...kpi, label: e.target.value };
                          setPalestrasCMS({ ...palestrasCMS, kpis: next });
                        }}
                        className="bg-white border border-[#DCD6CC] rounded-lg px-2 py-1 font-bold"
                      />
                      <input
                        type="text"
                        value={kpi.source}
                        onChange={(e) => {
                          const next = [...palestrasCMS.kpis];
                          next[idx] = { ...kpi, source: e.target.value };
                          setPalestrasCMS({ ...palestrasCMS, kpis: next });
                        }}
                        className="bg-white border border-[#DCD6CC] rounded-lg px-2 py-1 text-[#68638C]"
                      />
                    </div>
                    <input
                      type="text"
                      value={kpi.desc}
                      onChange={(e) => {
                        const next = [...palestrasCMS.kpis];
                        next[idx] = { ...kpi, desc: e.target.value };
                        setPalestrasCMS({ ...palestrasCMS, kpis: next });
                      }}
                      className="w-full bg-white border border-[#DCD6CC] rounded-lg px-2.5 py-1 text-[#554F70]"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          ABA 3: PARCERIAS & MÍDIA KIT (servicos_cms/parcerias <-> /parcerias)
          ========================================================================= */}
      {activeTab === 'serv_parcerias' && (
        <div className="space-y-6 text-xs">
          {/* 3.1 Mídia Kit & Métricas do Instagram */}
          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 space-y-4 shadow-xs">
            <h3 className="font-heading text-sm font-black uppercase tracking-wider text-[#22205A] flex items-center gap-2">
              <Instagram className="h-4 w-4 text-[#D99426]" />
              <span>1. Mídia Kit &amp; Métricas do Instagram ({parceriasCMS.instagramHandle})</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-[#68638C]">Título Destaque (Dourado)</label>
                <input
                  type="text"
                  value={parceriasCMS.heroTitleHighlight}
                  onChange={(e) => setParceriasCMS({ ...parceriasCMS, heroTitleHighlight: e.target.value })}
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 font-bold text-[#D99426]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="font-bold text-[#68638C]">@ Instagram</label>
                  <input
                    type="text"
                    value={parceriasCMS.instagramHandle}
                    onChange={(e) => setParceriasCMS({ ...parceriasCMS, instagramHandle: e.target.value })}
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#68638C]">Nota Social Blade</label>
                  <input
                    type="text"
                    value={parceriasCMS.instagramGrade}
                    onChange={(e) => setParceriasCMS({ ...parceriasCMS, instagramGrade: e.target.value })}
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 font-black"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-[#68638C]">Texto de Posicionamento de Nicho</label>
              <textarea
                rows={2}
                value={parceriasCMS.heroSubtitle}
                onChange={(e) => setParceriasCMS({ ...parceriasCMS, heroSubtitle: e.target.value })}
                className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl p-2.5 text-[#554F70]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-[#F0EBE1]">
              <div className="rounded-xl bg-[#FAF8F5] border border-[#E5E0D8] p-3 space-y-1.5">
                <label className="text-[10px] font-bold uppercase text-[#68638C]">Seguidores</label>
                <input
                  type="text"
                  value={parceriasCMS.followersCount}
                  onChange={(e) => setParceriasCMS({ ...parceriasCMS, followersCount: e.target.value })}
                  className="w-full bg-white border border-[#DCD6CC] rounded-lg px-2 py-1 font-black text-sm"
                />
                <input
                  type="text"
                  value={parceriasCMS.followersNote}
                  onChange={(e) => setParceriasCMS({ ...parceriasCMS, followersNote: e.target.value })}
                  className="w-full bg-white border border-[#DCD6CC] rounded-lg px-2 py-1 text-[11px]"
                />
              </div>

              <div className="rounded-xl bg-[#FAF8F5] border border-[#E5E0D8] p-3 space-y-1.5">
                <label className="text-[10px] font-bold uppercase text-[#68638C]">Engajamento</label>
                <input
                  type="text"
                  value={parceriasCMS.engagementRate}
                  onChange={(e) => setParceriasCMS({ ...parceriasCMS, engagementRate: e.target.value })}
                  className="w-full bg-white border border-[#DCD6CC] rounded-lg px-2 py-1 font-black text-sm"
                />
                <input
                  type="text"
                  value={parceriasCMS.engagementNote}
                  onChange={(e) => setParceriasCMS({ ...parceriasCMS, engagementNote: e.target.value })}
                  className="w-full bg-white border border-[#DCD6CC] rounded-lg px-2 py-1 text-[11px]"
                />
              </div>

              <div className="rounded-xl bg-[#FAF8F5] border border-[#E5E0D8] p-3 space-y-1.5">
                <label className="text-[10px] font-bold uppercase text-[#68638C]">Publicações</label>
                <input
                  type="text"
                  value={parceriasCMS.postsCount}
                  onChange={(e) => setParceriasCMS({ ...parceriasCMS, postsCount: e.target.value })}
                  className="w-full bg-white border border-[#DCD6CC] rounded-lg px-2 py-1 font-black text-sm"
                />
                <input
                  type="text"
                  value={parceriasCMS.postsNote}
                  onChange={(e) => setParceriasCMS({ ...parceriasCMS, postsNote: e.target.value })}
                  className="w-full bg-white border border-[#DCD6CC] rounded-lg px-2 py-1 text-[11px]"
                />
              </div>

              <div className="rounded-xl bg-[#FEF7E8] border border-[#F0B55E]/60 p-3 space-y-1.5">
                <label className="text-[10px] font-bold uppercase text-[#B87314]">Conversão Destaque</label>
                <input
                  type="text"
                  value={parceriasCMS.conversionHeadline}
                  onChange={(e) => setParceriasCMS({ ...parceriasCMS, conversionHeadline: e.target.value })}
                  className="w-full bg-white border border-[#DCD6CC] rounded-lg px-2 py-1 font-black text-sm text-[#B87314]"
                />
                <input
                  type="text"
                  value={parceriasCMS.conversionNote}
                  onChange={(e) => setParceriasCMS({ ...parceriasCMS, conversionNote: e.target.value })}
                  className="w-full bg-white border border-[#DCD6CC] rounded-lg px-2 py-1 text-[11px]"
                />
              </div>
            </div>
          </div>

          {/* 3.2 Cases de Publicidade com Métricas */}
          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0EBE1] pb-3">
              <div>
                <h3 className="font-heading text-sm font-black uppercase tracking-wider text-[#22205A]">
                  2. Cases de Publicidade &amp; Conversão ({parceriasCMS.publiCases.length})
                </h3>
                <p className="text-[11px] text-[#68638C]">
                  Nappô, Miss Pijamas, Dani Klose Boutiques, Alkymia Lab e novas publis que você adicionar.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setParceriasCMS({
                    ...parceriasCMS,
                    publiCases: [
                      ...parceriasCMS.publiCases,
                      {
                        id: `publi-${Date.now()}`,
                        tag: 'PUBLICIDADE • INSTAGRAM',
                        brand: 'Nova Marca Parceira',
                        handle: '@marca',
                        period: '2026',
                        format: 'Reels',
                        followersAtTime: parceriasCMS.followersCount,
                        description: 'Descrição editorial da campanha.',
                        resultBadge: 'Conversão comprovada',
                        executiveNote: 'Resumo executivo dos resultados.',
                        metrics: [
                          { label: 'Visualizações', value: '0' },
                          { label: 'Alcance', value: '0' },
                          { label: 'Engajamento', value: '0' },
                          { label: 'Conversão', value: '0' }
                        ],
                        photos: [],
                        formType: 'Publicidade'
                      }
                    ]
                  })
                }
                className="py-2 px-3.5 rounded-xl bg-[#22205A] text-[#F0B55E] font-bold uppercase flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Adicionar Publi</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {parceriasCMS.publiCases.map((publi, idx) => (
                <div key={publi.id} className="rounded-2xl border border-[#E5E0D8] bg-[#FAF8F5] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm font-heading text-[#22205A]">{publi.brand}</strong>
                    <button
                      type="button"
                      onClick={() =>
                        setParceriasCMS({
                          ...parceriasCMS,
                          publiCases: parceriasCMS.publiCases.filter((x) => x.id !== publi.id)
                        })
                      }
                      className="p-1 text-red-500 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={publi.brand}
                      onChange={(e) => {
                        const next = [...parceriasCMS.publiCases];
                        next[idx] = { ...publi, brand: e.target.value };
                        setParceriasCMS({ ...parceriasCMS, publiCases: next });
                      }}
                      placeholder="Nome da marca"
                      className="bg-white border border-[#DCD6CC] rounded-lg px-2.5 py-1.5 font-bold"
                    />
                    <input
                      type="text"
                      value={publi.handle}
                      onChange={(e) => {
                        const next = [...parceriasCMS.publiCases];
                        next[idx] = { ...publi, handle: e.target.value };
                        setParceriasCMS({ ...parceriasCMS, publiCases: next });
                      }}
                      placeholder="@arroba"
                      className="bg-white border border-[#DCD6CC] rounded-lg px-2.5 py-1.5"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={publi.format}
                      onChange={(e) => {
                        const next = [...parceriasCMS.publiCases];
                        next[idx] = { ...publi, format: e.target.value };
                        setParceriasCMS({ ...parceriasCMS, publiCases: next });
                      }}
                      placeholder="Formato"
                      className="bg-white border border-[#DCD6CC] rounded-lg px-2 py-1"
                    />
                    <input
                      type="text"
                      value={publi.period}
                      onChange={(e) => {
                        const next = [...parceriasCMS.publiCases];
                        next[idx] = { ...publi, period: e.target.value };
                        setParceriasCMS({ ...parceriasCMS, publiCases: next });
                      }}
                      placeholder="Período"
                      className="bg-white border border-[#DCD6CC] rounded-lg px-2 py-1"
                    />
                    <input
                      type="text"
                      value={publi.followersAtTime}
                      onChange={(e) => {
                        const next = [...parceriasCMS.publiCases];
                        next[idx] = { ...publi, followersAtTime: e.target.value };
                        setParceriasCMS({ ...parceriasCMS, publiCases: next });
                      }}
                      placeholder="Base na época"
                      className="bg-white border border-[#DCD6CC] rounded-lg px-2 py-1"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-[#B87314]">Selo de Resultado Comercial</label>
                    <input
                      type="text"
                      value={publi.resultBadge}
                      onChange={(e) => {
                        const next = [...parceriasCMS.publiCases];
                        next[idx] = { ...publi, resultBadge: e.target.value };
                        setParceriasCMS({ ...parceriasCMS, publiCases: next });
                      }}
                      className="w-full bg-white border border-[#F0B55E] rounded-lg px-2.5 py-1.5 font-bold"
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {publi.metrics.map((m, mIdx) => (
                      <div key={mIdx} className="bg-white border border-[#DCD6CC] rounded-lg p-1.5 space-y-1">
                        <input
                          type="text"
                          value={m.label}
                          onChange={(e) => {
                            const nextCases = [...parceriasCMS.publiCases];
                            const nextMetrics = [...publi.metrics];
                            nextMetrics[mIdx] = { ...m, label: e.target.value };
                            nextCases[idx] = { ...publi, metrics: nextMetrics };
                            setParceriasCMS({ ...parceriasCMS, publiCases: nextCases });
                          }}
                          className="w-full text-[9.5px] font-bold uppercase text-[#68638C] bg-transparent focus:outline-none"
                        />
                        <input
                          type="text"
                          value={m.value}
                          onChange={(e) => {
                            const nextCases = [...parceriasCMS.publiCases];
                            const nextMetrics = [...publi.metrics];
                            nextMetrics[mIdx] = { ...m, value: e.target.value };
                            nextCases[idx] = { ...publi, metrics: nextMetrics };
                            setParceriasCMS({ ...parceriasCMS, publiCases: nextCases });
                          }}
                          className="w-full text-xs font-black text-[#22205A] bg-transparent focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-[#68638C]">Descrição da Campanha</label>
                    <textarea
                      rows={3}
                      value={publi.description}
                      onChange={(e) => {
                        const next = [...parceriasCMS.publiCases];
                        next[idx] = { ...publi, description: e.target.value };
                        setParceriasCMS({ ...parceriasCMS, publiCases: next });
                      }}
                      className="w-full bg-white border border-[#DCD6CC] rounded-lg p-2 text-[#554F70]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-[#68638C]">Leitura Executiva</label>
                    <textarea
                      rows={2}
                      value={publi.executiveNote}
                      onChange={(e) => {
                        const next = [...parceriasCMS.publiCases];
                        next[idx] = { ...publi, executiveNote: e.target.value };
                        setParceriasCMS({ ...parceriasCMS, publiCases: next });
                      }}
                      className="w-full bg-white border border-[#DCD6CC] rounded-lg p-2 text-[#554F70]"
                    />
                  </div>

                  {publi.photos.length > 0 && (
                    <div className="flex gap-1.5 overflow-x-auto pb-1">
                      {publi.photos.map((url, pIdx) => (
                        <img
                          key={pIdx}
                          src={url}
                          alt={`${publi.brand} ${pIdx + 1}`}
                          className="w-12 h-10 rounded-lg object-cover border border-[#DCD6CC] shrink-0"
                        />
                      ))}
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="font-bold text-[#68638C]">URLs das Fotos (1 por linha)</label>
                    <textarea
                      rows={3}
                      value={publi.photos.join('\n')}
                      onChange={(e) => {
                        const next = [...parceriasCMS.publiCases];
                        next[idx] = {
                          ...publi,
                          photos: e.target.value.split('\n').map((l) => l.trim()).filter(Boolean)
                        };
                        setParceriasCMS({ ...parceriasCMS, publiCases: next });
                      }}
                      className="w-full bg-white border border-[#DCD6CC] rounded-lg p-2 font-mono text-[10px]"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 3.3 Parcerias de Experiência & Ativações */}
          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0EBE1] pb-3">
              <div>
                <h3 className="font-heading text-sm font-black uppercase tracking-wider text-[#22205A]">
                  3. Parcerias de Experiência, Turismo &amp; Ativações ({parceriasCMS.experienceCases.length})
                </h3>
                <p className="text-[11px] text-[#68638C]">
                  Pousada Boutique Mercedes, Personal Pilates e novas experiências presenciais.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setParceriasCMS({
                    ...parceriasCMS,
                    experienceCases: [
                      ...parceriasCMS.experienceCases,
                      {
                        id: `exp-${Date.now()}`,
                        tag: 'EXPERIÊNCIA & PARCERIA',
                        brand: 'Novo Parceiro de Experiência',
                        subtitle: 'Descrição curta da entrega',
                        description: 'Conteúdo sobre a experiência.',
                        highlights: ['Destaque 1', 'Destaque 2'],
                        photos: [],
                        formType: 'Divulgação'
                      }
                    ]
                  })
                }
                className="py-2 px-3.5 rounded-xl bg-[#22205A] text-[#F0B55E] font-bold uppercase flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Adicionar Experiência</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {parceriasCMS.experienceCases.map((exp, idx) => (
                <div key={exp.id} className="rounded-2xl border border-[#E5E0D8] bg-[#FAF8F5] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm font-heading text-[#22205A]">{exp.brand}</strong>
                    <button
                      type="button"
                      onClick={() =>
                        setParceriasCMS({
                          ...parceriasCMS,
                          experienceCases: parceriasCMS.experienceCases.filter((x) => x.id !== exp.id)
                        })
                      }
                      className="p-1 text-red-500 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={exp.brand}
                      onChange={(e) => {
                        const next = [...parceriasCMS.experienceCases];
                        next[idx] = { ...exp, brand: e.target.value };
                        setParceriasCMS({ ...parceriasCMS, experienceCases: next });
                      }}
                      className="bg-white border border-[#DCD6CC] rounded-lg px-2.5 py-1.5 font-bold"
                    />
                    <input
                      type="text"
                      value={exp.tag}
                      onChange={(e) => {
                        const next = [...parceriasCMS.experienceCases];
                        next[idx] = { ...exp, tag: e.target.value };
                        setParceriasCMS({ ...parceriasCMS, experienceCases: next });
                      }}
                      className="bg-white border border-[#DCD6CC] rounded-lg px-2.5 py-1.5"
                    />
                  </div>

                  <input
                    type="text"
                    value={exp.subtitle}
                    onChange={(e) => {
                      const next = [...parceriasCMS.experienceCases];
                      next[idx] = { ...exp, subtitle: e.target.value };
                      setParceriasCMS({ ...parceriasCMS, experienceCases: next });
                    }}
                    className="w-full bg-white border border-[#DCD6CC] rounded-lg px-2.5 py-1.5"
                  />

                  <textarea
                    rows={3}
                    value={exp.description}
                    onChange={(e) => {
                      const next = [...parceriasCMS.experienceCases];
                      next[idx] = { ...exp, description: e.target.value };
                      setParceriasCMS({ ...parceriasCMS, experienceCases: next });
                    }}
                    className="w-full bg-white border border-[#DCD6CC] rounded-lg p-2 text-[#554F70]"
                  />

                  <div className="space-y-1">
                    <label className="font-bold text-[#68638C]">Destaques (1 por linha)</label>
                    <textarea
                      rows={3}
                      value={exp.highlights.join('\n')}
                      onChange={(e) => {
                        const next = [...parceriasCMS.experienceCases];
                        next[idx] = {
                          ...exp,
                          highlights: e.target.value.split('\n').map((l) => l.trim()).filter(Boolean)
                        };
                        setParceriasCMS({ ...parceriasCMS, experienceCases: next });
                      }}
                      className="w-full bg-white border border-[#DCD6CC] rounded-lg p-2 text-[#554F70]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-[#68638C]">URLs das Fotos (1 por linha)</label>
                    <textarea
                      rows={3}
                      value={exp.photos.join('\n')}
                      onChange={(e) => {
                        const next = [...parceriasCMS.experienceCases];
                        next[idx] = {
                          ...exp,
                          photos: e.target.value.split('\n').map((l) => l.trim()).filter(Boolean)
                        };
                        setParceriasCMS({ ...parceriasCMS, experienceCases: next });
                      }}
                      className="w-full bg-white border border-[#DCD6CC] rounded-lg p-2 font-mono text-[10px]"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          ABA 4: PATOTA ASTRAL (servicos_cms/patota <-> /patota)
          ========================================================================= */}
      {activeTab === 'serv_patota' && (
        <div className="space-y-6 text-xs">
          {/* 4.1 Planos de Assinatura (Trimestral, Semestral, Anual) */}
          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 space-y-4 shadow-xs">
            <h3 className="font-heading text-sm font-black uppercase tracking-wider text-[#22205A] flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#D99426]" />
              <span>1. Planos Oficiais da Patota Astral (Anual, Semestral e Trimestral)</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {patotaCMS.plans.map((plan, idx) => (
                <div key={plan.id} className="rounded-2xl border border-[#E5E0D8] bg-[#FAF8F5] p-4 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-[#EAE5DC] pb-2">
                    <strong className="text-sm text-[#22205A]">{plan.name}</strong>
                    <span className="font-mono font-bold text-[#D99426]">{plan.priceFormatted}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="font-bold text-[#68638C]">Valor (R$)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={plan.price}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value) || 0;
                          const next = [...patotaCMS.plans];
                          next[idx] = { ...plan, price: val, priceFormatted: formatBRL(val) };
                          setPatotaCMS({ ...patotaCMS, plans: next });
                        }}
                        className="w-full bg-white border border-[#DCD6CC] rounded-lg px-2 py-1 font-bold"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold text-[#68638C]">Selo / Destaque</label>
                      <input
                        type="text"
                        value={plan.badge}
                        onChange={(e) => {
                          const next = [...patotaCMS.plans];
                          next[idx] = { ...plan, badge: e.target.value };
                          setPatotaCMS({ ...patotaCMS, plans: next });
                        }}
                        className="w-full bg-white border border-[#DCD6CC] rounded-lg px-2 py-1"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-[#68638C]">Texto de Periodicidade</label>
                    <input
                      type="text"
                      value={plan.periodText}
                      onChange={(e) => {
                        const next = [...patotaCMS.plans];
                        next[idx] = { ...plan, periodText: e.target.value };
                        setPatotaCMS({ ...patotaCMS, plans: next });
                      }}
                      className="w-full bg-white border border-[#DCD6CC] rounded-lg px-2.5 py-1"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-[#B87314]">Presente / Bônus Exclusivo (opcional)</label>
                    <input
                      type="text"
                      placeholder="Ex: Você ganha a Bússola Pessoal de presente..."
                      value={plan.bonusGift || ''}
                      onChange={(e) => {
                        const next = [...patotaCMS.plans];
                        next[idx] = { ...plan, bonusGift: e.target.value };
                        setPatotaCMS({ ...patotaCMS, plans: next });
                      }}
                      className="w-full bg-white border border-[#F0B55E]/70 rounded-lg px-2.5 py-1"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 4.2 Textos Principais & Encontros Presenciais */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 space-y-3 shadow-xs">
              <h3 className="font-heading text-sm font-black uppercase tracking-wider text-[#22205A]">
                2. Apresentação &amp; Banner Principal
              </h3>
              <div className="space-y-1">
                <label className="font-bold text-[#68638C]">Título Hero</label>
                <input
                  type="text"
                  value={patotaCMS.heroTitle}
                  onChange={(e) => setPatotaCMS({ ...patotaCMS, heroTitle: e.target.value })}
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg px-2.5 py-1.5 font-bold"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-[#68638C]">Frase de Impacto</label>
                <textarea
                  rows={2}
                  value={patotaCMS.heroQuote}
                  onChange={(e) => setPatotaCMS({ ...patotaCMS, heroQuote: e.target.value })}
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg p-2"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-[#68638C]">O que é a Patota (parágrafos separados por linha em branco)</label>
                <textarea
                  rows={5}
                  value={patotaCMS.aboutParagraphs.join('\n\n')}
                  onChange={(e) =>
                    setPatotaCMS({
                      ...patotaCMS,
                      aboutParagraphs: e.target.value.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
                    })
                  }
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg p-2 text-[#554F70]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="font-bold text-[#68638C]">Banner Destaque</label>
                  <input
                    type="text"
                    value={patotaCMS.bannerHeadline}
                    onChange={(e) => setPatotaCMS({ ...patotaCMS, bannerHeadline: e.target.value })}
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg px-2.5 py-1.5 font-bold text-[#D99426]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#68638C]">Subtítulo do Banner</label>
                  <input
                    type="text"
                    value={patotaCMS.bannerSubtitle}
                    onChange={(e) => setPatotaCMS({ ...patotaCMS, bannerSubtitle: e.target.value })}
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg px-2.5 py-1.5"
                  />
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 space-y-3 shadow-xs">
              <h3 className="font-heading text-sm font-black uppercase tracking-wider text-[#22205A] flex items-center gap-2">
                <Users className="h-4 w-4 text-[#D99426]" />
                <span>3. Encontros Presenciais ({patotaCMS.encounterPhotos.length} fotos)</span>
              </h3>
              <div className="space-y-1">
                <label className="font-bold text-[#68638C]">Título da Seção</label>
                <input
                  type="text"
                  value={patotaCMS.encountersTitle}
                  onChange={(e) => setPatotaCMS({ ...patotaCMS, encountersTitle: e.target.value })}
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg px-2.5 py-1.5 font-bold"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-[#68638C]">Textos sobre Encontros Presenciais (separe parágrafos com linha em branco)</label>
                <textarea
                  rows={4}
                  value={patotaCMS.encountersParagraphs.join('\n\n')}
                  onChange={(e) =>
                    setPatotaCMS({
                      ...patotaCMS,
                      encountersParagraphs: e.target.value.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
                    })
                  }
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg p-2 text-[#554F70]"
                />
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {patotaCMS.encounterPhotos.map((ph) => (
                  <img
                    key={ph.id}
                    src={ph.url}
                    alt={ph.alt}
                    className="w-16 h-12 rounded-lg object-cover border border-[#DCD6CC] shrink-0"
                  />
                ))}
              </div>
              <div className="space-y-1">
                <label className="font-bold text-[#68638C]">URLs das Fotos dos Encontros (1 por linha)</label>
                <textarea
                  rows={4}
                  value={patotaCMS.encounterPhotos.map((p) => p.url).join('\n')}
                  onChange={(e) => {
                    const urls = e.target.value.split('\n').map((l) => l.trim()).filter(Boolean);
                    setPatotaCMS({
                      ...patotaCMS,
                      encounterPhotos: urls.map((url, i) => ({
                        id: `encontro-patota-${i + 1}`,
                        url,
                        alt: `Encontro Presencial da Patota Astral — Foto ${i + 1}`
                      }))
                    });
                  }}
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg p-2 font-mono text-[10.5px]"
                />
              </div>
            </div>
          </div>

          {/* 4.3 Depoimentos Estilo WhatsApp */}
          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0EBE1] pb-3">
              <div>
                <h3 className="font-heading text-sm font-black uppercase tracking-wider text-[#22205A] flex items-center gap-2">
                  <MessageCircle className="h-4 w-4 text-emerald-600" />
                  <span>4. Depoimentos Estilo WhatsApp ({patotaCMS.whatsappTestimonials.length})</span>
                </h3>
                <p className="text-[11px] text-[#68638C]">
                  Mensagens exibidas exclusivamente na página /patota em formato de balões do WhatsApp.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setPatotaCMS({
                    ...patotaCMS,
                    whatsappTestimonials: [
                      ...patotaCMS.whatsappTestimonials,
                      {
                        id: `wa-patota-${Date.now()}`,
                        text: 'Novo depoimento da Patota Astral...',
                        time: '10:00',
                        reaction: '❤️'
                      }
                    ]
                  })
                }
                className="py-2 px-3.5 rounded-xl bg-[#22205A] text-[#F0B55E] font-bold uppercase flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Adicionar Depoimento</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {patotaCMS.whatsappTestimonials.map((msg, idx) => (
                <div key={msg.id} className="rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase text-emerald-700">Balão #{idx + 1}</span>
                      <input
                        type="text"
                        value={msg.time}
                        onChange={(e) => {
                          const next = [...patotaCMS.whatsappTestimonials];
                          next[idx] = { ...msg, time: e.target.value };
                          setPatotaCMS({ ...patotaCMS, whatsappTestimonials: next });
                        }}
                        className="w-16 bg-white border border-[#DCD6CC] rounded px-1.5 py-0.5 text-[11px] text-center"
                        title="Horário"
                      />
                      <input
                        type="text"
                        value={msg.reaction || ''}
                        onChange={(e) => {
                          const next = [...patotaCMS.whatsappTestimonials];
                          next[idx] = { ...msg, reaction: e.target.value };
                          setPatotaCMS({ ...patotaCMS, whatsappTestimonials: next });
                        }}
                        placeholder="Emoji"
                        className="w-12 bg-white border border-[#DCD6CC] rounded px-1.5 py-0.5 text-[11px] text-center"
                        title="Emoji de reação"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setPatotaCMS({
                          ...patotaCMS,
                          whatsappTestimonials: patotaCMS.whatsappTestimonials.filter((x) => x.id !== msg.id)
                        })
                      }
                      className="p-1 text-red-500 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={msg.text}
                    onChange={(e) => {
                      const next = [...patotaCMS.whatsappTestimonials];
                      next[idx] = { ...msg, text: e.target.value };
                      setPatotaCMS({ ...patotaCMS, whatsappTestimonials: next });
                    }}
                    className="w-full bg-white border border-[#DCD6CC] rounded-lg p-2 text-[#22205A]"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          ABA 5: BÚSSOLAS (servicos_cms/bussola <-> /bussola)
          ========================================================================= */}
      {activeTab === 'serv_bussola' && (
        <div className="space-y-4 text-xs">
          <div>
            <h3 className="font-heading text-base font-bold text-[#22205A] flex items-center gap-2">
              <Compass className="h-4 w-4 text-[#D99426]" />
              <span>Catálogo Oficial da Linha Bússola ({bussolaCMS.catalog.length} produtos — Compra Única)</span>
            </h3>
            <p className="text-xs text-[#68638C]">
              Todas as alterações feitas aqui (preços, subtítulos, descrições e listas de aprendizados) refletem imediatamente na página /bussola.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {bussolaCMS.catalog.map((bus, idx) => (
              <div key={bus.id} className="bg-white border border-[#E5E0D8] rounded-2xl p-5 space-y-3 shadow-xs">
                <div className="flex items-center justify-between border-b border-[#F0EBE1] pb-2">
                  <span className="text-[10px] text-[#D99426] font-bold uppercase">{bus.tag}</span>
                  <span className="font-mono font-bold text-[#22205A]">{formatBRL(bus.price)}</span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2 space-y-1">
                    <label className="font-bold text-[#68638C]">Nome da Bússola</label>
                    <input
                      type="text"
                      value={bus.name}
                      onChange={(e) => {
                        const next = [...bussolaCMS.catalog];
                        next[idx] = { ...bus, name: e.target.value };
                        setBussolaCMS({ ...bussolaCMS, catalog: next });
                      }}
                      className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg px-2.5 py-1.5 font-bold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-[#68638C]">Valor (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={bus.price}
                      onChange={(e) => {
                        const next = [...bussolaCMS.catalog];
                        next[idx] = { ...bus, price: parseFloat(e.target.value) || 0 };
                        setBussolaCMS({ ...bussolaCMS, catalog: next });
                      }}
                      className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg px-2 py-1.5 font-bold text-[#D99426]"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#68638C]">Subtítulo</label>
                  <textarea
                    rows={2}
                    value={bus.subtitle}
                    onChange={(e) => {
                      const next = [...bussolaCMS.catalog];
                      next[idx] = { ...bus, subtitle: e.target.value };
                      setBussolaCMS({ ...bussolaCMS, catalog: next });
                    }}
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg p-2 text-[#554F70]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#68638C]">Descrição Principal</label>
                  <textarea
                    rows={3}
                    value={bus.description}
                    onChange={(e) => {
                      const next = [...bussolaCMS.catalog];
                      next[idx] = { ...bus, description: e.target.value };
                      setBussolaCMS({ ...bussolaCMS, catalog: next });
                    }}
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg p-2 text-[#554F70]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#68638C]">O que a pessoa descobre (1 por linha)</label>
                  <textarea
                    rows={5}
                    value={bus.learnings.join('\n')}
                    onChange={(e) => {
                      const next = [...bussolaCMS.catalog];
                      next[idx] = {
                        ...bus,
                        learnings: e.target.value.split('\n').map((l) => l.trim()).filter(Boolean)
                      };
                      setBussolaCMS({ ...bussolaCMS, catalog: next });
                    }}
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg p-2 text-[#554F70]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#68638C]">Frase de Fechamento</label>
                  <textarea
                    rows={2}
                    value={bus.closing}
                    onChange={(e) => {
                      const next = [...bussolaCMS.catalog];
                      next[idx] = { ...bus, closing: e.target.value };
                      setBussolaCMS({ ...bussolaCMS, catalog: next });
                    }}
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg p-2 italic text-[#554F70]"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =========================================================================
          ABA 6: LOJINHA E FRETE (produtos_lojinha <-> /lojinha)
          ========================================================================= */}
      {activeTab === 'serv_lojinha' && (
        <div className="space-y-6">
          {/* Política de Frete */}
          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-6 shadow-xs space-y-5">
            <div className="flex items-center gap-2 border-b border-[#F0EBE1] pb-3">
              <Truck className="h-5 w-5 text-[#D99426]" />
              <div>
                <h3 className="font-heading text-base font-bold text-[#22205A]">
                  Política de Cálculo do Frete da Lojinha
                </h3>
                <p className="text-xs text-[#68638C]">
                  Selecione exatamente UMA das três opções ativas para calcular o envio dos produtos físicos.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div
                onClick={() => setShippingConfig({ ...shippingConfig, shippingType: 'fixo' })}
                className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  shippingConfig.shippingType === 'fixo'
                    ? 'border-[#22205A] bg-[#FAF8F5]'
                    : 'border-[#E5E0D8] bg-white opacity-70 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-[#22205A]">1. Frete Fixo</span>
                  <input
                    type="radio"
                    name="shippingType"
                    checked={shippingConfig.shippingType === 'fixo'}
                    onChange={() => setShippingConfig({ ...shippingConfig, shippingType: 'fixo' })}
                    className="accent-[#22205A]"
                  />
                </div>
                <p className="text-xs text-[#68638C] mt-1">Valor único para qualquer região do Brasil.</p>
                <div className="mt-3">
                  <label className="text-[11px] font-bold text-[#22205A]">Valor Fixo (R$)</label>
                  <input
                    type="number"
                    value={shippingConfig.fixedPrice}
                    onChange={(e) => setShippingConfig({ ...shippingConfig, fixedPrice: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-white border border-[#DCD6CC] rounded-lg px-2.5 py-1 text-xs text-[#22205A] mt-1"
                  />
                </div>
              </div>

              <div
                onClick={() => setShippingConfig({ ...shippingConfig, shippingType: 'km' })}
                className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  shippingConfig.shippingType === 'km'
                    ? 'border-[#22205A] bg-[#FAF8F5]'
                    : 'border-[#E5E0D8] bg-white opacity-70 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-[#22205A]">2. Frete por Distância (km)</span>
                  <input
                    type="radio"
                    name="shippingType"
                    checked={shippingConfig.shippingType === 'km'}
                    onChange={() => setShippingConfig({ ...shippingConfig, shippingType: 'km' })}
                    className="accent-[#22205A]"
                  />
                </div>
                <p className="text-xs text-[#68638C] mt-1">Calculado por quilômetro a partir de SP.</p>
                <div className="mt-3">
                  <label className="text-[11px] font-bold text-[#22205A]">R$ por Quilômetro</label>
                  <input
                    type="number"
                    step="0.1"
                    value={shippingConfig.pricePerKm}
                    onChange={(e) => setShippingConfig({ ...shippingConfig, pricePerKm: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-white border border-[#DCD6CC] rounded-lg px-2.5 py-1 text-xs text-[#22205A] mt-1"
                  />
                </div>
              </div>

              <div
                onClick={() => setShippingConfig({ ...shippingConfig, shippingType: 'estado' })}
                className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  shippingConfig.shippingType === 'estado'
                    ? 'border-[#22205A] bg-[#FAF8F5]'
                    : 'border-[#E5E0D8] bg-white opacity-70 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-[#22205A]">3. Frete por Estado (UF)</span>
                  <input
                    type="radio"
                    name="shippingType"
                    checked={shippingConfig.shippingType === 'estado'}
                    onChange={() => setShippingConfig({ ...shippingConfig, shippingType: 'estado' })}
                    className="accent-[#22205A]"
                  />
                </div>
                <p className="text-xs text-[#68638C] mt-1">Valores individuais configuráveis por UF.</p>
                <div className="mt-3">
                  <span className="text-[11px] font-bold text-[#22205A]">
                    {Object.keys(shippingConfig.stateRates).length} Estados Configurados
                  </span>
                </div>
              </div>
            </div>

            {shippingConfig.shippingType === 'estado' && (
              <div className="bg-[#FAF8F5] p-4 rounded-xl border border-[#EAE5DC] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-bold text-xs text-[#22205A] uppercase tracking-wider">
                    Tabela Individual de Frete por Estado (UF)
                  </h4>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="UF (ex: BA)"
                      maxLength={2}
                      value={newStateUf}
                      onChange={(e) => setNewStateUf(e.target.value.toUpperCase())}
                      className="w-20 bg-white border border-[#DCD6CC] rounded-lg px-2 py-1 text-xs text-center uppercase"
                    />
                    <input
                      type="number"
                      placeholder="Valor R$"
                      value={newStateRate}
                      onChange={(e) => setNewStateRate(e.target.value)}
                      className="w-24 bg-white border border-[#DCD6CC] rounded-lg px-2 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddStateRate}
                      className="py-1 px-3 bg-[#22205A] text-[#F0B55E] rounded-lg text-xs font-bold uppercase cursor-pointer"
                    >
                      + Adicionar
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 pt-2">
                  {Object.entries(shippingConfig.stateRates).map(([uf, rate]) => (
                    <div key={uf} className="bg-white p-2 rounded-lg border border-[#E5E0D8] flex items-center justify-between">
                      <div>
                        <span className="font-bold text-xs text-[#22205A]">{uf}</span>
                        <div className="text-[11px] text-[#D99426] font-bold">R$ {rate.toFixed(2)}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveStateRate(uf)}
                        className="text-red-400 hover:text-red-600 text-xs cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-[#F0EBE1]">
              <div className="flex items-center gap-2 text-xs text-[#554F70]">
                <span>Frete Grátis em compras acima de: R$</span>
                <input
                  type="number"
                  value={shippingConfig.freeShippingAbove}
                  onChange={(e) =>
                    setShippingConfig({ ...shippingConfig, freeShippingAbove: parseFloat(e.target.value) || 0 })
                  }
                  className="w-24 bg-[#FAF8F5] border border-[#DCD6CC] rounded-lg px-2 py-1 text-[#22205A] font-bold text-xs"
                />
              </div>
            </div>
          </div>

          {/* Produtos & Coleções da Lojinha */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-[#E5E0D8] rounded-2xl p-4 shadow-xs">
              <div>
                <h4 className="font-heading text-base font-bold text-[#22205A] flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4 text-[#D99426]" />
                  <span>Produtos &amp; Coleções na Lojinha ({lojinhaProducts.length})</span>
                </h4>
                <p className="text-xs text-[#68638C]">
                  Coleção Firestore: <code className="bg-[#FAF8F5] px-1.5 py-0.5 rounded font-mono">produtos_lojinha</code> &bull; Cadastre produtos ativos ou arquivados/inativos (ex: Coleção de Pijamas).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenNewLojinhaProduct('COLEÇÃO PIJAMAS', true)}
                  className="py-2 px-3.5 rounded-xl bg-[#FAF8F5] hover:bg-[#F0EBE1] border border-[#DCD6CC] text-[#22205A] font-bold text-xs uppercase flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 text-[#D99426]" />
                  <span>+ Item Pijamas (Inativo)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenNewLojinhaProduct('COLEÇÃO RITOS DO UNIVERSO', false)}
                  className="py-2 px-4 rounded-xl bg-[#22205A] hover:bg-[#1B1948] text-[#F0B55E] font-bold text-xs uppercase flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Novo Produto</span>
                </button>
              </div>
            </div>

            {(() => {
              const collections = Array.from(
                new Set(lojinhaProducts.map((p) => p.collectionName).filter(Boolean))
              );
              const filteredLojinha = lojinhaProducts.filter((p) => {
                if (lojinhaCollectionFilter !== 'all' && p.collectionName !== lojinhaCollectionFilter) return false;
                const active = p.isActive !== false;
                if (lojinhaStatusFilter === 'active' && !active) return false;
                if (lojinhaStatusFilter === 'inactive' && active) return false;
                return true;
              });

              return (
                <>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-[#68638C]">Coleção:</span>
                      <select
                        value={lojinhaCollectionFilter}
                        onChange={(e) => setLojinhaCollectionFilter(e.target.value)}
                        className="bg-white border border-[#DCD6CC] rounded-lg px-2.5 py-1.5 text-xs text-[#22205A]"
                      >
                        <option value="all">Todas as Coleções ({lojinhaProducts.length})</option>
                        {collections.map((col) => (
                          <option key={col} value={col}>
                            {col}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-[#68638C]">Status:</span>
                      <select
                        value={lojinhaStatusFilter}
                        onChange={(e) => setLojinhaStatusFilter(e.target.value as any)}
                        className="bg-white border border-[#DCD6CC] rounded-lg px-2.5 py-1.5 text-xs text-[#22205A]"
                      >
                        <option value="all">Todos</option>
                        <option value="active">Somente Ativos</option>
                        <option value="inactive">Somente Inativos / Encerrados</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredLojinha.map((p) => {
                      const isActive = p.isActive !== false;
                      return (
                        <div
                          key={p.id}
                          className={`bg-white border rounded-2xl p-5 space-y-3 shadow-xs transition-all ${
                            isActive ? 'border-[#E5E0D8]' : 'border-amber-200 bg-[#FAF8F5]/70 opacity-90'
                          }`}
                        >
                          <div className="flex gap-4">
                            {p.image ? (
                              <img src={p.image} alt={p.title} className="w-24 h-24 object-cover rounded-xl shrink-0 border border-[#E5E0D8]" />
                            ) : (
                              <div className="w-24 h-24 rounded-xl shrink-0 border border-dashed border-[#DCD6CC] bg-[#FAF8F5] flex items-center justify-center text-[#8C87A3]">
                                <ImageIcon className="h-6 w-6" />
                              </div>
                            )}
                            <div className="space-y-1 flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className="text-[10px] text-[#D99426] font-bold uppercase">{p.collectionName || 'SEM COLEÇÃO'}</span>
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                    isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                                  }`}
                                >
                                  {isActive ? p.statusBadge || 'Ativo' : 'Inativo / Encerrado'}
                                </span>
                              </div>
                              <h5 className="font-bold text-[#22205A] text-sm truncate">{p.title}</h5>
                              <span className="text-xs font-mono font-bold text-[#22205A]">{p.priceFormatted}</span>
                            </div>
                          </div>

                          <p className="text-xs text-[#554F70] leading-relaxed line-clamp-3">
                            {p.description || 'Sem descrição cadastrada.'}
                          </p>

                          <div className="pt-3 border-t border-[#F0EBE1] flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleLojinhaStatus(p)}
                              className={`py-1.5 px-3 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                                isActive
                                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                                  : 'bg-emerald-100 hover:bg-emerald-200 text-emerald-800'
                              }`}
                            >
                              {isActive ? 'Marcar como Inativo' : 'Reativar na Loja'}
                            </button>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingLojinhaProduct({ ...p });
                                  setIsLojinhaModalOpen(true);
                                }}
                                className="p-1.5 rounded-lg border border-[#DCD6CC] bg-white hover:bg-[#FAF8F5] text-[#22205A] cursor-pointer"
                                title="Editar Produto"
                              >
                                <Edit2 className="h-3.5 w-3.5 text-[#D99426]" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteLojinhaProduct(p)}
                                className="p-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                                title="Excluir Produto"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* MODAL: CRIAR / EDITAR PRODUTO DA LOJINHA */}
      {isLojinhaModalOpen && editingLojinhaProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white border border-[#E5E0D8] rounded-2xl w-full max-w-xl p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#F0EBE1] pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase text-[#D99426] block">Coleção Firestore: produtos_lojinha</span>
                <h3 className="font-heading text-base font-bold text-[#22205A]">
                  {editingLojinhaProduct.id ? `Editar: ${editingLojinhaProduct.title}` : 'Cadastrar Novo Produto / Coleção'}
                </h3>
              </div>
              <button onClick={() => setIsLojinhaModalOpen(false)} className="text-[#68638C] cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleSaveLojinhaProduct} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#22205A]">Nome do Produto *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Pijama Astral Lua Nova"
                    value={editingLojinhaProduct.title}
                    onChange={(e) => setEditingLojinhaProduct({ ...editingLojinhaProduct, title: e.target.value })}
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#22205A]">Coleção *</label>
                  <input
                    type="text"
                    required
                    list="lojinha-collections-suggestions"
                    placeholder="Ex: COLEÇÃO PIJAMAS"
                    value={editingLojinhaProduct.collectionName}
                    onChange={(e) => setEditingLojinhaProduct({ ...editingLojinhaProduct, collectionName: e.target.value })}
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 uppercase"
                  />
                  <datalist id="lojinha-collections-suggestions">
                    <option value="COLEÇÃO RITOS DO UNIVERSO" />
                    <option value="COLEÇÃO PIJAMAS" />
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#22205A]">Preço (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingLojinhaProduct.price}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value) || 0;
                      setEditingLojinhaProduct({
                        ...editingLojinhaProduct,
                        price: val,
                        priceFormatted: formatBRL(val)
                      });
                    }}
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 font-bold"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#22205A]">Status na Loja</label>
                  <select
                    value={editingLojinhaProduct.isActive === false ? 'inactive' : 'active'}
                    onChange={(e) => {
                      const active = e.target.value === 'active';
                      setEditingLojinhaProduct({
                        ...editingLojinhaProduct,
                        isActive: active,
                        status: active ? 'available' : 'inactive',
                        statusBadge: active ? 'Disponível' : 'Inativo / Parceria Encerrada'
                      });
                    }}
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 font-semibold"
                  >
                    <option value="active">Ativo (Exibir na Lojinha)</option>
                    <option value="inactive">Inativo (Arquivado / Parceria Encerrada)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#22205A]">Selo / Tag</label>
                  <input
                    type="text"
                    placeholder="Ex: Parceria Encerrada"
                    value={editingLojinhaProduct.statusBadge || ''}
                    onChange={(e) => setEditingLojinhaProduct({ ...editingLojinhaProduct, statusBadge: e.target.value })}
                    className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#22205A]">URL da Imagem Principal</label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={editingLojinhaProduct.image}
                  onChange={(e) => setEditingLojinhaProduct({ ...editingLojinhaProduct, image: e.target.value })}
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl px-3 py-2 font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#22205A]">Descrição do Produto</label>
                <textarea
                  rows={3}
                  value={editingLojinhaProduct.description}
                  onChange={(e) => setEditingLojinhaProduct({ ...editingLojinhaProduct, description: e.target.value })}
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl p-3"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#22205A]">Itens / Especificações (1 por linha)</label>
                <textarea
                  rows={3}
                  value={(editingLojinhaProduct.boxItems || []).join('\n')}
                  onChange={(e) =>
                    setEditingLojinhaProduct({
                      ...editingLojinhaProduct,
                      boxItems: e.target.value.split('\n')
                    })
                  }
                  className="w-full bg-[#FAF8F5] border border-[#DCD6CC] rounded-xl p-3"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#F0EBE1]">
                <button
                  type="button"
                  onClick={() => setIsLojinhaModalOpen(false)}
                  className="px-4 py-2 text-xs text-[#68638C] font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#22205A] text-[#F0B55E] font-bold text-xs uppercase tracking-wider cursor-pointer"
                >
                  Salvar na Lojinha
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
