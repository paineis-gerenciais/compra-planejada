/**
 * Acesso tolerante ao localStorage, para preferências por aparelho.
 * Pode faltar (modo privado, dados do site bloqueados) ou lançar exceção:
 * quem usa trata `null` como "sem preferência guardada".
 */

/** O mínimo de Storage que usamos — permite testar sem navegador. */
export interface ArmazenamentoSimples {
  getItem(chave: string): string | null;
  setItem(chave: string, valor: string): void;
}

export function armazenamentoPadrao(): ArmazenamentoSimples | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function lerTexto(a: ArmazenamentoSimples | null, chave: string): string | null {
  if (!a) return null;
  try { return a.getItem(chave); } catch { return null; }
}

export function gravarTexto(a: ArmazenamentoSimples | null, chave: string, valor: string): void {
  if (!a) return;
  try { a.setItem(chave, valor); } catch { /* cota cheia ou bloqueado: é só conveniência */ }
}
