/**
 * Como a lista é exibida (#8): por corredor (agrupada por categoria, na
 * ordem dos corredores do mercado), em lista corrida na ordem de inserção,
 * ou em lista corrida em ordem alfabética.
 *
 * Função pura, usada pela tela da lista e pelo modo compra. Nos três modos,
 * os itens comprados vão para o fim do seu grupo.
 */

import type { AisleOrder, Item, ShoppingList } from './types';
import { agruparPorCategoria, ordenarNoGrupo } from './items';
import { ordenarCategorias } from './aisles';

export type ModoOrdenacao = 'corredor' | 'insercao' | 'alfabetica';

export const MODOS_ORDENACAO: ReadonlyArray<{ valor: ModoOrdenacao; rotulo: string }> = [
  { valor: 'corredor', rotulo: 'Corredor' },
  { valor: 'insercao', rotulo: 'Inserção' },
  { valor: 'alfabetica', rotulo: 'A–Z' }
];

export function ehModoOrdenacao(v: unknown): v is ModoOrdenacao {
  return v === 'corredor' || v === 'insercao' || v === 'alfabetica';
}

export interface GrupoExibido {
  /** Chave estável para o `{#each}` e para o arrasto. */
  chave: string;
  /** Cabeçalho do grupo; `null` na lista corrida (sem categorias). */
  titulo: string | null;
  itens: Item[];
}

/** Ordem alfabética em pt-BR, sem diferenciar acento nem maiúscula. */
export function ordenarAlfabetica(itens: Item[]): Item[] {
  return [...itens].sort((a, b) => {
    if (a.bought !== b.bought) return a.bought ? 1 : -1;
    const c = a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base', numeric: true });
    return c !== 0 ? c : a.position - b.position;
  });
}

/** Só a ordem de inserção permite reordenar à mão; em A–Z a ordem é fixa. */
export function permiteReordenar(modo: ModoOrdenacao): boolean {
  return modo !== 'alfabetica';
}

export function gruposParaExibir(
  itens: Item[], modo: ModoOrdenacao,
  ordens: Record<string, AisleOrder>, lista: ShoppingList | null
): GrupoExibido[] {
  if (!itens.length) return [];
  if (modo === 'insercao') return [{ chave: '__todos', titulo: null, itens: ordenarNoGrupo(itens) }];
  if (modo === 'alfabetica') return [{ chave: '__todos', titulo: null, itens: ordenarAlfabetica(itens) }];
  const grupos = agruparPorCategoria(itens);
  return ordenarCategorias(Object.keys(grupos), ordens, lista).map((cat) => ({
    chave: cat, titulo: cat === '' ? 'Sem categoria' : cat, itens: grupos[cat] ?? []
  }));
}
