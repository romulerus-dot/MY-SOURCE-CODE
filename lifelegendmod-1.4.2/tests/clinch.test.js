'use strict';
// Titre, montée et relégation acquis d'avance (src/world/clinch.js), demandé par un joueur le 2026-11-26.

const test = require('node:test');
const assert = require('node:assert');
const { clinchedNow, clinchTick, zonesOf } = require('../src/world/clinch');
const { clinchTexts, LANGS } = require('../src/world/clinchTexts');

// Un championnat de n équipes aller-retour : pts[i] après `played` matchs chacune.
function snap(pts, { played = 30, league = 'Ligue 2 BKT', mine = 0, season = '2026-2027' } = {}) {
  const n = pts.length;
  const table = pts.map((p, i) => ({ ref: 100 + i, team: `Club ${i + 1}`, pos: i + 1, p: played, left: 2 * (n - 1) - played, pts: p, mine: i === mine }));
  return { gameDate: '2027-04-20', season, league: { id: 81, name: league }, club: { ref: 100 + mine, name: `Club ${mine + 1}` }, table };
}
// 18 équipes : 34 matchs chacune ; après 30, il en reste 4 (12 points au plus).
const PTS = [75, 62, 60, 55, 50, 48, 46, 45, 44, 42, 40, 38, 36, 34, 30, 28, 20, 10];

test('le titre : plus personne ne peut l’atteindre', () => {
  assert.strictEqual(clinchedNow(snap(PTS)).title.team, 'Club 1');            // 62 + 12 = 74 < 75
  assert.strictEqual(clinchedNow(snap([74, ...PTS.slice(1)])).title, null);   // 74 : égalité possible, pas fait
  assert.strictEqual(clinchedNow(snap([70, ...PTS.slice(1)])).title, null);
});

test('la montée directe et la relégation directe, selon les places du championnat', () => {
  const now = clinchedNow(snap(PTS));                                          // Ligue 2 : 2 montées, 2 relégations
  assert.deepStrictEqual(now.promoted.map((r) => r.team), ['Club 1']);         // Club 2 (62) peut encore être rejoint par Club 3 (60 + 12) et Club 4 (55 + 12)
  assert.deepStrictEqual(now.relegated.map((r) => r.team), ['Club 18']);       // 10 + 12 = 22 : 16 équipes ont déjà plus ; Club 17 (20 + 12 = 32) peut encore se sauver
  const later = clinchedNow(snap([80, 76, 60, 55, 50, 48, 46, 45, 44, 42, 40, 38, 36, 34, 33, 31, 20, 18], { played: 32 }));
  assert.deepStrictEqual(later.promoted.map((r) => r.team), ['Club 1', 'Club 2']);
  assert.deepStrictEqual(later.relegated.map((r) => r.team), ['Club 17', 'Club 18']);
  assert.deepStrictEqual(zonesOf('EFL League Two'), [3, 2]);
  assert.deepStrictEqual(zonesOf('2. Bundesliga'), [2, 2]);
  assert.deepStrictEqual(zonesOf('Bundesliga'), [0, 2]);
  assert.deepStrictEqual(zonesOf('LaLiga 2'), [2, 4]);
  assert.deepStrictEqual(zonesOf('Championnat inconnu'), [0, 0]);
  const unknown = clinchedNow(snap(PTS, { league: 'Championnat inconnu' }));
  assert.strictEqual(unknown.title.team, 'Club 1');
  assert.deepStrictEqual([unknown.promoted, unknown.relegated], [[], []]);
});

test('prudence : pas d’annonce d’avance quand le calendrier ou la formule ne s’y prêtent pas', () => {
  assert.strictEqual(clinchedNow(snap(PTS, { league: 'Jupiler Pro League' })), null);   // play-offs
  assert.strictEqual(clinchedNow(snap(PTS, { league: 'Scottish Premiership' })), null);  // seconde phase
  const partial = snap(PTS);
  partial.table[3].left = 2;                                                    // calendrier incomplet
  assert.strictEqual(clinchedNow(partial), null);
  assert.strictEqual(clinchedNow(snap(PTS, { played: 34 })), null);             // saison finie : le bilan s'en charge
  const old = snap(PTS);
  old.table.forEach((r) => delete r.left);                                       // synchro d'avant ce champ
  assert.strictEqual(clinchedNow(old), null);
  assert.strictEqual(clinchedNow(snap(PTS.slice(0, 6))), null);                // trop peu d'équipes
});

test('une seule annonce par saison ; rien à la toute première synchro ; tout recommence à la saison suivante', () => {
  const clubAuthor = (c) => ({ handle: 'club', name: c.name, type: 'club' });
  const leagueAuthor = { handle: 'ligue2bkt', name: 'Ligue 2 BKT', type: 'competition' };
  const state = {};
  const first = clinchTick(state, snap(PTS), { clubAuthor, leagueAuthor, firstSync: true });
  assert.deepStrictEqual(first, { news: [], posts: [] });
  assert.strictEqual(state.clinched.title, 100);
  const again = clinchTick(state, snap(PTS), { clubAuthor, leagueAuthor });
  assert.deepStrictEqual(again.news, []);
  const s2 = {};
  const out = clinchTick(s2, snap(PTS), { clubAuthor, leagueAuthor });
  // Son club champion : le titre (la montée qu'il emporte n'est pas annoncée deux fois), la relégation d'un autre.
  assert.deepStrictEqual(out.news.map((c) => [c.what, c.team, c.yours]), [['title', 'Club 1', true], ['relegation', 'Club 18', undefined]]);
  assert.strictEqual(out.news[0].matches_left, 4);
  assert.deepStrictEqual(out.posts.map((p) => p.author.handle), ['club', 'ligue2bkt']);
  assert.match(out.posts[0].text, /Club 1 est champion de Ligue 2 BKT à 4 matchs de la fin/);
  assert.match(out.posts[1].text, /Club 1 est champion de Ligue 2 BKT 2026-2027 ! Titre assuré à 4 matchs de la fin\./);
  assert.deepStrictEqual(clinchTick(s2, snap(PTS), { clubAuthor, leagueAuthor }).news, []);
  const next = clinchTick(s2, snap(PTS, { season: '2027-2028' }), { clubAuthor, leagueAuthor });
  assert.strictEqual(next.news.length, 2);
});

test('un autre club champion : le compte du championnat seulement ; sa relégation : un post sobre de son club', () => {
  const clubAuthor = (c) => ({ handle: 'club', name: c.name, type: 'club' });
  const out = clinchTick({}, snap(PTS, { mine: 17 }), { clubAuthor, leagueAuthor: { handle: 'l2', name: 'L2', type: 'competition' }, language: 'en' });
  assert.deepStrictEqual(out.posts.map((p) => p.author.handle), ['l2', 'club']);
  assert.match(out.posts[1].text, /^Club 18 can no longer stay up in Ligue 2 BKT: relegation is mathematically confirmed with 4 games left\./);
  // Sans compte officiel du championnat : seul son club publie.
  assert.deepStrictEqual(clinchTick({}, snap(PTS), { clubAuthor }).posts.map((p) => p.author.handle), ['club']);
});

test('les textes dans les 8 langues, avec ou sans matchs restants', () => {
  assert.strictEqual(LANGS.length, 8);
  for (const l of LANGS) {
    const L = clinchTexts(l);
    for (const n of [0, 1, 3, 5, 21]) {
      for (const k of ['title', 'promotion', 'relegation', 'champion']) {
        const t = L[k]({ club: 'Accrington Stanley', league: 'EFL League Two', n, season: '2026-2027' });
        assert.ok(t.includes('Accrington Stanley') && !/undefined|NaN/.test(t), `${l} ${k} ${n}`);
      }
    }
  }
  assert.match(clinchTexts('ru').title({ club: 'A', league: 'B', n: 3 }), /за 3 матча до конца/);
  assert.match(clinchTexts('ru').title({ club: 'A', league: 'B', n: 5 }), /за 5 матчей до конца/);
  assert.match(clinchTexts('fr').title({ club: 'A', league: 'B', n: 0 }), /avant la fin de la saison/);
  assert.strictEqual(clinchTexts('xx').title({ club: 'A', league: 'B', n: 1 }), clinchTexts('fr').title({ club: 'A', league: 'B', n: 1 }));
});
