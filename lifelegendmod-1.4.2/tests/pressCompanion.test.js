'use strict';
// Conférence d'avant-match annoncée par le coach (avec ou sans lui), et coéquipier à l'après-match (sa demande du
// 2026-12-12). Réponses de l'IA simulées : aucune requête ne part.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const providers = require(path.join(__dirname, '..', 'src/ai/providers.js'));
const asked = [];
let reply = () => ({});
providers.complete = async (_settings, _key, req) => { asked.push(req); return JSON.stringify(reply(req, asked.length)); };
const world = require(path.join(__dirname, '..', 'src/world/world.js'));

const FIXTURE = path.join(__dirname, 'fixtures/state.json');
const fixture = fs.existsSync(FIXTURE) ? fs.readFileSync(FIXTURE, 'utf8') : null;
const skip = fixture ? false : 'copie de carrière absente (tests/fixtures/state.json)';
const settings = { provider: 'google', model: 'gemini-3.6-flash', language: 'fr', factCheck: false };
const storeOf = (state) => ({ activeCareer: () => state, getKey: () => 'k', saveCareer() {}, loadAux: () => null });

// Un petit snapshot : son club, son prochain match, un classement.
const snap = (next, extra = {}) => ({
  gameDate: '2026-09-01', player: { name: 'Tom Dutitre' }, club: { ref: 1, name: 'CS Sedan Ardennes', coach: 'Romain Philippoteaux' }, league: { id: 954, name: 'National 1 FFF' },
  table: [{ ref: 1, pos: 1, p: 3 }, { ref: 2, pos: 2, p: 3 }, { ref: 3, pos: 12, p: 3 }], fixtures: [], rosters: { mine: ['Tom Dutitre', 'Paco Borgniet', 'Seydou Sanogo'] }, next, ...extra,
});
const match = (id, awayRef, extra = {}) => ({ id, date: '2026-09-05', competition: 'National 1 FFF', competitionId: 954, home: 'CS Sedan Ardennes', away: awayRef === 2 ? 'FC Girondins de Bordeaux' : 'Toulon', homeRef: 1, awayRef, ...extra });

test('avant-match : un choc du haut de tableau, le coach prévient par mail et vient avec lui', () => {
  const state = { mail: [] };
  const mail = world.schedulePrePress(state, snap(match('m1', 2)), { language: 'fr' });
  assert.strictEqual(state.prePress.kind, 'pre');
  assert.strictEqual(state.prePress.coach, 'Romain Philippoteaux', 'gros match : le coach est là');
  assert.strictEqual(mail.from, 'Romain Philippoteaux');
  assert.match(mail.subject, /FC Girondins de Bordeaux/);
  assert.match(mail.messages[0].body, /à côté de toi/);
  assert.strictEqual(world.schedulePrePress(state, snap(match('m1', 2)), { language: 'fr' }), null, 'une seule fois par match');
});

test('avant-match : un match ordinaire sur quatre, jamais en amical ; expirée quand le match est passé', () => {
  const state = { mail: [] };
  const got = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id) => Boolean(world.schedulePrePress(state, snap(match(id, 3)), { language: 'fr' })));
  assert.deepStrictEqual(got, [false, false, false, true, false, false, false, true]);
  assert.strictEqual(world.schedulePrePress(state, snap(match('x', 3, { competition: 'Pre-season friendly Cup', competitionId: 105 })), { language: 'fr' }), null);
  assert.strictEqual(state.prePress.matchId, 'h');
  world.schedulePrePress(state, snap(match('i', 3)), { language: 'fr' });
  assert.strictEqual(state.prePress.status, 'expired', 'le match h est passé sans conférence');
});

test('après-match : le coéquipier qui a marqué l’accompagne', () => {
  const s = snap(null, { fixtures: [{ id: 'm0', goalTimeline: [{ team: 'CS Sedan Ardennes', scorer: 'Tom Dutitre', assist: 'Paco Borgniet' }, { team: 'Toulon', scorer: 'X' }] }] });
  assert.strictEqual(world.pressTeammate(s, { id: 'm0' }, 'ffffff'), 'Paco Borgniet');
  assert.strictEqual(world.pressTeammate(snap(null), { id: 'm9' }, '000001'), null, 'sans but : pas toujours');
});

test('avant-match avec le coach : il répond lui-même, ses mots sont cités, les siens restent les seuls « on the record »', { skip }, async () => {
  asked.length = 0;
  const state = JSON.parse(fixture);
  const next = state.snapshot.next || state.snapshot.fixtures.find((f) => !f.played);
  state.prePress = { id: '000005abcdef', kind: 'pre', matchId: next.id, match: `${next.home} – ${next.away}`, gameDate: state.snapshot.gameDate, status: 'pending', coach: 'Jean Coach', questions: null, answers: null };
  state.onRecord = [];
  const store = storeOf(state);
  reply = (req, n) => (n === 1
    ? { questions: [
      { to: 'player', question: 'Comment abordez-vous ce match ?', answer: null },
      { to: 'coach', question: 'Coach, quel est le plan ?', answer: 'On va presser haut et jouer vite.' },
      { to: 'player', question: 'Êtes-vous en forme ?', answer: null },
      { to: 'coach', question: 'Et la défense ?', answer: 'Elle sera prête.' },
      { to: 'coach', question: 'Une troisième pour vous ?', answer: 'De trop.' },
    ] }
    : { article: { headline: 'Avant le match', dek: '', author: 'x', body: '« On va presser haut et jouer vite », prévient Jean Coach. « Je suis prêt à tout donner », répond le joueur.' }, posts: [], promises: [] });
  await world.openPress({ store, settings, progress: () => {}, kind: 'pre' });
  assert.match(asked[0].system, /pre-match/);
  assert.match(asked[0].system, /COMPANION: his coach/);
  assert.match(asked[0].user, /"coach":"Jean Coach"/);
  const qs = state.prePress.questions;
  assert.strictEqual(qs.filter((q) => q.to === 'coach').length, 2, 'au plus deux questions au coach');
  assert.deepStrictEqual(qs.filter((q) => q.to).map((q) => q.speaker), ['Jean Coach', 'Jean Coach']);
  assert.strictEqual(state.prePress.status, 'open');
  const answers = qs.map((q) => (q.to ? '' : 'Je suis prêt à tout donner'));
  await world.submitPress({ store, settings, answers, progress: () => {}, kind: 'pre' });
  assert.match(asked[1].system, /pre-match/);
  const article = state.editions.at(-1).national.at(-1);
  assert.match(article.body, /On va presser haut et jouer vite/, 'les mots du coach restent');
  assert.ok(state.onRecord.every((r) => r.text === 'Je suis prêt à tout donner'), 'seulement ses mots à lui');
  assert.strictEqual(state.prePress.status, 'done');
  assert.ok(state.prePress.answers.filter(Boolean).every((a) => a === 'Je suis prêt à tout donner'));
});
