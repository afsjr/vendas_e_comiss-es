// Agregação pura do consolidado de comissões por vendedor.
// Sem dependências: roda no cliente (Next) e nos testes Deno.

export interface ComissaoRow {
  vendedor_id: string;
  valor: number;
  status: string;
  data_liberacao: string | null;
  data_venda?: string | null;
}

export interface ConsolidadoMensalLinha {
  vendedor_id: string;
  nome: string;
  porMes: Record<string, number>;
  qtdPorMes: Record<string, number>;
  total: number;
  qtdTotal: number;
}

export interface ConsolidadoMensal {
  meses: string[];
  linhas: ConsolidadoMensalLinha[];
  totaisPorMes: Record<string, number>;
  totalGeral: number;
}

export interface ConsolidadoLinha {
  vendedor_id: string;
  nome: string;
  qtd: number;
  aPagar: number;
  previsto: number;
  pago: number;
  estornada: number;
  total: number;
}

export type RotuloStatus = 'A pagar' | 'Previsto' | 'Pago' | 'Estornada' | '—';

export function rotuloStatus(status: string): RotuloStatus {
  switch (status) {
    case 'LIBERADA_PAGAMENTO':
      return 'A pagar';
    case 'AGUARDANDO_INICIO_AULAS':
    case 'BLOQUEADA_AUDITORIA':
      return 'Previsto';
    case 'PAGA':
      return 'Pago';
    case 'ESTORNADA':
      return 'Estornada';
    default:
      return '—';
  }
}

function somenteData(iso: string | null): string | null {
  if (!iso) return null;
  return iso.slice(0, 10);
}

export function dentroDoPeriodo(
  dataLiberacao: string | null,
  de: string | null,
  ate: string | null,
): boolean {
  const dia = somenteData(dataLiberacao);
  if (!dia) return false;
  if (de && dia < de) return false;
  if (ate && dia > ate) return false;
  return true;
}

export function agregarPorVendedor(
  rows: ComissaoRow[],
  nomes: Record<string, string>,
  opts: { de?: string | null; ate?: string | null } = {},
): ConsolidadoLinha[] {
  const de = opts.de || null;
  const ate = opts.ate || null;
  const usaPeriodo = Boolean(de || ate);

  const map = new Map<string, ConsolidadoLinha>();

  for (const r of rows) {
    if (!r.vendedor_id) continue;
    if (usaPeriodo && !dentroDoPeriodo(r.data_liberacao, de, ate)) continue;

    const linha = map.get(r.vendedor_id) || {
      vendedor_id: r.vendedor_id,
      nome: nomes[r.vendedor_id] || r.vendedor_id,
      qtd: 0,
      aPagar: 0,
      previsto: 0,
      pago: 0,
      estornada: 0,
      total: 0,
    };

    const valor = Number(r.valor) || 0;
    linha.qtd += 1;

    switch (r.status) {
      case 'LIBERADA_PAGAMENTO':
        linha.aPagar += valor;
        break;
      case 'AGUARDANDO_INICIO_AULAS':
      case 'BLOQUEADA_AUDITORIA':
        linha.previsto += valor;
        break;
      case 'PAGA':
        linha.pago += valor;
        break;
      case 'ESTORNADA':
        linha.estornada += valor;
        break;
    }
    linha.total = linha.aPagar + linha.previsto + linha.pago + linha.estornada;

    map.set(r.vendedor_id, linha);
  }

  return Array.from(map.values()).sort(
    (a, b) => b.aPagar - a.aPagar || a.nome.localeCompare(b.nome),
  );
}

function moeda(valor: number): string {
  return valor.toFixed(2).replace('.', ',');
}

export function buildConsolidadoCsv(linhas: ConsolidadoLinha[]): string {
  const cabecalho = 'Vendedor;A pagar;Previsto;Pago;Estornada;Total';
  const corpo = linhas.map((l) =>
    [l.nome, moeda(l.aPagar), moeda(l.previsto), moeda(l.pago), moeda(l.estornada), moeda(l.total)].join(';'),
  );
  return [cabecalho, ...corpo].join('\n');
}

const MESES_PT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const formatoMesSP = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
});

/** Extrai a chave YYYY-MM da data da venda no fuso America/Sao_Paulo. */
export function mesChaveVenda(iso: string | null | undefined): string | null {
  if (!iso) return null;
  if (/^\d{4}-\d{2}(-\d{2})?$/.test(iso)) {
    return iso.slice(0, 7);
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const parts = formatoMesSP.formatToParts(d);
  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  if (!year || !month) return null;
  return `${year}-${month}`;
}

/** Formata YYYY-MM para exibição curta (ex.: "Jan/2026"). */
export function formatarMesCurto(mes: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(mes);
  if (!match) return mes;
  const [, ano, mesStr] = match;
  const idx = Number(mesStr) - 1;
  if (idx < 0 || idx > 11) return mes;
  return `${MESES_PT[idx]}/${ano}`;
}

/** Lista os anos distintos presentes nas vendas (excluindo estornadas), em ordem decrescente. */
export function listarAnosVenda(rows: ComissaoRow[]): string[] {
  const anos = new Set<string>();
  for (const r of rows) {
    if (!r.vendedor_id || r.status === 'ESTORNADA') continue;
    const mes = mesChaveVenda(r.data_venda);
    if (mes) anos.add(mes.slice(0, 4));
  }
  return Array.from(anos).sort((a, b) => b.localeCompare(a));
}

/** Agrega comissões vendidas por vendedor e mês (exclui estornadas). */
export function agregarVendidoPorVendedorMes(
  rows: ComissaoRow[],
  nomes: Record<string, string>,
  opts: { ano?: string | null } = {},
): ConsolidadoMensal {
  const ano = opts.ano || null;
  const mesesSet = new Set<string>();
  const map = new Map<string, ConsolidadoMensalLinha>();
  const totaisPorMes: Record<string, number> = {};
  let totalGeral = 0;

  for (const r of rows) {
    if (!r.vendedor_id || r.status === 'ESTORNADA') continue;
    const mes = mesChaveVenda(r.data_venda);
    if (!mes) continue;
    if (ano && !mes.startsWith(`${ano}-`)) continue;

    mesesSet.add(mes);
    const valor = Number(r.valor) || 0;

    const linha = map.get(r.vendedor_id) || {
      vendedor_id: r.vendedor_id,
      nome: nomes[r.vendedor_id] || r.vendedor_id,
      porMes: {},
      qtdPorMes: {},
      total: 0,
      qtdTotal: 0,
    };

    linha.porMes[mes] = (linha.porMes[mes] || 0) + valor;
    linha.qtdPorMes[mes] = (linha.qtdPorMes[mes] || 0) + 1;
    linha.total += valor;
    linha.qtdTotal += 1;
    map.set(r.vendedor_id, linha);

    totaisPorMes[mes] = (totaisPorMes[mes] || 0) + valor;
    totalGeral += valor;
  }

  const meses = Array.from(mesesSet).sort((a, b) => a.localeCompare(b));
  const linhas = Array.from(map.values()).sort(
    (a, b) => b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR'),
  );

  return { meses, linhas, totaisPorMes, totalGeral };
}

/** Gera CSV com matriz Vendedor × Mês e linha de total geral. */
export function buildConsolidadoMensalCsv(dados: ConsolidadoMensal): string {
  const cabecalho = ['Vendedor', ...dados.meses.map(formatarMesCurto), 'Total'].join(';');
  const corpo = dados.linhas.map((l) =>
    [l.nome, ...dados.meses.map((m) => moeda(l.porMes[m] || 0)), moeda(l.total)].join(';'),
  );
  const rodape = ['Total', ...dados.meses.map((m) => moeda(dados.totaisPorMes[m] || 0)), moeda(dados.totalGeral)].join(';');
  return [cabecalho, ...corpo, rodape].join('\n');
}
