/**
 * #12: faixa "Suas famílias" em Minhas listas — esconder com × até surgir
 * família nova. (#10 e #11 são de layout e foram conferidos no navegador;
 * a regra do Firestore de #12 é testada em tests-regras/.)
 */
import { describe, it, expect } from 'vitest';
import {
  lerFamiliasDispensadas, salvarFamiliasDispensadas, faixaFamiliasVisivel, chaveFaixaFamilias
} from '../src/lib/servicos/preferencias';
import type { ArmazenamentoSimples } from '../src/lib/servicos/armazenamento';

function memoria(): ArmazenamentoSimples & { dados: Record<string, string> } {
  const dados: Record<string, string> = {};
  return { dados, getItem: (k) => dados[k] ?? null, setItem: (k, v) => { dados[k] = v; } };
}

describe('#12 · faixa de famílias', () => {
  it('aparece quando há família e nada foi dispensado', () => {
    expect(faixaFamiliasVisivel(['h1'], [])).toBe(true);
    expect(faixaFamiliasVisivel([], [])).toBe(false);
  });

  it('× esconde; família nova faz voltar', () => {
    expect(faixaFamiliasVisivel(['h1', 'h2'], ['h1', 'h2'])).toBe(false);
    expect(faixaFamiliasVisivel(['h1', 'h2', 'h3'], ['h1', 'h2'])).toBe(true);
    expect(faixaFamiliasVisivel(['h1'], ['h1', 'h2'])).toBe(false); // saiu de uma: continua escondida
  });

  it('guarda por usuário e tolera lixo ou armazenamento ausente', () => {
    const a = memoria();
    salvarFamiliasDispensadas(a, 'u1', ['h1']);
    expect(lerFamiliasDispensadas(a, 'u1')).toEqual(['h1']);
    expect(lerFamiliasDispensadas(a, 'u2')).toEqual([]);
    a.dados[chaveFaixaFamilias('u1')] = '{quebrado';
    expect(lerFamiliasDispensadas(a, 'u1')).toEqual([]);
    a.dados[chaveFaixaFamilias('u1')] = JSON.stringify(['h1', 3, null]);
    expect(lerFamiliasDispensadas(a, 'u1')).toEqual(['h1']);
    expect(lerFamiliasDispensadas(null, 'u1')).toEqual([]);
  });
});
