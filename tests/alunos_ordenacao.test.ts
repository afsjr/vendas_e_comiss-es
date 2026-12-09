import { assertEquals } from "https://deno.land/std@0.210.0/assert/mod.ts";
import { compararNomesAlunos, ordenarAlunosPorNome } from "../src/lib/alunos.ts";

Deno.test("ordenarAlunosPorNome: ordena ignorando caixa, acentos e espaços extras", () => {
  const entrada = [
    { id: "1", nome: "Zeca Pagodinho" },
    { id: "2", nome: "ana clara" },
    { id: "3", nome: "Ágata Silva" },
    { id: "4", nome: "  Bruno Costa" },
    { id: "5", nome: "Érica Souza" },
    { id: "6", nome: "Daniel Alves" },
  ];

  const ordenado = ordenarAlunosPorNome(entrada);
  assertEquals(
    ordenado.map((a) => a.id),
    ["3", "2", "4", "6", "5", "1"],
  );
  // Não muta o array original
  assertEquals(entrada.map((a) => a.id), ["1", "2", "3", "4", "5", "6"]);
});

Deno.test("ordenarAlunosPorNome: mantém ordem alfabética após adicionar novo aluno", () => {
  const iniciais = ordenarAlunosPorNome([
    { id: "1", nome: "Carlos" },
    { id: "2", nome: "Ana" },
    { id: "3", nome: "Zilda" },
  ]);
  assertEquals(iniciais.map((a) => a.nome), ["Ana", "Carlos", "Zilda"]);

  // Simula adição de novo aluno (ex.: inicial minúscula ou acentuada) no fim da lista
  const aposAdicionar = ordenarAlunosPorNome([
    ...iniciais,
    { id: "4", nome: "bruna" },
    { id: "5", nome: "Álvaro" },
  ]);
  assertEquals(aposAdicionar.map((a) => a.nome), ["Álvaro", "Ana", "bruna", "Carlos", "Zilda"]);
});

Deno.test("compararNomesAlunos: lida com valores nulos e desempate determinístico", () => {
  assertEquals(compararNomesAlunos(null, "Ana") < 0, true);
  assertEquals(compararNomesAlunos("Ana", "ana") !== 0, true);
  assertEquals(compararNomesAlunos("Ana", "Ana"), 0);
});
