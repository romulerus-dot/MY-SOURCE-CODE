'use strict';
// Championnat en deux tournois dans la saison (Apertura puis Clausura : GigaPack, Amérique latine). Retour d'un joueur
// du 2026-12-11 en Liga de Expansión MX : après l'Apertura, LifeLegend ne reconnaissait pas la Clausura. Le championnat
// du club doit être le tournoi qui se joue, et la saison couvrir les deux (pas de « nouvelle saison » en janvier).

const test = require('node:test');
const assert = require('node:assert');
const { buildSnapshot, diffSnapshots } = require('../src/world/snapshot');

const ME = 0x800000BA, CLUB = 1, AP = 858, CL = 859, CUP = 533;
const NAMES = ['Club Atlante', 'Mineros', 'Tapatío', 'Celaya', 'Tlaxcala', 'Morelia'];
const T = new Map(NAMES.map((name, k) => [k + 1, { ref: k + 1, name, id: k + 1, slot: 0, roster: [] }]));
const line = (playerId, minutes = 90) => ({ playerId, starter: true, pos: 9, minutes, ratingRaw: 70, goals: 0, assists: 0 });
const side = (ref) => [...Array.from({ length: 10 }, (_, k) => line(ref * 100 + k)), ...(ref === CLUB ? [line(ME)] : [])];
const day = (start, n) => new Date(Date.parse(`${start}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

// Un aller simple à 6 clubs (5 journées de 3 matchs, méthode du cercle) ; le club gagne tous ses matchs joués.
let key = 0;
function tournament(id, start, gap, playedRounds) {
  const out = [], ring = [2, 3, 4, 5, 6];
  for (let r = 0; r < 5; r++) {
    const pairs = [[CLUB, ring[0]], [ring[1], ring[4]], [ring[2], ring[3]]];
    for (const [h, a] of pairs) {
      const played = r < playedRounds;
      out.push({
        key: key++, date: day(start, r * gap), hour: 20, competitionId: id, competition: id === AP ? 'Liga MX Apertura' : 'Liga MX Clausura', round: r,
        home: T.get(h), away: T.get(a), played,
        ...(played ? { score: h === CLUB ? [2, 0] : a === CLUB ? [0, 2] : [1, 1], homeLineup: side(h), awayLineup: side(a) } : {}),
      });
    }
    ring.unshift(ring.pop());
  }
  return out;
}
const career = (matches) => ({
  game: 'SP Football Life 2027', save: { slot: 1 }, matches: matches.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)),
  teams: T, competitions: new Map([[AP, 'Liga MX Apertura'], [CL, 'Liga MX Clausura'], [CUP, 'Copa MX']]),
  club: T.get(CLUB), player: { id: ME, name: 'Diego Ríos' }, nationalTeam: null, lastMatchEvents: null,
});
// Apertura de septembre à début janvier (comme le GigaPack), Clausura de mi-janvier à avril.
const apertura = (played = 5) => tournament(AP, '2026-09-06', 30, played);
const clausura = (played) => tournament(CL, '2027-01-17', 21, played);

test('Apertura seule (la Clausura pas encore créée) : l’Apertura est le championnat', () => {
  const s = buildSnapshot(career(apertura()), null);
  assert.strictEqual(s.league.id, AP);
  assert.strictEqual(s.season, '2026-2027');
});

test('pendant la Clausura : la Clausura est le championnat, même saison, l’Apertura gagnée reste un titre', () => {
  const s = buildSnapshot(career([...apertura(), ...clausura(2)]), null);
  assert.strictEqual(s.league.id, CL);
  assert.strictEqual(s.league.name, 'Liga MX Clausura');
  assert.strictEqual(s.season, '2026-2027');
  assert.strictEqual(s.table.find((r) => r.mine).p, 2);                       // le classement de la Clausura
  assert.ok(s.trophies.some((t) => t.kind === 'league' && t.competition === 'Liga MX Apertura'));
  assert.ok(!s.trophies.some((t) => t.kind === 'cup'));                        // pas une « finale » de coupe
});

test('passage de l’Apertura à la Clausura : ses nouveaux matchs, pas une nouvelle saison', () => {
  key = 0;
  const before = buildSnapshot(career(apertura()), null);
  key = 0;
  const after = buildSnapshot(career([...apertura(), ...clausura(2)]), null);
  const changes = diffSnapshots(before, after);
  assert.strictEqual(changes.newSeason, false);
  assert.strictEqual(changes.newResults.length, 2);
  assert.ok(changes.newResults.every((r) => r.competition === 'Liga MX Clausura'));
});

test('les deux tournois au calendrier dès le début : l’Apertura tant qu’elle se joue, puis la dernière finie', () => {
  assert.strictEqual(buildSnapshot(career([...apertura(1), ...clausura(0)]), null).league.id, AP);
  assert.strictEqual(buildSnapshot(career([...apertura(), ...clausura(5)]), null).league.id, CL);
});

test('un championnat et une coupe : rien ne change', () => {
  const cup = [0, 1].map((k) => ({
    key: 900 + k, date: day('2026-10-01', k * 30), hour: 20, competitionId: CUP, competition: 'Copa MX', round: k,
    home: T.get(CLUB), away: T.get(2 + k), played: true, score: [1, 0], homeLineup: side(CLUB), awayLineup: side(2 + k),
  }));
  const s = buildSnapshot(career([...apertura(), ...cup]), null);
  assert.strictEqual(s.league.id, AP);
  assert.strictEqual(s.season, '2026-2027');
});
