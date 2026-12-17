'use strict';
// Le score de carrière (ajout choisi le 2026-11-30) : une note sur 1000 et un palier (Espoir, Professionnel, Confirmé,
// Star, Superstar, Légende), calculés sans IA à chaque synchro sur les saisons archivées, les récompenses, la sélection
// et les succès de carrière. Panthéon le montre avec le détail de chaque part (state.careerScore).

const { totals } = require('./seasons');
const { ACHIEVEMENTS } = require('./achievements');

const TIERS = [[0, 'prospect'], [100, 'pro'], [250, 'established'], [400, 'star'], [600, 'superstar'], [800, 'legend']];
// [part, maximum]
const PARTS = [['matches', 150], ['goals', 250], ['rating', 150], ['trophies', 200], ['honours', 100], ['national', 80], ['achievements', 70]];
const MIN_RATED_APPS = 10;

const tierAt = (score) => TIERS.reduce((t, row, i) => (score >= row[0] ? i : t), 0);

function careerScore(state, s) {
  const seasons = Object.values(state.seasons || {});
  const tot = totals(seasons);
  const rated = seasons.filter((x) => x.stats?.apps && Number.isFinite(x.stats.avgRating));
  const ratedApps = rated.reduce((n, x) => n + x.stats.apps, 0);
  const avg = ratedApps ? rated.reduce((n, x) => n + x.stats.avgRating * x.stats.apps, 0) / ratedApps : null;
  const trophies = seasons.flatMap((x) => x.trophies || []);
  const leagues = trophies.filter((t) => t.kind === 'league').length, cups = trophies.length - leagues;
  const aw = state.awards || {};
  const seasonAwards = Object.values(aw.seasons || {}).reduce((n, x) => n + (x.won?.length || 0), 0);
  const rounds = (aw.rounds || []).filter((r) => r.inTeam || r.best).length;
  const fans = (state.fanAwards || []).length;
  const motm = (state.achievements?.motm || []).length;
  const unlocked = state.achievements?.unlocked || {};
  const nt = s?.nationalTeam?.stats || {};
  const tiers = { bronze: 0, silver: 0, gold: 0 };
  for (const [id, , tier] of ACHIEVEMENTS) if (unlocked[id]) tiers[tier]++;
  const raw = {
    matches: [tot.apps * 0.5, { apps: tot.apps }],
    goals: [tot.goals * 1.5 + tot.assists, { goals: tot.goals, assists: tot.assists }],
    rating: [avg !== null && ratedApps >= MIN_RATED_APPS ? (avg - 5.5) * 100 : 0, { avg: avg === null ? null : Math.round(avg * 100) / 100, apps: ratedApps }],
    trophies: [leagues * 60 + cups * 35, { leagues, cups }],
    honours: [seasonAwards * 25 + rounds * 4 + fans * 10 + motm * 3, { seasonAwards, rounds, fans, motm }],
    national: [(nt.apps || 0) * 2 + (nt.goals || 0) * 3 + (unlocked.first_cap ? 20 : 0), { caps: nt.apps || 0, goals: nt.goals || 0, capped: Boolean(unlocked.first_cap) }],
    achievements: [tiers.bronze * 3 + tiers.silver * 6 + tiers.gold * 12, { ...tiers, total: tiers.bronze + tiers.silver + tiers.gold }],
  };
  const parts = PARTS.map(([k, max]) => ({ k, max, points: Math.round(Math.max(0, Math.min(max, raw[k][0]))), detail: raw[k][1] }));
  const score = parts.reduce((n, p) => n + p.points, 0);
  const i = tierAt(score);
  return {
    score, max: PARTS.reduce((n, [, m]) => n + m, 0), tier: TIERS[i][1], tierIndex: i,
    next: TIERS[i + 1] ? { tier: TIERS[i + 1][1], at: TIERS[i + 1][0] } : null, parts, on: s?.gameDate || null,
  };
}

module.exports = { careerScore, TIERS, PARTS, tierAt };
