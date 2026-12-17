'use strict';
// Places des tables d'une sauvegarde Become a Legend : celles du jeu sans modules, et la détection par la forme pour
// une sauvegarde agrandie par des modules Lua (FL Mod Studio, GigaPack…), où chaque section se décale.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const { saveLayout, detectLayout, assertStandard, standardFits, STANDARD } = require(path.join(ROOT, 'src/save/layout.js'));
const FIXTURES = process.env.LIFELEGEND_FIXTURES || path.join(__dirname, 'fixtures');
const SAVE = path.join(FIXTURES, 'BL00000000'), KEY = path.join(FIXTURES, 'key.bin');

const date = (d, o, y, m, day) => { d.writeUInt16LE(y, o); d[o + 2] = m; d[o + 3] = day; };

// Une sauvegarde agrandie en miniature : chaque table ailleurs que dans le jeu sans modules, des jours de calendrier
// plus longs (remplis de 0xFF après leurs événements, et du 0xFF juste avant le 1er janvier, comme dans le vrai cas).
const AT = { coach: 0x20000, comp: 0x40002, player: 0x60000, careerStart: 0x61000, match: 0x80000, calendar: 0x100000, calendarDay: 0x6C4 };
// Toute la table jusqu'à la fin des données : blReader y lit aussi des matchs sûrs au-delà des 512 places vides.
const CAPACITY = Math.floor((0x200000 - AT.match) / 0x254);
function moddedSave() {
  const d = Buffer.alloc(0x200000);
  for (let k = 0; k < 50; k++) d.writeUInt32LE(k, AT.coach + k * 0x258 - 8);
  for (let k = 0; k < 35; k++) { d.writeUInt16LE(k + 1, AT.comp + k * 0x314 - 2); d.write(`Liga ${k + 1}\0`, AT.comp + k * 0x314); }
  d.writeUInt32LE(151506, AT.player); d.write('Iker Bravo\0', AT.player + 8);
  date(d, AT.careerStart + 4, 2026, 8, 21); d.writeUInt32LE(151506, AT.careerStart + 0x1C);
  // 60 matchs, 5 places vides, puis 3 matchs encore : la table continue après le trou.
  for (let k = 0; k < 68; k++) if (k < 60 || k >= 65) date(d, AT.match + k * 0x254, 2026, 8 + (k % 2), 1 + (k % 28));
  d.fill(0xFF, AT.calendar - 0x600, AT.calendar);
  for (let k = 0; k < 365; k++) {
    const o = AT.calendar + k * AT.calendarDay;
    d.fill(0xFF, o, o + AT.calendarDay);
    d.writeUInt32LE(0, o + 4);
  }
  // Ouvertures et fermetures du mercato : 1er janvier, 1er juillet, 1er septembre.
  for (const [type, dy, m] of [[6, 0, 1], [3, 181, 7], [4, 243, 9]]) {
    const e = AT.calendar + dy * AT.calendarDay + 8;
    d.writeUInt16LE(type, e); d.writeUInt16LE(0, e + 2); date(d, e + 4, 2026, m, 1);
    d.writeUInt16LE(0x3F, e + 8);
  }
  return d;
}

test('sauvegarde agrandie : chaque table retrouvée par sa forme', () => {
  const d = moddedSave();
  assert.strictEqual(standardFits(d, 'Iker Bravo'), false);
  const L = saveLayout(d, { playerName: 'Iker Bravo' });
  assert.deepStrictEqual(L, { standard: false, ...AT, matchCount: 68, matchCapacity: CAPACITY });
});

// Un joueur créé peut porter l'id 0x80000000 (bit haut + numéro), celui de ses feuilles de match et de son début de
// carrière (2026-11-16, sauvegarde d'un joueur d'Evoweb : « fiche introuvable » en 1.1.0).
test('sauvegarde agrandie : joueur créé à l’id au bit haut', () => {
  const d = moddedSave();
  d.writeUInt32LE(0x80000000, AT.player); d.writeUInt32LE(41126, AT.player + 4);
  d.writeUInt32LE(0x80000000, AT.careerStart + 0x1C);
  assert.deepStrictEqual(saveLayout(d, { playerName: 'Iker Bravo' }), { standard: false, ...AT, matchCount: 68, matchCapacity: CAPACITY });
});

test('sauvegarde agrandie : pas d’écriture, et un message clair si la fiche du joueur manque', () => {
  const d = moddedSave();
  assert.throws(() => assertStandard(d), (e) => e.code === 'SAVE_LAYOUT' && /n’y écrit pas/.test(e.message));
  assert.throws(() => saveLayout(d, { playerName: 'Quelqu’un d’autre' }), (e) => e.code === 'SAVE_LAYOUT');
});

// Écritures : refusées dans une sauvegarde agrandie, sauf celles essayées en jeu sur ce genre de sauvegarde (le style
// de jeu, 2026-11-23 sur le GigaPack), qui reçoivent la table des entraîneurs retrouvée par sa forme.
test('sauvegarde agrandie : écriture seulement si permise, avec la table des entraîneurs retrouvée', () => {
  const { writePlaces } = require(path.join(ROOT, 'src/save/layout.js'));
  const d = moddedSave();
  assert.throws(() => writePlaces(d), (e) => e.code === 'SAVE_LAYOUT' && /n’y écrit pas/.test(e.message));
  assert.deepStrictEqual(writePlaces(d, { enlarged: true }), { standard: false, coach: AT.coach, player: null });
  assert.deepStrictEqual(writePlaces(d, { enlarged: true, playerName: 'Iker Bravo' }), { standard: false, coach: AT.coach, player: AT.player });
  const noCoach = moddedSave(); noCoach.writeUInt32LE(99, AT.coach + 0x258 * 3 - 8);
  assert.deepStrictEqual(writePlaces(noCoach, { enlarged: true, playerName: 'Quelqu’un d’autre' }), { standard: false, coach: null, player: null });
});

test('sauvegarde du jeu sans modules : places connues, et la détection retombe dessus', { skip: !(fs.existsSync(SAVE) && fs.existsSync(KEY)) && 'fichiers de référence absents' }, () => {
  const { setSaveKeys, decryptSave } = require(path.join(ROOT, 'src/save/pesCrypt.js'));
  const { peekSave } = require(path.join(ROOT, 'src/save/blReader.js'));
  setSaveKeys([fs.readFileSync(KEY)]);
  const d = decryptSave(fs.readFileSync(SAVE)).data;
  const name = peekSave(SAVE).player;
  assert.strictEqual(saveLayout(d, { playerName: name }).standard, true);
  assert.doesNotThrow(() => assertStandard(d, name));
  const { writePlaces } = require(path.join(ROOT, 'src/save/layout.js'));
  assert.deepStrictEqual(writePlaces(d), { standard: true, coach: STANDARD.coach, player: STANDARD.player });
  const { matchCount, matchCapacity, standard, ...found } = detectLayout(d, name);
  const { matchCount: total, ...known } = STANDARD;
  assert.deepStrictEqual(found, known);
  assert.ok(matchCount > 0 && matchCount <= total);
});

// Football Life 2027 (SoFrench), rapport du 2026-12-15 : jours de 0x4144 octets, un compteur en tête de jour, des cases
// vides « 3f 00 ff ff ff ff 00 00 » (la fin d'un jour vaut 0x0000FFFF, pas 0xFFFFFFFF). Le mercato était « introuvable ».
test('Football Life 2027 : calendrier aux jours de 0x4144 octets retrouvé', () => {
  const DAY = 0x4144, C = 0x200000;
  const d = Buffer.alloc(C + 366 * DAY + 0x1000);
  moddedSave().copy(d);
  d.fill(0, AT.calendar - 0x600, AT.calendar + 365 * AT.calendarDay); // pas l'autre calendrier de la sauvegarde d'essai
  const empty = Buffer.from([0x3F, 0x00, 0xFF, 0xFF, 0xFF, 0xFF, 0x00, 0x00]);
  empty.copy(d, C - 4);
  for (let k = 0; k < 365; k++) {
    const base = C + 4 + k * DAY;
    d.writeUInt32LE((k * 7) % 300, base); // le compteur du jour
    for (let e = base + 4; e + 8 <= base + DAY; e += 8) empty.copy(d, e);
  }
  // Un événement daté par jour (type 9, comme dans le jeu), et les mercatos : été 1er juillet - 31 août 2026, hiver
  // 1er - 31 janvier 2027.
  const put = (k, j, type, y, m, day) => { const e = C + 8 + k * DAY + j * 8; d.writeUInt16LE(type, e); d.writeUInt16LE(0xFFF5, e + 2); date(d, e + 4, y, m, day); };
  for (let k = 0; k < 365; k++) { const t = new Date(Date.UTC(2021, 0, 1 + k)); put(k, 1, 9, k < 181 ? 2027 : 2026, t.getUTCMonth() + 1, t.getUTCDate()); }
  for (const [k, type, y, m, day] of [[0, 6, 2027, 1, 1], [30, 8, 2027, 1, 31], [181, 3, 2026, 7, 1], [242, 5, 2026, 8, 31]]) put(k, 0, type, y, m, day);
  const L = saveLayout(d, { playerName: 'Iker Bravo' });
  assert.deepStrictEqual([L.calendar, L.calendarDay], [C, DAY]);
});
