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
