'use strict';
// Ses blessures, gardées d'une synchro à l'autre (retour d'un joueur, 2026-12-15 : « les médias ne savaient pas que
// j'étais blessé, et disaient que j'étais sur le banc sans raison »). La sauvegarde ne donne que ses jours
// d'indisponibilité du moment (octet 328 de sa fiche, src/save/playerProfile.js) : une fois guéri, plus rien ne disait
// que ses matchs manqués l'étaient sur blessure. LifeLegend garde donc chaque blessure (début estimé, retour estimé) et
// marque les matchs de son club qu'il a manqués pendant ce temps (f.injured) : le temps de jeu, sa place face à son
// concurrent et les faits de l'IA ne les comptent plus comme un choix de l'entraîneur.
// Le début : le dernier match qu'il a joué depuis la synchro d'avant (il s'y est sans doute blessé), sinon le lendemain de
// cette synchro, au plus une semaine en arrière. Une blessure commencée et finie entre deux synchros reste invisible.

const KEEP = 12, BACK_DAYS = 7, RECENT_DAYS = 45;

const noon = (iso) => Date.parse(`${iso}T12:00:00Z`);
const addDays = (iso, n) => new Date(noon(iso) + n * 864e5).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((noon(b) - noon(a)) / 864e5);
const clubFixtures = (s) => s.fixtures || []; // les matchs de son club (ceux de la sélection sont à part)

// À chaque synchro, après la lecture : ouvre, prolonge ou ferme sa blessure. « sanction » : ces jours d'indisponibilité
// sont une mise à l'écart écrite par LifeLegend (src/world/conduct.js), pas une blessure.
function trackInjuries(state, prev, snapshot, { sanction = false } = {}) {
  const list = (state.injuries ||= []);
  const date = snapshot.gameDate;
  if (!date) return list;
  const days = sanction ? 0 : snapshot.player?.profile?.unavailableDays || 0;
  const open = list.at(-1) && !list.at(-1).healed ? list.at(-1) : null;
  if (days > 0 && open) {
    open.until = addDays(date, days);
    open.days = Math.max(open.days, daysBetween(open.from, open.until));
  } else if (days > 0) {
    const prevDate = prev?.gameDate && prev.gameDate < date ? prev.gameDate : null;
    const floor = prevDate ? [addDays(prevDate, 1), addDays(date, -BACK_DAYS)].sort().at(-1) : date;
    const played = clubFixtures(snapshot).filter((f) => f.played && f.me?.minutes && f.date >= floor && f.date <= date).at(-1);
    const from = played ? played.date : floor;
    list.push({ from, seen: date, until: addDays(date, days), days: daysBetween(from, addDays(date, days)) });
  } else if (open) {
    open.healed = true;
    if (open.until > date) open.until = date;
  }
  if (list.length > KEEP) list.splice(0, list.length - KEEP);
  return list;
}

const within = (inj, date) => date >= inj.from && date <= inj.until;

// Marque les matchs de son club pris dans une blessure : joués sans lui (f.injured), ou à venir pendant qu'il est blessé.
function markInjuredFixtures(state, snapshot) {
  const list = state.injuries || [];
  for (const f of snapshot.fixtures || []) {
    delete f.injured;
    if (f.played && f.me?.minutes) continue;
    if (list.some((inj) => within(inj, f.date))) f.injured = true;
  }
  return snapshot;
}

// Pour l'IA : sa blessure en cours, ou la dernière finie il y a moins de 45 jours, et les matchs manqués.
function injuryFacts(state, snapshot) {
  const list = state.injuries || [];
  const date = snapshot.gameDate;
  const fx = clubFixtures(snapshot);
  const missed = (inj) => fx.filter((f) => f.played && f.injured && within(inj, f.date)).map((f) => `${f.home} – ${f.away} (${f.date})`);
  const open = list.at(-1) && !list.at(-1).healed ? list.at(-1) : null;
  if (open) {
    const ahead = fx.filter((f) => !f.played && f.date >= date && f.date <= open.until);
    return {
      injured_now: true,
      out_since_about: open.from,
      expected_back_around: open.until,
      club_matches_missed_so_far: missed(open),
      club_matches_he_will_likely_miss: ahead.map((f) => `${f.home} – ${f.away} (${f.date})`),
    };
  }
  const last = list.filter((x) => x.healed && daysBetween(x.until, date) <= RECENT_DAYS).at(-1);
  if (!last) return null;
  return { injured_now: false, recently_back_from_injury: { out_from: last.from, back_on: last.until, club_matches_missed: missed(last) } };
}

module.exports = { trackInjuries, markInjuredFixtures, injuryFacts };
