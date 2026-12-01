/**
 * Reabrir o app na última lista acessada (#6).
 *
 * Fica guardado por aparelho (localStorage), por usuário: outra conta no
 * mesmo aparelho não herda a lista. Nada vai para o banco.
 *
 * Toda leitura e escrita tolera a falta de armazenamento (modo privado,
 * dados do site bloqueados): sem ele, o app abre como antes, em
 * "Minhas listas" e na primeira lista.
 */

import type { Household, OwnerRef } from '../domain/types';
import { type ArmazenamentoSimples, gravarTexto, lerTexto } from './armazenamento';

export { armazenamentoPadrao } from './armazenamento';

export interface UltimaLista {
  owner: OwnerRef;
  nome: string;
  listId: string;
}

const PREFIXO = 'compra-planejada:ultimaLista:';

export function chaveUltimaLista(uid: string): string {
  return PREFIXO + uid;
}

export function salvarUltimaLista(
  armazenamento: ArmazenamentoSimples | null, uid: string, valor: UltimaLista
): void {
  gravarTexto(armazenamento, chaveUltimaLista(uid), JSON.stringify(valor));
}

export function lerUltimaLista(armazenamento: ArmazenamentoSimples | null, uid: string): UltimaLista | null {
  const bruto = lerTexto(armazenamento, chaveUltimaLista(uid));
  if (!bruto) return null;
  try {
    const v = JSON.parse(bruto);
    const kindOk = v?.owner?.kind === 'user' || v?.owner?.kind === 'household';
    if (!kindOk || typeof v.owner.id !== 'string' || typeof v.listId !== 'string') return null;
    return { owner: { kind: v.owner.kind, id: v.owner.id }, nome: String(v.nome ?? ''), listId: v.listId };
  } catch {
    return null;
  }
}

/**
 * Decide o escopo de abertura a partir do que foi guardado. Volta para o
 * escopo pessoal quando a lista guardada é de outra conta ou de uma família
 * da qual a pessoa não faz mais parte. O `listId` só é aproveitado se a lista
 * ainda existir — isso quem confere é o store, ao receber as listas.
 */
export function escopoDeAbertura(
  guardado: UltimaLista | null, uid: string, minhasCasas: Household[]
): { owner: OwnerRef; nome: string; listId: string | null } {
  const pessoal = { owner: { kind: 'user', id: uid } as OwnerRef, nome: 'Minhas listas', listId: null };
  if (!guardado) return pessoal;
  if (guardado.owner.kind === 'user') {
    return guardado.owner.id === uid ? { ...pessoal, listId: guardado.listId } : pessoal;
  }
  const casa = minhasCasas.find((h) => h.id === guardado.owner.id && uid in h.members);
  if (!casa) return pessoal;
  return { owner: { kind: 'household', id: casa.id }, nome: casa.name, listId: guardado.listId };
}
