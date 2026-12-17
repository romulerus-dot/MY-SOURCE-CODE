'use strict';
// Mails : il écrit le premier (sa demande du 2026-11-26). À qui il peut écrire, le nouveau fil, la réponse de l'IA.

const test = require('node:test');
const assert = require('node:assert');
const path = require('path');

const ROOT = path.join(__dirname, '..');
// L'IA simulée, branchée AVANT de charger le moteur (il garde la fonction qu'il trouve au chargement) : rien ne part.
const providers = require(path.join(ROOT, 'src/ai/providers.js'));
const asked = [];
providers.complete = async (_settings, _key, req) => { asked.push(req); return JSON.stringify({ body: 'Bien reçu, on en parle demain.', final: false }); };
const world = require(path.join(ROOT, 'src/world/world.js'));
const prompts = require(path.join(ROOT, 'src/ai/prompts.js'));

function career() {
  return {
    careerId: 'c1', profile: { handle: 'moi', displayName: 'Test Durand' }, feed: [], mail: [], editions: [], accounts: {}, onRecord: [], storylines: [],
    snapshot: { gameDate: '2026-10-01', season: '2026-2027', player: { id: 1, name: 'Test Durand' }, club: { ref: 77, name: 'FC Test', coach: 'Jean Coach' }, league: { id: 1, name: 'Ligue 2 BKT' }, table: [], fixtures: [], stats: { total: { apps: 0 } }, squad: [], coaches: {}, roundResults: [], nextRound: [], scorerRace: [] },
    agent: { name: 'Ana Agent', agency: 'AA Sports' },
    sponsor: { deal: { brand: 'Puma', person: 'Clara Weiss' } },
    writers: { local_beat_writer: 'Paul Plume', national_desk: [{ name: 'Marc Lhermitte', role: 'Chroniqueur national' }] },
    localPaper: { name: 'Le Test Républicain' },
    lifestyle: { relatives: [{ id: 'mother', role: 'mother', gender: 'f', name: 'Awa Durand', relation: 82 }, { id: 'friend', role: 'friend', gender: 'm', name: 'Léo Ami', relation: 40 }] },
  };
}
const store = (state) => ({ activeCareer: () => state, saveCareer: () => {}, getKey: () => 'cle' });

test('à qui il peut écrire : son club, son agent, son équipementier, la presse, ses proches', () => {
  const list = world.mailContacts(career());
  assert.deepStrictEqual(list.map((c) => [c.key, c.role, c.group]), [
    ['coach', 'coach', 'club'], ['director', 'club', 'club'], ['agent', 'agent', 'agent'], ['sponsor', 'sponsor', 'sponsor'],
    ['press:Paul Plume', 'journalist', 'press'], ['press:Marc Lhermitte', 'journalist', 'press'], ['rel:mother', 'family', 'people'], ['rel:friend', 'friend', 'people'],
  ]);
  assert.ok(list.find((c) => c.key === 'director').name);
  assert.deepStrictEqual(world.mailContacts({}), []);
});

test('il écrit le premier : un nouveau fil, son message, la réponse dans le même fil', async () => {
  const state = career();
  asked.length = 0;
  const r = await world.sendMail({ store: store(state), settings: { language: 'fr', provider: 'google' }, to: 'rel:mother', subject: '  Dimanche   midi ', text: 'Tu viens au match ?' });
  const t = state.mail.find((x) => x.id === r.threadId);
  assert.deepStrictEqual([t.from, t.role, t.subject, t.mine, t.relative], ['Awa Durand', 'family', 'Dimanche midi', true, 'mother']);
  assert.deepStrictEqual(t.messages.map((m) => [m.who, m.body]), [['me', 'Tu viens au match ?'], ['them', 'Bien reçu, on en parle demain.']]);
  assert.strictEqual(asked.length, 1);
  const thread = JSON.parse(/THREAD \(oldest first\): (.*)\n/.exec(asked[0].user)[1]);
  assert.strictEqual(thread.started_by_player, true);
  assert.deepStrictEqual(thread.relative, { who: 'mother', closeness: 82 });
  assert.match(asked[0].system, /THREAD\.started_by_player/);
});

test('à un journaliste : ses mots sont notés ; au club : le fil porte le nom du club', async () => {
  const state = career();
  await world.sendMail({ store: store(state), settings: { language: 'fr' }, to: 'press:Paul Plume', subject: 'Une précision', text: 'Je reste concentré sur le maintien.' });
  assert.deepStrictEqual(state.onRecord.map((x) => [x.to, x.text]), [['Paul Plume', 'Je reste concentré sur le maintien.']]);
  assert.strictEqual(state.mail[0].club, 'FC Test');
  await world.sendMail({ store: store(state), settings: { language: 'fr' }, to: 'press:Marc Lhermitte', subject: 'Bonjour', text: 'Merci pour l’article.' });
  assert.strictEqual(state.mail[1].club, undefined);
  await world.sendMail({ store: store(state), settings: { language: 'fr' }, to: 'coach', subject: 'Mon poste', text: 'Je peux jouer à gauche ?' });
  assert.deepStrictEqual([state.mail[2].role, state.mail[2].club], ['coach', 'FC Test']);
});

test('refusé : un destinataire inconnu, un objet ou un message vide', async () => {
  const state = career();
  const go = (to, subject, text) => world.sendMail({ store: store(state), settings: { language: 'fr' }, to, subject, text });
  await assert.rejects(go('inconnu', 'Objet', 'Texte'), /Choisis à qui écrire/);
  await assert.rejects(go('coach', '   ', 'Texte'), /un objet et un message/);
  await assert.rejects(go('coach', 'Objet', ''), /un objet et un message/);
  assert.strictEqual(state.mail.length, 0);
});

test('consigne : un mail qu’il écrit le premier ne fait rien décider', () => {
  const s = prompts.mailSystem({ language: 'fr' });
  assert.match(s, /never promise a decision \(formal requests go through Influence in Mails\)/);
  assert.match(s, /THREAD\.relative/);
});
