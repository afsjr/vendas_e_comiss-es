import { assertEquals } from "https://deno.land/std@0.210.0/assert/mod.ts";
import {
  agregarPorVendedor,
  agregarVendidoPorVendedorMes,
  buildConsolidadoCsv,
  buildConsolidadoMensalCsv,
  dentroDoPeriodo,
  formatarMesCurto,
  listarAnosVenda,
  mesChaveVenda,
  rotuloStatus,
  type ComissaoRow,
} from "../src/lib/consolidado.ts";

const nomes = { v1: 'Ana', v2: 'Bruno' };

const rows: ComissaoRow[] = [
  { vendedor_id: 'v1', valor: 100, status: 'LIBERADA_PAGAMENTO', data_liberacao: '2026-09-10T12:00:00Z' },
  { vendedor_id: 'v1', valor: 50, status: 'PAGA', data_liberacao: '2026-08-10T12:00:00Z' },
  { vendedor_id: 'v1', valor: 30, status: 'AGUARDANDO_INICIO_AULAS', data_liberacao: null },
  { vendedor_id: 'v2', valor: 200, status: 'LIBERADA_PAGAMENTO', data_liberacao: '2026-09-20T12:00:00Z' },
  { vendedor_id: 'v2', valor: 20, status: 'ESTORNADA', data_liberacao: '2026-09-21T12:00:00Z' },
  { vendedor_id: 'v2', valor: 10, status: 'BLOQUEADA_AUDITORIA', data_liberacao: null },
];

Deno.test("rotuloStatus: mapeia os status", () => {
  assertEquals(rotuloStatus('LIBERADA_PAGAMENTO'), 'A pagar');
  assertEquals(rotuloStatus('AGUARDANDO_INICIO_AULAS'), 'Previsto');
  assertEquals(rotuloStatus('BLOQUEADA_AUDITORIA'), 'Previsto');
  assertEquals(rotuloStatus('PAGA'), 'Pago');
  assertEquals(rotuloStatus('ESTORNADA'), 'Estornada');
  assertEquals(rotuloStatus('DESCONHECIDO'), '—');
});

Deno.test("agregarPorVendedor: soma por situação e ordena pelo a pagar", () => {
  const linhas = agregarPorVendedor(rows, nomes);
  assertEquals(linhas.map((l) => l.vendedor_id), ['v2', 'v1']);

  const v1 = linhas.find((l) => l.vendedor_id === 'v1')!;
  assertEquals(v1.nome, 'Ana');
  assertEquals(v1.aPagar, 100);
  assertEquals(v1.pago, 50);
  assertEquals(v1.previsto, 30);
  assertEquals(v1.estornada, 0);
  assertEquals(v1.total, 180);

  const v2 = linhas.find((l) => l.vendedor_id === 'v2')!;
  assertEquals(v2.aPagar, 200);
  assertEquals(v2.estornada, 20);
  assertEquals(v2.previsto, 10);
  assertEquals(v2.total, 230);
});

Deno.test("agregarPorVendedor: filtra pelo período de liberação", () => {
  const linhas = agregarPorVendedor(rows, nomes, { de: '2026-09-01', ate: '2026-09-30' });
  const v1 = linhas.find((l) => l.vendedor_id === 'v1')!;
  const v2 = linhas.find((l) => l.vendedor_id === 'v2')!;
  // v1: só a LIBERADA de setembro (a PAGA é de agosto; a AGUARDANDO não tem data)
  assertEquals(v1.aPagar, 100);
  assertEquals(v1.pago, 0);
  assertEquals(v1.previsto, 0);
  assertEquals(v2.aPagar, 200);
  assertEquals(v2.estornada, 20);
});

Deno.test("dentroDoPeriodo: casos de borda", () => {
  assertEquals(dentroDoPeriodo('2026-09-10T00:00:00Z', '2026-09-01', '2026-09-30'), true);
  assertEquals(dentroDoPeriodo('2026-08-31T00:00:00Z', '2026-09-01', '2026-09-30'), false);
  assertEquals(dentroDoPeriodo(null, '2026-09-01', '2026-09-30'), false);
  assertEquals(dentroDoPeriodo('2026-09-10T00:00:00Z', null, null), true);
});

Deno.test("buildConsolidadoCsv: cabeçalho e linha formatada", () => {
  const csv = buildConsolidadoCsv(agregarPorVendedor(rows, nomes));
  const linhas = csv.split('\n');
  assertEquals(linhas[0], 'Vendedor;A pagar;Previsto;Pago;Estornada;Total');
  assertEquals(linhas[1], 'Bruno;200,00;10,00;0,00;20,00;230,00');
  assertEquals(linhas[2], 'Ana;100,00;30,00;50,00;0,00;180,00');
});

Deno.test("mesChaveVenda: extrai YYYY-MM respeitando America/Sao_Paulo", () => {
  // 01:30Z em 2026-09-01 ainda é 22:30 de 2026-08-31 em São Paulo (-03:00)
  assertEquals(mesChaveVenda('2026-09-01T01:30:00Z'), '2026-08');
  assertEquals(mesChaveVenda('2026-09-10'), '2026-09');
  assertEquals(mesChaveVenda(null), null);
});

Deno.test("formatarMesCurto: formata YYYY-MM em pt-BR", () => {
  assertEquals(formatarMesCurto('2026-01'), 'Jan/2026');
  assertEquals(formatarMesCurto('2026-12'), 'Dez/2026');
});

const rowsMensais: ComissaoRow[] = [
  { vendedor_id: 'v1', valor: 100, status: 'LIBERADA_PAGAMENTO', data_liberacao: null, data_venda: '2026-09-10T15:00:00Z' },
  { vendedor_id: 'v1', valor: 50, status: 'PAGA', data_liberacao: null, data_venda: '2026-08-10T15:00:00Z' },
  { vendedor_id: 'v1', valor: 30, status: 'AGUARDANDO_INICIO_AULAS', data_liberacao: null, data_venda: '2026-09-12T15:00:00Z' },
  { vendedor_id: 'v2', valor: 200, status: 'BLOQUEADA_AUDITORIA', data_liberacao: null, data_venda: '2026-09-20T15:00:00Z' },
  { vendedor_id: 'v2', valor: 999, status: 'ESTORNADA', data_liberacao: null, data_venda: '2026-09-21T15:00:00Z' },
  { vendedor_id: 'v2', valor: 40, status: 'PAGA', data_liberacao: null, data_venda: '2025-12-05T15:00:00Z' },
];

Deno.test("listarAnosVenda: lista anos distintos em ordem decrescente ignorando estornadas", () => {
  const apenasEstornada: ComissaoRow[] = [
    { vendedor_id: 'v1', valor: 100, status: 'ESTORNADA', data_liberacao: null, data_venda: '2024-05-01T15:00:00Z' },
    ...rowsMensais,
  ];
  assertEquals(listarAnosVenda(apenasEstornada), ['2026', '2025']);
});

Deno.test("agregarVendidoPorVendedorMes: soma por vendedor e mês excluindo estornadas", () => {
  const res = agregarVendidoPorVendedorMes(rowsMensais, nomes);
  assertEquals(res.meses, ['2025-12', '2026-08', '2026-09']);
  assertEquals(res.linhas.map((l) => l.vendedor_id), ['v2', 'v1']);

  const v2 = res.linhas[0];
  assertEquals(v2.porMes, { '2025-12': 40, '2026-09': 200 });
  assertEquals(v2.total, 240);

  const v1 = res.linhas[1];
  assertEquals(v1.porMes, { '2026-08': 50, '2026-09': 130 });
  assertEquals(v1.qtdPorMes, { '2026-08': 1, '2026-09': 2 });
  assertEquals(v1.total, 180);

  assertEquals(res.totaisPorMes, { '2025-12': 40, '2026-08': 50, '2026-09': 330 });
  assertEquals(res.totalGeral, 420);
});

Deno.test("agregarVendidoPorVendedorMes: filtra por ano", () => {
  const res = agregarVendidoPorVendedorMes(rowsMensais, nomes, { ano: '2026' });
  assertEquals(res.meses, ['2026-08', '2026-09']);
  assertEquals(res.totalGeral, 380);
});

Deno.test("buildConsolidadoMensalCsv: gera cabeçalho, linhas e rodapé de total", () => {
  const res = agregarVendidoPorVendedorMes(rowsMensais, nomes, { ano: '2026' });
  const csv = buildConsolidadoMensalCsv(res).split('\n');
  assertEquals(csv[0], 'Vendedor;Ago/2026;Set/2026;Total');
  assertEquals(csv[1], 'Bruno;0,00;200,00;200,00');
  assertEquals(csv[2], 'Ana;50,00;130,00;180,00');
  assertEquals(csv[3], 'Total;50,00;330,00;380,00');
});
