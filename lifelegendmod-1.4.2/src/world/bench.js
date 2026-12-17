'use strict';
// Repos et banc décidés par le coach (idée d'un joueur n° 2, recherche et plan du 2026-12-09, son choix « 1a 2b 3b »).
// La sauvegarde ne garde pas de fatigue d'un match à l'autre : LifeLegend la mesure d'après ses feuilles de match
// (3 matchs de 60 minutes ou plus en 8 jours). Pour que le repos compte dans le jeu, il utilise l'écran « Poste préféré »
// (sa piste, src/save/preferredPositions.js) : les 13 postes sur « non souhaité », le jeu le met sur le banc. Le jeu
// décide un match à l'avance : écrit à une synchro, le banc tombe au match d'APRÈS le prochain ; ses vrais réglages sont
// remis à la synchro qui suit le prochain match, pour un seul match sur le banc.
// - Repos : au plus un par mois, seulement en championnat et jamais pour un derby. Il peut le refuser (« Je veux jouer ») :
//   le coach le prend mal (un petit écart envers lui, src/world/conduct.js).
// - Froid avec le coach : tant que la relation est rompue, il commence sur le banc ; quand ça va mieux, ses postes
//   reviennent. Un repos écrit pendant que la relation se rompt devient ce banc-là.
// Tout se fait sans IA : les mails du coach sont écrits par le code dans sa langue. Les écritures se font jeu fermé, sur
// des boutons de Mails (src/world/world.js : benchApply, benchRestore).

const { postTexts } = require('./postTexts');
const { relationOf, recordRestRefusal } = require('./conduct');
const { derbyOf } = require('./derby');
const { isBench, NONE, COUNT } = require('../save/preferredPositions');

const TIRED_MATCHES = 3, TIRED_MINUTES = 60, TIRED_DAYS = 8, RECENT_DAYS = 7, REST_EVERY = 30, KEEP = 20;

const noon = (iso) => Date.parse(`${iso}T12:00:00Z`);
const daysBetween = (a, b) => Math.round((noon(b) - noon(a)) / 864e5);
const byDate = (a, b) => `${a.date}${String(a.hour ?? 99).padStart(2, '0')}`.localeCompare(`${b.date}${String(b.hour ?? 99).padStart(2, '0')}`);
const matchOf = (f) => (f ? { id: f.id, date: f.date, hour: Number.isInteger(f.hour) ? f.hour : null, home: f.home, away: f.away, competition: f.competition || null } : null);
const opponentOf = (f) => (f.venue === 'domicile' ? f.away : f.venue === 'extérieur' ? f.home : `${f.home} – ${f.away}`);

function ensureBench(state) {
  return (state.bench ||= { active: null, history: [], lastRest: null });
}

// Ses matchs de club à venir, dans l'ordre (le premier est déjà décidé par le jeu).
const upcomingOf = (snapshot) => (snapshot.fixtures || []).filter((f) => !f.played && snapshot.gameDate && f.date >= snapshot.gameDate).sort(byDate);

// Sa fatigue d'après ses feuilles de match : les matchs de 60 minutes ou plus joués dans les 8 jours qui finissent à son
// dernier, si ce dernier date de moins d'une semaine.
function fatigueOf(snapshot) {
  const date = snapshot.gameDate;
  const long = (snapshot.fixtures || []).filter((f) => f.played && f.me && f.me.minutes >= TIRED_MINUTES).sort(byDate);
  const last = long.at(-1);
  if (!date || !last || daysBetween(last.date, date) > RECENT_DAYS) return { tired: false, matches: [] };
  const matches = long.filter((f) => daysBetween(f.date, last.date) < TIRED_DAYS)
    .map((f) => ({ date: f.date, opponent: opponentOf(f), minutes: f.me.minutes }));
  return { tired: matches.length >= TIRED_MATCHES, matches, days: matches.length ? daysBetween(matches[0].date, last.date) + 1 : 0 };
}

// Un repos peut-il tomber sur ce match ? Seulement en championnat, et pas pour un derby.
const restAllowed = (snapshot, f) => Boolean(f && snapshot.league?.id != null && f.competitionId === snapshot.league.id && !derbyOf(f.home, f.away));

function close(b, status, date, extra = {}) {
  const a = b.active;
  b.history = [...b.history, { ...a, ...extra, status, closed: date }].slice(-KEEP);
  b.active = null;
  return a;
}

// À chaque synchro. Rend { mail, append, change } : un nouveau mail du coach, un message ajouté au fil d'un banc déjà
// ouvert ({ bench: id, message }), et ce que l'édition peut raconter.
function benchAtSync(state, snapshot, { language = 'fr', newId }) {
  const out = { mail: null, append: null, change: null };
  const date = snapshot.gameDate;
  const coach = snapshot.club?.coach || snapshot.coaches?.mine || null;
  if (!date) return out;
  const b = ensureBench(state);
  const prefs = snapshot.player?.positionPrefs || null;
  const rel = relationOf(state, date).coach;
  const P = postTexts(language), L = P.bench;
  const label = (m) => (m ? `${m.home} – ${m.away}, ${P.date(m.date, { weekday: 'long', day: 'numeric', month: 'long' })}` : '');
  const playedIds = new Set((snapshot.fixtures || []).filter((f) => f.played).map((f) => f.id));
  const isPast = (m) => Boolean(m && (playedIds.has(m.id) || m.date < date));
  const up = upcomingOf(snapshot);
  const say = (body) => ({ who: 'them', body, gameDate: date });
  // Remis maintenant, ses vrais postes comptent au match d'après le prochain (le jeu décide un match à l'avance).

  const a = b.active;
  if (a && !a.applied) {
    // Pas encore écrit dans le jeu : un repos dont le moment est passé tombe ; le banc du coach tombe quand ça va mieux.
    if (a.reason === 'rest' && isPast(a.next)) close(b, 'expired', date);
    else if (a.reason === 'coach' && rel !== 'broken') {
      close(b, 'lifted', date);
      out.append = { bench: a.id, message: say(L.liftedUnwritten()) };
      out.change = { kind: 'bench_lifted' };
    }
  } else if (a && a.applied && !a.restoreDue) {
    if (prefs && !isBench(prefs)) {
      // Il a changé ses postes lui-même dans le jeu : LifeLegend n'y touche plus.
      close(b, 'self', date);
    } else if (a.reason === 'rest' && rel === 'broken') {
      a.reason = 'coach';
      a.converted = date;
      out.append = { bench: a.id, message: say(L.restBecomesCoach()) };
      out.change = { kind: 'benched_by_coach' };
    } else if (a.reason === 'rest' && isPast(a.next)) {
      a.restoreDue = date;
      out.append = { bench: a.id, message: say(L.restBack({ back: label(up[1]) })) };
    } else if (a.reason === 'coach' && rel !== 'broken') {
      a.restoreDue = date;
      out.append = { bench: a.id, message: say(L.liftedBack({ back: label(up[1]) })) };
      out.change = { kind: 'bench_lifted' };
    }
  } else if (a && a.applied && a.restoreDue && prefs && !isBench(prefs)) {
    close(b, 'self', date);
  }
  if (b.active || !coach || !prefs) return out;

  // Nouvelle décision : d'abord le froid avec le coach, puis la fatigue.
  const [next, target] = up;
  if (rel === 'broken') {
    b.active = { id: newId(), reason: 'coach', decided: date, next: matchOf(next), target: matchOf(target), applied: null, restoreDue: null };
    out.mail = {
      id: newId(), from: coach, role: 'coach', club: snapshot.club?.name || '', subject: L.coachSubject(), unread: true, closed: false, bench: b.active.id,
      messages: [say(L.coachBody({ target: label(b.active.target) }))],
    };
    out.change = { kind: 'benched_by_coach' };
    return out;
  }
  if (isBench(prefs) || (b.lastRest && daysBetween(b.lastRest, date) < REST_EVERY)) return out;
  const fatigue = fatigueOf(snapshot);
  if (!fatigue.tired || !next || !restAllowed(snapshot, target)) return out;
  b.lastRest = date;
  b.active = { id: newId(), reason: 'rest', decided: date, next: matchOf(next), target: matchOf(target), fatigue, applied: null, restoreDue: null };
  out.mail = {
    id: newId(), from: coach, role: 'coach', club: snapshot.club?.name || '', subject: L.restSubject({ opponent: opponentOf(target) }), unread: true, closed: false, bench: b.active.id,
    messages: [say(L.restBody({
      matches: fatigue.matches.map((m) => ({ ...m, day: P.date(m.date, { day: 'numeric', month: 'long' }) })), days: fatigue.days, next: label(b.active.next), target: label(b.active.target),
    }))],
  };
  out.change = { kind: 'rest', target: b.active.target };
  return out;
}

// Ses vrais réglages, à remettre après le banc. S'ils étaient déjà tous « non souhaité » (un essai à lui), on remet
// « aucune préférence » : sinon il resterait sur le banc.
const restoreValues = (before) => (Array.isArray(before) && before.length === COUNT && !isBench(before) ? [...before] : Array(COUNT).fill(NONE));

// Après l'écriture du banc : ce qu'il avait avant, à remettre ensuite.
function markBenchApplied(state, { before, backup, on }) {
  const a = ensureBench(state).active;
  if (!a || a.applied) throw new Error('Aucun banc à écrire.');
  a.applied = { on, backup };
  a.saved = restoreValues(before);
  return a;
}

// Après l'écriture de ses vrais réglages.
function markBenchRestored(state, { backup, on }) {
  const b = ensureBench(state);
  const a = b.active;
  if (!a || !a.applied) throw new Error('Aucun banc à lever.');
  return close(b, 'restored', on, { restored: { on, backup } });
}

// « Je veux jouer » : seulement pour un repos pas encore écrit. Le coach le prend mal. Rend le fil à compléter.
function refuseRest(state, { gameDate, language = 'fr' }) {
  const b = ensureBench(state);
  const a = b.active;
  if (!a || a.reason !== 'rest' || a.applied) throw new Error('Aucun repos à refuser.');
  const L = postTexts(language).bench;
  const mine = L.refuseMine();
  recordRestRefusal(state, { quote: mine, gameDate });
  close(b, 'refused', gameDate);
  return { bench: a.id, messages: [{ who: 'me', body: mine, gameDate }, { who: 'them', body: L.refuseCoach(), gameDate }] };
}

// Ce que l'édition en sait : un repos ou un banc en cours (ou tout juste levé).
function benchFacts(state) {
  const a = state?.bench?.active;
  if (!a) return undefined;
  const m = (x) => (x ? { date: x.date, home: x.home, away: x.away } : null);
  return {
    reason: a.reason === 'rest' ? 'rest decided by the coach (fatigue: too many matches in a few days)' : 'benched by the coach (their relationship is broken)',
    written_in_game: Boolean(a.applied),
    starts_on_the_bench_from: m(a.target),
    back_soon: Boolean(a.restoreDue),
  };
}

module.exports = { benchAtSync, fatigueOf, markBenchApplied, markBenchRestored, refuseRest, benchFacts, ensureBench, restoreValues, TIRED_MATCHES, TIRED_DAYS, REST_EVERY };
