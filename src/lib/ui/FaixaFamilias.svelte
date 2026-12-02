<script lang="ts">
  /**
   * Faixa em "Minhas listas" com atalho para cada família (#12).
   * Listas de família só aparecem com a família escolhida no topo; sem esta
   * faixa, quem abre o app num aparelho novo não sabe que elas existem.
   */
  import type { Household } from '../domain/types';
  import { corDe, iniciais } from '../domain/roles';

  interface Props {
    casas: Household[];
    onEscolher: (casa: Household) => void;
    onDispensar: () => void;
  }
  let { casas, onEscolher, onDispensar }: Props = $props();
</script>

{#if casas.length}
  <nav class="faixa" aria-label="Suas famílias">
    <span class="rotulo">Suas famílias:</span>
    {#each casas as c (c.id)}
      <button onclick={() => onEscolher(c)} title="Abrir as listas de {c.name}">
        <span class="avatar" style:background={corDe(c.id)} aria-hidden="true">{iniciais(c.name)}</span>
        <span class="nome">{c.name}</span>
        <span class="seta" aria-hidden="true">›</span>
      </button>
    {/each}
    <button class="fechar" aria-label="Esconder esta faixa" title="Esconder neste aparelho" onclick={onDispensar}>&times;</button>
  </nav>
{/if}

<style>
  .faixa {
    max-width: 560px; margin: 0 auto var(--sp-3);
    display: flex; flex-wrap: wrap; align-items: center; gap: 6px;
    padding: var(--sp-2) var(--sp-3); border: 1px dashed var(--amber); border-radius: var(--r-md);
    background: var(--amber-light);
  }
  .rotulo { font-family: var(--font-mono); font-size: var(--fs-xs); color: var(--ink-light); margin-right: 2px; }
  button {
    display: inline-flex; align-items: center; gap: 6px; max-width: 100%; min-height: 32px;
    font-family: var(--font-mono); font-size: 12px; font-weight: 700; color: var(--ink);
    border: 1px solid var(--border); border-radius: var(--r-pill); padding: 3px 10px 3px 4px; background: var(--card);
  }
  .avatar {
    width: 20px; height: 20px; border-radius: 50%; flex-shrink: 0; color: #fff;
    display: flex; align-items: center; justify-content: center; font-size: 8.5px;
  }
  .nome { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 160px; }
  .seta { color: var(--ink-light); }
  .faixa { position: relative; padding-right: 40px; }
  .fechar {
    position: absolute; top: 50%; right: 4px; transform: translateY(-50%);
    width: 32px; height: 32px; min-height: 32px; padding: 0; justify-content: center;
    border: none; background: none; color: var(--ink-light); font-size: 18px; font-weight: 400;
  }
</style>
