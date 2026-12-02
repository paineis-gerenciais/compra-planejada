/**
 * Testes das regras do Firestore (firestore.rules) contra o emulador.
 *
 * Rodam com `npm run test:regras`, que sobe o emulador do Firestore e roda
 * este arquivo. Ficam fora do `npm test` porque precisam de Java e do
 * emulador. Os testes de domínio não cobrem as regras: os dois erros de
 * permissão já vistos em produção (convites, PR #4; "minhas famílias", #12)
 * só aparecem aqui.
 */
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  initializeTestEnvironment, assertSucceeds, assertFails, type RulesTestEnvironment
} from '@firebase/rules-unit-testing';
import {
  doc, getDoc, setDoc, updateDoc, getDocs, collection, query, where,
  arrayUnion, deleteField
} from 'firebase/firestore';

let env: RulesTestEnvironment;
const db = (uid: string) => env.authenticatedContext(uid).firestore();
const DIA = 86_400_000;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-compra-planejada',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') }
  });
});
afterAll(async () => { await env?.cleanup(); });

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const f = c.firestore();
    await setDoc(doc(f, 'households/h1'), {
      id: 'h1', name: 'Casa', ownerUid: 'ana', memberUids: ['ana', 'bia', 'caio'],
      members: {
        ana: { role: 'owner', name: 'Ana', joinedAt: 1 },
        bia: { role: 'editor', name: 'Bia', joinedAt: 2 },
        caio: { role: 'viewer', name: 'Caio', joinedAt: 3 }
      },
      createdAt: 1, updatedAt: 1
    });
    await setDoc(doc(f, 'households/h2'), {
      id: 'h2', name: 'Outra', ownerUid: 'zeca', memberUids: ['zeca'],
      members: { zeca: { role: 'owner', name: 'Zeca', joinedAt: 1 } }, createdAt: 1, updatedAt: 1
    });
    await setDoc(doc(f, 'householdInvites/CONVITE1'), {
      code: 'CONVITE1', householdId: 'h1', role: 'editor', createdBy: 'ana',
      createdAt: Date.now(), expiresAt: Date.now() + 7 * DIA, revokedAt: null
    });
    await setDoc(doc(f, 'lists/familia'), { id: 'familia', name: 'Feira', owner: { kind: 'household', id: 'h1' } });
    await setDoc(doc(f, 'lists/pessoal'), { id: 'pessoal', name: 'Minha', owner: { kind: 'user', id: 'bia' } });
  });
});

const minhasCasas = (uid: string, alvo = uid) =>
  getDocs(query(collection(db(uid), 'households'), where('memberUids', 'array-contains', alvo)));

describe('famílias (#12)', () => {
  it('membro lê a própria família', async () => {
    await assertSucceeds(getDoc(doc(db('bia'), 'households/h1')));
  });
  it('quem não é membro não lê a família', async () => {
    await assertFails(getDoc(doc(db('zeca'), 'households/h1')));
  });
  it('consulta "minhas famílias" é permitida e traz só as da pessoa', async () => {
    const snap = await assertSucceeds(minhasCasas('bia'));
    if (snap.docs.map((d) => d.id).join() !== 'h1') throw new Error('esperava só h1');
  });
  it('não dá para consultar as famílias de outra pessoa', async () => {
    await assertFails(minhasCasas('zeca', 'ana'));
  });
  it('não dá para listar a coleção inteira', async () => {
    await assertFails(getDocs(collection(db('bia'), 'households')));
  });
  it('responsável troca papel; editor não', async () => {
    await assertSucceeds(updateDoc(doc(db('ana'), 'households/h1'), { 'members.caio.role': 'editor', updatedAt: 2 }));
    await assertFails(updateDoc(doc(db('bia'), 'households/h1'), { 'members.caio.role': 'owner', updatedAt: 3 }));
  });
  it('responsável promovido (não criador) também gerencia', async () => {
    await env.withSecurityRulesDisabled((c) => updateDoc(doc(c.firestore(), 'households/h1'), { 'members.bia.role': 'owner' }));
    await assertSucceeds(updateDoc(doc(db('bia'), 'households/h1'), { 'members.caio.role': 'editor', updatedAt: 2 }));
  });
  it('membro sai sozinho; não remove outra pessoa', async () => {
    await assertFails(updateDoc(doc(db('caio'), 'households/h1'), {
      memberUids: ['ana', 'caio'], 'members.bia': deleteField(), updatedAt: 2
    }));
    await assertSucceeds(updateDoc(doc(db('caio'), 'households/h1'), {
      memberUids: ['ana', 'bia'], 'members.caio': deleteField(), updatedAt: 2
    }));
  });
});

describe('convites (PR #4)', () => {
  const entrar = (uid: string, code: string, role = 'editor') =>
    updateDoc(doc(db(uid), 'households/h1'), {
      memberUids: arrayUnion(uid),
      [`members.${uid}`]: { role, name: uid, joinedAt: Date.now(), inviteCode: code },
      updatedAt: Date.now()
    });

  it('entrar com convite válido, no papel do convite', async () => {
    await assertSucceeds(entrar('dani', 'CONVITE1'));
  });
  it('não entra com papel diferente do convite', async () => {
    await assertFails(entrar('dani', 'CONVITE1', 'owner'));
  });
  it('não entra com convite revogado', async () => {
    await env.withSecurityRulesDisabled((c) => updateDoc(doc(c.firestore(), 'householdInvites/CONVITE1'), { revokedAt: Date.now() }));
    await assertFails(entrar('dani', 'CONVITE1'));
  });
  it('responsável lista os convites da família; editor não', async () => {
    const q = (uid: string) => getDocs(query(collection(db(uid), 'householdInvites'), where('householdId', '==', 'h1')));
    await assertSucceeds(q('ana'));
    await assertFails(q('bia'));
  });
  it('só responsável cria convite, e nunca de responsável', async () => {
    const inv = (uid: string, role: string, code: string) => setDoc(doc(db(uid), `householdInvites/${code}`), {
      code, householdId: 'h1', role, createdBy: uid, createdAt: Date.now(), expiresAt: Date.now() + DIA, revokedAt: null
    });
    await assertSucceeds(inv('ana', 'viewer', 'NOVO0001'));
    await assertFails(inv('ana', 'owner', 'NOVO0002'));
    await assertFails(inv('bia', 'viewer', 'NOVO0003'));
  });
});

describe('listas', () => {
  it('membro lê lista da família; quem não é membro não', async () => {
    await assertSucceeds(getDoc(doc(db('caio'), 'lists/familia')));
    await assertFails(getDoc(doc(db('zeca'), 'lists/familia')));
  });
  it('editor escreve na lista da família; só leitura não', async () => {
    await assertSucceeds(updateDoc(doc(db('bia'), 'lists/familia'), { name: 'Feira 2' }));
    await assertFails(updateDoc(doc(db('caio'), 'lists/familia'), { name: 'Feira 3' }));
  });
  it('lista pessoal é só do dono', async () => {
    await assertSucceeds(getDoc(doc(db('bia'), 'lists/pessoal')));
    await assertFails(getDoc(doc(db('ana'), 'lists/pessoal')));
  });
});
