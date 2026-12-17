'use strict';
// La Licence côté moteur (src/world/world.js) : l'histoire écrite en UNE requête, dans sa langue ; l'enregistrement depuis
// les Réglages (réponses, biographie, proches dans LifeStyle) ; ses origines dans les faits des rédacteurs.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

const ROOT = path.join(__dirname, '..');
// L'IA simulée, branchée AVANT de charger le moteur : rien ne part.
const providers = require(path.join(ROOT, 'src/ai/providers.js'));
const asked = [];
let reply = () => JSON.stringify({ story: `« ${'Il a grandi au pied des tours, entre le parking et le city-stade. '.repeat(12)}»` });
providers.complete = async (_settings, _key, req) => { asked.push(req); return reply(); };
const world = require(path.join(ROOT, 'src/world/world.js'));

const ANSWERS = { grewUp: 'suburb', home: 'tight', raisedBy: 'grandparents', siblings: 'only', teen: 'party', turningPoint: 'injury', teammates: 'joker', agent: 'high', passions: [], dream: 'worldCup' };
const career = () => ({
  careerId: 'c1', playerKind: 'created', profile: { position: 'BU' },
  snapshot: { gameDate: '2027-03-01', player: { id: 3, name: 'Hugo Martin', nationality: 'France', profile: { age: 19 } }, club: { name: 'AS Nancy Lorraine' }, league: { name: 'Ligue 2' } },
  lifestyle: { relatives: [
    { id: 'mother', role: 'mother', gender: 'f', name: 'Awa Martin', relation: 80 }, { id: 'father', role: 'father', gender: 'm', name: 'Paul Martin', relation: 70 },
    { id: 'sister', role: 'sister', gender: 'f', name: 'Lina Martin', relation: 70 }, { id: 'friend', role: 'friend', gender: 'm', name: 'Léo Ami', relation: 72 },
  ] },
});
const store = (state) => ({ activeCareer: () => state, saveCareer: () => {}, getKey: () => 'cle' });

test('son histoire : une seule requête, dans la langue choisie, avec ce qu’on sait du joueur', async () => {
  asked.length = 0;
  const steps = [];
  const text = await world.writeLicenceStory({ store: store(career()), settings: { language: 'fr', provider: 'x' }, answers: ANSWERS, progress: (p) => steps.push(p.task) });
  assert.equal(asked.length, 1);
  assert.match(asked[0].system, /Write it in French/);
  assert.match(asked[0].user, /"age": 19/);
  assert.match(asked[0].user, /"current_club": "AS Nancy Lorraine"/);
  assert.ok(!text.startsWith('«') && !text.endsWith('»'));
  assert.ok(steps.includes('La Licence'));
  // Création de carrière : le joueur vient de la fenêtre de configuration, pas de la carrière active.
  // (Une histoire en allemand : une réponse en français serait redemandée dans la langue choisie.)
  const french = reply;
  reply = () => JSON.stringify({ story: 'Er wuchs zwischen den Hochhäusern auf, und der Ball war immer bei ihm. Seine Großmutter wartete jeden Abend am Fenster auf ihn. '.repeat(6) });
  await world.writeLicenceStory({ store: store(null), settings: { language: 'de', provider: 'x' }, answers: ANSWERS, player: { name: 'Neu Spieler', club: 'FC Neu' } });
  assert.match(asked.at(-1).system, /Write it in German/);
  assert.match(asked.at(-1).user, /Neu Spieler/);
  reply = french;
  assert.ok(asked.every((r) => r.maxTokens >= 6000), 'chez Gemini, la réflexion compte dans la limite');
  await assert.rejects(world.writeLicenceStory({ store: store(null), settings: {}, answers: { grewUp: 'suburb' } }), /pas complète/);
  assert.equal(asked.length, 2, 'pas de requête pour une Licence incomplète');
  // Sa vérification au lieu de l'histoire (premier essai réel) : refusée, une seule requête, pas de relance automatique.
  reply = () => '{"check": "Élevé par ses deux parents → included. siblings: son frère aîné → included."}';
  await assert.rejects(world.writeLicenceStory({ store: store(career()), settings: { language: 'fr', provider: 'x' }, answers: ANSWERS }), /pas écrit son histoire/);
  assert.equal(asked.length, 3);
});

test('Réglages : la Licence enregistrée change sa biographie et ses proches, pas pour un joueur réel', () => {
  const st = career();
  world.saveLicence({ store: store(st), settings: { language: 'fr' }, answers: ANSWERS, story: 'Son histoire relue.' });
  assert.equal(st.bio.text, 'Son histoire relue.');
  assert.equal(st.licence.since, '2027-03-01');
  assert.deepEqual(st.lifestyle.relatives.map((r) => r.role), ['grandmother', 'grandfather', 'friend']);
  assert.equal(st.lifestyle.relatives.find((r) => r.role === 'friend').name, 'Léo Ami');
  // Sans nouveau texte : la biographie reste.
  world.saveLicence({ store: store(st), settings: {}, answers: { ...ANSWERS, teen: 'pro' } });
  assert.equal(st.bio.text, 'Son histoire relue.');
  const real = { ...career(), playerKind: 'real' };
  assert.throws(() => world.saveLicence({ store: store(real), settings: {}, answers: ANSWERS }), /réservée aux joueurs créés/);
  assert.throws(() => world.saveLicence({ store: store(null), settings: {}, answers: ANSWERS }), /Synchronise/);
});

test('rêve de gosse réalisé : La Transversale lui consacre un article, sans toucher au récit du match', () => {
  const desk = ['Marc', 'Sofiane', 'Hélène', 'Bruno', 'Laura', 'Paul'].map((name, i) => ({ name, role: `r${i}` }));
  const after = { match: 'AS Nancy Lorraine 2-1 Le Mans FC', competition: 'Ligue 2', date: '2027-03-01' };
  const plan = world.transversalePlan(desk, { after, before: null }, 'POST-MATCH: cover the new results in CHANGES.newResults.', 3, {});
  const out = world.withDreamPiece(plan, desk, 3);
  const dream = out.filter((p) => /kept the promise he made as a boy/.test(p.subject));
  assert.equal(dream.length, 1);
  assert.equal(dream[0].author, 'Bruno');
  assert.ok(out.some((p) => p.kind === 'récit du match'), 'le récit du match reste');
  assert.ok(out.length <= Math.max(4, plan.length + 1));
});
