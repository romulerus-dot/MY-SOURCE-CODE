'use strict';
// Son statut au club (ajout choisi le 2026-11-30) : Cadre après 2 saisons au club, Pilier après 4, Légende du club
// après 7. Une saison compte dès qu'il y a joué 5 matchs. Sans IA : un petit bonus d'Influence (+2, +4, +6), et à
// chaque nouveau statut, l'édition en parle (CHANGES.club_status) et Panthéon lui consacre une ligne.

const { trackedFromStart } = require('./seasons');

const STATUSES = [['legend', 7, 6], ['pillar', 4, 4], ['core', 2, 2]]; // [statut, saisons au club, bonus d'Influence]
const ORDER = [null, 'core', 'pillar', 'legend'];
const LABEL_EN = { core: 'a core player of the club', pillar: 'a pillar of the club', legend: 'a club legend' };
const MIN_APPS = 5;

const daysBetween = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);

// Ses saisons au club actuel : celles archivées où il a joué au moins 5 matchs (la saison en cours comprise). Une
// carrière suivie en cours de route n'a pas les saisons d'avant : sa date d'arrivée au club les compte alors.
function seasonsAtClub(state, s) {
  const club = s.club?.name;
  const rows = Object.values(state.seasons || {}).filter((x) => x.club === club);
  const known = new Set(rows.filter((x) => (x.stats?.apps || 0) >= MIN_APPS).map((x) => x.season));
  const cur = s.stats?.total?.apps || 0;
  if (cur >= MIN_APPS && s.season) known.add(s.season);
  const joined = s.player?.history?.joinedClub;
  const byDate = joined && s.gameDate && joined <= s.gameDate ? Math.floor(daysBetween(joined, s.gameDate) / 365.25) + 1 : 0;
  const seasons = trackedFromStart(state) ? known.size : Math.max(known.size, byDate);
  const apps = rows.reduce((n, x) => n + (x.season === s.season ? 0 : x.stats?.apps || 0), 0) + cur;
  const trophies = rows.reduce((n, x) => n + (x.trophies?.length || 0), 0);
  return { seasons, apps, trophies };
}

// { status, seasons, apps, trophies, bonus, next: { status, seasons } | null }
function clubStatusOf(state, s) {
  const at = seasonsAtClub(state, s);
  const hit = STATUSES.find(([, n]) => at.seasons >= n) || null;
  const nextRow = [...STATUSES].reverse().find(([, n]) => at.seasons < n) || null;
  return { status: hit?.[0] || null, ...at, bonus: hit?.[2] || 0, next: nextRow ? { status: nextRow[0], seasons: nextRow[1] } : null };
}

// À chaque synchro : un statut plus haut dans le même club est une nouvelle (jamais la première fois, ni après un
// transfert : le compteur repart de zéro dans le nouveau club).
function clubStatusTick(state, s, { firstSync = false } = {}) {
  const now = clubStatusOf(state, s);
  const prev = state.clubStatus || null;
  const club = s.club?.name || null;
  const up = prev && prev.club === club && ORDER.indexOf(now.status) > ORDER.indexOf(prev.status);
  const change = !firstSync && up ? { status: now.status, label: LABEL_EN[now.status], club, seasons_at_club: now.seasons, appearances_for_club: now.apps, trophies_with_club: now.trophies } : null;
  const same = prev && prev.club === club && prev.status === now.status;
  state.clubStatus = {
    club, status: now.status, seasons: now.seasons,
    since: same ? prev.since : s.gameDate,
    history: change ? [...(prev.history || []), { on: s.gameDate, club, status: now.status, seasons: now.seasons }].slice(-10) : prev?.history || [],
  };
  return change;
}

// Ce que la presse et Kop en savent.
function clubStatusFacts(state, s) {
  const now = clubStatusOf(state, s);
  if (now.seasons < 2) return undefined;
  return {
    seasons_at_club: now.seasons, appearances_for_club: now.apps, trophies_with_club: now.trophies,
    status: now.status ? LABEL_EN[now.status] : null,
    next_status: now.next ? `${LABEL_EN[now.next.status]} after ${now.next.seasons} seasons at the club` : null,
  };
}

module.exports = { clubStatusOf, clubStatusTick, clubStatusFacts, seasonsAtClub, STATUSES, LABEL_EN };
