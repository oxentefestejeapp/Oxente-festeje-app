/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface PricingTier {
  quantidadeMinima: number;
  preco: number;
}

export interface ProductColor {
  nome: string;
  estoque: number;
}

export interface Product {
  id: string;
  nome: string;
  preco: number;
  estoque: number;
  cores?: ProductColor[]; // Supports individual stock counts per color
  imagemBase64?: string; // Stored as data URL (base64) for robust local storage persistence
  imagem?: string;
  categoria?: string;
  estoqueInfinito?: boolean;
  precoCusto?: number;
  faixasPreco?: PricingTier[];
  adicional?: boolean;
  conferido?: boolean;
  prazoUrgencia?: number;
  linkedProductId?: string;
  custoAtualizadoEm?: string;
  precoAtualizadoEm?: string;
  precoAnteriorCusto?: number;
  precoAnteriorVenda?: number;
  historicoCustos?: Array<{ dataAte: string; custo: number }>;
  historicoPrecos?: Array<{ dataAte: string; preco: number; faixasPreco?: PricingTier[] }>;
}

export type PaymentMethod = 'Pix' | 'Dinheiro' | 'Cartão de Crédito' | 'Cartão de Débito';

export interface SaleItem {
  id: string; // unique identifier or product ID
  produtoId: string;
  produtoNome: string;
  nome?: string;
  precoUn: number;
  quantidade: number;
  total: number;
  corSelecionada?: string; // Optional track color chosen for this item
  custoUn?: number; // Historical unit cost snapshot
  isAvulso?: boolean;
  comprado?: boolean; // Marca se o insumo/produto deste item já foi comprado
  compradoEm?: string; // Data e hora ISO em que foi marcado como comprado
}

export interface SaleProfitAdjustment {
  id: string;
  data: string; // ISO datetime when the addition was saved
  valorAdicional: number; // Increment in sale total
  custoAdicional: number; // Increment in total item costs
  lucroAdicional: number; // Increment in estimated profit (valorAdicional - custoAdicional)
  descricao?: string; // Description of items added, e.g. "Adicionado: Porcelana (1 un.)"
  editadoPorEmail?: string;
}

export interface SaleOriginalValues {
  cliente: string;
  telefoneCliente?: string;
  documentoCliente?: string;
  cpfCnpj?: string;
  produtoNome: string;
  total: number;
  formaPagamento: PaymentMethod;
  valorPago?: number;
  valorFaltante?: number;
  numeroPedido?: string;
  statusProducao?: 'Agendado' | 'Em Produção' | 'Pronto para Retirada' | 'Agendado para Entrega' | 'Entregue';
  itens?: SaleItem[];
  notasInternas?: string;
  turnoEntrega?: 'Manhã' | 'Tarde';
  pedidoVinculoNumero?: string;
  corSelecionada?: string;
  temTaxaUrgencia?: boolean;
  ajustesLucro?: SaleProfitAdjustment[];
}

export interface Sale {
  id: string;
  cliente: string;
  telefoneCliente?: string;
  documentoCliente?: string; // CPF ou CNPJ do comprador (opcional para recibo)
  cpfCnpj?: string; // Sinônimo para compatibilidade
  produtoId: string;
  produtoNome: string;
  precoUn: number;
  quantidade: number;
  total: number;
  formaPagamento: PaymentMethod;
  data: string; // ISO datetime string
  valorPago?: number;
  valorFaltante?: number;
  numeroPedido?: string;
  status?: 'Pendente' | 'Concluído' | 'Pago total' | 'Orçamento';
  itens?: SaleItem[];
  criadoPorEmail?: string;
  dataRetirada?: string; // Format YYYY-MM-DD
  statusProducao?: 'Agendado' | 'Em Produção' | 'Pronto para Retirada' | 'Agendado para Entrega' | 'Entregue';
  designerId?: 'designer1' | 'designer2' | 'admin' | null;
  statusArte?: 'Pendente' | 'Arte Finalizada';
  puxadoPor?: string;
  puxadoEm?: string;
  observacoesDesign?: string;
  foiAlterado?: boolean;
  removerDoDesign?: boolean;
  editadoPorEmail?: string;
  editadoEm?: string;
  arteFinalizadaPorEmail?: string;
  arteFinalizadaEm?: string;
  clienteAprovouLayout?: boolean;
  clienteAprovouLayoutEm?: string; // Data e hora ISO em que o cliente confirmou a aprovação do layout
  valoresOriginais?: SaleOriginalValues;
  notasInternas?: string;
  pedidoAnotado?: boolean;
  avisoProntoSended?: boolean;
  valorPagoAntesConcluir?: number;
  valorFaltanteAntesConcluir?: number;
  statusProducaoAntesConcluir?: 'Agendado' | 'Em Produção' | 'Pronto para Retirada' | 'Agendado para Entrega' | 'Entregue';
  turnoEntrega?: 'Manhã' | 'Tarde';
  referralCode?: string;
  indicadoCodigo?: string;
  descontoReferral?: number;
  cashbackGasto?: number;
  referralSended?: boolean;
  updatedAt?: string;
  pendingSync?: boolean;
  bloqueadoLembrete?: boolean;
  dataAvisoAtraso?: string; // Format YYYY-MM-DD when delayed reminder was sent
  pedidoVinculoNumero?: string;
  corSelecionada?: string;
  custoUn?: number;
  isAvulso?: boolean;
  descontoPercent?: number;
  descontoValor?: number;
  temTaxaUrgencia?: boolean;
  ajustesLucro?: SaleProfitAdjustment[];
}

export interface StoreInfo {
  nome: string;
  instagram: string;
  telefone: string;
  endereco: string;
  whatsappTemplate?: string;
}

export interface InstagramPost {
  id: string | number;
  imageUrl: string;
  likes: string;
  comments: number;
  caption: string;
  tag: string;
  link: string;
  categoria?: string;
  createdAt?: string;
}

export function getProductUnitPrice(product: Product, quantity: number): number {
  let price = product.preco || 0;
  if (product.faixasPreco && product.faixasPreco.length > 0) {
    // Default to the tier with the lowest minimum quantity
    let lowestMinQtyTier = product.faixasPreco[0];
    for (const f of product.faixasPreco) {
      if (f.quantidadeMinima < lowestMinQtyTier.quantidadeMinima) {
        lowestMinQtyTier = f;
      }
    }
    price = lowestMinQtyTier.preco;

    let highestMinQty = 0;
    for (const f of product.faixasPreco) {
      if (quantity >= f.quantidadeMinima && f.quantidadeMinima > highestMinQty) {
        price = f.preco;
        highestMinQty = f.quantidadeMinima;
      }
    }
  }
  return price;
}

export function getProductUnitCost(product: Product, unitPrice: number): number {
  if (product.precoCusto !== undefined && product.precoCusto !== null && !isNaN(product.precoCusto)) {
    return product.precoCusto;
  }
  const baseCatalogPrice = product.preco || (product.faixasPreco && product.faixasPreco.length > 0 ? product.faixasPreco[0].preco : unitPrice);
  return baseCatalogPrice * 0.62; // fallback based on catalog base price when cost is not configured
}

function normalizeStr(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // remove accents
    .toLowerCase()
    .replace(/^adicional:\s*/i, '')
    .replace(/[^a-z0-9]/g, ' ') // remove special chars
    .replace(/\s+/g, ' ')
    .trim();
}

export function findMatchingProduct(
  produtoId: string | undefined,
  produtoNome: string | undefined,
  products: Product[]
): Product | undefined {
  if (!products || products.length === 0) return undefined;

  // 1. Direct ID match
  if (produtoId && !produtoId.startsWith('avulso-') && produtoId !== 'produto-avulso') {
    const directMatch = products.find(p => p.id === produtoId);
    if (directMatch) return directMatch;
  }

  if (!produtoNome) return undefined;
  const normItemName = normalizeStr(produtoNome);
  if (!normItemName) return undefined;

  // 2. Exact normalized name match
  const exactNameMatch = products.find(p => normalizeStr(p.nome) === normItemName);
  if (exactNameMatch) return exactNameMatch;

  // 3. Substring name match (e.g. "Taça de Gin 500ml" vs "Taça de Gin")
  const partialMatch = products.find(p => {
    const normProdName = normalizeStr(p.nome);
    if (!normProdName) return false;
    return normProdName.includes(normItemName) || normItemName.includes(normProdName);
  });
  if (partialMatch) return partialMatch;

  // 4. Overlap scoring match (finds best candidate sharing key words)
  const STOP_WORDS = new Set(['de', 'da', 'do', 'dos', 'das', 'com', 'para', 'por', 'sem', 'em', 'a', 'o', 'e', 'ou', 'no', 'na']);
  const itemWords = normItemName
    .split(' ')
    .filter(w => w.length > 2 && !STOP_WORDS.has(w));

  if (itemWords.length > 0) {
    let bestMatch: Product | undefined = undefined;
    let maxScore = 0;

    for (const p of products) {
      const normProdName = normalizeStr(p.nome);
      if (!normProdName) continue;
      
      const prodWords = new Set(
        normProdName
          .split(' ')
          .filter(w => w.length > 2 && !STOP_WORDS.has(w))
      );

      let score = 0;
      for (const w of itemWords) {
        if (prodWords.has(w) || normProdName.includes(w)) {
          score += 1;
        }
      }

      if (score > maxScore) {
        maxScore = score;
        bestMatch = p;
      }
    }

    if (bestMatch && maxScore >= 1) {
      return bestMatch;
    }
  }

  return undefined;
}

function parseToBrazilDateString(dateVal: any): string {
  if (!dateVal) return '';
  if (dateVal instanceof Date) {
    if (isNaN(dateVal.getTime())) return '';
    return dateVal.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  }
  const str = String(dateVal).trim();
  let d = new Date(str);
  if (!isNaN(d.getTime())) {
    return d.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  }
  const brMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (brMatch) {
    const day = brMatch[1].padStart(2, '0');
    const month = brMatch[2].padStart(2, '0');
    const year = brMatch[3];
    d = new Date(`${year}-${month}-${day}T12:00:00`);
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
    }
  }
  return '';
}

export function calculateSaleItemUnitCost(
  item: { produtoId?: string; produtoNome?: string; nome?: string; precoUn: number; custoUn?: number; isAvulso?: boolean },
  saleDateStr: string,
  products: Product[]
): number {
  if (item.produtoId === 'taxacartao-service') {
    return item.precoUn;
  }
  const isService = item.produtoId?.endsWith('-service');
  if (isService) {
    return 0;
  }

  const isAvulso = isAvulsoItem(item);

  // 1. Explicit snapshot priority:
  // If the sale item ALREADY has a recorded custoUn (from when the sale was made),
  // PRESERVE IT! Never overwrite closed or historical orders with subsequent catalog product cost changes.
  if (item.custoUn !== undefined && item.custoUn !== null && !isNaN(item.custoUn) && item.custoUn >= 0) {
    return item.custoUn;
  }

  // 2. If item is an AVULSO product, fallback to 62% estimate if no custom cost was set
  if (isAvulso) {
    return item.precoUn * 0.62;
  }

  // 3. For registered catalog products: find the matching product in the catalog
  const nameToMatch = item.produtoNome || item.nome;
  const matchingProduct = findMatchingProduct(item.produtoId, nameToMatch, products);

  if (matchingProduct) {
    const saleDateClean = parseToBrazilDateString(saleDateStr);
    const todayClean = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });

    // Check historical cost records if available
    if (matchingProduct.historicoCustos && matchingProduct.historicoCustos.length > 0 && saleDateClean) {
      const historicalEntry = matchingProduct.historicoCustos.find(h => {
        const hDate = parseToBrazilDateString(h.dataAte);
        return hDate && saleDateClean <= hDate;
      });
      if (historicalEntry && historicalEntry.custo !== undefined && historicalEntry.custo !== null && !isNaN(historicalEntry.custo) && historicalEntry.custo >= 0) {
        return historicalEntry.custo;
      }
    }

    // If sale date is strictly in the past (before today) and the cost was modified today or later
    const isPastSale = saleDateClean && todayClean && saleDateClean < todayClean;
    if (isPastSale && matchingProduct.custoAtualizadoEm) {
      const updateDateClean = parseToBrazilDateString(matchingProduct.custoAtualizadoEm);
      if (updateDateClean && saleDateClean < updateDateClean) {
        // Cost was changed after this sale occurred - do not retroactively alter closed past sales!
        if (matchingProduct.precoAnteriorCusto !== undefined && matchingProduct.precoAnteriorCusto !== null && !isNaN(matchingProduct.precoAnteriorCusto) && matchingProduct.precoAnteriorCusto >= 0) {
          return matchingProduct.precoAnteriorCusto;
        }
      }
    }

    // For new sales, sales from the current day onwards, or if product cost is configured:
    if (matchingProduct.precoCusto !== undefined && matchingProduct.precoCusto !== null && !isNaN(matchingProduct.precoCusto) && matchingProduct.precoCusto >= 0) {
      return matchingProduct.precoCusto;
    }

    const baseCatalogPrice = matchingProduct.preco || (matchingProduct.faixasPreco && matchingProduct.faixasPreco.length > 0 ? matchingProduct.faixasPreco[0].preco : 0);
    if (baseCatalogPrice > 0) {
      return baseCatalogPrice * 0.62;
    }
  }

  return item.precoUn * 0.62;
}

export function isAvulsoItem(item: { id?: string; produtoId?: string; produtoNome?: string; nome?: string; isAvulso?: boolean }) {
  if (!item) return false;
  if (item.isAvulso === true) return true;
  if (item.produtoId === 'produto-avulso' || item.produtoId?.startsWith('avulso-')) return true;
  if (item.id?.startsWith('avulso-') || item.id?.startsWith('item-avulso-')) return true;
  return false;
}

export function isAvulsoSale(sale: Sale, _products?: Product[]) {
  if (!sale) return false;
  if (sale.isAvulso === true) return true;
  if (sale.produtoId === 'produto-avulso' || sale.produtoId?.startsWith('avulso-')) {
    return true;
  }
  if (sale.id?.startsWith('avulso-') || sale.id?.startsWith('sale-avulso-')) {
    return true;
  }
  if (sale.itens && sale.itens.length > 0) {
    return sale.itens.some(item => isAvulsoItem(item));
  }
  return false;
}

export interface SaleCostInfo {
  isAvulso: boolean;
  hasExplicitCost: boolean;
  totalCusto: number;
  lucro: number;
  margem: number;
  itemsCount: number;
  avulsoItemsCount: number;
}

export function getSaleCostInfo(sale: Sale, products: Product[] = []): SaleCostInfo {
  if (!sale) {
    return {
      isAvulso: false,
      hasExplicitCost: false,
      totalCusto: 0,
      lucro: 0,
      margem: 0,
      itemsCount: 0,
      avulsoItemsCount: 0
    };
  }

  const isAvulso = isAvulsoSale(sale, products);
  let totalCusto = 0;
  let hasExplicitCost = true;
  let itemsCount = 0;
  let avulsoItemsCount = 0;

  if (sale.itens && sale.itens.length > 0) {
    sale.itens.forEach(item => {
      const isItemAvulso = isAvulsoItem(item);
      const unitCost = calculateSaleItemUnitCost(item, sale.data, products);
      // @ts-ignore
      const q = typeof item.quantidade === 'number' ? item.quantidade : (typeof item.quantity === 'number' ? item.quantity : 1);
      
      const nameToMatch = item.produtoNome || item.nome;
      const prod = findMatchingProduct(item.produtoId, nameToMatch, products);
      const hasItemExplicitCost = (item.custoUn !== undefined && item.custoUn !== null && !isNaN(item.custoUn) && item.custoUn >= 0)
        || (!isItemAvulso && prod && prod.precoCusto !== undefined && prod.precoCusto !== null && prod.precoCusto >= 0);

      if (!hasItemExplicitCost) {
        hasExplicitCost = false;
      }

      if (isItemAvulso) {
        avulsoItemsCount += q;
      }
      itemsCount += q;
      totalCusto += unitCost * q;
    });
  } else {
    const prod = findMatchingProduct(sale.produtoId, sale.produtoNome, products);
    const hasItemExplicitCost = (sale.custoUn !== undefined && sale.custoUn !== null && !isNaN(sale.custoUn) && sale.custoUn >= 0)
      || (!isAvulso && prod && prod.precoCusto !== undefined && prod.precoCusto !== null && prod.precoCusto >= 0);

    hasExplicitCost = Boolean(hasItemExplicitCost);
    const unitCost = calculateSaleItemUnitCost({ produtoId: sale.produtoId, produtoNome: sale.produtoNome, precoUn: sale.precoUn || 0, custoUn: sale.custoUn, isAvulso: sale.isAvulso }, sale.data, products);
    const q = sale.quantidade || 1;
    totalCusto = unitCost * q;
    itemsCount = q;
    if (isAvulso) {
      avulsoItemsCount = q;
    }
  }

  const lucro = sale.total - totalCusto;
  const margem = sale.total > 0 ? (lucro / sale.total) * 100 : 0;

  return {
    isAvulso,
    hasExplicitCost,
    totalCusto: Number(totalCusto.toFixed(2)),
    lucro: Number(lucro.toFixed(2)),
    margem: Number(margem.toFixed(1)),
    itemsCount,
    avulsoItemsCount
  };
}

export const getSaleAvulsoInfo = getSaleCostInfo;

/**
 * Converte data para string no padrão DD/MM/AAAA em São Paulo (UTC-3)
 */
export function getBrazilDayString(dateInput: Date | string): string {
  try {
    const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
  } catch {
    return '';
  }
}

/**
 * Retorna os ajustes de lucro de uma venda (persistidos diretamente ou em valoresOriginais)
 */
export function getSaleAdjustments(sale: Sale): SaleProfitAdjustment[] {
  if (!sale) return [];
  if (sale.ajustesLucro && Array.isArray(sale.ajustesLucro) && sale.ajustesLucro.length > 0) {
    return sale.ajustesLucro;
  }
  if (sale.valoresOriginais?.ajustesLucro && Array.isArray(sale.valoresOriginais.ajustesLucro) && sale.valoresOriginais.ajustesLucro.length > 0) {
    return sale.valoresOriginais.ajustesLucro;
  }
  return [];
}

/**
 * Retorna os ajustes de lucro de uma venda que ocorreram em uma data específica
 */
export function getSaleAdjustmentsForDate(sale: Sale, targetDate: Date | string): SaleProfitAdjustment[] {
  const targetDayStr = getBrazilDayString(targetDate);
  if (!targetDayStr) return [];
  const adjustments = getSaleAdjustments(sale);
  return adjustments.filter(adj => getBrazilDayString(adj.data) === targetDayStr);
}

/**
 * Verifica se uma venda teve acréscimo de produtos/lucro em uma data específica
 */
export function hasSaleAdditionOnDate(sale: Sale, targetDate: Date | string): boolean {
  return getSaleAdjustmentsForDate(sale, targetDate).length > 0;
}

/**
 * Gera um texto descritivo dos itens adicionados, aumentados ou diminuídos na edição de um pedido
 */
export function findItemsChangeSummary(oldItens: SaleItem[] = [], newItens: SaleItem[] = []): string {
  const changes: string[] = [];
  
  // 1. Itens novos ou alterados
  newItens.forEach(newItem => {
    const matchingOld = oldItens.find(oi => (oi.produtoId && oi.produtoId === newItem.produtoId) || (oi.produtoNome === newItem.produtoNome));
    const nome = newItem.produtoNome || newItem.nome || 'Produto';
    if (!matchingOld) {
      changes.push(`+${newItem.quantidade} un. ${nome}`);
    } else if (newItem.quantidade > matchingOld.quantidade) {
      const diffQtd = newItem.quantidade - matchingOld.quantidade;
      changes.push(`+${diffQtd} un. ${nome}`);
    } else if (newItem.quantidade < matchingOld.quantidade) {
      const diffQtd = matchingOld.quantidade - newItem.quantidade;
      changes.push(`-${diffQtd} un. ${nome}`);
    }
  });

  // 2. Itens removidos completamente
  oldItens.forEach(oldItem => {
    const matchingNew = newItens.find(ni => (ni.produtoId && ni.produtoId === oldItem.produtoId) || (ni.produtoNome === oldItem.produtoNome));
    if (!matchingNew) {
      const nome = oldItem.produtoNome || oldItem.nome || 'Produto';
      changes.push(`Removido: ${nome} (${oldItem.quantidade} un.)`);
    }
  });

  if (changes.length === 0) {
    return 'Ajuste de valor/itens';
  }
  return changes.join(', ');
}

export const findAddedItemsSummary = findItemsChangeSummary;
export const hasSaleAdjustmentOnDate = hasSaleAdditionOnDate;

export type ExpenseCategory = 
  | 'fixa'          // Aluguel, energia, internet, água, contador
  | 'insumos'        // Balões, fitilhos, gás hélio, embalagens, sacolas
  | 'pessoal'        // Ajudantes, diárias, pró-labore
  | 'operacional'    // Transporte, combustível, manutenção
  | 'marketing'      // Anúncios Instagram, panfletos, taxas maquininha
  | 'outros';        // Diversos

export interface Expense {
  id: string;
  descricao: string;
  categoria: ExpenseCategory;
  valor: number;
  dataVencimento: string; // YYYY-MM-DD
  dataPagamento?: string; // YYYY-MM-DD
  status: 'Pendente' | 'Pago';
  recorrente?: boolean; // Repete mensalmente
  observacoes?: string;
  comprovante?: string;
  criadoEm: string; // ISO
  atualizadoEm?: string; // ISO
}

export interface CashClosing {
  id: string;
  data: string; // YYYY-MM-DD
  abertoPor: string;
  fechadoPor?: string;
  saldoInicialGaveta: number;
  dinheiroFisicoContado: number;
  totalVendasDinheiroSistema: number;
  totalVendasPixSistema: number;
  totalVendasCartaoSistema: number;
  totalDespesasPagasDinheiro: number;
  diferencaGaveta: number; // dinheiroFisicoContado - (saldoInicialGaveta + totalVendasDinheiroSistema - totalDespesasPagasDinheiro)
  status: 'Aberto' | 'Fechado';
  observacoes?: string;
  criadoEm: string;
  fechadoEm?: string;
}

/**
 * Formata string de CPF (11 dígitos) ou CNPJ (14 dígitos)
 */
export function formatCpfCnpj(value: string): string {
  if (!value) return '';
  const clean = value.replace(/\D/g, '');
  if (clean.length <= 11) {
    // CPF: 000.000.000-00
    return clean
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  } else {
    // CNPJ: 00.000.000/0000-00
    return clean
      .slice(0, 14)
      .replace(/(\d{2})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1/$2')
      .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
  }
}

/**
 * Agrupa um produto em categorias padronizadas para relatórios e planejamento de produção
 */
export function detectProductCategoryGroup(nome: string, categoria?: string): string {
  const rawText = `${categoria || ''} ${nome || ''}`;
  const text = rawText
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (text.includes('mochila') || text.includes('mochilinha')) return 'Mochilas';
  if (text.includes('copo') || text.includes('twister') || text.includes('long drink') || text.includes('caldereta') || text.includes('eco') && text.includes('copo')) return 'Copos';
  if (text.includes('taca') || text.includes('gin') || text.includes('champagne')) return 'Taças';
  if (text.includes('caneca') || text.includes('chopp')) return 'Canecas';
  if (text.includes('squeeze') || text.includes('garrafa') || text.includes('cantil')) return 'Squeezes & Garrafas';
  if (
    text.includes('bolsa') ||
    text.includes('estojo') ||
    text.includes('necessaire') ||
    text.includes('porta moeda') ||
    text.includes('porta-moeda') ||
    text.includes('sacola') ||
    text.includes('ecobag') ||
    text.includes('frasqueira') ||
    text.includes('lancheira')
  ) {
    return 'Bolsas & Estojos';
  }
  if (text.includes('tirante') || text.includes('cordao') || text.includes('pulseira')) return 'Tirantes & Acessórios';
  if (text.includes('balde') || text.includes('cooler') || text.includes('champanheira')) return 'Baldes & Gelo';

  if (categoria && categoria.trim() && !['catálogo', 'catalogo', 'avulso', 'outro', 'outros'].includes(categoria.toLowerCase().trim())) {
    return categoria.trim();
  }
  return 'Outros Produtos';
}

