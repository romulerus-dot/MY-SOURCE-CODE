'use strict';
// Les succès de carrière (ajout choisi le 2026-11-30) : 26 succès lus dans la sauvegarde et l'archive des saisons, sans
// IA (premier but, triplé, 100 matchs, note de 9, homme du match, titre, montée, première sélection…). Rangés dans
// state.achievements, montrés dans Panthéon (une grille), et chaque nouveau succès est annoncé sur Kop par le compte
// de stats Scoreline, écrit par le code dans sa langue (src/world/achievementTexts.js).

const { totals } = require('./seasons');

// [identifiant, famille, palier]
const ACHIEVEMENTS = [
  ['first_goal', 'goals', 'bronze'], ['brace', 'goals', 'bronze'], ['hat_trick', 'goals', 'silver'], ['poker', 'goals', 'gold'],
  ['goals_50', 'goals', 'silver'], ['goals_100', 'goals', 'gold'], ['season_20', 'goals', 'gold'],
  ['first_assist', 'assists', 'bronze'], ['assists_3', 'assists', 'silver'], ['assists_50', 'assists', 'gold'],
  ['apps_50', 'apps', 'bronze'], ['apps_100', 'apps', 'silver'], ['apps_300', 'apps', 'gold'],
  ['rating_8', 'ratings', 'bronze'], ['rating_9', 'ratings', 'gold'], ['motm', 'ratings', 'bronze'], ['motm_10', 'ratings', 'silver'],
  ['team_of_round', 'honours', 'bronze'], ['fans_player', 'honours', 'silver'], ['season_award', 'honours', 'gold'],
  ['first_trophy', 'honours', 'silver'], ['league_title', 'honours', 'gold'], ['promotion', 'honours', 'silver'],
  ['first_cap', 'national', 'silver'], ['nt_goal', 'national', 'gold'],
  ['club_legend', 'club', 'gold'],
];
const IDS = ACHIEVEMENTS.map(([id]) => id);
const MAX_POSTS = 3; // au plus trois annonces par synchro (les autres succès sont rangés sans post)

const byDate = (a, b) => String(a.date).localeCompare(String(b.date));
// Le match tel que l'annonce le raconte : l'adversaire et la date.
const matchDetail = (m, club) => (m ? { date: m.date, opponent: m.home === club ? m.away : m.home } : null);

// Ce qui est acquis aujourd'hui : Map identifiant → { on, detail }.
function earned(state, s) {
  const out = new Map();
  const put = (id, on, detail = null) => { if (!out.has(id)) out.set(id, { on: on || s.gameDate, dated: Boolean(on), detail }); };
  const seasons = Object.values(state.seasons || {});
  const games = seasons.flatMap((x) => (x.log || []).filter((m) => m.minutes > 0).map((m) => ({ ...m, club: x.club }))).sort(byDate);
  const first = (pred) => games.find(pred);
  const tot = totals(seasons);
  // Le match où un total de carrière a franchi un seuil (sinon la date du jour : carrière suivie en cours de route).
  const crossing = (key, n) => {
    let sum = 0;
    for (const m of games) { sum += key === 'apps' ? 1 : m[key] || 0; if (sum >= n) return m; }
    return null;
  };
  const byMatch = [['first_goal', (m) => m.goals >= 1], ['brace', (m) => m.goals >= 2], ['hat_trick', (m) => m.goals >= 3], ['poker', (m) => m.goals >= 4],
    ['first_assist', (m) => m.assists >= 1], ['assists_3', (m) => m.assists >= 3], ['rating_8', (m) => m.rating >= 8], ['rating_9', (m) => m.rating >= 9]];
  for (const [id, pred] of byMatch) { const m = first(pred); if (m) put(id, m.date, matchDetail(m, m.club)); }
  for (const [id, key, n] of [['goals_50', 'goals', 50], ['goals_100', 'goals', 100], ['assists_50', 'assists', 50], ['apps_50', 'apps', 50], ['apps_100', 'apps', 100], ['apps_300', 'apps', 300]]) {
    if ((tot[key] || 0) >= n) { const m = crossing(key, n); put(id, m?.date, m ? matchDetail(m, m.club) : null); }
  }
  // Ces totaux ne comptent que les saisons suivies : une carrière commencée avant LifeLegend a aussi ses premiers buts.
  if (!out.has('first_goal') && tot.goals >= 1) put('first_goal');
  if (!out.has('first_assist') && tot.assists >= 1) put('first_assist');
  const big = seasons.find((x) => (x.stats?.goals || 0) >= 20);
  if (big) { const m = (big.log || []).filter((g) => g.goals).reduce((acc, g) => (acc.n >= 20 ? acc : { n: acc.n + g.goals, m: g }), { n: 0, m: null }).m; put('season_20', m?.date || big.lastGameDate, m ? matchDetail(m, big.club) : null); }
  const motm = state.achievements?.motm || [];
  if (motm.length >= 1) put('motm', motm[0].date, motm[0].opponent ? { date: motm[0].date, opponent: motm[0].opponent } : null);
  if (motm.length >= 10) put('motm_10', motm[9].date);
  const aw = state.awards || {};
  if ((aw.rounds || []).some((r) => r.inTeam || r.best)) put('team_of_round');
  if ((state.fanAwards || []).length) put('fans_player');
  if (Object.values(aw.seasons || {}).some((x) => x.won?.length)) put('season_award');
  const trophies = seasons.flatMap((x) => (x.trophies || []).map((t) => ({ ...t, on: x.lastGameDate })));
  if (trophies.length) put('first_trophy', trophies[0].on);
  const league = trophies.find((t) => t.kind === 'league');
  const clinchedTitle = state.clinched?.title != null && state.clinched.title === s.club?.ref;
  if (league || clinchedTitle) { put('league_title', league?.on); put('first_trophy', league?.on); }
  if ((state.clinched?.promoted || []).includes(s.club?.ref)) put('promotion');
  const nt = s.nationalTeam;
  const ntGames = (nt?.fixtures || []).filter((f) => f.played && f.me?.minutes).sort(byDate);
  const ntOpp = (f) => (f.venue === 'domicile' ? f.away : f.home);
  if (nt?.stats?.apps || ntGames.length) put('first_cap', ntGames[0]?.date, ntGames[0] ? { date: ntGames[0].date, opponent: ntOpp(ntGames[0]) } : null);
  const ntGoal = ntGames.find((f) => f.me.goals > 0);
  if (ntGoal || nt?.stats?.goals) put('nt_goal', ntGoal?.date, ntGoal ? { date: ntGoal.date, opponent: ntOpp(ntGoal) } : null);
  if (state.clubStatus?.status === 'legend') put('club_legend', state.clubStatus.since);
  return out;
}

// À chaque synchro : retient les hommes du match, puis les succès acquis. Rend les nouveaux succès à annoncer (aucun la
// première fois, ni la première synchro de cette version : ce qui était déjà acquis est rangé sans bruit).
function achievementsTick(state, s, { firstSync = false } = {}) {
  const quiet = firstSync || !state.achievements;
  const a = (state.achievements ||= { unlocked: {}, motm: [] });
  const me = s.player?.name;
  for (const f of s.fixtures || []) {
    if (!f.played || !me || f.motm?.name !== me || a.motm.some((x) => x.id === f.id)) continue;
    a.motm.push({ id: f.id, date: f.date, opponent: f.venue === 'domicile' ? f.away : f.home });
  }
  a.motm.sort(byDate);
  const fresh = [];
  for (const [id, x] of earned(state, s)) {
    if (a.unlocked[id]) continue;
    a.unlocked[id] = { on: x.on, detail: x.detail, ...(quiet ? { quiet: true } : {}), ...(quiet && !x.dated ? { undated: true } : {}) };
    if (!quiet) fresh.push({ id, ...x });
  }
  // L'ordre du catalogue : du plus simple au plus rare.
  return fresh.sort((p, q) => IDS.indexOf(p.id) - IDS.indexOf(q.id));
}

const tierOf = (id) => ACHIEVEMENTS.find(([k]) => k === id)?.[2] || 'bronze';
// Les annonces : les plus rares d'abord, trois au plus.
const toAnnounce = (fresh) => [...fresh].sort((p, q) => ['gold', 'silver', 'bronze'].indexOf(tierOf(p.id)) - ['gold', 'silver', 'bronze'].indexOf(tierOf(q.id))).slice(0, MAX_POSTS);

// Pour l'édition : les succès de cette synchro (les supporters répondent au post de Scoreline).
const LABEL_EN = {
  first_goal: 'first goal', brace: 'first brace', hat_trick: 'first hat-trick', poker: 'four goals in a match', goals_50: '50 career goals', goals_100: '100 career goals',
  season_20: '20 goals in a season', first_assist: 'first assist', assists_3: 'three assists in a match', assists_50: '50 career assists', apps_50: '50 appearances',
  apps_100: '100 appearances', apps_300: '300 appearances', rating_8: 'a match rating of 8 or more', rating_9: 'a match rating of 9 or more', motm: 'first man of the match',
  motm_10: 'man of the match for the 10th time', team_of_round: 'team of the round', fans_player: "fans' player of the month", season_award: 'an end-of-season award',
  first_trophy: 'first trophy', league_title: 'league title', promotion: 'promotion', first_cap: 'first national team cap', nt_goal: 'first goal for his national team', club_legend: 'club legend',
};
const achievementsFacts = (fresh) => (fresh.length ? fresh.map((x) => ({ achievement: LABEL_EN[x.id], ...(x.detail || {}) })) : undefined);

module.exports = { ACHIEVEMENTS, IDS, earned, achievementsTick, toAnnounce, tierOf, achievementsFacts, LABEL_EN, MAX_POSTS };
