/**
 * Issues #5 a #8: responsável promovido, última lista, ordenação da lista.
 * (#7, rolagem dos corredores, é só CSS e foi conferido no navegador.)
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { MemoryRepository } from '../src/lib/data/MemoryRepository';
import { criarFamilia, criarConvite, entrarComConvite, sairDaFamilia } from '../src/lib/servicos/familias';
import { criarLista, moverItem } from '../src/lib/servicos/listas';
import { ehResponsavel, podeSairDaFamilia, contarResponsaveis } from '../src/lib/domain/roles';
import {
  lerUltimaLista, salvarUltimaLista, escopoDeAbertura, chaveUltimaLista
} from '../src/lib/servicos/ultimaLista';
import type { ArmazenamentoSimples } from '../src/lib/servicos/armazenamento';
import { lerOrdenacao, salvarOrdenacao } from '../src/lib/servicos/preferencias';
import { gruposParaExibir, ordenarAlfabetica, permiteReordenar } from '../src/lib/domain/exibicao';
import { novoItem } from '../src/lib/domain/items';
import type { Household, Item } from '../src/lib/domain/types';

function memoria(): ArmazenamentoSimples & { dados: Record<string, string> } {
  const dados: Record<string, string> = {};
  return { dados, getItem: (k) => dados[k] ?? null, setItem: (k, v) => { dados[k] = v; } };
}
const quebrado: ArmazenamentoSimples = {
  getItem: () => { throw new Error('bloqueado'); },
  setItem: () => { throw new Error('bloqueado'); }
};

let repo: MemoryRepository;
beforeEach(() => { repo = new MemoryRepository(); });

async function familiaComDois(): Promise<Household> {
  const h = await criarFamilia(repo, 'Casa', 'u1', 'Ana');
  const inv = await criarConvite(repo, h.id, 'u1', 'editor');
  await entrarComConvite(repo, inv.code, 'u2', 'Bia');
  return repo.db.households.find((x) => x.id === h.id)!;
}

describe('#5 · responsável promovido', () => {
  it('membro promovido a responsável é reconhecido pelo papel, não por ownerUid', async () => {
    const h = await familiaComDois();
    expect(ehResponsavel(h, 'u2')).toBe(false);
    await repo.households.setMemberRole(h.id, 'u2', 'owner');
    const atual = repo.db.households.find((x) => x.id === h.id)!;
    expect(atual.ownerUid).toBe('u1');
    expect(ehResponsavel(atual, 'u2')).toBe(true);
    expect(contarResponsaveis(atual)).toBe(2);
  });

  it('responsável promovido consegue gerar convite', async () => {
    const h = await familiaComDois();
    await repo.households.setMemberRole(h.id, 'u2', 'owner');
    const inv = await criarConvite(repo, h.id, 'u2', 'viewer');
    const r = await entrarComConvite(repo, inv.code, 'u3', 'Caio');
    expect(r.ok).toBe(true);
  });

  it('único responsável com outros membros não pode sair; com outro responsável, pode', async () => {
    const h = await familiaComDois();
    expect(podeSairDaFamilia(h, 'u1')).toBe(false);
    expect(podeSairDaFamilia(h, 'u2')).toBe(true); // editor sai à vontade
    await repo.households.setMemberRole(h.id, 'u2', 'owner');
    const atual = repo.db.households.find((x) => x.id === h.id)!;
    expect(podeSairDaFamilia(atual, 'u1')).toBe(true);
  });

  it('sozinho, o responsável pode sair (exclui a família)', async () => {
    const h = await criarFamilia(repo, 'Solo', 'u1', 'Ana');
    expect(podeSairDaFamilia(h, 'u1')).toBe(true);
    expect(podeSairDaFamilia(h, 'u9')).toBe(false);
  });

  it('último membro restante que não é o criador exclui a família ao sair', async () => {
    const h = await familiaComDois();
    await repo.households.setMemberRole(h.id, 'u2', 'owner');
    await sairDaFamilia(repo, repo.db.households.find((x) => x.id === h.id)!, 'u1');
    const soBia = repo.db.households.find((x) => x.id === h.id)!;
    expect(soBia.memberUids).toEqual(['u2']);
    await sairDaFamilia(repo, soBia, 'u2');
    expect(repo.db.households.find((x) => x.id === h.id)).toBeUndefined();
  });
});

describe('#6 · última lista', () => {
  it('guarda e lê por usuário', () => {
    const a = memoria();
    salvarUltimaLista(a, 'u1', { owner: { kind: 'household', id: 'h1' }, nome: 'Casa', listId: 'L1' });
    expect(lerUltimaLista(a, 'u1')).toEqual({ owner: { kind: 'household', id: 'h1' }, nome: 'Casa', listId: 'L1' });
    expect(lerUltimaLista(a, 'u2')).toBeNull();
  });

  it('tolera armazenamento ausente, bloqueado ou com lixo', () => {
    expect(lerUltimaLista(null, 'u1')).toBeNull();
    expect(lerUltimaLista(quebrado, 'u1')).toBeNull();
    expect(() => salvarUltimaLista(quebrado, 'u1', { owner: { kind: 'user', id: 'u1' }, nome: '', listId: 'L' })).not.toThrow();
    const a = memoria();
    a.dados[chaveUltimaLista('u1')] = '{nao é json';
    expect(lerUltimaLista(a, 'u1')).toBeNull();
    a.dados[chaveUltimaLista('u1')] = JSON.stringify({ owner: { kind: 'outro', id: 'x' }, listId: 'L' });
    expect(lerUltimaLista(a, 'u1')).toBeNull();
  });

  it('abre na família guardada só se a pessoa ainda for membro', async () => {
    const h = await familiaComDois();
    const guardado = { owner: { kind: 'household' as const, id: h.id }, nome: 'antigo', listId: 'L1' };
    expect(escopoDeAbertura(guardado, 'u2', [h])).toEqual({ owner: { kind: 'household', id: h.id }, nome: 'Casa', listId: 'L1' });
    expect(escopoDeAbertura(guardado, 'u2', [])).toEqual({ owner: { kind: 'user', id: 'u2' }, nome: 'Minhas listas', listId: null });
  });

  it('lista pessoal de outra conta não é aproveitada', () => {
    const guardado = { owner: { kind: 'user' as const, id: 'u1' }, nome: 'Minhas listas', listId: 'L1' };
    expect(escopoDeAbertura(guardado, 'u1', []).listId).toBe('L1');
    expect(escopoDeAbertura(guardado, 'u2', [])).toEqual({ owner: { kind: 'user', id: 'u2' }, nome: 'Minhas listas', listId: null });
    expect(escopoDeAbertura(null, 'u2', []).owner).toEqual({ kind: 'user', id: 'u2' });
  });
});

describe('#8 · ordenação da lista', () => {
  const it_ = (name: string, category: string, position: number, bought = false): Item =>
    novoItem('L', { id: name, name, category, position, bought });
  const itens = [
    it_('Tomate', 'Hortifruti', 3000),
    it_('arroz', 'Mercearia', 1000),
    it_('Água', 'Bebidas', 4000, true),
    it_('Banana', 'Hortifruti', 2000),
    it_('Ébano', '', 5000)
  ];

  it('corredor: agrupa por categoria, como antes', () => {
    const g = gruposParaExibir(itens, 'corredor', {}, null);
    expect(g.every((x) => x.titulo !== null)).toBe(true);
    expect(g.find((x) => x.chave === 'Hortifruti')!.itens.map((i) => i.name)).toEqual(['Banana', 'Tomate']);
    expect(g.find((x) => x.chave === '')!.titulo).toBe('Sem categoria');
  });

  it('inserção: lista corrida pela posição (respeita arrastos), comprados no fim', () => {
    const g = gruposParaExibir(itens, 'insercao', {}, null);
    expect(g).toHaveLength(1);
    expect(g[0]!.titulo).toBeNull();
    expect(g[0]!.itens.map((i) => i.name)).toEqual(['arroz', 'Banana', 'Tomate', 'Ébano', 'Água']);
  });

  it('A–Z: ignora acento e maiúscula, comprados no fim, sem reordenar à mão', () => {
    expect(ordenarAlfabetica(itens).map((i) => i.name)).toEqual(['arroz', 'Banana', 'Ébano', 'Tomate', 'Água']);
    expect(permiteReordenar('alfabetica')).toBe(false);
    expect(permiteReordenar('insercao')).toBe(true);
    expect(permiteReordenar('corredor')).toBe(true);
  });

  it('lista vazia não gera grupos', () => {
    expect(gruposParaExibir([], 'insercao', {}, null)).toEqual([]);
  });

  it('▲▼ na lista corrida move entre categorias diferentes', async () => {
    const l = criarLista({ kind: 'user', id: 'u1' }, 'Mercado');
    await repo.lists.createList(l);
    const a = novoItem(l.id, { name: 'arroz', category: 'Mercearia', position: 1000 });
    const b = novoItem(l.id, { name: 'banana', category: 'Hortifruti', position: 2000 });
    await repo.items.addItem(a);
    await repo.items.addItem(b);
    await moverItem(repo, b, [a, b], -1);
    const pos = Object.fromEntries(repo.db.items.filter((i) => i.listId === l.id).map((i) => [i.name, i.position]));
    expect(pos['banana']!).toBeLessThan(pos['arroz']!);
  });

  it('preferência: padrão é corredor; guarda o escolhido; ignora valor inválido', () => {
    const a = memoria();
    expect(lerOrdenacao(a)).toBe('corredor');
    salvarOrdenacao(a, 'alfabetica');
    expect(lerOrdenacao(a)).toBe('alfabetica');
    a.dados['compra-planejada:ordenacao'] = 'bagunça';
    expect(lerOrdenacao(a)).toBe('corredor');
    expect(lerOrdenacao(quebrado)).toBe('corredor');
  });
});
