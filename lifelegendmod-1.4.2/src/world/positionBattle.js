'use strict';
// Le concurrent au poste et « pourquoi tu joues (ou pas) » (ajouts choisis le 2026-11-30). Aucune IA : le code lit les
// feuilles de match de la sauvegarde (poste, minutes et note de chaque joueur de son club sur ses 10 derniers matchs),
// trouve le coéquipier qui lui dispute sa place et explique son temps de jeu. La presse, Kop et le Vestiaire en reçoivent
// les faits (facts.position_battle) ; l'édition raconte les changements (CHANGES.position_battle) : il prend la place,
// il la perd, son concurrent s'en va, le club recrute un joueur qui la lui dispute.

const { relationOf, sanctionActive } = require('./conduct');
const { youngBonus } = require('./coachStyle');

// Poste des feuilles de match (src/world/snapshot.js, LINEUP_POSITIONS) → groupe de postes (comme src/world/agent.js).
const POS_GROUP = ['gk', 'cb', 'fb', 'cm', 'cm', 'wide', 'am', 'am', 'wide', 'cf'];
// Poste officiel de son profil (src/save/playerProfile.js), quand il n'a pas encore été titulaire.
const PROFILE_GROUP = { GB: 'gk', DC: 'cb', DG: 'fb', DD: 'fb', MDC: 'cm', MC: 'cm', MG: 'wide', MD: 'wide', MOC: 'am', AG: 'wide', AD: 'wide', SA: 'am', AC: 'cf' };
const GROUP_EN = { gk: 'goalkeeper', cb: 'centre-back', fb: 'full-back', cm: 'central midfielder', wide: 'winger or wide midfielder', am: 'attacking midfielder or second striker', cf: 'centre-forward' };
const WINDOW = 10, MIN_GAMES = 3, RATED_MIN = 45;
// Un changement raconté au plus toutes les trois semaines (le départ du concurrent passe toujours).
const COOLDOWN_DAYS = 21;

const round2 = (x) => Math.round(x * 100) / 100;
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);

// Depuis la sauvegarde lue (buildSnapshot) : { group, places, matches, rank, status, me, rival, depth, strip } ou null.
// status : 'ahead' (il garde la place), 'shared' (ils se la partagent), 'behind' (le concurrent la tient), 'alone'
// (personne ne la lui dispute). Le concurrent : s'il est dans le onze, le premier joueur du poste qui n'y est pas ;
// sinon, le moins souvent titulaire de ceux qui y sont. Seuls les joueurs encore au club comptent.
function battleFromCareer(career, nameOf) {
  const { matches, club, player } = career;
  const since = player.history?.joinedClub || '';
  const list = matches
    .filter((m) => m.played && (m.home.ref === club.ref || m.away.ref === club.ref) && m.date >= since)
    .map((m) => ({ m, home: m.home.ref === club.ref, lu: m.home.ref === club.ref ? m.homeLineup : m.awayLineup }))
    .filter((x) => x.lu?.length)
    .sort((a, b) => (a.m.date < b.m.date ? -1 : a.m.date > b.m.date ? 1 : 0))
    .slice(-WINDOW);
  if (list.length < MIN_GAMES) return null;
  const rated = (e) => e.starter && e.minutes >= RATED_MIN && e.ratingRaw > 0;
  // Les notes de ses matchs (joués) et celles des matchs simulés n'ont pas la même échelle : chaque note se lit par
  // rapport à la moyenne des titulaires du même match.
  const meanOf = (m) => {
    const r = [...(m.homeLineup || []), ...(m.awayLineup || [])].filter(rated);
    return r.length ? r.reduce((n, e) => n + e.ratingRaw, 0) / r.length / 10 : null;
  };
  const count = new Map();
  for (const { lu } of list) {
    const e = lu.find((x) => x.playerId === player.id);
    const g = e?.starter ? POS_GROUP[e.pos] : null;
    if (g) count.set(g, (count.get(g) || 0) + 1);
  }
  const group = [...count].sort((a, b) => b[1] - a[1])[0]?.[0] || PROFILE_GROUP[player.profile?.position] || null;
  if (!group) return null;

  const per = new Map();
  const row = (id) => {
    if (!per.has(id)) per.set(id, { id, starts: 0, apps: 0, minutes: 0, goals: 0, assists: 0, rSum: 0, rN: 0, eSum: 0, eN: 0 });
    return per.get(id);
  };
  row(player.id);
  let slots = 0;
  for (const { m, lu } of list) {
    const mean = meanOf(m);
    for (const e of lu) {
      if (!e.minutes) continue;
      const r = row(e.playerId);
      r.apps++; r.minutes += e.minutes; r.goals += e.goals || 0; r.assists += e.assists || 0;
      if (e.ratingRaw > 0) { r.rSum += e.ratingRaw / 10; r.rN++; }
      if (rated(e) && mean !== null) { r.eSum += e.ratingRaw / 10 - mean; r.eN++; }
      if (e.starter && POS_GROUP[e.pos] === group) { r.starts++; slots++; }
    }
  }
  const places = Math.max(1, Math.round(slots / list.length));
  const roster = new Set(club.roster || []);
  const atClub = (id) => id === player.id || !roster.size || roster.has(id);
  const ranking = [...per.values()].filter((r) => (r.starts > 0 || r.id === player.id) && atClub(r.id))
    .sort((a, b) => b.starts - a.starts || b.minutes - a.minutes || (a.id === player.id ? -1 : b.id === player.id ? 1 : 0));
  const myIdx = ranking.findIndex((r) => r.id === player.id);
  const inside = myIdx < places;
  const rivalRow = (inside ? ranking[places] : ranking[places - 1]) || null;
  const me = per.get(player.id);
  const status = !rivalRow ? 'alone' : me.starts > rivalRow.starts + 1 ? 'ahead' : rivalRow.starts > me.starts + 1 ? 'behind' : 'shared';
  // Peu de matchs, peu de certitude : l'écart à la moyenne est ramené vers zéro (n / (n + 3)).
  const pub = (r) => ({
    starts: r.starts, apps: r.apps, minutes: r.minutes, goals: r.goals, assists: r.assists,
    avg: r.rN ? round2(r.rSum / r.rN) : null, edge: r.eN ? round2((r.eSum / r.eN) * (r.eN / (r.eN + 3))) : null, rated: r.eN,
  });
  const where = (id, lu) => {
    const e = lu.find((x) => x.playerId === id);
    return !e?.minutes ? 'out' : e.starter ? (POS_GROUP[e.pos] === group ? 'start' : 'elsewhere') : 'sub';
  };
  return {
    group,
    places,
    matches: list.length,
    rank: myIdx + 1,
    status,
    me: pub(me),
    rival: rivalRow ? { id: rivalRow.id, name: nameOf(rivalRow.id), ...pub(rivalRow) } : null,
    // La hiérarchie du poste (5 premiers) : les places de titulaire sont les « places » premières lignes.
    depth: ranking.slice(0, 5).map((r) => ({ name: nameOf(r.id), starts: r.starts, ...(r.id === player.id ? { me: true } : {}), ...(r.id === rivalRow?.id ? { rival: true } : {}) })),
    // Ses 10 derniers matchs, du plus ancien au plus récent : où étaient-ils, lui et son concurrent ?
    strip: list.map(({ m, home, lu }) => ({ date: m.date, opponent: home ? m.away.name : m.home.name, me: where(player.id, lu), rival: rivalRow ? where(rivalRow.id, lu) : null })),
  };
}

// À chaque synchro : ce qui a changé depuis la précédente (rien la première fois). Rend le changement à raconter, ou null.
function battleTick(state, snapshot, { firstSync = false } = {}) {
  const b = snapshot.positionBattle || null;
  const prev = state.battle || null;
  const roster = snapshot.rosters?.mine || [];
  const date = snapshot.gameDate;
  const cr = b?.rival?.name ? { id: b.rival.id, name: b.rival.name } : null;
  const pr = prev?.rival || null;
  const transfer = (name, direction) => (state.transfers || []).filter((x) => x.player === name && x.direction === direction).at(-1) || null;
  let change = null;
  if (prev && !firstSync && b) {
    const quiet = prev.toldOn && daysBetween(prev.toldOn, date) < COOLDOWN_DAYS;
    if (pr && roster.length && !roster.includes(pr.name)) {
      change = { kind: 'rival_left', rival: pr.name, to: transfer(pr.name, 'départ')?.to || null, new_rival: cr && cr.id !== pr.id ? cr.name : null };
    } else if (!quiet && cr && pr && cr.id === pr.id && prev.status === 'behind' && b.status === 'ahead') {
      change = { kind: 'overtook', rival: cr.name };
    } else if (!quiet && cr && pr && cr.id === pr.id && prev.status === 'ahead' && b.status === 'behind' && !(snapshot.fixtures || []).slice(-WINDOW).some((f) => f.injured)) {
      change = { kind: 'lost_place', rival: cr.name };
    } else if (!quiet && cr && cr.id !== pr?.id && prev.roster?.length && !prev.roster.includes(cr.name)) {
      change = { kind: 'new_rival', rival: cr.name, from: transfer(cr.name, 'arrivée')?.from || null };
    }
  }
  if (change) {
    change = { ...change, starts_last_matches: b ? { him: b.me.starts, competitor: b.rival?.starts ?? null, matches: b.matches } : undefined };
  }
  state.battle = {
    group: b?.group || prev?.group || null,
    rival: cr,
    status: b?.status || null,
    since: cr && pr && cr.id === pr.id ? prev.since : date,
    roster: roster.length ? roster : prev?.roster || [],
    toldOn: change ? date : prev?.toldOn || null,
    history: change ? [...(prev?.history || []), { on: date, ...change }].slice(-12) : prev?.history || [],
  };
  return change;
}

const SITUATION_EN = {
  ahead: 'he is currently ahead of the competitor for the starting place',
  shared: 'they currently share the starting place',
  behind: 'the competitor currently holds the starting place',
  alone: 'nobody is competing with him for the place right now',
};

// Pourquoi il joue (ou pas) : son statut et les raisons, chacune avec un sens (up : joue pour lui, down : contre lui).
function whyPlaying(state, s) {
  const since = s.player?.history?.joinedClub || '';
  const recent = (s.fixtures || []).filter((f) => f.played && f.date >= since && !f.injured).slice(-WINDOW);
  const missedHurt = (s.fixtures || []).filter((f) => f.played && f.date >= since).slice(-WINDOW).filter((f) => f.injured).length;
  const starts = recent.filter((f) => f.me?.starter).length;
  const subs = recent.filter((f) => f.me?.minutes && !f.me.starter).length;
  const minutes = recent.reduce((n, f) => n + (f.me?.minutes || 0), 0);
  const goals = recent.reduce((n, f) => n + (f.me?.goals || 0), 0), assists = recent.reduce((n, f) => n + (f.me?.assists || 0), 0);
  const prof = s.player?.profile || {};
  const date = s.gameDate;
  const leftOut = state?.conduct?.pending || null;
  const injuredDays = !sanctionActive(state || {}, date) ? prof.unavailableDays || 0 : 0;
  const share = recent.length ? starts / recent.length : 0;
  const status = recent.length < MIN_GAMES ? 'new' : injuredDays > 0 ? 'injured' : leftOut ? 'left_out'
    : share >= 0.6 ? 'starter' : share >= 0.3 ? 'rotation' : starts + subs > 0 ? 'bench' : 'unused';
  const b = s.positionBattle || null;
  const factors = [];
  if (injuredDays > 0) factors.push({ k: 'injury', tone: 'down', days: injuredDays });
  if (leftOut) factors.push({ k: 'left_out', tone: 'down', matches: leftOut.count || leftOut.matches?.length || 1 });
  if (!injuredDays && missedHurt) factors.push({ k: 'back_injury', tone: 'down', matches: missedHurt });
  if (b?.rival && b.rival.name) {
    const d = b.me.edge !== null && b.rival.edge !== null && b.me.rated >= 2 && b.rival.rated >= 2 ? b.me.edge - b.rival.edge : null;
    factors.push(d === null ? { k: 'battle_unknown', tone: 'flat', name: b.rival.name }
      : { k: d >= 0.25 ? 'battle_up' : d <= -0.25 ? 'battle_down' : 'battle_even', tone: d >= 0.25 ? 'up' : d <= -0.25 ? 'down' : 'flat', name: b.rival.name });
  } else if (b?.status === 'alone') factors.push({ k: 'battle_alone', tone: 'up' });
  if (Number.isInteger(prof.formArrowLevel)) factors.push({ k: 'form', tone: prof.formArrowLevel >= 3 ? 'up' : prof.formArrowLevel <= 1 ? 'down' : 'flat', arrow: prof.formArrow || null });
  if (b?.group !== 'gk' && goals + assists >= 2) factors.push({ k: 'decisive', tone: 'up', goals, assists });
  const coach = s.club?.coach || s.coaches?.mine || null;
  const rel = relationOf(state || {}, date).coach;
  if (rel !== 'good') factors.push({ k: rel === 'broken' ? 'coach_broken' : 'coach_tense', tone: 'down', coach });
  else if (state?.conduct?.stage === 0 || !state?.conduct) factors.push({ k: 'coach_good', tone: 'flat', coach });
  if (prof.teamRole) factors.push({ k: 'role', tone: ['Leader', 'Général', 'Superstar', 'Héros', 'Symbole', 'Légende', 'Meneur', 'Joueur star', 'Joueur clé'].includes(prof.teamRole) ? 'up' : 'flat', role: prof.teamRole });
  const months = since ? Math.max(0, daysBetween(since, date) / 30.4) : null;
  if (months !== null && months < 2) factors.push({ k: 'newcomer', tone: 'flat' });
  if (youngBonus(coach, prof.age)) factors.push({ k: 'coach_young', tone: 'up', coach });
  else if (Number.isInteger(prof.age) && prof.age <= 19 && ['bench', 'rotation', 'unused'].includes(status)) factors.push({ k: 'young', tone: 'flat', age: prof.age });
  const g = state?.lifestyle?.gauges;
  if (g && !state.lifestyle.paused) {
    if (g.moral < 35) factors.push({ k: 'life_moral', tone: 'down' });
    if (g.discipline < 35) factors.push({ k: 'life_discipline', tone: 'down' });
  }
  return { status, matches: recent.length, starts, subs, minutes, goals, assists, factors };
}

const FACTOR_EN = {
  injury: 'he is injured', back_injury: 'he is just back from an injury that made him miss matches', left_out: 'the club has left him out', battle_up: 'better ratings than his competitor lately', battle_down: 'his competitor has better ratings lately',
  battle_even: 'very close level with his competitor', battle_alone: 'nobody competes with him for the place', form: null, decisive: 'decisive lately (goals and assists)',
  coach_young: 'his coach likes to give young players a chance', coach_broken: 'his relationship with the coach is broken', coach_tense: 'his relationship with the coach is tense', role: null, newcomer: 'he has only just arrived at the club', young: 'he is very young and brought on gradually',
  life_moral: 'his morale is low', life_discipline: 'his discipline off the pitch is questioned',
};

// Ce que la presse, Kop et le Vestiaire en savent (en anglais, sans les notes internes).
function battleFacts(state, s) {
  const b = s?.positionBattle;
  if (!b) return undefined;
  const why = whyPlaying(state, s);
  const line = (r) => ({ starts: r.starts, appearances: r.apps, minutes: r.minutes, avg_rating: r.avg, goals: r.goals, assists: r.assists });
  return {
    his_position: GROUP_EN[b.group] || b.group,
    last_club_matches: b.matches,
    starting_places_at_this_position: b.places,
    him: line(b.me),
    competitor: b.rival?.name ? { name: b.rival.name, ...line(b.rival) } : null,
    teammates_at_this_position: (b.depth || []).filter((d) => !d.me && d.name).map((d) => ({ name: d.name, starts: d.starts })),
    situation: SITUATION_EN[b.status],
    ...((s.fixtures || []).filter((f) => f.played).slice(-b.matches).some((f) => f.injured) ? { his_missed_matches: 'some of the matches he did not start were missed through injury (FACTS.player.injury_record): not a coach decision' } : {}),
    playing_time_reasons: why.factors.filter((f) => f.tone !== 'flat').map((f) => (f.k === 'form' ? `form: ${f.tone === 'up' ? 'good' : 'poor'}` : FACTOR_EN[f.k])).filter(Boolean),
    note: 'the competitor is his teammate: healthy competition for a place, never hostility unless the facts say so; use these numbers exactly or not at all',
  };
}

module.exports = { battleFromCareer, battleTick, whyPlaying, battleFacts, POS_GROUP, PROFILE_GROUP, GROUP_EN };
