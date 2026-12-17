'use strict';
// Supprimer un post de Kop ou une réponse (sa demande du 2026-12-14).
const test = require('node:test');
const assert = require('node:assert');
const { deletePost } = require('../src/world/world');

const author = (handle, isMe = false) => ({ handle, name: handle, type: 'fan', isMe });
function world() {
  const state = {
    snapshot: { gameDate: '2026-08-31' },
    feed: [
      { id: 'a', author: author('Nina08'), text: 'Allez Sedan', replies: [{ id: 'a1', author: author('moi', true), text: 'Toujours' }, { id: 'a2', author: author('Paulo'), text: 'Oui' }] },
      { id: 'b', author: author('moi', true), text: 'Mon post', replies: [] },
      { id: 'c', author: author('Paulo'), text: 'Je cite', aboutPost: 'a', replies: [] },
    ],
    interactions: [
      { kind: 'like', id: 'a', postId: 'a' },
      { kind: 'like', id: 'a2', postId: 'a' },
      { kind: 'repost', id: 'c', postId: 'c' },
    ],
  };
  let saved = 0;
  return { state, store: { activeCareer: () => state, saveCareer: () => { saved += 1; } }, saved: () => saved };
}

test('un post part avec ses réponses et ce que les comptes savaient de ses j’aime dessus', () => {
  const w = world();
  deletePost({ store: w.store, postId: 'a', replyId: null });
  assert.deepStrictEqual(w.state.feed.map((p) => p.id), ['b', 'c']);
  assert.deepStrictEqual(w.state.interactions.map((x) => x.id), ['c']);
  assert.strictEqual(w.saved(), 1);
  // La citation reste ; c'est l'interface qui affiche « plus disponible ».
  assert.strictEqual(w.state.feed.find((p) => p.id === 'c').aboutPost, 'a');
});

test('une réponse part seule, le post reste', () => {
  const w = world();
  deletePost({ store: w.store, postId: 'a', replyId: 'a2' });
  assert.deepStrictEqual(w.state.feed.find((p) => p.id === 'a').replies.map((r) => r.id), ['a1']);
  assert.deepStrictEqual(w.state.interactions.map((x) => x.id), ['a', 'c']);
});

test('son propre post se supprime aussi', () => {
  const w = world();
  deletePost({ store: w.store, postId: 'b', replyId: null });
  assert.deepStrictEqual(w.state.feed.map((p) => p.id), ['a', 'c']);
});

test('un post déjà supprimé : un message clair, rien ne change', () => {
  const w = world();
  assert.throws(() => deletePost({ store: w.store, postId: 'zz', replyId: null }), /n’existe plus/);
  assert.throws(() => deletePost({ store: w.store, postId: 'a', replyId: 'zz' }), /n’existe plus/);
  assert.strictEqual(w.state.feed.length, 3);
  assert.strictEqual(w.saved(), 0);
});
