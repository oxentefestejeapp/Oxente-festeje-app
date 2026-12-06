import React, { useState, useMemo, useEffect } from 'react';
import {
  FileText,
  Search,
  X,
  Calendar,
  Package,
  Sparkles,
  TrendingDown,
  MessageSquare,
  Pencil,
  Trash2
} from 'lucide-react';
import {
  Product,
  Sale,
  isAvulsoSale,
  getSaleCostInfo,
  getSaleAdjustments,
  getSaleAdjustmentsForDate
} from '../types';
import { playAppSound } from '../lib/audio';

interface SalesHistorySectionProps {
  sales: Sale[];
  products: Product[];
  isAdmin: boolean;
  viewedSaleId: string | null;
  annotatedSaleIds: string[];
  isDeleteModalOpen: boolean;
  onSelectSaleForReceipt: (sale: Sale) => void;
  onSendPedidoAnotado: (sale: Sale) => void;
  onEditSale: (sale: Sale) => void;
  onUpdateSale?: (updatedSale: Sale) => void;
  onRequestDeleteSale: (sale: Sale) => void;
}

const normalizeSearchText = (str?: string) =>
  (str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export const SalesHistorySection = React.memo(function SalesHistorySection({
  sales,
  products,
  isAdmin,
  viewedSaleId,
  annotatedSaleIds,
  isDeleteModalOpen,
  onSelectSaleForReceipt,
  onSendPedidoAnotado,
  onEditSale,
  onUpdateSale,
  onRequestDeleteSale
}: SalesHistorySectionProps) {
  const [salesSearchTerm, setSalesSearchTerm] = useState('');
  const [isSalesSearchEditable, setIsSalesSearchEditable] = useState(false);
  const salesSearchFieldName = useMemo(() => `ox_flt_${Math.random().toString(36).slice(2, 9)}`, []);

  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'yesterday' | '7days' | 'this_month' | 'custom'>('all');
  const [startDateStr, setStartDateStr] = useState('');
  const [endDateStr, setEndDateStr] = useState('');
  const [showOldDeliveredSales, setShowOldDeliveredSales] = useState(false);
  const [filterOnlyAvulso, setFilterOnlyAvulso] = useState(false);
  const [visibleSalesCount, setVisibleSalesCount] = useState(10);

  useEffect(() => {
    setVisibleSalesCount(10);
  }, [salesSearchTerm, dateFilter, startDateStr, endDateStr, filterOnlyAvulso]);

  useEffect(() => {
    if (isDeleteModalOpen) {
      setIsSalesSearchEditable(false);
    }
  }, [isDeleteModalOpen]);

  const avulsoSalesCount = useMemo(() => {
    return sales.filter(s => s.status !== 'Orçamento' && isAvulsoSale(s, products)).length;
  }, [sales, products]);

  const isDateWithinFilter = (targetD: Date) => {
    try {
      const now = new Date();
      const getBrazilDateString = (d: Date) =>
        d.toLocaleDateString('pt-BR', {
          timeZone: 'America/Sao_Paulo',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit'
        });

      if (dateFilter === 'all') return true;
      if (dateFilter === 'today') {
        return getBrazilDateString(targetD) === getBrazilDateString(now);
      } else if (dateFilter === 'yesterday') {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        return getBrazilDateString(targetD) === getBrazilDateString(yesterday);
      } else if (dateFilter === '7days') {
        const diffTime = Math.abs(now.getTime() - targetD.getTime());
        const diffDays = diffTime / (1000 * 60 * 60 * 24);
        return diffDays <= 7;
      } else if (dateFilter === 'this_month') {
        const diffTime = now.getTime() - targetD.getTime();
        const diffDays = diffTime / (1000 * 60 * 60 * 24);
        return diffDays <= 30 && diffDays >= -0.5;
      } else if (dateFilter === 'custom') {
        if (startDateStr) {
          const start = new Date(startDateStr + 'T00:00:00');
          if (targetD < start) return false;
        }
        if (endDateStr) {
          const end = new Date(endDateStr + 'T23:59:59');
          if (targetD > end) return false;
        }
        return true;
      }
      return true;
    } catch {
      return false;
    }
  };

  const filteredSales = useMemo(() => {
    const now = new Date();
    const getBrazilDateString = (date: Date) =>
      date.toLocaleDateString('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      });

    const todayBrStr = dateFilter === 'today' ? getBrazilDateString(now) : '';
    const yesterdayBrStr =
      dateFilter === 'yesterday'
        ? (() => {
            const y = new Date(now);
            y.setDate(y.getDate() - 1);
            return getBrazilDateString(y);
          })()
        : '';
    const customStartMs = dateFilter === 'custom' && startDateStr ? new Date(startDateStr + 'T00:00:00').getTime() : null;
    const customEndMs = dateFilter === 'custom' && endDateStr ? new Date(endDateStr + 'T23:59:59').getTime() : null;
    const nowMs = now.getTime();

    const checkMatchesFilter = (targetD: Date) => {
      if (dateFilter === 'all') return true;
      if (dateFilter === 'today') return getBrazilDateString(targetD) === todayBrStr;
      if (dateFilter === 'yesterday') return getBrazilDateString(targetD) === yesterdayBrStr;
      if (dateFilter === '7days') {
        const diffDays = Math.abs(nowMs - targetD.getTime()) / (1000 * 60 * 60 * 24);
        return diffDays <= 7;
      }
      if (dateFilter === 'this_month') {
        const diffDays = (nowMs - targetD.getTime()) / (1000 * 60 * 60 * 24);
        return diffDays <= 30 && diffDays >= -0.5;
      }
      if (dateFilter === 'custom') {
        const t = targetD.getTime();
        if (customStartMs !== null && t < customStartMs) return false;
        if (customEndMs !== null && t > customEndMs) return false;
        return true;
      }
      return true;
    };

    const rawTerm = salesSearchTerm.trim();
    const normalizedTerm = rawTerm ? normalizeSearchText(rawTerm) : '';
    const termWords = normalizedTerm ? normalizedTerm.split(/\s+/).filter(Boolean) : [];
    const cleanDigits = rawTerm ? rawTerm.replace(/\D/g, '') : '';

    return sales.filter((sale) => {
      if (sale.status === 'Orçamento') return false;
      if (filterOnlyAvulso && !isAvulsoSale(sale, products)) return false;

      if (dateFilter !== 'all') {
        try {
          const saleDate = new Date(sale.data);
          const baseMatches = checkMatchesFilter(saleDate);
          let hasMatchingAdj = false;
          if (!baseMatches) {
            const adjustments = getSaleAdjustments(sale);
            hasMatchingAdj = adjustments.some(adj => {
              try {
                return checkMatchesFilter(new Date(adj.data));
              } catch {
                return false;
              }
            });
          }
          if (!baseMatches && !hasMatchingAdj) return false;
        } catch (e) {
          console.error(e);
        }
      }

      if (!rawTerm) return true;

      const clientNorm = normalizeSearchText(sale.cliente);
      const matchName =
        clientNorm.includes(normalizedTerm) ||
        (termWords.length > 1 && termWords.every(w => clientNorm.includes(w)));

      const matchProduct = normalizeSearchText(sale.produtoNome).includes(normalizedTerm);

      const orderNorm = normalizeSearchText(sale.numeroPedido);
      const cleanOrder = sale.numeroPedido ? sale.numeroPedido.replace(/\D/g, '') : '';
      const matchOrderNum = Boolean(
        (sale.numeroPedido && orderNorm.includes(normalizedTerm)) ||
          (cleanDigits.length > 0 && (cleanOrder === cleanDigits || cleanOrder.includes(cleanDigits))) ||
          (sale.id && sale.id.toLowerCase().includes(normalizedTerm))
      );

      const cleanPhone = sale.telefoneCliente ? sale.telefoneCliente.replace(/\D/g, '') : '';
      const matchPhone = Boolean(cleanDigits.length >= 3 && cleanPhone.includes(cleanDigits));

      const matchItens = sale.itens
        ? sale.itens.some(item => normalizeSearchText(item.produtoNome).includes(normalizedTerm))
        : false;

      return matchName || matchProduct || matchOrderNum || matchPhone || matchItens;
    });
  }, [sales, products, filterOnlyAvulso, dateFilter, startDateStr, endDateStr, salesSearchTerm]);

  const otherDatesMatchesCount = useMemo(() => {
    const rawTerm = salesSearchTerm.trim();
    if (!rawTerm || dateFilter === 'all') return 0;

    const normalizedTerm = normalizeSearchText(rawTerm);
    const termWords = normalizedTerm.split(/\s+/).filter(Boolean);
    const cleanDigits = rawTerm.replace(/\D/g, '');

    const matchesOutside = sales.filter((sale) => {
      if (sale.status === 'Orçamento') return false;
      if (filterOnlyAvulso && !isAvulsoSale(sale, products)) return false;

      try {
        const saleDate = new Date(sale.data);
        const now = new Date();
        const getBrazilDateString = (date: Date) =>
          date.toLocaleDateString('pt-BR', {
            timeZone: 'America/Sao_Paulo',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
          });

        let isInPeriod = true;
        if (dateFilter === 'today') {
          isInPeriod = getBrazilDateString(saleDate) === getBrazilDateString(now);
        } else if (dateFilter === 'yesterday') {
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          isInPeriod = getBrazilDateString(saleDate) === getBrazilDateString(yesterday);
        } else if (dateFilter === '7days') {
          const diffDays = Math.abs(now.getTime() - saleDate.getTime()) / (1000 * 60 * 60 * 24);
          isInPeriod = diffDays <= 7;
        } else if (dateFilter === 'this_month') {
          const diffDays = (now.getTime() - saleDate.getTime()) / (1000 * 60 * 60 * 24);
          isInPeriod = diffDays <= 30 && diffDays >= -0.5;
        } else if (dateFilter === 'custom') {
          if (startDateStr && saleDate < new Date(startDateStr + 'T00:00:00')) isInPeriod = false;
          if (endDateStr && saleDate > new Date(endDateStr + 'T23:59:59')) isInPeriod = false;
        }

        if (isInPeriod) return false;
      } catch {
        return false;
      }

      const clientNorm = normalizeSearchText(sale.cliente);
      const matchName =
        clientNorm.includes(normalizedTerm) ||
        (termWords.length > 1 && termWords.every(w => clientNorm.includes(w)));
      const matchProduct = normalizeSearchText(sale.produtoNome).includes(normalizedTerm);
      const orderNorm = normalizeSearchText(sale.numeroPedido);
      const cleanOrder = sale.numeroPedido ? sale.numeroPedido.replace(/\D/g, '') : '';
      const matchOrderNum = Boolean(
        (sale.numeroPedido && orderNorm.includes(normalizedTerm)) ||
          (cleanDigits.length > 0 && (cleanOrder === cleanDigits || cleanOrder.includes(cleanDigits))) ||
          (sale.id && sale.id.toLowerCase().includes(normalizedTerm))
      );
      const cleanPhone = sale.telefoneCliente ? sale.telefoneCliente.replace(/\D/g, '') : '';
      const matchPhone = Boolean(cleanDigits.length >= 3 && cleanPhone.includes(cleanDigits));
      const matchItens = sale.itens
        ? sale.itens.some(item => normalizeSearchText(item.produtoNome).includes(normalizedTerm))
        : false;

      return matchName || matchProduct || matchOrderNum || matchPhone || matchItens;
    });

    return matchesOutside.length;
  }, [sales, salesSearchTerm, dateFilter, startDateStr, endDateStr, filterOnlyAvulso, products]);

  const displayedSales = useMemo(() => {
    const term = salesSearchTerm.toLowerCase().trim();
    const nowMs = Date.now();
    return filteredSales.filter(sale => {
      if (!term && dateFilter === 'all' && !showOldDeliveredSales) {
        if (sale.statusProducao === 'Entregue') {
          try {
            const diffDays = Math.abs(nowMs - new Date(sale.data).getTime()) / (1000 * 60 * 60 * 24);
            if (diffDays > 15) return false;
          } catch {}
        }
      }
      return true;
    });
  }, [filteredSales, salesSearchTerm, dateFilter, showOldDeliveredSales]);

  const sortedDisplayedSales = useMemo(() => {
    return [...displayedSales].sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());
  }, [displayedSales]);

  const metricsSales = useMemo(() => {
    if (!isAdmin) return [];
    return sales.filter((sale) => {
      if (sale.status === 'Orçamento') return false;
      try {
        const saleDate = new Date(sale.data);
        const baseMatches = isDateWithinFilter(saleDate);
        const adjustments = getSaleAdjustments(sale);
        const hasMatchingAdj = adjustments.some(adj => {
          try {
            return isDateWithinFilter(new Date(adj.data));
          } catch {
            return false;
          }
        });
        return baseMatches || hasMatchingAdj;
      } catch {
        return true;
      }
    });
  }, [isAdmin, sales, dateFilter, startDateStr, endDateStr]);

  const getTotalsAndProfit = useMemo(() => {
    if (!isAdmin) {
      return { revenue: 0, cost: 0, profit: 0, margin: 0, salesCount: 0 };
    }
    let totalRevenue = 0;
    let totalEstimatedCost = 0;
    let totalNetProfit = 0;
    let salesCount = 0;

    metricsSales.forEach(sale => {
      if (sale.status === 'Orçamento') return;

      const costInfo = getSaleCostInfo(sale, products);
      const totalSaleProfit = Math.max(0, sale.total - costInfo.totalCusto);
      const adjustments = getSaleAdjustments(sale);
      const sumAdjValor = adjustments.reduce((sum, a) => sum + (a.valorAdicional || 0), 0);
      const sumAdjProfit = adjustments.reduce((sum, a) => sum + (a.lucroAdicional || 0), 0);
      const sumAdjCusto = adjustments.reduce((sum, a) => sum + (a.custoAdicional || 0), 0);

      const baseSaleValue = Math.max(0, sale.total - sumAdjValor);
      const baseSaleProfit = Math.max(0, totalSaleProfit - sumAdjProfit);
      const baseSaleCost = Math.max(0, costInfo.totalCusto - sumAdjCusto);

      const saleDate = new Date(sale.data);
      const baseMatches = isDateWithinFilter(saleDate);

      let saleContributedRevenue = 0;
      let saleContributedCost = 0;
      let saleContributedProfit = 0;

      if (baseMatches) {
        saleContributedRevenue += baseSaleValue;
        saleContributedCost += baseSaleCost;
        saleContributedProfit += baseSaleProfit;
      }

      adjustments.forEach(adj => {
        try {
          const adjDate = new Date(adj.data);
          if (isDateWithinFilter(adjDate)) {
            saleContributedRevenue += adj.valorAdicional || 0;
            saleContributedCost += adj.custoAdicional || 0;
            saleContributedProfit += adj.lucroAdicional || 0;
          }
        } catch {}
      });

      if (saleContributedRevenue !== 0 || saleContributedProfit !== 0 || baseMatches) {
        totalRevenue += saleContributedRevenue;
        totalEstimatedCost += saleContributedCost;
        totalNetProfit += saleContributedProfit;
        salesCount += 1;
      }
    });

    const marginPercent = totalRevenue > 0 ? (totalNetProfit / totalRevenue) * 100 : 0;

    return {
      revenue: Number(totalRevenue.toFixed(2)),
      cost: Number(totalEstimatedCost.toFixed(2)),
      profit: Number(totalNetProfit.toFixed(2)),
      margin: Number(marginPercent.toFixed(1)),
      salesCount
    };
  }, [isAdmin, metricsSales, products, dateFilter, startDateStr, endDateStr]);

  return (
    <div className="lg:col-span-12 no-print bg-zinc-900 rounded-2xl border border-zinc-800/80 p-6 shadow-md w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-brand-pink/10 border border-brand-pink/20 rounded-lg text-brand-pink">
            <FileText className="h-5 w-5" />
          </div>
          <h2 className="font-display font-semibold text-xl text-zinc-100">Histórico de Vendas</h2>
        </div>
        <span className="self-start sm:self-auto text-xs bg-zinc-950 border border-zinc-800 px-2.5 py-1 rounded-full text-zinc-400 font-bold whitespace-nowrap">
          {sales.length.toLocaleString('pt-BR')} {sales.length === 1 ? 'venda registrada' : 'vendas registradas'}
        </span>
      </div>

      {/* Search Box */}
      {sales.length > 0 && (
        <div className="space-y-3 mb-5">
          <div className="relative">
            <span className="absolute left-3 top-2.5 text-zinc-500">
              <Search className="h-4 w-4" />
            </span>
            <input
              type="text"
              name={salesSearchFieldName}
              autoComplete="off"
              aria-autocomplete="none"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              data-lpignore="true"
              data-1p-ignore="true"
              data-bwignore="true"
              data-form-type="other"
              readOnly={!isSalesSearchEditable || isDeleteModalOpen}
              disabled={isDeleteModalOpen}
              onPointerDown={(e) => {
                if (!isDeleteModalOpen) {
                  e.currentTarget.readOnly = false;
                  setIsSalesSearchEditable(true);
                }
              }}
              onTouchStart={(e) => {
                if (!isDeleteModalOpen) {
                  e.currentTarget.readOnly = false;
                  setIsSalesSearchEditable(true);
                }
              }}
              onFocus={(e) => {
                if (!isDeleteModalOpen) {
                  e.currentTarget.readOnly = false;
                  setIsSalesSearchEditable(true);
                }
              }}
              onBlur={() => setIsSalesSearchEditable(false)}
              placeholder="Pesquisar por nome do cliente, telefone, produto ou pedido (#)..."
              value={salesSearchTerm}
              onChange={(e) => {
                if (!isSalesSearchEditable || isDeleteModalOpen) return;
                setSalesSearchTerm(e.target.value);
              }}
              className="w-full pl-9 pr-10 py-2 bg-black border border-zinc-850 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-pink/50 focus:border-brand-pink text-zinc-100 placeholder-zinc-650 text-xs transition-colors disabled:opacity-50"
            />
            {salesSearchTerm && (
              <button
                type="button"
                onClick={() => setSalesSearchTerm('')}
                className="absolute right-3 top-2 text-zinc-500 hover:text-zinc-200 transition-colors cursor-pointer p-1 rounded-md"
                title="Limpar pesquisa"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Banner avisando que há resultados fora do período selecionado */}
          {otherDatesMatchesCount > 0 && (
            <div className="flex items-center justify-between p-2.5 bg-brand-pink/10 border border-brand-pink/30 rounded-xl text-xs">
              <span className="text-zinc-300">
                🔍 Encontrado(s) <strong className="text-brand-pink">{otherDatesMatchesCount}</strong> pedido(s) correspondente(s) em <strong>outras datas</strong>.
              </span>
              <button
                type="button"
                onClick={() => setDateFilter('all')}
                className="px-3 py-1 bg-brand-pink text-black font-bold rounded-lg hover:bg-brand-pink/90 text-xs transition-colors cursor-pointer whitespace-nowrap ml-2 shadow-xs active:scale-95"
              >
                Ver todas as datas
              </button>
            </div>
          )}

          {/* Date Filters Row */}
          <div className="flex flex-wrap gap-2 items-center bg-black/30 p-2 border border-zinc-850/85 rounded-xl">
            <span className="text-[9px] font-black uppercase text-zinc-500 font-mono pl-1.5 select-none mr-1.5">Período:</span>
            <button
              type="button"
              onClick={() => setDateFilter('all')}
              className={`px-3 py-1.5 text-[10px] font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                dateFilter === 'all'
                  ? 'bg-brand-pink text-black shadow-md shadow-brand-pink/15 font-extrabold'
                  : 'text-zinc-400 hover:text-zinc-150 hover:bg-zinc-900/50'
              }`}
            >
              Tudo
            </button>
            <button
              type="button"
              onClick={() => setDateFilter('today')}
              className={`px-3 py-1.5 text-[10px] font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                dateFilter === 'today'
                  ? 'bg-brand-pink text-black shadow-md shadow-brand-pink/15 font-extrabold'
                  : 'text-zinc-400 hover:text-zinc-150 hover:bg-zinc-900/50'
              }`}
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => setDateFilter('yesterday')}
              className={`px-3 py-1.5 text-[10px] font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                dateFilter === 'yesterday'
                  ? 'bg-brand-pink text-black shadow-md shadow-brand-pink/15 font-extrabold'
                  : 'text-zinc-400 hover:text-zinc-150 hover:bg-zinc-900/50'
              }`}
            >
              Ontem
            </button>
            <button
              type="button"
              onClick={() => setDateFilter('7days')}
              className={`px-3 py-1.5 text-[10px] font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                dateFilter === '7days'
                  ? 'bg-brand-pink text-black shadow-md shadow-brand-pink/15 font-extrabold'
                  : 'text-zinc-400 hover:text-zinc-150 hover:bg-zinc-900/50'
              }`}
            >
              Esta Semana
            </button>
            <button
              type="button"
              onClick={() => setDateFilter('this_month')}
              className={`px-3 py-1.5 text-[10px] font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                dateFilter === 'this_month'
                  ? 'bg-brand-pink text-black shadow-md shadow-brand-pink/15 font-extrabold'
                  : 'text-zinc-400 hover:text-zinc-150 hover:bg-zinc-900/50'
              }`}
            >
              Este Mês
            </button>
            <button
              type="button"
              onClick={() => setDateFilter('custom')}
              className={`px-3 py-1.5 text-[10px] font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                dateFilter === 'custom'
                  ? 'bg-brand-pink text-black shadow-md shadow-brand-pink/15 font-extrabold'
                  : 'text-zinc-400 hover:text-zinc-150 hover:bg-zinc-900/50'
              }`}
            >
              <Calendar className="h-3 w-3 shrink-0" />
              Personalizado
            </button>

            {dateFilter === 'custom' && (
              <div className="flex items-center gap-1.5 sm:ml-auto animate-fade-in text-[10px] text-zinc-405 pr-1 py-1 sm:py-0 w-full sm:w-auto">
                <input
                  type="date"
                  value={startDateStr}
                  onChange={(e) => setStartDateStr(e.target.value)}
                  className="px-2 py-1 bg-black border border-zinc-800 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-pink text-zinc-200 text-[10px] font-mono h-6 shrink-0"
                />
                <span>até</span>
                <input
                  type="date"
                  value={endDateStr}
                  onChange={(e) => setEndDateStr(e.target.value)}
                  className="px-2 py-1 bg-black border border-zinc-800 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-pink text-zinc-200 text-[10px] font-mono h-6 shrink-0"
                />
              </div>
            )}

            {/* Avulso Orders Filter Button (Admin only) */}
            {isAdmin && (
              <button
                type="button"
                onClick={() => setFilterOnlyAvulso(prev => !prev)}
                className={`px-3 py-1.5 text-[10px] font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 border sm:ml-auto ${
                  filterOnlyAvulso
                    ? 'bg-purple-600 text-white border-purple-400 shadow-md shadow-purple-900/30 font-extrabold'
                    : 'bg-purple-950/30 text-purple-300 border-purple-900/50 hover:bg-purple-900/40 hover:text-purple-100 hover:border-purple-600'
                }`}
                title="Filtrar e exibir apenas pedidos tirados como avulso para conferir custos e lucros"
              >
                <Package className="h-3.5 w-3.5 text-purple-300" />
                <span>Pedidos Avulsos ({avulsoSalesCount})</span>
                {filterOnlyAvulso && (
                  <span className="bg-white/20 text-white text-[9px] px-1.5 py-0.2 rounded-full font-mono">
                    Ativo ✕
                  </span>
                )}
              </button>
            )}
          </div>

          {/* Optional Show Old Delivered Sales Toggle */}
          {dateFilter === 'all' && (
            <div className="flex items-center pl-1.5 select-none animate-fade-in">
              <label className="flex items-center gap-2 cursor-pointer group text-[10px] font-bold text-zinc-450 hover:text-zinc-200 transition-colors">
                <input
                  type="checkbox"
                  checked={showOldDeliveredSales}
                  onChange={(e) => setShowOldDeliveredSales(e.target.checked)}
                  className="rounded border-zinc-800 bg-black text-brand-pink focus:ring-brand-pink/35 h-3.5 w-3.5 cursor-pointer accent-brand-pink"
                />
                <span>Exibir entregues antigos (+15 dias) no histórico completo</span>
              </label>
            </div>
          )}

          {/* Financial Performance Overview for main registered user only */}
          {isAdmin && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-zinc-950/30 p-3.5 border border-zinc-850/60 rounded-xl animate-fade-in select-none text-left">
              <div>
                <span className="block text-[9px] text-zinc-500 uppercase font-black tracking-wider">Faturado Período</span>
                <span className="text-sm font-bold text-zinc-200">R$ {getTotalsAndProfit.revenue.toFixed(2)}</span>
              </div>
              <div>
                <span className="block text-[9px] text-zinc-500 uppercase font-black tracking-wider">Quant. Vendas</span>
                <span className="text-sm font-bold text-blue-400">{getTotalsAndProfit.salesCount}</span>
              </div>
              <div>
                <span className="block text-[9px] text-zinc-500 uppercase font-black tracking-wider">Custo Estimado</span>
                <span className="text-sm font-bold text-zinc-400">R$ {getTotalsAndProfit.cost.toFixed(2)}</span>
              </div>
              <div>
                <span className="block text-[9px] text-zinc-500 uppercase font-black tracking-wider">Lucro Estimado</span>
                <span className="text-sm font-bold text-brand-pink">R$ {getTotalsAndProfit.profit.toFixed(2)}</span>
              </div>
              <div>
                <span className="block text-[9px] text-zinc-500 uppercase font-black tracking-wider">Margem Líquida</span>
                <span className="text-sm font-bold text-emerald-450">{getTotalsAndProfit.margin.toFixed(1)}%</span>
              </div>
            </div>
          )}
        </div>
      )}

      {sales.length === 0 ? (
        <div className="p-6 text-center text-zinc-500 text-sm">
          Nenhuma venda registrada ainda no sistema.
        </div>
      ) : displayedSales.length === 0 ? (
        <div className="p-8 text-center bg-black/25 rounded-xl border border-dashed border-zinc-850 space-y-2.5">
          <p className="text-zinc-300 text-sm font-semibold">Nenhum resultado encontrado</p>
          <p className="text-xs text-zinc-500 max-w-md mx-auto">
            {salesSearchTerm
              ? `Nenhuma venda encontrada para "${salesSearchTerm}" no período selecionado.`
              : 'Tente redefinir a busca por cliente, produto ou período para encontrar registros históricos.'}
          </p>
          {otherDatesMatchesCount > 0 && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setDateFilter('all')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-brand-pink text-black text-xs font-bold rounded-xl hover:bg-brand-pink/90 transition-all cursor-pointer shadow-xs active:scale-95"
              >
                <span>Exibir {otherDatesMatchesCount} venda(s) encontrada(s) em outras datas</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div
          className="max-h-[550px] overflow-y-auto pr-1 custom-scrollbar border border-zinc-850/60 rounded-xl bg-black/10"
          onScroll={(e) => {
            const target = e.currentTarget;
            if (target.scrollHeight - target.scrollTop <= target.clientHeight + 60) {
              if (visibleSalesCount < displayedSales.length) {
                setVisibleSalesCount(prev => Math.min(prev + 25, displayedSales.length));
              }
            }
          }}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-zinc-300 border-collapse">
              <thead>
                <tr className="border-b border-zinc-800 text-zinc-500 font-medium sticky top-0 bg-zinc-900 z-10">
                  <th className="py-2.5 px-3 font-semibold">Cliente</th>
                  <th className="py-2.5 font-semibold">Produto</th>
                  <th className="py-2.5 font-semibold text-center">Quant.</th>
                  <th className="py-2.5 font-semibold text-right">Total</th>
                  <th className="py-2.5 font-semibold text-right pr-3">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/40">
                {sortedDisplayedSales.slice(0, visibleSalesCount).map((sale) => {
                  const isActive = viewedSaleId === sale.id;
                  const costInfo = getSaleCostInfo(sale, products);
                  return (
                    <tr
                      key={sale.id}
                      onClick={() => onSelectSaleForReceipt(sale)}
                      className={`hover:bg-zinc-800/30 transition-colors cursor-pointer select-none ${
                        isActive ? 'bg-brand-pink/10 font-semibold text-brand-pink border-l-2 border-brand-pink' : ''
                      }`}
                      title="Clique neste pedido para visualizar o recibo térmico"
                    >
                      <td className="py-3 px-3 max-w-[125px] truncate">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-zinc-100">{sale.cliente}</span>
                          {sale.numeroPedido ? (
                            <span
                              className="bg-zinc-800 text-brand-pink text-[9px] font-mono px-1 py-0.5 rounded tracking-wider leading-none"
                              title={`Número do Pedido: ${sale.numeroPedido}`}
                            >
                              #{sale.numeroPedido}
                            </span>
                          ) : (
                            <span className="bg-amber-950/45 text-amber-450 border border-amber-900/40 text-[8.5px] font-bold font-sans px-1.5 py-0.5 rounded uppercase tracking-wider leading-none">
                              Orçamento
                            </span>
                          )}
                        </div>
                        {sale.telefoneCliente && (
                          <div className="text-[10px] text-zinc-500 font-mono mt-0.5" title={sale.telefoneCliente}>
                            {sale.telefoneCliente}
                          </div>
                        )}
                        {sale.dataRetirada && (
                          <div className="text-[10px] text-amber-500 font-mono font-medium mt-0.5 flex items-center gap-1" title="Data planejada de retirada">
                            <span>📅</span>
                            <span>{new Date(sale.dataRetirada + 'T12:00:00').toLocaleDateString('pt-BR')}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-3 max-w-[155px] truncate text-zinc-200">
                        <div className="font-semibold truncate" title={sale.produtoNome}>{sale.produtoNome}</div>
                        {sale.itens && sale.itens.length > 0 && (
                          <div
                            className="text-[10px] text-zinc-500 truncate mt-0.5"
                            title={sale.itens.map(it => `${it.quantidade}x ${it.produtoNome}`).join(', ')}
                          >
                            {sale.itens.map(it => `${it.quantidade}x ${it.produtoNome}`).join(', ')}
                          </div>
                        )}

                        {/* Status de Produção */}
                        {sale.status === 'Orçamento' ? (
                          <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-md mt-1 border border-amber-950/40 bg-amber-955/20 text-amber-400">
                            📄 Orçamento
                          </span>
                        ) : sale.statusProducao ? (
                          <span
                            className={`inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-md mt-1 border border-zinc-800 ${
                              sale.statusProducao === 'Agendado'
                                ? 'bg-blue-900/10 text-blue-400 border-blue-900/30'
                                : sale.statusProducao === 'Em Produção'
                                ? 'bg-amber-900/10 text-amber-400 border-amber-900/30'
                                : sale.statusProducao === 'Pronto para Retirada'
                                ? 'bg-purple-900/10 text-purple-400 border-purple-900/30 animate-pulse-slow'
                                : sale.statusProducao === 'Agendado para Entrega'
                                ? 'bg-sky-950/20 text-sky-400 border-sky-800/30 font-bold'
                                : 'bg-emerald-900/10 text-emerald-400 border-emerald-900/30'
                            }`}
                          >
                            {sale.statusProducao === 'Agendado'
                              ? '📅 Agendado'
                              : sale.statusProducao === 'Em Produção'
                              ? '🔨 Em Produção'
                              : sale.statusProducao === 'Pronto para Retirada'
                              ? '✨ Pronto'
                              : sale.statusProducao === 'Agendado para Entrega'
                              ? '🚚 Agendado Entrega'
                              : '🤝 Entregue'}
                          </span>
                        ) : null}

                        {/* Badge Sinalizador de Preço de Custo e Identificação (Visível apenas para Administrador) */}
                        {isAdmin && (
                          <div className="mt-1 flex flex-wrap items-center gap-1">
                            {costInfo.isAvulso ? (
                              <span
                                className={`inline-flex items-center gap-1 text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border leading-tight ${
                                  costInfo.hasExplicitCost
                                    ? 'bg-purple-950/80 text-purple-200 border-purple-800/80 shadow-[0_0_8px_rgba(168,85,247,0.15)]'
                                    : 'bg-amber-950/80 text-amber-300 border-amber-700/80 animate-pulse'
                                }`}
                                title={
                                  costInfo.hasExplicitCost
                                    ? `📦 Pedido Avulso\n• Custo total: R$ ${costInfo.totalCusto.toFixed(2)}\n• Lucro líquido: R$ ${costInfo.lucro.toFixed(2)} (${costInfo.margem}%)\n• Status do custo: Informado manualmente (OK)`
                                    : `📦 Pedido Avulso com Custo Estimado (R$ ${costInfo.totalCusto.toFixed(2)})\n• Clique no botão "Editar Custo" ao lado para conferir ou ajustar o custo real se necessário!`
                                }
                              >
                                <Package className="h-3 w-3 text-purple-400 shrink-0" />
                                <span>📦 Avulso</span>
                                <span className="text-zinc-500 font-sans">•</span>
                                <span className="text-amber-300/90 font-mono">Custo R$ {costInfo.totalCusto.toFixed(2)}</span>
                                {costInfo.hasExplicitCost ? (
                                  <span className="text-emerald-400 text-[8px] bg-emerald-950/80 border border-emerald-800/60 px-1 py-0.2 rounded font-sans ml-0.5" title="Preço de custo conferido">
                                    ✓ OK
                                  </span>
                                ) : (
                                  <span className="text-amber-300 text-[8px] bg-amber-950/80 border border-amber-700/60 px-1 py-0.2 rounded font-sans font-bold ml-0.5 underline" title="Recomenda-se conferir o preço de custo">
                                    Revisar
                                  </span>
                                )}
                              </span>
                            ) : (
                              <span
                                className="inline-flex items-center gap-1 text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border leading-tight bg-zinc-900/90 text-zinc-300 border-zinc-750/90 shadow-sm"
                                title={`🏷️ Pedido do Catálogo\n• Custo total: R$ ${costInfo.totalCusto.toFixed(2)}\n• Lucro líquido: R$ ${costInfo.lucro.toFixed(2)} (${costInfo.margem}%)\n• Baseado no cadastro de produtos`}
                              >
                                <span className="text-zinc-400 font-sans">Custo</span>
                                <span className="text-zinc-200 font-mono">R$ {costInfo.totalCusto.toFixed(2)}</span>
                                {costInfo.hasExplicitCost ? (
                                  <span className="text-emerald-400 text-[8px] bg-emerald-950/80 border border-emerald-800/60 px-1 py-0.2 rounded font-sans ml-0.5" title="Preço de custo cadastrado no catálogo">
                                    ✓ OK
                                  </span>
                                ) : (
                                  <span className="text-zinc-400 text-[8px] bg-zinc-800/80 border border-zinc-700 px-1 py-0.2 rounded font-sans ml-0.5" title="Custo calculado pelo catálogo (estimado)">
                                    Catálogo
                                  </span>
                                )}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 text-center font-bold">{sale.quantidade}</td>
                      <td className="py-3 text-right">
                        <div className="font-bold text-zinc-100">R$ {sale.total.toFixed(2)}</div>
                        {sale.status === 'Orçamento' ? (
                          <div className="text-[10px] text-zinc-500 font-medium font-mono">Proposta</div>
                        ) : sale.valorFaltante && sale.valorFaltante > 0 ? (
                          <div className="text-[10px] text-red-400 font-semibold font-mono" title={`Faltando: R$ ${sale.valorFaltante.toFixed(2)}`}>
                            Falta: R$ {sale.valorFaltante.toFixed(2)}
                          </div>
                        ) : (
                          <div className="text-[9px] text-emerald-500 opacity-85 font-medium" title="Pago integralmente">
                            Pago
                          </div>
                        )}
                        {isAdmin && (
                          <div
                            className={`text-[9px] font-mono font-bold mt-0.5 flex items-center justify-end gap-1 ${
                              costInfo.isAvulso ? 'text-purple-300' : 'text-emerald-400/90'
                            }`}
                            title={`Lucro líquido calculado: R$ ${costInfo.lucro.toFixed(2)} (Margem: ${costInfo.margem}%)`}
                          >
                            <span className="text-[8px] text-zinc-500 font-normal uppercase">Lucro:</span>
                            <span className="font-bold">R$ {costInfo.lucro.toFixed(2)}</span>
                          </div>
                        )}

                        {(() => {
                          const ajustes = getSaleAdjustments(sale);
                          if (ajustes.length === 0) return null;
                          const now = new Date();
                          const todayAdjustments = getSaleAdjustmentsForDate(sale, now);
                          if (todayAdjustments.length > 0) {
                            const todayLucroInc = todayAdjustments.reduce((sum, a) => sum + (a.lucroAdicional || 0), 0);
                            if (Math.abs(todayLucroInc) < 0.005) return null;
                            const isPositive = todayLucroInc >= 0;
                            const formattedVal = Math.abs(todayLucroInc).toFixed(2);
                            return (
                              <div
                                className={`mt-1 text-[8.5px] font-mono px-1.5 py-0.5 rounded inline-flex items-center gap-1 shadow-sm border ${
                                  isPositive
                                    ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700/60'
                                    : 'bg-rose-950/80 text-rose-300 border-rose-700/60'
                                }`}
                                title={todayAdjustments
                                  .map(
                                    a =>
                                      `${a.descricao || 'Ajuste'}: ${a.valorAdicional >= 0 ? '+' : ''}R$ ${a.valorAdicional.toFixed(2)} (${a.lucroAdicional >= 0 ? '+' : ''}R$ ${a.lucroAdicional.toFixed(2)} no lucro)`
                                  )
                                  .join('\n')}
                              >
                                {isPositive ? (
                                  <Sparkles className="h-2.5 w-2.5 text-emerald-400 shrink-0" />
                                ) : (
                                  <TrendingDown className="h-2.5 w-2.5 text-rose-400 shrink-0" />
                                )}
                                <span>
                                  {isPositive ? '+' : '-'}R$ {formattedVal} lucro hoje
                                </span>
                              </div>
                            );
                          }
                          return null;
                        })()}
                      </td>
                      <td className="py-3 text-right pr-3">
                        <div className="flex flex-col-reverse sm:flex-row gap-1.5 items-end sm:items-center justify-end">
                          {(() => {
                            const isAnnotated = sale.pedidoAnotado || annotatedSaleIds.includes(sale.id);
                            return (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSendPedidoAnotado(sale);
                                }}
                                className={`px-2 py-1 border rounded-md text-[10px] font-bold transition-colors cursor-pointer flex items-center gap-1 shrink-0 ${
                                  isAnnotated
                                    ? 'bg-orange-950/20 border-orange-550 text-orange-400 hover:text-orange-300 hover:border-orange-400'
                                    : 'bg-zinc-950 border-zinc-800 hover:border-emerald-500 text-zinc-300 hover:text-emerald-400'
                                }`}
                                title={isAnnotated ? 'Aviso enviado! Clique novamente para reenviar se desejar' : 'Mandar confirmação via WhatsApp'}
                              >
                                <MessageSquare className={`h-3 w-3 ${isAnnotated ? 'text-orange-500' : 'text-emerald-500'}`} />
                                <span>{isAnnotated ? 'Avisado / Anotado' : 'Pedido Anotado'}</span>
                              </button>
                            );
                          })()}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onEditSale(sale);
                            }}
                            className={`px-2 py-1 border rounded-md text-[10px] font-bold transition-colors cursor-pointer flex items-center gap-1 shrink-0 ${
                              isAdmin && costInfo.isAvulso && !costInfo.hasExplicitCost
                                ? 'bg-amber-950/50 border-amber-500/60 text-amber-300 hover:bg-amber-900/60 hover:text-amber-100 hover:border-amber-400'
                                : isAdmin && costInfo.isAvulso
                                ? 'bg-purple-950/50 border-purple-700/60 text-purple-300 hover:border-purple-400 hover:text-purple-100'
                                : 'bg-zinc-950 border-zinc-805 hover:border-brand-pink text-zinc-300 hover:text-brand-pink'
                            }`}
                            title={isAdmin && costInfo.isAvulso ? 'Editar pedido e conferir/corrigir preço de custo dos itens avulsos' : 'Editar pedido'}
                          >
                            <Pencil className="h-3 w-3" />
                            <span>{isAdmin && costInfo.isAvulso && !costInfo.hasExplicitCost ? 'Editar Custo' : 'Editar'}</span>
                          </button>
                          {sale.statusProducao === 'Pronto para Retirada' && sale.avisoProntoSended && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const confirmSched = window.confirm(`Deseja agendar a entrega do pedido de ${sale.cliente}?`);
                                if (confirmSched) {
                                  playAppSound('success');
                                  if (onUpdateSale) {
                                    onUpdateSale({
                                      ...sale,
                                      statusProducao: 'Agendado para Entrega',
                                      status: 'Pago total',
                                      valorPago: sale.total,
                                      valorFaltante: 0
                                    });
                                  }
                                }
                              }}
                              className="px-2 py-1 bg-purple-950/45 border border-purple-800 hover:border-purple-400 text-purple-300 hover:text-purple-100 rounded-md text-[10px] font-bold transition-colors cursor-pointer flex items-center gap-1 shrink-0 animate-pulse-slow font-sans"
                            >
                              <span>🚚 Agendar Entrega</span>
                            </button>
                          )}
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                (document.activeElement as HTMLElement | null)?.blur?.();
                                setIsSalesSearchEditable(false);
                                onRequestDeleteSale(sale);
                              }}
                              className="px-2 py-1 bg-zinc-950 border border-zinc-805 hover:border-red-500 text-zinc-400 hover:text-red-400 rounded-md text-[10px] font-bold transition-colors cursor-pointer flex items-center gap-1 shrink-0 active:scale-95"
                              title="Excluir este pedido permanentemente do sistema"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>Excluir</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {sortedDisplayedSales.length > visibleSalesCount && (
            <div className="py-3 px-4 flex flex-col sm:flex-row items-center justify-center gap-2 text-[10px] text-zinc-500 font-bold border-t border-zinc-800/45 bg-zinc-950/20 select-none">
              <span>
                Exibindo {visibleSalesCount} de {sortedDisplayedSales.length} vendas
              </span>
              <button
                type="button"
                onClick={() => setVisibleSalesCount(prev => Math.min(prev + 25, sortedDisplayedSales.length))}
                className="px-3 py-1 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 rounded-lg text-[10px] font-extrabold cursor-pointer transition-colors"
              >
                Carregar mais (+25)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
});
