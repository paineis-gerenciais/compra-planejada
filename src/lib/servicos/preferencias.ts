/**
 * Preferências guardadas por aparelho (#8): o modo de ordenação da lista
 * vale para todas as listas deste aparelho e não afeta outros membros.
 */

import { type ModoOrdenacao, ehModoOrdenacao } from '../domain/exibicao';
import { type ArmazenamentoSimples, gravarTexto, lerTexto } from './armazenamento';

export const CHAVE_ORDENACAO = 'compra-planejada:ordenacao';

export function lerOrdenacao(a: ArmazenamentoSimples | null): ModoOrdenacao {
  const v = lerTexto(a, CHAVE_ORDENACAO);
  return ehModoOrdenacao(v) ? v : 'corredor';
}

export function salvarOrdenacao(a: ArmazenamentoSimples | null, modo: ModoOrdenacao): void {
  gravarTexto(a, CHAVE_ORDENACAO, modo);
}

/**
 * Faixa "Suas famílias" em Minhas listas (#12). O × guarda, neste aparelho e
 * por usuário, quais famílias já estavam na faixa; ela volta a aparecer só
 * quando surge uma família que não estava entre as dispensadas.
 */
export function chaveFaixaFamilias(uid: string): string {
  return 'compra-planejada:faixaFamilias:' + uid;
}

export function lerFamiliasDispensadas(a: ArmazenamentoSimples | null, uid: string): string[] {
  const bruto = lerTexto(a, chaveFaixaFamilias(uid));
  if (!bruto) return [];
  try {
    const v = JSON.parse(bruto);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function salvarFamiliasDispensadas(a: ArmazenamentoSimples | null, uid: string, ids: string[]): void {
  gravarTexto(a, chaveFaixaFamilias(uid), JSON.stringify(ids));
}

export function faixaFamiliasVisivel(idsDasCasas: string[], dispensadas: string[]): boolean {
  return idsDasCasas.some((id) => !dispensadas.includes(id));
}
