/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Módulo: Gestão de Cupons de Desconto (Painel de Controles)
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Tag,
  Plus,
  Copy,
  CheckCircle2,
  AlertCircle,
  Edit2,
  Trash2,
  Power,
  Percent,
  Ticket
} from 'lucide-react';
import {
  CouponItem,
  CouponScope,
  subscribeCoupons,
  saveCouponItem,
  deleteCouponItem,
  normalizeCouponCode
} from '../../../services/couponService';

const SCOPE_LABELS: Record<CouponScope, string> = {
  todos: 'Todos os Serviços',
  bussola: 'Bússola',
  patota: 'Patota Astral',
  atendimento: 'Atendimentos',
  loja: 'Lojinha'
};

const SCOPE_PATHS: Record<CouponScope, string> = {
  todos: '/bussola',
  bussola: '/bussola',
  patota: '/patota',
  atendimento: '/atendimentos',
  loja: '/lojinha'
};

export const OperationsCoupons: React.FC = () => {
  const [coupons, setCoupons] = useState<CouponItem[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<Partial<CouponItem> | null>(null);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeCoupons(setCoupons);
    return () => unsub();
  }, []);

  const stats = useMemo(() => {
    const total = coupons.length;
    const active = coupons.filter((c) => c.isActive).length;
    const totalUses = coupons.reduce((acc, c) => acc + (Number(c.usedCount) || 0), 0);
    const totalDiscount = coupons.reduce((acc, c) => acc + (Number(c.totalDiscountGiven) || 0), 0);
    return { total, active, totalUses, totalDiscount };
  }, [coupons]);

  const handleOpenNew = () => {
    setEditing({
      code: '',
      description: '',
      discountType: 'percent',
      discountValue: 10,
      applicableTo: 'todos',
      maxUses: 0,
      usedCount: 0,
      totalDiscountGiven: 0,
      isActive: true,
      expiresAt: ''
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      await saveCouponItem(editing);
      setNotification({ type: 'success', text: `Cupom "${normalizeCouponCode(editing.code || '')}" salvo com sucesso!` });
      setIsModalOpen(false);
      setEditing(null);
    } catch (err: any) {
      setNotification({ type: 'error', text: err?.message || 'Erro ao salvar cupom.' });
    }
  };

  const handleToggleActive = async (coupon: CouponItem) => {
    try {
      await saveCouponItem({ ...coupon, isActive: !coupon.isActive });
      setNotification({
        type: 'success',
        text: `Cupom "${coupon.code}" ${!coupon.isActive ? 'ativado' : 'desativado'}.`
      });
    } catch {
      setNotification({ type: 'error', text: 'Erro ao alterar status do cupom.' });
    }
  };

  const handleDelete = async (coupon: CouponItem) => {
    if (!window.confirm(`Deseja realmente excluir o cupom "${coupon.code}"?`)) return;
    try {
      await deleteCouponItem(coupon.id);
      setNotification({ type: 'success', text: `Cupom "${coupon.code}" removido.` });
    } catch {
      setNotification({ type: 'error', text: 'Erro ao remover cupom.' });
    }
  };

  const handleCopyLink = (coupon: CouponItem) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://casa6-seven.vercel.app';
    const path = SCOPE_PATHS[coupon.applicableTo] || '/bussola';
    const url = `${origin}${path}?cupom=${encodeURIComponent(coupon.code)}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedId(coupon.id);
    setNotification({ type: 'success', text: `Link copiado: ${url}` });
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6 animate-fadeIn text-[#22205A]">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E5E0D8] pb-4">
        <div>
          <div className="flex items-center gap-2 text-[#D99426] text-xs font-bold uppercase tracking-widest">
            <Ticket className="h-4 w-4" />
            <span>Operações &bull; Promoções & Fidelização</span>
          </div>
          <h2 className="text-2xl font-heading font-black text-[#22205A] mt-1">
            Cupons de Desconto
          </h2>
          <p className="text-xs sm:text-sm text-[#68638C]">
            Crie, edite e acompanhe em tempo real quantas vezes cada cupom foi utilizado nos checkouts de Bússola, Patota, Atendimentos e Lojinha.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenNew}
          className="py-2.5 px-4 rounded-xl bg-[#22205A] hover:bg-[#1B1948] text-[#F0B55E] font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-xs cursor-pointer self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Novo Cupom</span>
        </button>
      </div>

      {notification && (
        <div
          className={`p-3.5 rounded-xl flex items-center gap-2.5 text-xs sm:text-sm font-semibold ${
            notification.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
          )}
          <span>{notification.text}</span>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5E0D8] rounded-2xl p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-[#68638C]">Cupons Ativos</div>
          <div className="text-2xl font-heading font-black text-emerald-600 mt-1">{stats.active}</div>
          <div className="text-[11px] text-[#8C87A3]">de {stats.total} cadastrados</div>
        </div>

        <div className="bg-white border border-[#E5E0D8] rounded-2xl p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-[#68638C]">Total de Usos</div>
          <div className="text-2xl font-heading font-black text-[#22205A] mt-1">{stats.totalUses}</div>
          <div className="text-[11px] text-[#8C87A3]">compras com desconto</div>
        </div>

        <div className="bg-white border border-[#E5E0D8] rounded-2xl p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-[#68638C]">Descontos Concedidos</div>
          <div className="text-2xl font-heading font-black text-[#D99426] mt-1">
            R$ {stats.totalDiscount.toFixed(2).replace('.', ',')}
          </div>
          <div className="text-[11px] text-[#8C87A3]">economia gerada</div>
        </div>

        <div className="bg-white border border-[#E5E0D8] rounded-2xl p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-[#68638C]">Cupom Aniversário</div>
          <div className="text-2xl font-heading font-black text-purple-700 mt-1">NIVER15</div>
          <div className="text-[11px] text-[#8C87A3]">15% OFF automático</div>
        </div>
      </div>

      {/* Tabela de Cupons */}
      <div className="bg-white border border-[#E5E0D8] rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF8F5] border-b border-[#E5E0D8] text-[10px] font-bold uppercase tracking-wider text-[#68638C]">
              <tr>
                <th className="py-3 px-4">Código</th>
                <th className="py-3 px-4">Descrição</th>
                <th className="py-3 px-4">Desconto</th>
                <th className="py-3 px-4">Válido Para</th>
                <th className="py-3 px-4 text-center">Utilizações</th>
                <th className="py-3 px-4 text-right">Total Desconto</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EBE1]">
              {coupons.map((c) => (
                <tr key={c.id} className="hover:bg-[#FAF8F5] transition-colors">
                  <td className="py-3 px-4">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#22205A] text-[#F0B55E] font-mono font-extrabold text-xs">
                      <Tag className="h-3 w-3" />
                      {c.code}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[#22205A]">{c.description}</div>
                    {c.expiresAt && (
                      <div className="text-[10px] text-[#8C87A3]">
                        Validade: {c.expiresAt.split('-').reverse().join('/')}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4 font-bold text-emerald-700">
                    {c.discountType === 'percent'
                      ? `${c.discountValue}% OFF`
                      : `R$ ${Number(c.discountValue).toFixed(2).replace('.', ',')} OFF`}
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FAF6EE] border border-[#E5D9C5] text-[#22205A]">
                      {SCOPE_LABELS[c.applicableTo] || 'Todos'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center font-bold text-[#22205A]">
                    {c.usedCount || 0} / {c.maxUses > 0 ? c.maxUses : '∞'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-[#68638C]">
                    R$ {Number(c.totalDiscountGiven || 0).toFixed(2).replace('.', ',')}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(c)}
                      className={`!min-h-0 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border cursor-pointer ${
                        c.isActive
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-500 border-slate-200'
                      }`}
                    >
                      <Power className="h-2.5 w-2.5" />
                      {c.isActive ? 'Ativo' : 'Inativo'}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopyLink(c)}
                        title="Copiar link direto com cupom aplicado"
                        className="p-1.5 rounded-lg bg-[#FAF8F5] border border-[#E5E0D8] text-[#22205A] hover:bg-[#22205A] hover:text-[#F0B55E] transition-colors cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(c);
                          setIsModalOpen(true);
                        }}
                        title="Editar cupom"
                        className="p-1.5 rounded-lg text-[#554F70] hover:text-[#22205A] cursor-pointer"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(c)}
                        title="Excluir cupom"
                        className="p-1.5 rounded-lg text-red-500 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Criar / Editar Cupom */}
      {isModalOpen && editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white border border-[#E5E0D8] rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#F0EBE1] pb-3">
              <h3 className="font-heading text-base font-bold text-[#22205A] flex items-center gap-2">
                <Percent className="h-4 w-4 text-[#D99426]" />
                {editing.id ? 'Editar Cupom' : 'Novo Cupom de Desconto'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-[#68638C] hover:text-[#22205A] text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-[#22205A] mb-1">Código do Cupom *</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: NIVER15, PATOTA10"
                  value={editing.code || ''}
                  onChange={(e) => setEditing({ ...editing, code: normalizeCouponCode(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5] font-mono font-bold uppercase"
                />
              </div>

              <div>
                <label className="block font-bold text-[#22205A] mb-1">Descrição</label>
                <input
                  type="text"
                  placeholder="Ex: Desconto especial de aniversário"
                  value={editing.description || ''}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#22205A] mb-1">Tipo de Desconto</label>
                  <select
                    value={editing.discountType || 'percent'}
                    onChange={(e) => setEditing({ ...editing, discountType: e.target.value as 'percent' | 'fixed' })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
                  >
                    <option value="percent">Percentual (%)</option>
                    <option value="fixed">Valor Fixo (R$)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[#22205A] mb-1">
                    Valor ({editing.discountType === 'fixed' ? 'R$' : '%'}) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={editing.discountType === 'fixed' ? 5000 : 95}
                    step="0.01"
                    required
                    value={editing.discountValue ?? 10}
                    onChange={(e) => setEditing({ ...editing, discountValue: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#22205A] mb-1">Válido Para</label>
                  <select
                    value={editing.applicableTo || 'todos'}
                    onChange={(e) => setEditing({ ...editing, applicableTo: e.target.value as CouponScope })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
                  >
                    <option value="todos">Todos os Serviços</option>
                    <option value="bussola">Apenas Bússola</option>
                    <option value="patota">Apenas Patota Astral</option>
                    <option value="atendimento">Apenas Atendimentos</option>
                    <option value="loja">Apenas Lojinha</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[#22205A] mb-1">Limite de Usos (0 = ∞)</label>
                  <input
                    type="number"
                    min={0}
                    value={editing.maxUses ?? 0}
                    onChange={(e) => setEditing({ ...editing, maxUses: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#22205A] mb-1">Data de Validade (opcional)</label>
                <input
                  type="date"
                  value={editing.expiresAt || ''}
                  onChange={(e) => setEditing({ ...editing, expiresAt: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#F0EBE1]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-[#68638C] hover:bg-[#FAF8F5] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#22205A] hover:bg-[#1B1948] text-[#F0B55E] font-bold uppercase tracking-wider cursor-pointer"
                >
                  Salvar Cupom
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
