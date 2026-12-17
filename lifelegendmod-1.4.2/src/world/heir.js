'use strict';
// L'héritier (ajout choisi le 2026-11-30) : une nouvelle carrière peut se déclarer le fils ou le protégé du joueur d'une
// ancienne carrière de LifeLegend. Choisi à la première synchro (fenêtre « Nouvelle carrière ») ; LifeLegend garde un
// résumé de l'ancienne carrière (state.heir) : la presse, Kop et Panthéon en parlent, et son club de cœur (celui où
// l'ancien a joué le plus) compte à part.

const { totals } = require('./seasons');
const { HONOUR_EN } = require('./retirement');
const { lifeLegacy } = require('./lifestyle');

const RELATIONS = ['son', 'protege'];

// Ce que la nouvelle carrière garde de l'ancienne (son état complet reste dans son dossier).
function heirSummary(old) {
  if (!old?.snapshot) return null;
  const seasons = Object.values(old.seasons || {}).sort((a, b) => String(a.season).localeCompare(String(b.season)));
  const tot = totals(seasons);
  const byClub = new Map();
  for (const x of seasons) byClub.set(x.club, (byClub.get(x.club) || 0) + (x.stats?.apps || 0));
  const heartClub = [...byClub].sort((a, b) => b[1] - a[1])[0]?.[0] || old.snapshot.club?.name || null;
  return {
    careerId: old.careerId,
    name: old.snapshot.player?.name || old.profile?.displayName || null,
    handle: old.profile?.handle || null,
    nationalTeam: old.snapshot.player?.nationality || null,
    clubs: [...new Set(seasons.map((x) => x.club))],
    heartClub,
    seasons: tot.seasons, apps: tot.apps, goals: tot.goals, assists: tot.assists,
    trophies: seasons.flatMap((x) => (x.trophies || []).map((t) => `${t.competition} ${x.season}`)).slice(0, 12),
    lastSeason: seasons.at(-1)?.season || old.snapshot.season || null,
    tier: old.careerScore?.tier || null,
    legendOf: old.clubStatus?.status === 'legend' ? old.clubStatus.club : null,
    // Sa retraite racontée (src/world/retirement.js), si l'ancienne carrière s'est finie ainsi.
    retired: old.retirement?.status === 'done' ? { on: old.retirement.farewellOn || old.retirement.announcedOn, honour: old.retirement.honour ? { kind: old.retirement.honour.kind, club: old.retirement.honour.club } : null } : null,
    // Sa vie hors du terrain (LifeStyle) : « son fils » en reçoit une part au démarrage de la sienne (src/world/lifestyle.js).
    life: lifeLegacy(old),
  };
}

// À la première synchro de la nouvelle carrière seulement.
function linkHeir(state, old, relation, date = null) {
  const summary = heirSummary(old);
  if (!summary || !RELATIONS.includes(relation) || summary.careerId === state.careerId) return null;
  state.heir = { relation, ...summary, linkedOn: date || state.snapshot?.gameDate || null };
  return state.heir;
}

const TIER_EN = { prospect: 'a prospect', pro: 'a professional', established: 'an established player', star: 'a star', superstar: 'a superstar', legend: 'a legend' };

// Ce que la presse et Kop en savent.
function heirFacts(state, s) {
  const h = state?.heir;
  if (!h?.name) return undefined;
  const heart = h.heartClub;
  const next = s?.next, last = s?.last;
  const involves = (m) => Boolean(m && heart && (m.home === heart || m.away === heart));
  return {
    relation: h.relation === 'son' ? 'his son' : 'his protégé (he was mentored and trained by him)',
    predecessor: h.name,
    predecessor_career: {
      national_team: h.nationalTeam, clubs: h.clubs, seasons_followed: h.seasons, appearances: h.apps, goals: h.goals, assists: h.assists,
      trophies: h.trophies, last_season: h.lastSeason, career_level: TIER_EN[h.tier] || undefined, club_legend_of: h.legendOf || undefined,
    },
    predecessor_retired: h.retired ? { on: h.retired.on, ...(h.retired.honour ? { tribute: `${HONOUR_EN[h.retired.honour.kind]} at ${h.retired.honour.club}` } : {}) } : undefined,
    heart_club: heart,
    plays_for_heart_club: Boolean(heart && s?.club?.name === heart) || undefined,
    next_match_involves_heart_club: involves(next) && s?.club?.name !== heart ? true : undefined,
    last_match_involved_heart_club: involves(last) && s?.club?.name !== heart ? true : undefined,
  };
}

module.exports = { heirSummary, linkHeir, heirFacts, RELATIONS };
