import React, { useState, useMemo } from 'react';
import { Activity, Sparkles, TrendingUp, CheckSquare } from 'lucide-react';
import { motion } from 'motion/react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Product, Sale, getSaleCostInfo, getSaleAdjustments } from '../types';
import { playAppSound, getIsAudioMuted } from '../lib/audio';

interface SalesRevenueDashboardProps {
  sales: Sale[];
  products: Product[];
}

const CustomTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const faturamentoVal = payload[0].payload.value;
    const lucroVal = payload[0].payload.profit !== undefined ? payload[0].payload.profit : 0;
    return (
      <div className="bg-zinc-950 border border-zinc-800 p-2.5 rounded-lg shadow-xl text-xs font-sans space-y-1.5">
        <p className="text-zinc-400 font-semibold mb-1">Dia {payload[0].payload.date}</p>
        <div className="flex items-center justify-between gap-4">
          <span className="text-zinc-500 font-medium">Faturamento:</span>
          <span className="text-brand-pink font-bold">
            R$ {faturamentoVal.toFixed(2)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-zinc-500 font-medium">Lucro Estimado:</span>
          <span className="text-emerald-450 font-bold">
            R$ {lucroVal.toFixed(2)}
          </span>
        </div>
      </div>
    );
  }
  return null;
};

export const SalesRevenueDashboard = React.memo(function SalesRevenueDashboard({
  sales,
  products
}: SalesRevenueDashboardProps) {
  const [billingPeriod, setBillingPeriod] = useState<7 | 15 | 30>(7);
  const [metricStartDate, setMetricStartDate] = useState<string>(() => {
    const local = new Date();
    const year = local.getFullYear();
    const month = String(local.getMonth() + 1).padStart(2, '0');
    const day = String(local.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  });

  const chartData = useMemo(() => {
    const dataMap: { [dateStr: string]: { value: number; profit: number } } = {};

    for (let i = billingPeriod - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toLocaleDateString('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        day: '2-digit',
        month: '2-digit'
      });
      dataMap[dateStr] = { value: 0, profit: 0 };
    }

    sales.forEach(sale => {
      if (sale.status === 'Orçamento') return;
      try {
        const costInfo = getSaleCostInfo(sale, products);
        const saleCost = costInfo.totalCusto;
        const totalSaleProfit = Math.max(0, sale.total - saleCost);

        const adjustments = getSaleAdjustments(sale);
        const sumAdjValor = adjustments.reduce((sum, a) => sum + (a.valorAdicional || 0), 0);
        const sumAdjProfit = adjustments.reduce((sum, a) => sum + (a.lucroAdicional || 0), 0);

        const baseSaleValue = Math.max(0, sale.total - sumAdjValor);
        const baseSaleProfit = Math.max(0, totalSaleProfit - sumAdjProfit);

        const saleDate = new Date(sale.data);
        if (!isNaN(saleDate.getTime())) {
          const dateStr = saleDate.toLocaleDateString('pt-BR', {
            timeZone: 'America/Sao_Paulo',
            day: '2-digit',
            month: '2-digit'
          });
          if (dataMap[dateStr] !== undefined) {
            dataMap[dateStr].value += baseSaleValue;
            dataMap[dateStr].profit += baseSaleProfit;
          }
        }

        adjustments.forEach(adj => {
          try {
            const adjDate = new Date(adj.data);
            if (!isNaN(adjDate.getTime())) {
              const adjDateStr = adjDate.toLocaleDateString('pt-BR', {
                timeZone: 'America/Sao_Paulo',
                day: '2-digit',
                month: '2-digit'
              });
              if (dataMap[adjDateStr] !== undefined) {
                dataMap[adjDateStr].value += adj.valorAdicional || 0;
                dataMap[adjDateStr].profit += adj.lucroAdicional || 0;
              }
            }
          } catch {}
        });
      } catch (err) {
        console.error(err);
      }
    });

    return Object.keys(dataMap).map(date => ({
      date,
      value: Number(dataMap[date].value.toFixed(2)),
      profit: Number(dataMap[date].profit.toFixed(2))
    }));
  }, [sales, billingPeriod, products]);

  const {
    todayRevenue,
    todayProfit,
    averageDailyRevenue,
    peakRevenueDay,
    chartTotalRevenue,
    chartTotalProfit
  } = useMemo(() => {
    const todayStr = new Date().toLocaleDateString('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit'
    });
    const match = chartData.find(d => d.date === todayStr);
    const totalRev = chartData.reduce((acc, curr) => acc + curr.value, 0);
    const totalProf = chartData.reduce((acc, curr) => acc + (curr.profit || 0), 0);
    const peak = chartData.length === 0
      ? { date: '-', value: 0 }
      : chartData.reduce((max, curr) => (curr.value > max.value ? curr : max), { date: '-', value: 0 });

    return {
      todayRevenue: match ? match.value : 0,
      todayProfit: match ? match.profit : 0,
      averageDailyRevenue: chartData.length === 0 ? 0 : Number((totalRev / chartData.length).toFixed(2)),
      peakRevenueDay: peak,
      chartTotalRevenue: totalRev,
      chartTotalProfit: totalProf
    };
  }, [chartData]);

  const activeOrdersCount = useMemo(() => {
    return sales.filter(s => s.status !== 'Orçamento' && s.statusProducao !== 'Entregue').length;
  }, [sales]);

  const closedOrdersCount = useMemo(() => {
    if (!metricStartDate) return 0;
    const start = new Date(metricStartDate + 'T00:00:00');
    return sales.filter(sale => {
      if (sale.status === 'Orçamento') return false;
      const saleDate = new Date(sale.data);
      return saleDate >= start;
    }).length;
  }, [sales, metricStartDate]);

  const monthlyRevenue = useMemo(() => {
    const now = new Date();
    return sales
      .filter(sale => {
        if (sale.status === 'Orçamento') return false;
        try {
          const saleDate = new Date(sale.data);
          return saleDate.getMonth() === now.getMonth() && saleDate.getFullYear() === now.getFullYear();
        } catch {
          return false;
        }
      })
      .reduce((sum, sale) => sum + sale.total, 0);
  }, [sales]);

  const waitingPickupCount = useMemo(() => {
    return sales.filter(sale => sale.statusProducao === 'Pronto para Retirada' && sale.status !== 'Orçamento').length;
  }, [sales]);

  const criticalStockCount = useMemo(() => {
    return products.filter(product => {
      if (!product) return false;
      if (product.adicional || product.estoqueInfinito) return false;
      const qty = product.estoque ?? 0;
      return qty < 10;
    }).length;
  }, [products]);

  return (
    <div className="lg:col-span-12 no-print bg-zinc-900 border border-zinc-800/80 rounded-2xl p-6 shadow-xl relative overflow-hidden">
      {/* Subtle glowing shadow behind */}
      <div className="absolute top-0 right-0 w-80 h-80 bg-brand-pink/5 rounded-full filter blur-[80px] pointer-events-none" />

      {/* Bento Grid de Indicadores Rápidos (KPIs) com Glassmorphism */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6 relative z-10">
        {/* Card 1: Faturamento do Mês */}
        <div className="relative overflow-hidden bg-zinc-950/40 backdrop-blur-md border border-zinc-800/60 rounded-2xl p-4.5 shadow-lg group hover:border-brand-pink/30 transition-all duration-300">
          <div className="absolute top-0 right-0 w-24 h-24 bg-brand-pink/5 rounded-full filter blur-xl pointer-events-none group-hover:bg-brand-pink/10 transition-colors" />
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] text-zinc-400 uppercase font-bold tracking-wider block font-mono">Faturamento do Mês</span>
            <span className="text-sm p-1.5 bg-brand-pink/10 rounded-xl text-brand-pink">💰</span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-black text-white font-sans tracking-tight">
              R$ {monthlyRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <span className="text-[9px] text-zinc-500 font-bold block mt-1.5">vendas aprovadas no mês corrente</span>
        </div>

        {/* Card 2: Aguardando Retirada */}
        <div className="relative overflow-hidden bg-zinc-950/40 backdrop-blur-md border border-zinc-800/60 rounded-2xl p-4.5 shadow-lg group hover:border-amber-500/30 transition-all duration-300">
          <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-full filter blur-xl pointer-events-none group-hover:bg-amber-500/10 transition-colors" />
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] text-zinc-400 uppercase font-bold tracking-wider block font-mono">Aguardando Retirada</span>
            <span className="text-sm p-1.5 bg-amber-500/10 rounded-xl text-amber-500">📦</span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-black text-amber-400 font-sans tracking-tight">
              {waitingPickupCount} {waitingPickupCount === 1 ? 'Pacote' : 'Pacotes'}
            </span>
          </div>
          <span className="text-[9px] text-zinc-500 font-bold block mt-1.5">prontos aguardando cliente retirar</span>
        </div>

        {/* Card 3: Estoques Críticos */}
        <div className="relative overflow-hidden bg-zinc-950/40 backdrop-blur-md border border-zinc-800/60 rounded-2xl p-4.5 shadow-lg group hover:border-red-500/30 transition-all duration-300">
          <div className="absolute top-0 right-0 w-24 h-24 bg-red-500/5 rounded-full filter blur-xl pointer-events-none group-hover:bg-red-500/10 transition-colors" />
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] text-zinc-400 uppercase font-bold tracking-wider block font-mono">Estoques Críticos</span>
            <span className="text-sm p-1.5 bg-red-500/10 rounded-xl text-red-500">🚨</span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-black text-red-400 font-sans tracking-tight">
              {criticalStockCount} {criticalStockCount === 1 ? 'Produto' : 'Produtos'}
            </span>
          </div>
          <span className="text-[9px] text-zinc-500 font-bold block mt-1.5">estoque menor que 10 ou negativo</span>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 relative z-10">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-brand-pink/10 border border-brand-pink/20 rounded-xl text-brand-pink shadow-inner shadow-brand-pink/5">
            <Activity className="h-5.5 w-5.5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display font-black text-lg text-zinc-100 tracking-tight">Desempenho de Faturamento</h2>
              <span className="text-[9px] font-bold bg-brand-pink/10 border border-brand-pink/20 text-brand-pink px-2 py-0.5 rounded-full select-none uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="h-2.5 w-2.5" /> Premium Model
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">Visão analítica de faturamento diário</p>
          </div>
        </div>

        {/* Interactive Period Switcher */}
        <div className="flex bg-zinc-950 p-1 border border-zinc-850 rounded-xl self-start sm:self-auto shadow-inner select-none relative">
          {[7, 15, 30].map((period) => (
            <button
              key={period}
              type="button"
              onClick={() => {
                setBillingPeriod(period as 7 | 15 | 30);
                if (!getIsAudioMuted()) playAppSound('complete');
              }}
              className={`py-1 px-3.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 relative z-10 ${
                billingPeriod === period
                  ? 'text-black font-black'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {billingPeriod === period && (
                <motion.div
                  layoutId="billingPeriodIndicator"
                  className="absolute inset-0 bg-brand-pink rounded-lg -z-10 shadow-lg shadow-brand-pink/15"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              {period} Dias
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-end relative z-10">
        {/* Chart Area */}
        <div className="md:col-span-8 bg-black/40 border border-zinc-850/50 p-4 rounded-xl min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 px-2">
            <div className="flex items-center gap-3">
              <span className="text-[10.5px] text-zinc-500 font-bold uppercase tracking-wider flex items-center gap-1.5 font-mono">
                <TrendingUp className="h-3.5 w-3.5 text-brand-pink" /> Fluxo Diário
              </span>
              <div className="flex items-center gap-2 text-[10px]">
                <span className="inline-block w-2 h-2 rounded-full bg-brand-pink"></span>
                <span className="text-zinc-450 font-semibold">Faturamento</span>
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-450 ml-1"></span>
                <span className="text-zinc-450 font-semibold">Lucro</span>
              </div>
            </div>
            <div className="flex flex-col items-end text-xs text-zinc-400 font-bold font-mono">
              <span>
                Faturamento total:{' '}
                <span className="text-brand-pink font-extrabold text-xs font-sans">
                  R$ {chartTotalRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </span>
              <span>
                Lucro total:{' '}
                <span className="text-emerald-450 font-extrabold text-xs font-sans">
                  R$ {chartTotalProfit.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </span>
            </div>
          </div>
          <div className="relative h-56 w-full min-w-0">
            <ResponsiveContainer width="100%" height={224} minWidth={0}>
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ec4899" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#ec4899" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f1f22" vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke="#52525b"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  dy={8}
                  fontFamily="JetBrains Mono"
                />
                <YAxis
                  stroke="#52525b"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => `R$ ${val}`}
                  dx={-8}
                  fontFamily="JetBrains Mono"
                />
                <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#52525b', strokeWidth: 1, strokeDasharray: '3 3' }} />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#ec4899"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#colorRevenue)"
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="profit"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#colorProfit)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Premium Bento Grid KPIs */}
        <div className="md:col-span-4 space-y-4 self-stretch flex flex-col justify-between">
          {/* Today's revenue & Today's profit */}
          <div className="group border border-emerald-500/15 hover:border-emerald-500/25 bg-emerald-500/[0.01] hover:bg-emerald-500/[0.03] rounded-xl p-4 transition-all duration-300">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] text-zinc-500 uppercase font-black tracking-wider block font-mono">Faturamento de Hoje</span>
              <span className="text-[9px] font-extrabold bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded tracking-wide">AO VIVO</span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-black text-emerald-400 font-sans tracking-tight">
                  R$ {todayRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </span>
                <span className="text-[10px] text-zinc-500 font-bold">faturado</span>
              </div>
              <div className="text-right">
                <span className="text-[9px] uppercase font-bold text-zinc-400 block font-mono">Lucro de Hoje</span>
                <span
                  className="text-base font-black text-emerald-300 font-sans"
                  title="Lucro total gerado hoje, incluindo vendas e acréscimos adicionados hoje a pedidos anteriores"
                >
                  R$ {todayProfit.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>

          {/* Average Daily */}
          <div className="group border border-zinc-800 hover:border-zinc-700 bg-zinc-950/30 hover:bg-zinc-950/55 rounded-xl p-4 transition-all duration-300">
            <span className="text-[10px] text-zinc-500 uppercase font-bold tracking-wider block mb-1.5 font-mono">
              Média Diária ({billingPeriod}D)
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-zinc-150 tracking-tight font-sans">
                R$ {averageDailyRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          {/* Peak Revenue day */}
          <div className="group border border-zinc-800 hover:border-zinc-700 bg-zinc-950/30 hover:bg-zinc-950/55 rounded-xl p-4 transition-all duration-300">
            <span className="text-[10px] text-zinc-500 uppercase font-bold tracking-wider block mb-1.5 font-mono">Pico do Período</span>
            <div className="flex items-center justify-between">
              <span className="text-lg font-bold text-zinc-200">
                R$ {peakRevenueDay.value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
              <span className="text-[10px] font-bold text-zinc-500 bg-zinc-900 border border-zinc-800 px-2 py-0.5 rounded font-mono">
                Dia {peakRevenueDay.date}
              </span>
            </div>
          </div>

          {/* Active Pipeline Orders */}
          <div className="group border border-amber-500/15 hover:border-amber-500/25 bg-amber-500/[0.01] hover:bg-amber-500/[0.03] rounded-xl p-4 transition-all duration-300">
            <span className="text-[10px] text-zinc-500 uppercase font-black tracking-wider block mb-1.5 font-mono">Pipeline em Andamento</span>
            <div className="flex items-center justify-between">
              <span className="text-xl font-black text-amber-400">
                {activeOrdersCount} {activeOrdersCount === 1 ? 'Pedido' : 'Pedidos'}
              </span>
              <span className="text-[10px] font-extrabold text-amber-500/80 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded tracking-wide font-mono">
                ATIVOS
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Closed Orders Metric Section */}
      <div
        id="closed-orders-metric-container"
        className="mt-8 pt-6 border-t border-zinc-850/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10"
      >
        <div className="flex items-center gap-3">
          <div
            id="closed-orders-icon-badge"
            className="p-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400 shadow-sm shadow-emerald-500/5"
          >
            <CheckSquare className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-[10px] text-zinc-500 uppercase font-black tracking-wider font-mono">
              Filtro de Pedidos Fechados
            </span>
            <span id="closed-orders-count-value" className="text-[15px] font-extrabold text-emerald-400 mt-0.5 block">
              {closedOrdersCount} {closedOrdersCount === 1 ? 'pedido fechado' : 'pedidos fechados'} no filtro
            </span>
          </div>
        </div>

        <div
          id="closed-orders-date-selector"
          className="flex items-center gap-2.5 bg-black/50 px-3.5 py-2 rounded-xl border border-zinc-800/80 shadow-md"
        >
          <span className="text-[10.5px] text-zinc-400 font-bold select-none uppercase tracking-wider font-mono">
            Início do Filtro:
          </span>
          <input
            id="metric-start-date-picker"
            type="date"
            value={metricStartDate}
            onChange={(e) => setMetricStartDate(e.target.value)}
            className="px-3 py-1 bg-zinc-950 border border-zinc-800 hover:border-zinc-700/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-pink/40 text-zinc-200 text-xs font-mono h-8 cursor-pointer transition-colors"
          />
        </div>
      </div>
    </div>
  );
});
