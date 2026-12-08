/**
 * @license
 * Casa 6 - Bianca Tofoli
 * Módulo Operacional: Fluxo de Caixa Integrado (Site + Agenda + Manual)
 * Abas: 1. Resumo (Mensal Jan-Dez) | 2. Lançamentos | 3. Categorias & Catálogo | 4. Como Preencher
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Wallet,
  Plus,
  Download,
  RefreshCw,
  Search,
  CheckCircle2,
  Clock,
  TrendingUp,
  TrendingDown,
  Edit3,
  Trash2,
  BookOpen,
  Layers,
  ListChecks,
  BarChart3,
  X,
  Calendar,
  ShoppingBag,
  Sparkles
} from 'lucide-react';
import {
  CashflowEntry,
  CashflowType,
  CashflowStatus,
  CashflowRecurrence,
  CashflowPaymentMethod,
  ENTRADA_CATEGORIES,
  SAIDA_CATEGORIES,
  PAYMENT_METHODS,
  RECURRENCE_OPTIONS,
  CASHFLOW_PRODUCT_CATALOG,
  subscribeCashflowEntries,
  getCashflowConfig,
  saveOpeningBalanceForYear,
  createCashflowEntryWithRules,
  saveCashflowEntriesBatch,
  deleteCashflowEntry,
  syncAppointmentToCashflow
} from '../../../services/cashflowService';
import { getAppointmentsList } from '../../../services/agendaService';
import { CRMContactDetail, subscribeCRMContacts } from '../../../services/crmService';

const MONTHS_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const AVAILABLE_YEARS = [2025, 2026, 2027, 2028];

function formatBRL(val: number): string {
  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatDateBR(iso: string): string {
  if (!iso || !iso.includes('-')) return iso || '—';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export const OperationsCashflow: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'resumo' | 'lancamentos' | 'categorias' | 'como_preencher'>('resumo');
  const [entries, setEntries] = useState<CashflowEntry[]>([]);
  const [contacts, setContacts] = useState<CRMContactDetail[]>([]);

  // Controles do Resumo
  const [selectedYear, setSelectedYear] = useState<number>(() => {
    const y = new Date().getFullYear();
    return AVAILABLE_YEARS.includes(y) ? y : 2026;
  });
  const [statusFilterResumo, setStatusFilterResumo] = useState<'Todos' | CashflowStatus>('Todos');
  const [openingBalances, setOpeningBalances] = useState<Record<string, number>>({ '2025': 0, '2026': 0, '2027': 0 });
  const [openingBalanceInput, setOpeningBalanceInput] = useState<string>('0');

  // Filtros de Lançamentos
  const [search, setSearch] = useState('');
  const [filterTipo, setFilterTipo] = useState<'Todos' | CashflowType>('Todos');
  const [filterStatus, setFilterStatus] = useState<'Todos' | CashflowStatus>('Todos');
  const [filterMonth, setFilterMonth] = useState<string>('Todos');
  const [filterSource, setFilterSource] = useState<'Todos' | 'manual' | 'site' | 'agenda'>('Todos');

  // Modal de Novo / Editar Lançamento
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    data: new Date().toISOString().split('T')[0],
    tipo: 'Entrada' as CashflowType,
    categoria: 'Venda de produtos',
    produtoServico: '',
    valorTotal: '',
    status: 'Realizado' as CashflowStatus,
    totalParcelas: '1',
    codigo: '',
    clienteParceiro: '',
    formaPagamento: 'Pix' as CashflowPaymentMethod,
    recorrencia: 'Única' as CashflowRecurrence,
    observacoes: '',
    taxaCartao: '',
    repetirMeses: '1'
  });

  const [isSyncingAgenda, setIsSyncingAgenda] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    const unsubEntries = subscribeCashflowEntries(setEntries);
    const unsubContacts = subscribeCRMContacts(setContacts);
    getCashflowConfig().then((cfg) => {
      if (cfg?.openingBalances) setOpeningBalances(cfg.openingBalances);
    });
    return () => {
      unsubEntries();
      unsubContacts();
    };
  }, []);

  useEffect(() => {
    const val = openingBalances[String(selectedYear)] ?? 0;
    setOpeningBalanceInput(String(val));
  }, [selectedYear, openingBalances]);

  const openingBalance = openingBalances[String(selectedYear)] ?? 0;

  const handleSaveOpeningBalance = async () => {
    const num = parseFloat(openingBalanceInput.replace(',', '.')) || 0;
    const cfg = await saveOpeningBalanceForYear(selectedYear, num);
    setOpeningBalances(cfg.openingBalances);
    setNotice({ type: 'success', text: `Saldo inicial de ${selectedYear} atualizado para ${formatBRL(num)}.` });
  };

  // ==================== CÁLCULOS DO RESUMO MENSAL ====================
  const yearEntries = useMemo(() => {
    return entries.filter((e) => (e.data || '').startsWith(`${selectedYear}-`));
  }, [entries, selectedYear]);

  const kpis = useMemo(() => {
    let aReceberPrevisto = 0;
    let aPagarPrevisto = 0;
    let entradasRealizadas = 0;
    let saidasRealizadas = 0;

    for (const e of yearEntries) {
      if (e.tipo === 'Entrada') {
        if (e.status === 'Previsto') aReceberPrevisto += e.valor;
        else entradasRealizadas += e.valor;
      } else {
        if (e.status === 'Previsto') aPagarPrevisto += e.valor;
        else saidasRealizadas += e.valor;
      }
    }

    const saldoEmContaRealizado = openingBalance + entradasRealizadas - saidasRealizadas;
    return {
      aReceberPrevisto,
      aPagarPrevisto,
      saldoEmContaRealizado,
      resultadoRealizado: entradasRealizadas - saidasRealizadas
    };
  }, [yearEntries, openingBalance]);

  const resumoMatrix = useMemo(() => {
    const filtered = yearEntries.filter((e) =>
      statusFilterResumo === 'Todos' ? true : e.status === statusFilterResumo
    );

    const buildRows = (cats: readonly { name: string }[], tipo: CashflowType) => {
      return cats.map((cat) => {
        const months = Array(12).fill(0) as number[];
        for (const e of filtered) {
          if (e.tipo === tipo && e.categoria === cat.name) {
            const mIdx = parseInt((e.data || '').split('-')[1], 10) - 1;
            if (mIdx >= 0 && mIdx < 12) months[mIdx] += e.valor;
          }
        }
        const total = months.reduce((a, b) => a + b, 0);
        return { category: cat.name, months, total };
      });
    };

    const entradasRows = buildRows(ENTRADA_CATEGORIES, 'Entrada');
    const saidasRows = buildRows(SAIDA_CATEGORIES, 'Saída');

    const totalEntradasMes = Array.from({ length: 12 }, (_, m) =>
      entradasRows.reduce((acc, r) => acc + r.months[m], 0)
    );
    const totalSaidasMes = Array.from({ length: 12 }, (_, m) =>
      saidasRows.reduce((acc, r) => acc + r.months[m], 0)
    );
    const saldoMes = Array.from({ length: 12 }, (_, m) => totalEntradasMes[m] - totalSaidasMes[m]);

    const saldoAcumulado: number[] = [];
    let running = openingBalance;
    for (let m = 0; m < 12; m++) {
      running += saldoMes[m];
      saldoAcumulado.push(running);
    }

    return {
      entradasRows,
      saidasRows,
      totalEntradasMes,
      totalEntradasAno: totalEntradasMes.reduce((a, b) => a + b, 0),
      totalSaidasMes,
      totalSaidasAno: totalSaidasMes.reduce((a, b) => a + b, 0),
      saldoMes,
      saldoAno: saldoMes.reduce((a, b) => a + b, 0),
      saldoAcumulado,
      saldoFinalAcumulado: saldoAcumulado[11] ?? openingBalance
    };
  }, [yearEntries, statusFilterResumo, openingBalance]);

  // ==================== FILTROS DE LANÇAMENTOS ====================
  const visibleLancamentos = useMemo(() => {
    return entries
      .filter((e) => {
        if (filterTipo !== 'Todos' && e.tipo !== filterTipo) return false;
        if (filterStatus !== 'Todos' && e.status !== filterStatus) return false;
        if (filterSource !== 'Todos' && (e.source || 'manual') !== filterSource) return false;
        if (filterMonth !== 'Todos') {
          const ym = (e.data || '').slice(0, 7);
          if (ym !== `${selectedYear}-${filterMonth}`) return false;
        }
        if (search.trim()) {
          const q = search.toLowerCase();
          const hay = `${e.codigo} ${e.produtoServico} ${e.categoria} ${e.clienteParceiro} ${e.observacoes}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.data.localeCompare(a.data));
  }, [entries, filterTipo, filterStatus, filterSource, filterMonth, selectedYear, search]);

  // ==================== AÇÕES ====================
  const openNewModal = (preset?: {
    tipo?: CashflowType;
    categoria?: string;
    produtoServico?: string;
    valorTotal?: number;
    recorrencia?: CashflowRecurrence;
  }) => {
    setEditingId(null);
    const tipo = preset?.tipo || 'Entrada';
    setFormData({
      data: new Date().toISOString().split('T')[0],
      tipo,
      categoria: preset?.categoria || (tipo === 'Entrada' ? 'Venda de produtos' : 'Compra de materiais'),
      produtoServico: preset?.produtoServico || '',
      valorTotal: preset?.valorTotal ? String(preset.valorTotal) : '',
      status: 'Realizado',
      totalParcelas: '1',
      codigo: '',
      clienteParceiro: '',
      formaPagamento: 'Pix',
      recorrencia: preset?.recorrencia || 'Única',
      observacoes: '',
      taxaCartao: '',
      repetirMeses: '1'
    });
    setModalOpen(true);
  };

  const openEditModal = (entry: CashflowEntry) => {
    setEditingId(entry.id);
    setFormData({
      data: entry.data,
      tipo: entry.tipo,
      categoria: entry.categoria,
      produtoServico: entry.produtoServico,
      valorTotal: String(entry.valor),
      status: entry.status,
      totalParcelas: String(entry.totalParcelas || 1),
      codigo: entry.codigo,
      clienteParceiro: entry.clienteParceiro,
      formaPagamento: entry.formaPagamento,
      recorrencia: entry.recorrencia,
      observacoes: entry.observacoes,
      taxaCartao: '',
      repetirMeses: '1'
    });
    setModalOpen(true);
  };

  const handleToggleStatus = async (entry: CashflowEntry) => {
    const nextStatus: CashflowStatus = entry.status === 'Realizado' ? 'Previsto' : 'Realizado';
    const updated: CashflowEntry = {
      ...entry,
      status: nextStatus,
      updatedAt: new Date().toISOString()
    };
    await saveCashflowEntriesBatch([updated]);
    setNotice({
      type: 'success',
      text: `Lançamento ${entry.codigo} alterado para ${nextStatus}.`
    });
  };

  const handleDelete = async (entry: CashflowEntry) => {
    if (!window.confirm(`Deseja excluir o lançamento ${entry.codigo} (${entry.produtoServico})?`)) return;
    await deleteCashflowEntry(entry.id);
    setNotice({ type: 'success', text: `Lançamento ${entry.codigo} excluído.` });
  };

  const handleSubmitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const valorNum = parseFloat(formData.valorTotal.replace(',', '.'));
    if (!formData.produtoServico.trim() || isNaN(valorNum) || valorNum <= 0) {
      setNotice({ type: 'error', text: 'Informe o produto/serviço e um valor positivo válido.' });
      return;
    }
    const taxaNum = formData.taxaCartao ? parseFloat(formData.taxaCartao.replace(',', '.')) || 0 : 0;

    await createCashflowEntryWithRules({
      id: editingId || undefined,
      data: formData.data,
      tipo: formData.tipo,
      categoria: formData.categoria,
      produtoServico: formData.produtoServico,
      valorTotal: valorNum,
      status: formData.status,
      totalParcelas: parseInt(formData.totalParcelas, 10) || 1,
      codigo: formData.codigo,
      clienteParceiro: formData.clienteParceiro,
      formaPagamento: formData.formaPagamento,
      recorrencia: formData.recorrencia,
      observacoes: formData.observacoes,
      taxaCartao: taxaNum,
      repetirMeses: parseInt(formData.repetirMeses, 10) || 1
    });

    setModalOpen(false);
    setNotice({
      type: 'success',
      text: editingId
        ? 'Lançamento atualizado com sucesso no Fluxo de Caixa!'
        : 'Lançamento registrado no Fluxo de Caixa e sincronizado com o Firestore!'
    });
  };

  const handleSyncAgendaNow = async () => {
    setIsSyncingAgenda(true);
    try {
      const apts = await getAppointmentsList();
      let synced = 0;
      for (const apt of apts) {
        if (apt.amount && apt.amount > 0 && apt.status !== 'cancelado') {
          await syncAppointmentToCashflow(apt);
          synced++;
        }
      }
      setNotice({
        type: 'success',
        text:
          synced > 0
            ? `${synced} atendimento(s) da Agenda com valor foram sincronizados no Fluxo de Caixa!`
            : 'Nenhum atendimento da Agenda com valor pendente de sincronização. Ao preencher o valor de qualquer atendimento na Agenda, ele entra automaticamente aqui.'
      });
    } finally {
      setIsSyncingAgenda(false);
    }
  };

  const handleExportCSV = () => {
    const headers = [
      'Data',
      'Tipo',
      'Categoria',
      'Produto / serviço',
      'Valor (R$)',
      'Status',
      'Parcela',
      'Total de parcelas',
      'Valor total (R$)',
      'Código',
      'Cliente / parceiro',
      'Forma de pagamento',
      'Recorrência',
      'Observações'
    ];
    const rows = visibleLancamentos.map((e) => [
      e.data,
      e.tipo,
      e.categoria,
      e.produtoServico,
      e.valor.toFixed(2).replace('.', ','),
      e.status,
      e.parcela,
      e.totalParcelas,
      e.valorTotal.toFixed(2).replace('.', ','),
      e.codigo,
      e.clienteParceiro,
      e.formaPagamento,
      e.recorrencia,
      e.observacoes
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(';'))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Fluxo_de_Caixa_Casa6_${selectedYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const currentTypeCategories = formData.tipo === 'Entrada' ? ENTRADA_CATEGORIES : SAIDA_CATEGORIES;

  return (
    <div className="space-y-6 animate-fadeIn text-[#22205A]">
      {/* CABEÇALHO */}
      <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-[#22205A] text-[#F0B55E]">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#D99426] block">
              OPERAÇÕES · FINANCEIRO INTEGRADO
            </span>
            <h2 className="font-heading text-xl font-black text-[#22205A]">
              Fluxo de Caixa · Casa 6
            </h2>
            <p className="text-xs text-[#68638C]">
              Integrado automaticamente às compras online do site, fechamentos da Agenda e lançamentos manuais.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSyncAgendaNow}
            disabled={isSyncingAgenda}
            className="px-3.5 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5] hover:bg-[#F4EFE6] text-xs font-bold text-[#22205A] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#D99426] ${isSyncingAgenda ? 'animate-spin' : ''}`} />
            <span>Sincronizar Agenda</span>
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="px-3.5 py-2 rounded-xl border border-[#DCD6CC] bg-white hover:bg-[#FAF8F5] text-xs font-bold text-[#22205A] flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-emerald-600" />
            <span>Exportar Excel (CSV)</span>
          </button>
          <button
            type="button"
            onClick={() => openNewModal()}
            className="px-4 py-2 rounded-xl bg-[#22205A] hover:bg-[#1B1948] text-[#F0B55E] text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Novo Lançamento</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{notice.text}</span>
          <button onClick={() => setNotice(null)} className="cursor-pointer ml-3">✕</button>
        </div>
      )}

      {/* SUB-ABAS DA PLANILHA */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#E5E0D8] pb-px">
        {[
          { id: 'resumo', label: '1. Resumo Mensal', icon: BarChart3 },
          { id: 'lancamentos', label: `2. Lançamentos (${entries.length})`, icon: ListChecks },
          { id: 'categorias', label: '3. Categorias & Catálogo', icon: Layers },
          { id: 'como_preencher', label: '4. Como Preencher', icon: BookOpen }
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2.5 rounded-t-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 border-t border-l border-r transition-all cursor-pointer ${
                active
                  ? 'bg-white text-[#22205A] border-[#E5E0D8] -mb-px shadow-2xs'
                  : 'text-[#68638C] hover:text-[#22205A] border-transparent'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#D99426]' : ''}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ==================== ABA 1: RESUMO ==================== */}
      {activeTab === 'resumo' && (
        <div className="space-y-5">
          {/* Controles do Topo (Ano, Status considerado, Saldo inicial) */}
          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#68638C]">Ano</label>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
                className="w-full px-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5] text-sm font-bold text-[#22205A]"
              >
                {AVAILABLE_YEARS.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#68638C]">Status considerado</label>
              <select
                value={statusFilterResumo}
                onChange={(e) => setStatusFilterResumo(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5] text-sm font-bold text-[#22205A]"
              >
                <option value="Todos">Todos (Realizado + Previsto)</option>
                <option value="Realizado">Apenas Realizado</option>
                <option value="Previsto">Apenas Previsto</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#68638C]">
                Saldo inicial de {selectedYear} (R$)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={openingBalanceInput}
                  onChange={(e) => setOpeningBalanceInput(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5] text-sm font-bold text-[#22205A]"
                />
                <button
                  type="button"
                  onClick={handleSaveOpeningBalance}
                  className="px-3.5 py-2 rounded-xl bg-[#22205A] text-[#F0B55E] text-xs font-bold cursor-pointer"
                >
                  Salvar
                </button>
              </div>
            </div>
          </div>

          {/* 4 KPIs Oficiais */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E5E0D8] rounded-2xl p-4 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" /> A receber (previsto)
              </span>
              <div className="text-2xl font-heading font-black text-emerald-700">
                {formatBRL(kpis.aReceberPrevisto)}
              </div>
              <span className="text-[11px] text-[#68638C]">Entradas previstas em {selectedYear}</span>
            </div>

            <div className="bg-white border border-[#E5E0D8] rounded-2xl p-4 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" /> A pagar (previsto)
              </span>
              <div className="text-2xl font-heading font-black text-rose-700">
                {formatBRL(kpis.aPagarPrevisto)}
              </div>
              <span className="text-[11px] text-[#68638C]">Saídas previstas em {selectedYear}</span>
            </div>

            <div className="bg-[#22205A] text-white border border-[#22205A] rounded-2xl p-4 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#F0B55E] flex items-center gap-1">
                <Wallet className="h-3.5 w-3.5" /> Saldo em conta (realizado)
              </span>
              <div className="text-2xl font-heading font-black text-white">
                {formatBRL(kpis.saldoEmContaRealizado)}
              </div>
              <span className="text-[11px] text-[#DAD2C4]">Saldo inicial + realizado em {selectedYear}</span>
            </div>

            <div className="bg-white border border-[#E5E0D8] rounded-2xl p-4 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#68638C] flex items-center gap-1">
                {resumoMatrix.saldoAno >= 0 ? (
                  <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <TrendingDown className="h-3.5 w-3.5 text-rose-600" />
                )}
                Resultado ({statusFilterResumo})
              </span>
              <div
                className={`text-2xl font-heading font-black ${
                  resumoMatrix.saldoAno >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {formatBRL(resumoMatrix.saldoAno)}
              </div>
              <span className="text-[11px] text-[#68638C]">Entradas menos saídas em {selectedYear}</span>
            </div>
          </div>

          {/* Matriz Mensal Jan a Dez + Total no Ano */}
          <div className="bg-white border border-[#E5E0D8] rounded-2xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse min-w-[980px]">
                <thead>
                  <tr className="bg-[#22205A] text-white">
                    <th className="py-3 px-4 text-left font-bold uppercase tracking-wider">Categoria</th>
                    {MONTHS_SHORT.map((m) => (
                      <th key={m} className="py-3 px-2 text-right font-bold uppercase tracking-wider">{m}</th>
                    ))}
                    <th className="py-3 px-4 text-right font-bold uppercase tracking-wider text-[#F0B55E]">Total no ano</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E0D8]">
                  {/* ENTRADAS */}
                  <tr className="bg-emerald-50/70">
                    <td colSpan={14} className="py-2 px-4 font-extrabold uppercase tracking-wider text-emerald-900">
                      ENTRADAS
                    </td>
                  </tr>
                  {resumoMatrix.entradasRows.map((row) => (
                    <tr key={row.category} className="hover:bg-[#FAF8F5]">
                      <td className="py-2.5 px-4 font-semibold text-[#22205A]">{row.category}</td>
                      {row.months.map((v, idx) => (
                        <td key={idx} className={`py-2.5 px-2 text-right ${v > 0 ? 'text-emerald-700 font-semibold' : 'text-[#A09AB8]'}`}>
                          {v > 0 ? v.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '0'}
                        </td>
                      ))}
                      <td className="py-2.5 px-4 text-right font-bold text-emerald-800 bg-emerald-50/30">
                        {formatBRL(row.total)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-emerald-50 font-bold border-t border-emerald-200">
                    <td className="py-2.5 px-4 text-emerald-950">Total de entradas</td>
                    {resumoMatrix.totalEntradasMes.map((v, idx) => (
                      <td key={idx} className="py-2.5 px-2 text-right text-emerald-900">
                        {v > 0 ? v.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '0'}
                      </td>
                    ))}
                    <td className="py-2.5 px-4 text-right text-emerald-950 font-black">
                      {formatBRL(resumoMatrix.totalEntradasAno)}
                    </td>
                  </tr>

                  {/* SAÍDAS */}
                  <tr className="bg-rose-50/70">
                    <td colSpan={14} className="py-2 px-4 font-extrabold uppercase tracking-wider text-rose-900">
                      SAÍDAS
                    </td>
                  </tr>
                  {resumoMatrix.saidasRows.map((row) => (
                    <tr key={row.category} className="hover:bg-[#FAF8F5]">
                      <td className="py-2.5 px-4 font-semibold text-[#22205A]">{row.category}</td>
                      {row.months.map((v, idx) => (
                        <td key={idx} className={`py-2.5 px-2 text-right ${v > 0 ? 'text-rose-700 font-semibold' : 'text-[#A09AB8]'}`}>
                          {v > 0 ? v.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '0'}
                        </td>
                      ))}
                      <td className="py-2.5 px-4 text-right font-bold text-rose-800 bg-rose-50/30">
                        {formatBRL(row.total)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-rose-50 font-bold border-t border-rose-200">
                    <td className="py-2.5 px-4 text-rose-950">Total de saídas</td>
                    {resumoMatrix.totalSaidasMes.map((v, idx) => (
                      <td key={idx} className="py-2.5 px-2 text-right text-rose-900">
                        {v > 0 ? v.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '0'}
                      </td>
                    ))}
                    <td className="py-2.5 px-4 text-right text-rose-950 font-black">
                      {formatBRL(resumoMatrix.totalSaidasAno)}
                    </td>
                  </tr>

                  {/* SALDOS */}
                  <tr className="bg-[#FAF8F5] font-extrabold border-t-2 border-[#22205A]/20">
                    <td className="py-3 px-4 text-[#22205A]">Saldo do mês</td>
                    {resumoMatrix.saldoMes.map((v, idx) => (
                      <td key={idx} className={`py-3 px-2 text-right ${v > 0 ? 'text-emerald-700' : v < 0 ? 'text-rose-700' : 'text-[#68638C]'}`}>
                        {v !== 0 ? v.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '0'}
                      </td>
                    ))}
                    <td className={`py-3 px-4 text-right font-black ${resumoMatrix.saldoAno >= 0 ? 'text-emerald-800' : 'text-rose-800'}`}>
                      {formatBRL(resumoMatrix.saldoAno)}
                    </td>
                  </tr>
                  <tr className="bg-[#22205A] text-white font-extrabold">
                    <td className="py-3 px-4 text-[#F0B55E]">Saldo acumulado</td>
                    {resumoMatrix.saldoAcumulado.map((v, idx) => (
                      <td key={idx} className="py-3 px-2 text-right">
                        {v.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </td>
                    ))}
                    <td className="py-3 px-4 text-right text-[#F0B55E] font-black">
                      {formatBRL(resumoMatrix.saldoFinalAcumulado)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== ABA 2: LANÇAMENTOS ==================== */}
      {activeTab === 'lancamentos' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="relative lg:col-span-2">
              <Search className="h-4 w-4 text-[#8C87A3] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por código (V-0001), produto, cliente ou obs..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5] text-xs"
              />
            </div>

            <select
              value={filterTipo}
              onChange={(e) => setFilterTipo(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5] text-xs font-semibold"
            >
              <option value="Todos">Tipo: Todos</option>
              <option value="Entrada">Apenas Entradas</option>
              <option value="Saída">Apenas Saídas</option>
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5] text-xs font-semibold"
            >
              <option value="Todos">Status: Todos</option>
              <option value="Realizado">Realizado</option>
              <option value="Previsto">Previsto</option>
            </select>

            <select
              value={filterSource}
              onChange={(e) => setFilterSource(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5] text-xs font-semibold"
            >
              <option value="Todos">Origem: Todas</option>
              <option value="site">Site (Automático)</option>
              <option value="agenda">Agenda (Automático)</option>
              <option value="manual">Lançamento Manual</option>
            </select>
          </div>

          <div className="bg-white border border-[#E5E0D8] rounded-2xl overflow-hidden shadow-xs">
            {visibleLancamentos.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <Sparkles className="h-8 w-8 text-[#D99426] mx-auto" />
                <p className="text-sm font-bold text-[#22205A]">Nenhum lançamento encontrado com os filtros atuais.</p>
                <p className="text-xs text-[#68638C]">
                  Compras online do site e atendimentos com valor na Agenda entram aqui automaticamente, ou clique em "Novo Lançamento".
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs min-w-[1050px]">
                  <thead>
                    <tr className="bg-[#FAF8F5] border-b border-[#E5E0D8] text-[#68638C] uppercase text-[10px]">
                      <th className="py-3 px-3 text-left">Data</th>
                      <th className="py-3 px-3 text-left">Código</th>
                      <th className="py-3 px-3 text-left">Tipo / Categoria</th>
                      <th className="py-3 px-3 text-left">Produto / Serviço</th>
                      <th className="py-3 px-3 text-right">Valor (R$)</th>
                      <th className="py-3 px-3 text-center">Status</th>
                      <th className="py-3 px-3 text-center">Parcela</th>
                      <th className="py-3 px-3 text-left">Cliente / Parceiro</th>
                      <th className="py-3 px-3 text-left">Pgto / Recorr.</th>
                      <th className="py-3 px-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E0D8]">
                    {visibleLancamentos.map((e) => (
                      <tr key={e.id} className="hover:bg-[#FAF8F5]/80">
                        <td className="py-2.5 px-3 font-semibold whitespace-nowrap">{formatDateBR(e.data)}</td>
                        <td className="py-2.5 px-3 font-mono font-bold text-[#22205A]">
                          {e.codigo}
                          {e.source === 'site' && (
                            <span title="Origem: Compra Online no Site" className="ml-1 inline-flex items-center px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[9px] font-sans">
                              Site
                            </span>
                          )}
                          {e.source === 'agenda' && (
                            <span title="Origem: Atendimento da Agenda" className="ml-1 inline-flex items-center px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 text-[9px] font-sans">
                              Agenda
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              e.tipo === 'Entrada' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {e.tipo}
                          </span>
                          <div className="text-[11px] text-[#68638C] mt-0.5">{e.categoria}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-[#22205A]">{e.produtoServico}</div>
                          {e.observacoes && <div className="text-[10px] text-[#68638C] truncate max-w-[220px]">{e.observacoes}</div>}
                        </td>
                        <td className={`py-2.5 px-3 text-right font-extrabold whitespace-nowrap ${e.tipo === 'Entrada' ? 'text-emerald-700' : 'text-rose-700'}`}>
                          {e.tipo === 'Entrada' ? '+' : '-'} {formatBRL(e.valor)}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(e)}
                            title="Clique para alternar entre Previsto e Realizado"
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-all ${
                              e.status === 'Realizado'
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                : 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                            }`}
                          >
                            {e.status === 'Realizado' ? '✓ Realizado' : '⏳ Previsto'}
                          </button>
                        </td>
                        <td className="py-2.5 px-3 text-center font-semibold text-[#68638C]">
                          {e.parcela}/{e.totalParcelas}
                        </td>
                        <td className="py-2.5 px-3 font-medium">{e.clienteParceiro || '—'}</td>
                        <td className="py-2.5 px-3 text-[11px] text-[#68638C]">
                          <div>{e.formaPagamento}</div>
                          <div className="text-[10px]">{e.recorrencia}</div>
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditModal(e)}
                            className="p-1.5 rounded-lg border border-[#DCD6CC] bg-white hover:bg-[#FAF8F5] mr-1 cursor-pointer"
                            title="Editar lançamento"
                          >
                            <Edit3 className="h-3.5 w-3.5 text-[#D99426]" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(e)}
                            className="p-1.5 rounded-lg border border-[#DCD6CC] bg-white hover:bg-rose-50 cursor-pointer"
                            title="Excluir lançamento"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== ABA 3: CATEGORIAS & CATÁLOGO ==================== */}
      {activeTab === 'categorias' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 space-y-3">
              <h3 className="font-heading font-bold text-base text-emerald-800 flex items-center gap-2">
                <TrendingUp className="h-4 w-4" /> Categorias de Entrada (4)
              </h3>
              <div className="space-y-2.5">
                {ENTRADA_CATEGORIES.map((c) => (
                  <div key={c.name} className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-200/60">
                    <div className="font-bold text-xs text-emerald-950">{c.name}</div>
                    <p className="text-[11px] text-[#534D6B] mt-0.5">{c.description}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 space-y-3">
              <h3 className="font-heading font-bold text-base text-rose-800 flex items-center gap-2">
                <TrendingDown className="h-4 w-4" /> Categorias de Saída (6)
              </h3>
              <div className="space-y-2.5">
                {SAIDA_CATEGORIES.map((c) => (
                  <div key={c.name} className="p-3 rounded-xl bg-rose-50/50 border border-rose-200/60">
                    <div className="font-bold text-xs text-rose-950">{c.name}</div>
                    <p className="text-[11px] text-[#534D6B] mt-0.5">{c.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E5E0D8] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-heading font-bold text-base text-[#22205A] flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-[#D99426]" /> Catálogo de Produtos e Serviços Casa 6
              </h3>
              <span className="text-xs text-[#68638C]">Clique em "Lançar" para registrar uma venda rápida</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#FAF8F5] border-b border-[#E5E0D8] text-[10px] uppercase text-[#68638C]">
                    <th className="py-2.5 px-3 text-left">Produto / serviço</th>
                    <th className="py-2.5 px-3 text-left">Categoria</th>
                    <th className="py-2.5 px-3 text-left">O que é</th>
                    <th className="py-2.5 px-3 text-right">Preço Ref.</th>
                    <th className="py-2.5 px-3 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E0D8]">
                  {CASHFLOW_PRODUCT_CATALOG.map((p) => (
                    <tr key={p.name} className="hover:bg-[#FAF8F5]">
                      <td className="py-2.5 px-3 font-bold text-[#22205A]">{p.name}</td>
                      <td className="py-2.5 px-3 text-[#68638C]">{p.category}</td>
                      <td className="py-2.5 px-3 text-[#534D6B]">{p.description}</td>
                      <td className="py-2.5 px-3 text-right font-bold">
                        {p.defaultPrice ? formatBRL(p.defaultPrice) : 'Sob consulta'}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            openNewModal({
                              tipo: 'Entrada',
                              categoria: p.category,
                              produtoServico: p.name,
                              valorTotal: p.defaultPrice,
                              recorrencia: p.defaultRecurrence
                            })
                          }
                          className="px-3 py-1 rounded-lg bg-[#22205A] text-[#F0B55E] text-[10px] font-bold uppercase cursor-pointer"
                        >
                          + Lançar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== ABA 4: COMO PREENCHER ==================== */}
      {activeTab === 'como_preencher' && (
        <div className="bg-white border border-[#E5E0D8] rounded-2xl p-6 space-y-5 text-xs">
          <div>
            <h3 className="font-heading text-lg font-bold text-[#22205A]">Regras Oficiais de Lançamento</h3>
            <p className="text-[#68638C] mt-0.5">
              O sistema aplica automaticamente parcelamentos, códigos sequenciais (V-0001 / C-0001) e taxas de cartão.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {[
              { t: 'Venda à vista (Pix, débito, dinheiro)', d: '1 linha com o valor recebido. Parcela 1/1, Recorrência Única, Status Realizado.' },
              { t: 'Venda parcelada no cartão', d: 'Informe o Total de parcelas (ex.: 3) e o sistema cria automaticamente 1 linha por mês com o mesmo Código (V-0003).' },
              { t: 'Venda parcelada com antecipação', d: 'Lance 1 entrada pelo valor cheio e preencha o campo "Taxa" para gerar a saída automática em Impostos e taxas com o mesmo Código.' },
              { t: 'Sinal + restante (palestras e eventos)', d: '2 linhas com o mesmo Código: Parcela 1 de 2 (sinal) e Parcela 2 de 2 (restante).' },
              { t: 'Assinaturas da Patota Astral', d: '1 linha por cobrança mensal com Recorrência Mensal. Compras online pelo site já entram automaticamente.' },
              { t: 'Assinaturas internas (Canva, Google, IA)', d: 'Saída em Assinaturas internas. Use "Repetir nos próximos meses" para já projetar os meses futuros como Previsto.' },
              { t: 'Valores futuros (Previsto -> Realizado)', d: 'Quando o dinheiro entrar ou sair da conta, basta clicar no botão Previsto na tabela para mudar para Realizado.' },
              { t: 'Integração Site e Agenda', d: 'Toda venda aprovada no Mercado Pago e todo atendimento com valor fechado na Agenda são sincronizados aqui sem duplicidade.' }
            ].map((rule) => (
              <div key={rule.t} className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E5E0D8]">
                <div className="font-bold text-[#22205A]">{rule.t}</div>
                <p className="text-[#534D6B] mt-1 leading-relaxed">{rule.d}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== MODAL: NOVO / EDITAR LANÇAMENTO ==================== */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0E1329]/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full border border-[#E5E0D8] shadow-2xl overflow-hidden my-auto">
            <div className="bg-[#22205A] text-white px-6 py-4 flex items-center justify-between border-b-2 border-[#F0B55E]">
              <h3 className="font-heading text-lg font-bold">
                {editingId ? 'Editar Lançamento' : 'Novo Lançamento no Fluxo de Caixa'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitModal} className="p-6 space-y-4 text-xs">
              {/* Tipo Entrada / Saída */}
              <div className="grid grid-cols-2 gap-2">
                {(['Entrada', 'Saída'] as CashflowType[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        tipo: t,
                        categoria: t === 'Entrada' ? 'Venda de produtos' : 'Compra de materiais'
                      }))
                    }
                    className={`py-2.5 rounded-xl font-extrabold uppercase tracking-wider border cursor-pointer ${
                      formData.tipo === t
                        ? t === 'Entrada'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-rose-600 text-white border-rose-600'
                        : 'bg-[#FAF8F5] text-[#68638C] border-[#DCD6CC]'
                    }`}
                  >
                    {t === 'Entrada' ? '+ Entrada (Receita)' : '- Saída (Despesa)'}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-[#22205A] block mb-1">Data *</label>
                  <input
                    type="date"
                    required
                    value={formData.data}
                    onChange={(e) => setFormData({ ...formData, data: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#22205A] block mb-1">Categoria *</label>
                  <select
                    value={formData.categoria}
                    onChange={(e) => setFormData({ ...formData, categoria: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
                  >
                    {currentTypeCategories.map((c) => (
                      <option key={c.name} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-[#22205A] block mb-1">Produto / Serviço *</label>
                  <input
                    type="text"
                    list="cashflow-catalog-list"
                    required
                    placeholder="Ex.: Bússola Profissional, Canva"
                    value={formData.produtoServico}
                    onChange={(e) => {
                      const val = e.target.value;
                      const match = CASHFLOW_PRODUCT_CATALOG.find((p) => p.name.toLowerCase() === val.toLowerCase());
                      setFormData((prev) => ({
                        ...prev,
                        produtoServico: val,
                        ...(match && prev.tipo === 'Entrada'
                          ? {
                              categoria: match.category,
                              valorTotal: match.defaultPrice ? String(match.defaultPrice) : prev.valorTotal,
                              recorrencia: match.defaultRecurrence
                            }
                          : {})
                      }));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
                  />
                  <datalist id="cashflow-catalog-list">
                    {CASHFLOW_PRODUCT_CATALOG.map((p) => (
                      <option key={p.name} value={p.name} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="font-bold text-[#22205A] block mb-1">Valor total (R$) *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex.: 47,00"
                    value={formData.valorTotal}
                    onChange={(e) => setFormData({ ...formData, valorTotal: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5] font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-[#22205A] block mb-1">Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as CashflowStatus })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
                  >
                    <option value="Realizado">Realizado</option>
                    <option value="Previsto">Previsto</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-[#22205A] block mb-1">Forma de pagamento</label>
                  <select
                    value={formData.formaPagamento}
                    onChange={(e) => setFormData({ ...formData, formaPagamento: e.target.value as CashflowPaymentMethod })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm} value={pm}>{pm}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-[#22205A] block mb-1">Recorrência</label>
                  <select
                    value={formData.recorrencia}
                    onChange={(e) => setFormData({ ...formData, recorrencia: e.target.value as CashflowRecurrence })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
                  >
                    {RECURRENCE_OPTIONS.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="font-bold text-[#22205A] block mb-1">Cliente / Parceiro (CRM)</label>
                  <input
                    type="text"
                    list="cashflow-crm-clients"
                    placeholder="Nome do cliente ou fornecedor"
                    value={formData.clienteParceiro}
                    onChange={(e) => setFormData({ ...formData, clienteParceiro: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
                  />
                  <datalist id="cashflow-crm-clients">
                    {contacts.map((c) => (
                      <option key={c.id} value={c.fullName} />
                    ))}
                  </datalist>
                </div>

                {!editingId && (
                  <div>
                    <label className="font-bold text-[#22205A] block mb-1">Total de parcelas</label>
                    <input
                      type="number"
                      min={1}
                      max={24}
                      value={formData.totalParcelas}
                      onChange={(e) => setFormData({ ...formData, totalParcelas: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
                    />
                  </div>
                )}
              </div>

              {!editingId && formData.tipo === 'Entrada' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-[#FAF8F5] border border-[#E5E0D8]">
                  <div>
                    <label className="font-bold text-[#22205A] block mb-1">Taxa cartão/plataforma (opcional, R$)</label>
                    <input
                      type="text"
                      placeholder="Ex.: 2,50 (gera saída em Impostos e taxas)"
                      value={formData.taxaCartao}
                      onChange={(e) => setFormData({ ...formData, taxaCartao: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-lg border border-[#DCD6CC] bg-white"
                    />
                  </div>
                  {formData.recorrencia === 'Mensal' && (
                    <div>
                      <label className="font-bold text-[#22205A] block mb-1">Projetar quantos meses?</label>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={formData.repetirMeses}
                        onChange={(e) => setFormData({ ...formData, repetirMeses: e.target.value })}
                        className="w-full px-3 py-1.5 rounded-lg border border-[#DCD6CC] bg-white"
                      />
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="font-bold text-[#22205A] block mb-1">Observações</label>
                <input
                  type="text"
                  placeholder="Nota fiscal, combinados ou detalhes"
                  value={formData.observacoes}
                  onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#DCD6CC] font-bold text-[#68638C] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-xl bg-[#22205A] text-[#F0B55E] font-extrabold uppercase tracking-wider cursor-pointer"
                >
                  {editingId ? 'Salvar Alterações' : 'Confirmar Lançamento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
