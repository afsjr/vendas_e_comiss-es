const collatorBase = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });
const collatorVariant = new Intl.Collator('pt-BR', { sensitivity: 'variant', numeric: true });

/** Compara dois nomes de alunos em ordem alfabética pt-BR, ignorando caixa, acentos e espaços extras. */
export function compararNomesAlunos(a?: string | null, b?: string | null): number {
  const nomeA = (a ?? '').trim();
  const nomeB = (b ?? '').trim();
  const base = collatorBase.compare(nomeA, nomeB);
  if (base !== 0) return base;
  return collatorVariant.compare(nomeA, nomeB);
}

/** Retorna uma nova lista de alunos ordenada alfabeticamente por nome. */
export function ordenarAlunosPorNome<T extends { nome?: string | null }>(alunos: readonly T[]): T[] {
  return [...alunos].sort((a, b) => compararNomesAlunos(a.nome, b.nome));
}
