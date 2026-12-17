'use strict';
// Bonus d'entraînement du staff : le bilan du mois (objectifs, relation avec le coach, influence), le mail du coach,
// ce qui change dans l'écran Entraînement du jeu (les points restants, jamais le total), et l'écriture dans la
// sauvegarde de référence quand elle est là (sur une copie, voir tests/README.md).

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const { bonusMoves, bonusInData, applyTrainingBonus } = require(path.join(ROOT, 'src/save/trainingWrite.js'));
const { trainingBonusAtSync, bonusFactors, markApplied, withValues, valuesOf } = require(path.join(ROOT, 'src/world/trainingBonus.js'));
const { readTraining } = require(path.join(ROOT, 'src/save/training.js'));
const { postTexts } = require(path.join(ROOT, 'src/world/postTexts.js'));
const FIXTURES = process.env.LIFELEGEND_FIXTURES || path.join(__dirname, 'fixtures');
const SAVE = path.join(FIXTURES, 'BL00000000'), KEY = path.join(FIXTURES, 'key.bin');

// Les 12 octets de l'écran : 8 barres, points geste, points poste, restants, total.
const HIS = [4, 4, 4, 0, 4, 4, 0, 0, 0, 0, 1, 21];

test('bonus d’entraînement : un gain arrive dans les points restants, le total ne bouge pas', () => {
  const r = bonusMoves(HIS, 3);
  assert.deepStrictEqual(r.values, [4, 4, 4, 0, 4, 4, 0, 0, 0, 0, 4, 21]);
  assert.deepStrictEqual([r.moves, r.done], [[{ field: 'remaining', n: 3 }], 3]);
  assert.strictEqual(bonusMoves([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 98, 21], 3).done, 1, '99 points restants au plus');
});

test('bonus d’entraînement : une perte prend les points restants, puis un point à la fois dans la barre la plus haute', () => {
  const r = bonusMoves(HIS, -3);
  assert.deepStrictEqual(r.values, [3, 3, 4, 0, 4, 4, 0, 0, 0, 0, 0, 21], 'restants 1 → 0, puis Tirs et Passes');
  assert.deepStrictEqual(r.moves, [{ field: 'remaining', n: -1 }, { field: 'shooting', n: -1 }, { field: 'passing', n: -1 }]);
  assert.strictEqual(r.done, -3);
  const robek = bonusMoves([6, 6, 6, 0, 6, 6, 6, 0, 6, 0, 0, 21], -2);
  assert.deepStrictEqual(robek.moves, [{ field: 'shooting', n: -1 }, { field: 'passing', n: -1 }]);
  const onlySkill = bonusMoves([0, 0, 0, 0, 0, 0, 0, 0, 2, 1, 0, 21], -3);
  assert.deepStrictEqual(onlySkill.moves, [{ field: 'skill', n: -2 }, { field: 'position', n: -1 }], 'puis le geste et le poste');
  const empty = bonusMoves([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 21], -2);
  assert.deepStrictEqual([empty.moves, empty.done], [[], 0], 'plus rien à retirer');
});

// Une sauvegarde agrandie (GigaPack) : la fiche du joueur, puis son écran Entraînement à 0x11BF48.
const PLAYER = 0x100, ID = 2147483834;
function modSave(block = [...HIS, 108, 0, 0, 0, 108, 0, 0, 0]) {
  const d = Buffer.alloc(PLAYER + 0x11BF48 + 0x40);
  d.writeUInt32LE(ID, PLAYER);
  Buffer.from(block).copy(d, PLAYER + 0x11BF48);
  return d;
}

test('bonus d’entraînement : écrit dans le bloc de son joueur, et seulement là', () => {
  const r = bonusInData(modSave(), { playerId: ID, delta: 2, at: PLAYER });
  assert.strictEqual(r.at, PLAYER + 0x11BF48);
  const t = readTraining(r.data, PLAYER - 48);
  assert.deepStrictEqual([t.remaining, t.total], [3, 21]);
  assert.deepStrictEqual(r.changes, ['remaining +2']);
  assert.throws(() => bonusInData(modSave(), { playerId: 1, delta: 2, at: PLAYER }), /pas la sauvegarde de ton joueur/);
  assert.throws(() => bonusInData(modSave([]), { playerId: ID, delta: 2, at: PLAYER }), /introuvable/);
});

// Une carrière minimale : coach, objectifs, relation, entraînement lu dans la sauvegarde.
const training = readTraining(modSave(), PLAYER - 48);
const snap = (gameDate, extra = {}) => ({ gameDate, season: '2026-2027', club: { ref: 1, name: 'Nancy', coach: 'P. Coach' }, league: { name: 'Ligue 2' }, fixtures: [], player: { training }, ...extra });
let n = 0;
const newId = () => `id${++n}`;
const reached = { season: { id: 's', slot: 'season', kind: 'season', season: '2026-2027', clubRef: 1, league: 'Ligue 2', from: '2026-08-01', items: [{ kind: 'apps', target: 0, scope: 'league' }, { kind: 'goals', target: 0, scope: 'league' }], reached: [] }, comeback: null, history: [] };

test('bilan du mois : objectifs tenus, bon comportement, forte influence → +3 au plus, et un mail du coach', () => {
  const state = { objectives: reached };
  const out = trainingBonusAtSync(state, snap('2026-09-03'), { language: 'fr', newId, influence: 74 });
  assert.deepStrictEqual(out.review.factors.map((f) => [f.key, f.points]), [['objectives_all', 2], ['coach_good', 1], ['influence_high', 1]]);
  assert.strictEqual(out.review.level, 3, '4 points, plafonné à +3');
  assert.strictEqual(out.mail.subject, 'Entraînement : +3 points');
  assert.match(out.mail.messages[0].body, /• tu tiens tous tes objectifs \(\+2\)/);
  assert.match(out.mail.messages[0].body, /• ton influence au club est forte, 74 sur 100 \(\+1\)/);
  assert.match(out.mail.messages[0].body, /passe de 0 à \+3/);
  const p = state.trainingBonus.pending;
  assert.deepStrictEqual([p.from, p.to, p.delta, p.preview], [0, 3, 3, [{ field: 'remaining', n: 3 }]]);
  assert.strictEqual(out.mail.trainingBonus, p.id);
  assert.deepStrictEqual(trainingBonusAtSync(state, snap('2026-09-20'), { newId, influence: 74 }), { mail: null, review: null }, 'un bilan par mois');
});

test('bilan du mois : un bilan pas écrit est remplacé ; revenu au niveau écrit, plus rien à écrire', () => {
  const state = { objectives: reached };
  trainingBonusAtSync(state, snap('2026-09-03'), { newId, influence: 74 });
  const first = state.trainingBonus.pending.id;
  const out = trainingBonusAtSync(state, snap('2026-10-02'), { newId, influence: 50 });
  assert.strictEqual(out.review.level, 3, 'objectifs +2, comportement +1');
  assert.ok(out.mail);
  assert.strictEqual(state.trainingBonus.history.at(-1).id, first);
  assert.strictEqual(state.trainingBonus.history.at(-1).status, 'replaced');
  // Il écrit ce bilan, puis le mois suivant revient au même niveau : pas de mail.
  const p = markApplied(state, { done: 3, moves: [{ field: 'remaining', n: 3 }], backup: 'x', on: '2026-10-02' });
  assert.deepStrictEqual([state.trainingBonus.applied, p.applied.done], [3, 3]);
  const same = trainingBonusAtSync(state, snap('2026-11-01'), { newId, influence: 50 });
  assert.deepStrictEqual([same.review.level, same.mail], [3, null]);
  assert.throws(() => markApplied(state, { done: 1, moves: [], on: '2026-11-01' }), /Aucun bonus/);
});

test('bilan du mois : relation tendue, mise à l’écart, influence faible → une perte, prise sur ce qui a été donné', () => {
  const state = { objectives: { season: null, comeback: null, history: [] }, trainingBonus: { level: 2, applied: 2, lastReview: '2026-09-03', pending: null, history: [], reviews: [] },
    conduct: { points: 0, stage: 2, incidents: [{ date: '2026-09-20', target: 'coach', level: 1 }], pending: { id: 'c1', matches: [] }, history: [] } };
  const out = trainingBonusAtSync(state, snap('2026-10-02'), { newId, influence: 25 });
  assert.deepStrictEqual(out.review.factors.map((f) => [f.key, f.points]), [['coach_tense', -1], ['left_out', -1], ['influence_low', -1]]);
  assert.strictEqual(out.review.level, -3);
  assert.strictEqual(out.mail.subject, 'Entraînement : −5 points', 'de +2 à −3');
  assert.match(out.mail.messages[0].body, /Tu perds 5 points d’entraînement\. Montre-moi que tu vaux mieux que ça\./);
  assert.deepStrictEqual(state.trainingBonus.pending.preview, [{ field: 'remaining', n: -1 }, { field: 'shooting', n: -1 }, { field: 'passing', n: -1 }, { field: 'dribbling', n: -1 }, { field: 'speed', n: -1 }]);
});

test('bilan du mois : rien sans l’écran Entraînement lu, sans coach, ni le jour où le bilan des objectifs dit « rien »', () => {
  assert.deepStrictEqual(trainingBonusAtSync({}, snap('2026-09-03', { player: { training: null } }), { newId }), { mail: null, review: null });
  assert.deepStrictEqual(trainingBonusAtSync({}, snap('2026-09-03', { club: { ref: 1, name: 'Nancy' } }), { newId }), { mail: null, review: null });
  const none = { objectives: { season: null, comeback: null, history: [{ status: 'reviewed', season: '2026-2027', verdict: 'none' }] } };
  assert.deepStrictEqual(bonusFactors(none, snap('2027-05-30')).map((f) => f.key), ['objectives_none', 'coach_good']);
});

test('bilan du mois : le mail du coach dans les 8 langues', () => {
  for (const l of ['fr', 'en', 'es', 'it', 'pt', 'de', 'ru', 'vi']) {
    const L = postTexts(l).trainingBonus;
    const reasons = Object.entries(L.reason).map(([, r]) => ({ text: typeof r === 'function' ? r({ met: 1, of: 3, score: 74 }) : r, points: 1 }));
    assert.ok(reasons.every((r) => r.text && !r.text.includes('undefined')), l);
    for (const [from, to] of [[0, 2], [2, -1], [1, 0]]) {
      const body = L.body({ reasons, from, to, delta: to - from });
      assert.ok(body.length > 80 && !body.includes('undefined'), `${l} ${from}→${to}`);
    }
    assert.ok(L.subjectUp(1) && L.subjectDown(2));
  }
});

test('bonus d’entraînement : l’instantané suit ce qui a été écrit', () => {
  const t = withValues(training, [4, 4, 4, 0, 4, 4, 0, 0, 0, 0, 4, 21]);
  assert.deepStrictEqual([t.remaining, t.total, t.focus.shooting], [4, 21, 4]);
  assert.deepStrictEqual(valuesOf(t), [4, 4, 4, 0, 4, 4, 0, 0, 0, 0, 4, 21]);
});

test('bonus d’entraînement : écrit dans une copie de la sauvegarde de référence, relu par LifeLegend', { skip: !(fs.existsSync(SAVE) && fs.existsSync(KEY)) && 'fichiers de référence absents' }, (ctx) => {
  const { setSaveKeys } = require(path.join(ROOT, 'src/save/pesCrypt.js'));
  ctx.after(() => setSaveKeys([]));
  setSaveKeys([fs.readFileSync(KEY)]);
  const { readCareer } = require(path.join(ROOT, 'src/save/blReader.js'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'll-bonus-'));
  ctx.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const copy = path.join(dir, 'BL00000000');
  fs.copyFileSync(SAVE, copy);
  const before = readCareer(copy);
  const r = applyTrainingBonus({ savePath: copy, backupDir: path.join(dir, 'copies'), playerId: before.player.id, delta: 2 });
  const after = readCareer(copy).player.training;
  assert.deepStrictEqual([after.remaining, after.total], [before.player.training.remaining + 2, before.player.training.total]);
  assert.deepStrictEqual(after.focus, before.player.training.focus, 'les barres ne bougent pas');
  assert.ok(fs.existsSync(r.backup), 'copie gardée');
  assert.ok(fs.readFileSync(r.backup).equals(fs.readFileSync(SAVE)), 'la copie est la sauvegarde d’avant');
});

test('bilan du mois : sa vie hors du terrain (LifeStyle) compte pour un point, en plus ou en moins', () => {
  const base = { objectives: { season: null, comeback: null, history: [] } };
  const life = (moral, discipline, paused = false) => ({ ...base, lifestyle: { paused, gauges: { moral, discipline, vestiaire: 50 } } });
  const keys = (st) => bonusFactors(st, snap('2026-10-02')).filter((f) => f.key.startsWith('life_')).map((f) => [f.key, f.points]);
  assert.deepStrictEqual(keys(life(65, 80)), [['life_good', 1]]);
  assert.deepStrictEqual(keys(life(55, 80)), [], 'un moral moyen : rien');
  assert.deepStrictEqual(keys(life(65, 30)), [['life_discipline', -1]]);
  assert.deepStrictEqual(keys(life(20, 50)), [['life_moral', -1]]);
  assert.deepStrictEqual(keys(life(20, 30)), [['life_discipline', -1]], 'un seul point de moins');
  assert.deepStrictEqual(keys(life(65, 80, true)), [], 'LifeStyle en pause');
  assert.deepStrictEqual(keys(base), [], 'sans LifeStyle');
});
