'use strict';
// Repos et banc décidés par le coach : sa fatigue d'après ses feuilles de match, le mail du coach, le banc écrit dans
// l'écran « Poste préféré » du jeu (13 postes sur « non souhaité »), ses vrais réglages remis après un match, le refus
// (le coach le prend mal), le banc tant que la relation est rompue ; et l'écriture dans la sauvegarde de référence
// quand elle est là (sur une copie, voir tests/README.md).

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const { readPreferredPositions, prefsInData, applyPreferredPositions, BENCH, isBench } = require(path.join(ROOT, 'src/save/preferredPositions.js'));
const { benchAtSync, fatigueOf, markBenchApplied, markBenchRestored, refuseRest, benchFacts, restoreValues } = require(path.join(ROOT, 'src/world/bench.js'));
const { relationOf } = require(path.join(ROOT, 'src/world/conduct.js'));
const { postTexts } = require(path.join(ROOT, 'src/world/postTexts.js'));
const FIXTURES = process.env.LIFELEGEND_FIXTURES || path.join(__dirname, 'fixtures');
const SAVE = path.join(FIXTURES, 'BL00000000'), KEY = path.join(FIXTURES, 'key.bin');

const ZERO = Array(13).fill(0);
let n = 0;
const newId = () => `id${++n}`;
const LEAGUE = 7;
// Ses matchs : joués (avec ses minutes) puis à venir, comme l'instantané (src/world/snapshot.js).
const played = (id, date, minutes, opp = 'Colorado Rapids') => ({ id, date, hour: 20, home: 'New York RB', away: opp, venue: 'domicile', competitionId: LEAGUE, played: true, me: minutes == null ? null : { minutes, starter: true } });
const coming = (id, date, opp, extra = {}) => ({ id, date, hour: 20, home: 'New York RB', away: opp, venue: 'domicile', competitionId: LEAGUE, played: false, ...extra });
const snap = (gameDate, fixtures, extra = {}) => ({
  gameDate, club: { ref: 1, name: 'New York RB', coach: 'S. Coach' }, league: { id: LEAGUE, name: 'MLS' }, fixtures,
  player: { id: 99, positionPrefs: ZERO }, ...extra,
});
const TIRED = [played('m1', '2027-05-03', 90), played('m2', '2027-05-06', 90), played('m3', '2027-05-10', 75)];
const NEXT = [coming('m4', '2027-05-13', 'Columbus Crew'), coming('m5', '2027-05-17', 'DC United'), coming('m6', '2027-05-24', 'FC Dallas')];

// Un bloc « Poste préféré » de synthèse : id à at, répété à at + 0xF78, 13 u32 à at + 0xFDC.
function block(values = ZERO, id = 99) {
  const at = 0x40;
  const d = Buffer.alloc(at + 0x1100);
  d.writeUInt32LE(id, at);
  d.writeUInt32LE(id, at + 0xF78);
  values.forEach((x, k) => d.writeUInt32LE(x, at + 0xFDC + 4 * k));
  return { d, at };
}

test('postes préférés : 13 valeurs lues, le banc écrit, la sauvegarde d’un autre refusée', () => {
  const { d, at } = block();
  assert.deepStrictEqual(readPreferredPositions(d, at), ZERO);
  const r = prefsInData(d, { playerId: 99, at, values: BENCH });
  assert.deepStrictEqual([r.before, r.after], [ZERO, BENCH]);
  assert.ok(isBench(readPreferredPositions(r.data, at)));
  assert.deepStrictEqual(readPreferredPositions(d, at), ZERO, 'la source ne change pas');
  assert.throws(() => prefsInData(d, { playerId: 98, at, values: BENCH }), /pas la sauvegarde de ton joueur/);
  const lost = block(ZERO);
  lost.d.writeUInt32LE(5, lost.at + 0xF78);
  assert.strictEqual(readPreferredPositions(lost.d, lost.at), null, 'id pas répété : pas le bon bloc');
  assert.throws(() => prefsInData(lost.d, { playerId: 99, at: lost.at, values: BENCH }), /introuvable/);
  const odd = block([...ZERO.slice(0, 12), 7]);
  assert.strictEqual(readPreferredPositions(odd.d, odd.at), null, 'valeur hors 0-2');
  assert.deepStrictEqual(restoreValues(BENCH), ZERO, 'déjà tout « non souhaité » : on remet « aucune préférence »');
  assert.deepStrictEqual(restoreValues([1, ...ZERO.slice(1)]), [1, ...ZERO.slice(1)]);
});

test('fatigue : 3 matchs de 60 minutes ou plus en 8 jours, le dernier il y a moins d’une semaine', () => {
  const f = fatigueOf(snap('2027-05-11', TIRED));
  assert.strictEqual(f.tired, true);
  assert.deepStrictEqual([f.matches.length, f.days], [3, 8]);
  assert.strictEqual(fatigueOf(snap('2027-05-11', [TIRED[0], played('m2', '2027-05-06', 45), TIRED[2]])).tired, false, 'moins de 60 minutes ne compte pas');
  assert.strictEqual(fatigueOf(snap('2027-05-11', [played('m0', '2027-05-01', 90), ...TIRED.slice(1)])).tired, false, '10 jours, pas 8');
  assert.strictEqual(fatigueOf(snap('2027-05-20', TIRED)).tired, false, 'il a récupéré depuis');
});

test('repos : le coach écrit, le banc tombe au match d’après le prochain, puis ses postes reviennent', () => {
  const state = {};
  const s1 = snap('2027-05-11', [...TIRED, ...NEXT]);
  const r = benchAtSync(state, s1, { newId });
  assert.strictEqual(r.mail.subject, 'Repos contre DC United');
  assert.match(r.mail.messages[0].body, /3 matchs en 8 jours/);
  assert.match(r.mail.messages[0].body, /New York RB – Columbus Crew/);
  assert.match(r.mail.messages[0].body, /pour le match New York RB – DC United, .*tu commences sur le banc/);
  const a = state.bench.active;
  assert.deepStrictEqual([a.reason, a.next.id, a.target.id, r.mail.bench], ['rest', 'm4', 'm5', a.id]);
  assert.strictEqual(benchAtSync(state, s1, { newId }).mail, null, 'une seule décision');
  // Écrit dans le jeu : ses vrais réglages gardés.
  const before = [1, ...ZERO.slice(1)];
  markBenchApplied(state, { before, backup: 'b1', on: '2027-05-11' });
  assert.deepStrictEqual(state.bench.active.saved, before);
  assert.deepStrictEqual(benchFacts(state).starts_on_the_bench_from.away, 'DC United');
  // Pas encore : le prochain match n'est pas joué.
  const s2 = snap('2027-05-12', [...TIRED, ...NEXT], { player: { id: 99, positionPrefs: BENCH } });
  assert.strictEqual(benchAtSync(state, s2, { newId }).append, null);
  // Le prochain match est joué : il peut remettre ses postes, il revient au match d'après (le jeu décide à l'avance).
  const s3 = snap('2027-05-17', [...TIRED, played('m4', '2027-05-13', 90), NEXT[1], NEXT[2]], { player: { id: 99, positionPrefs: BENCH } });
  const r3 = benchAtSync(state, s3, { newId });
  assert.strictEqual(r3.append.bench, a.id);
  assert.match(r3.append.message.body, /remets tes postes dès maintenant .*New York RB – FC Dallas/);
  assert.strictEqual(state.bench.active.restoreDue, '2027-05-17');
  markBenchRestored(state, { backup: 'b2', on: '2027-05-17' });
  assert.deepStrictEqual([state.bench.active, state.bench.history.at(-1).status], [null, 'restored']);
  // Un mois sans nouveau repos.
  const s4 = snap('2027-05-30', [played('a', '2027-05-21', 90), played('b', '2027-05-25', 90), played('c', '2027-05-28', 90), coming('d', '2027-06-01', 'X'), coming('e', '2027-06-05', 'Y')]);
  assert.strictEqual(benchAtSync(state, s4, { newId }).mail, null, 'au plus un repos par mois');
});

test('repos : jamais en coupe ni pour un derby, ni s’il est déjà sur le banc par ses réglages', () => {
  const cup = [NEXT[0], coming('m5', '2027-05-17', 'DC United', { competitionId: 99 })];
  assert.strictEqual(benchAtSync({}, snap('2027-05-11', [...TIRED, ...cup]), { newId }).mail, null, 'coupe');
  const derby = [NEXT[0], coming('m5', '2027-05-17', 'New York City')];
  assert.strictEqual(benchAtSync({}, snap('2027-05-11', [...TIRED, ...derby]), { newId }).mail, null, 'derby de New York');
  assert.strictEqual(benchAtSync({}, snap('2027-05-11', [...TIRED, ...NEXT], { player: { id: 99, positionPrefs: BENCH } }), { newId }).mail, null);
  assert.strictEqual(benchAtSync({}, snap('2027-05-11', [...TIRED, NEXT[0]]), { newId }).mail, null, 'le match d’après n’est pas encore au calendrier');
});

test('repos : « Je veux jouer » ne change rien dans le jeu, mais le coach le prend mal', () => {
  const state = {};
  benchAtSync(state, snap('2027-05-11', [...TIRED, ...NEXT]), { newId });
  const r = refuseRest(state, { gameDate: '2027-05-11' });
  assert.deepStrictEqual(r.messages.map((m) => m.who), ['me', 'them']);
  assert.strictEqual(r.messages[0].body, 'Coach, je me sens bien. Je veux jouer.');
  assert.deepStrictEqual([state.bench.active, state.bench.history.at(-1).status], [null, 'refused']);
  assert.strictEqual(relationOf(state, '2027-05-11').coach, 'tense');
  const incident = state.conduct.incidents.at(-1);
  assert.deepStrictEqual([incident.source, incident.target, incident.level, incident.public], ['rest', 'coach', 1, false]);
  assert.throws(() => refuseRest(state, { gameDate: '2027-05-11' }), /Aucun repos/);
});

test('repos pas écrit : il tombe quand le prochain match est joué ; changé à la main dans le jeu : LifeLegend n’y touche plus', () => {
  const state = {};
  benchAtSync(state, snap('2027-05-11', [...TIRED, ...NEXT]), { newId });
  benchAtSync(state, snap('2027-05-14', [...TIRED, played('m4', '2027-05-13', 90), NEXT[1], NEXT[2]]), { newId });
  assert.strictEqual(state.bench.history.at(-1).status, 'expired');
  const other = {};
  benchAtSync(other, snap('2027-05-11', [...TIRED, ...NEXT]), { newId });
  markBenchApplied(other, { before: ZERO, backup: 'b', on: '2027-05-11' });
  benchAtSync(other, snap('2027-05-12', [...TIRED, ...NEXT], { player: { id: 99, positionPrefs: [1, ...BENCH.slice(1)] } }), { newId });
  assert.strictEqual(other.bench.history.at(-1).status, 'self');
});

const broken = (date) => ({ points: 0, stage: 0, lastIncident: date, calmFrom: date, pending: null, history: [], incidents: [{ date, source: 'press', level: 3, target: 'coach', quote: 'Le coach ne sait pas ce qu’il fait.', counted: true }] });

test('relation rompue : banc tant que ça dure, puis ses postes reviennent quand ça va mieux', () => {
  const state = { conduct: broken('2027-05-01') };
  const r = benchAtSync(state, snap('2027-05-11', NEXT), { newId });
  assert.strictEqual(r.mail.subject, 'Tu commences sur le banc');
  assert.match(r.mail.messages[0].body, /à partir du match New York RB – DC United/);
  assert.strictEqual(state.bench.active.reason, 'coach');
  markBenchApplied(state, { before: ZERO, backup: 'b', on: '2027-05-11' });
  const later = [played('m4', '2027-05-13', null), played('m5', '2027-05-17', null), coming('m7', '2027-07-05', 'A'), coming('m8', '2027-07-09', 'B')];
  assert.strictEqual(benchAtSync(state, snap('2027-06-20', later, { player: { id: 99, positionPrefs: BENCH } }), { newId }).append, null, 'toujours rompue');
  const r2 = benchAtSync(state, snap('2027-07-04', later, { player: { id: 99, positionPrefs: BENCH } }), { newId });
  assert.match(r2.append.message.body, /Ça va mieux entre nous.*New York RB – B/);
  assert.strictEqual(state.bench.active.restoreDue, '2027-07-04');
});

test('repos écrit puis relation rompue : il reste sur le banc ; banc du coach pas écrit : il tombe quand ça va mieux', () => {
  const state = {};
  benchAtSync(state, snap('2027-05-11', [...TIRED, ...NEXT]), { newId });
  markBenchApplied(state, { before: ZERO, backup: 'b', on: '2027-05-11' });
  state.conduct = broken('2027-05-12');
  const r = benchAtSync(state, snap('2027-05-12', [...TIRED, ...NEXT], { player: { id: 99, positionPrefs: BENCH } }), { newId });
  assert.match(r.append.message.body, /tu restes sur le banc tant que ça ne va pas mieux/);
  assert.strictEqual(state.bench.active.reason, 'coach');
  const other = { conduct: broken('2027-05-01') };
  benchAtSync(other, snap('2027-05-11', NEXT), { newId });
  const r2 = benchAtSync(other, snap('2027-07-04', NEXT.map((f) => ({ ...f, date: f.date.replace('-05-', '-07-') }))), { newId });
  assert.match(r2.append.message.body, /oublie ce que je t’ai dit/);
  assert.strictEqual(other.bench.history.at(-1).status, 'lifted');
});

test('repos : les mails du coach dans les 8 langues', () => {
  for (const l of ['fr', 'en', 'es', 'it', 'pt', 'de', 'ru', 'vi']) {
    const L = postTexts(l).bench;
    const texts = [
      L.restSubject({ opponent: 'DC United' }),
      L.restBody({ matches: [{ day: '3', opponent: 'A', minutes: 90 }, { day: '6', opponent: 'B', minutes: 90 }, { day: '10', opponent: 'C', minutes: 75 }], days: 8, next: 'X – Y', target: 'Z – W' }),
      L.restBack({ back: 'P – Q' }), L.restBack({ back: '' }), L.restBecomesCoach(), L.coachSubject(), L.coachBody({ target: 'Z – W' }), L.coachBody({ target: '' }),
      L.liftedBack({ back: 'P – Q' }), L.liftedUnwritten(), L.refuseMine(), L.refuseCoach(),
    ];
    for (const t of texts) assert.ok(t && !/undefined|\$\{/.test(t), `${l} : ${t}`);
  }
});

test('postes préférés : banc écrit puis réglages remis dans une copie de la sauvegarde de référence', { skip: !(fs.existsSync(SAVE) && fs.existsSync(KEY)) && 'fichiers de référence absents' }, (ctx) => {
  const { setSaveKeys } = require(path.join(ROOT, 'src/save/pesCrypt.js'));
  ctx.after(() => setSaveKeys([]));
  setSaveKeys([fs.readFileSync(KEY)]);
  const { readCareer } = require(path.join(ROOT, 'src/save/blReader.js'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'll-banc-'));
  ctx.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const copy = path.join(dir, 'BL00000000');
  fs.copyFileSync(SAVE, copy);
  const before = readCareer(copy);
  assert.deepStrictEqual(before.player.positionPrefs, ZERO, 'aucune préférence dans la sauvegarde de référence');
  const r = applyPreferredPositions({ savePath: copy, backupDir: path.join(dir, 'copies'), playerId: before.player.id, values: BENCH, tag: 'repos' });
  assert.deepStrictEqual([r.before, readCareer(copy).player.positionPrefs], [ZERO, BENCH]);
  assert.ok(fs.readFileSync(r.backup).equals(fs.readFileSync(SAVE)), 'la copie est la sauvegarde d’avant');
  applyPreferredPositions({ savePath: copy, backupDir: path.join(dir, 'copies'), playerId: before.player.id, values: ZERO, tag: 'postes' });
  const after = readCareer(copy);
  assert.deepStrictEqual(after.player.positionPrefs, ZERO);
  assert.deepStrictEqual(after.player.training, before.player.training, 'rien d’autre ne bouge');
});
