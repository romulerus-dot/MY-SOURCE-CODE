'use strict';
// Effectifs lus dans la table des équipes : paires [numéro interne][id du joueur] à +0x19C. Dans une sauvegarde du
// GigaPack, le numéro interne vaut 0xFFFF pour tous les joueurs (seul le joueur créé en a un) : la liste s'arrête à la
// première place sans id, pas au premier 0xFFFF (2026-11-23 : Accrington Stanley lu avec 0 joueur au lieu de 28).

const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { readTeams } = require(path.join(__dirname, '..', 'src/save/blReader.js'));

const STRIDE = 0x690, ROSTER = 0x19C;
// Une table d'une équipe (puis une place vide qui la termine), avec ces paires [numéro interne, id].
function save(pairs) {
  const d = Buffer.alloc(STRIDE * 2 + 0x100);
  d.writeUInt32LE(123 << 14 | 7, 0x50);
  d.write('Accrington Stanley', 0x54, 'utf8');
  pairs.forEach(([slot, id], r) => { d.writeUInt32LE(slot, ROSTER + 8 * r); d.writeUInt32LE(id >>> 0, ROSTER + 8 * r + 4); });
  return d;
}
const roster = (pairs) => [...readTeams(save(pairs), { coach: null }).values()][0].roster;

test('effectif d’une sauvegarde normale : jusqu’à la première place vide', () => {
  assert.deepStrictEqual(roster([[5, 83001], [6, 83003], [0xFFFF, 0], [9, 83004]]), [83001, 83003]);
});

// Sauvegarde agrandie (Football Life 2027 : 5 225 équipes) : la table dépasse les 4 096 places du jeu de base. Au-delà,
// elle continue tant que chaque fiche porte son propre numéro de place (2026-11-30 : 125 compétitions sans noms).
test('sauvegarde agrandie : les équipes au-delà de 4 096 sont lues, jusqu’à une fiche qui n’est plus une équipe', () => {
  const n = 4100;
  const d = Buffer.alloc(STRIDE * (n + 2) + 0x100);
  for (let k = 0; k < n; k++) { d.writeUInt32LE(((900 + k) << 14 | k) >>> 0, STRIDE * k + 0x50); d.write(`Club ${k}`, STRIDE * k + 0x54, 'utf8'); }
  const teams = readTeams(d, { coach: null });
  assert.strictEqual(teams.size, n);
  assert.strictEqual([...teams.values()].at(-1).name, 'Club 4099');
  // Une fiche dont le numéro de place ne colle pas, au-delà de 4 096 : la table s'arrête là.
  d.writeUInt32LE((5000 << 14 | 1) >>> 0, STRIDE * 4098 + 0x50);
  assert.strictEqual(readTeams(d, { coach: null }).size, 4098);
});

test('effectif du GigaPack : numéros internes à 0xFFFF, joueur créé à l’id au bit haut', () => {
  assert.deepStrictEqual(roster([[0xFFFF, 148024], [0xFFFF, 83001], [0, 0x800000BA], [0xFFFF, 0]]), [148024, 83001, 0x800000BA]);
});

// Sélections nationales : bit 2 de l'octet +0x473 du bloc équipe (2026-12-09 : 143 dans sa sauvegarde du GigaPack, aucun
// club). Elles donnent les listes de pays de La Licence, avec les noms du jeu à la typographie près.
test('sélections nationales : le bit du bloc équipe, et leurs noms pour les listes de pays', () => {
  const { nationNames, nationLabel } = require(path.join(__dirname, '..', 'src/save/blReader.js'));
  const names = ['Pays-bas', 'Accrington Stanley', "Côte D'Ivoire", 'Afrique Du Sud', 'Écosse'];
  const d = Buffer.alloc(STRIDE * (names.length + 1) + 0x100);
  names.forEach((n, k) => {
    d.writeUInt32LE(((10 + k) << 14 | k) >>> 0, STRIDE * k + 0x50);
    d.write(n, STRIDE * k + 0x54, 'utf8');
    if (n !== 'Accrington Stanley') d[STRIDE * k + 0x473] = 0x66; // France dans sa sauvegarde : 0x66
  });
  d[STRIDE * 1 + 0x473] = 0x02; // Nancy : 0x02, bit 2 à 0
  const teams = readTeams(d, { coach: null });
  assert.deepStrictEqual([...teams.values()].map((t) => t.national), [true, false, true, true, true]);
  assert.deepStrictEqual(nationNames(teams), ['Afrique du Sud', "Côte d'Ivoire", 'Écosse', 'Pays-Bas']);
  assert.strictEqual(nationLabel('Trinité-et-tobago'), 'Trinité-et-Tobago');
  assert.strictEqual(nationLabel('Republic Of Ireland'), 'Republic of Ireland');
  assert.deepStrictEqual(nationNames(undefined), []);
});
