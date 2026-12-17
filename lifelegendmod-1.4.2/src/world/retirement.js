'use strict';
// La retraite racontée (ajout n° 7 choisi le 2026-11-30, mécanique inspirée de larelevefc.com, aucun texte repris) :
// 1. Dans Panthéon, il annonce sa retraite avec un communiqué qu'il signe (pré-rempli par l'interface, modifiable).
//    Jusqu'à la synchro suivante, il peut revenir sur sa décision.
// 2. La synchro suivante publie l'édition d'adieu, dans la requête habituelle (aucune requête de plus) : son communiqué
//    sur Kop sous son nom, le merci de son dernier club et l'hommage de son club de cœur (plaque, maillot retiré ou
//    statue, décidé par le code selon ses saisons et ses titres là-bas), la presse, Kop, les mails, un chapitre de
//    Panthéon et l'épilogue « Cinq ans plus tard » (imaginé par l'IA, gardé dans Panthéon).
// 3. Ensuite la carrière est close : une synchro n'écrit plus rien, jusqu'à ce qu'il la reprenne (Panthéon) ; la
//    synchro d'après raconte alors son retour.
//
// state.retirement = { status: 'announced' | 'done' | 'comeback' | 'back', announcedOn, statement, posted,
//   honour: { kind, club, shirt, seasons, trophies } | null, farewellOn, epilogue: { headline, body } | null,
//   comebackOn, backOn }

const { clubStatusOf } = require('./clubStatus');
const { dreamFacts } = require('./licence');
const { careerFacts } = require('./seasons');
const { retirementTexts } = require('./retirementTexts');
const { lifeFacts } = require('./lifestyle');

const STATEMENT_MAX = 1000; // la longueur d'un post de Kop
const MIN_APPS = 5; // une saison compte au club dès 5 matchs (comme clubStatus.js)

const status = (state) => state?.retirement?.status || null;
const isRetired = (state) => status(state) === 'done';
const canAnnounce = (state) => Boolean(state?.snapshot) && (!state.retirement || status(state) === 'back');

function announceRetirement(state, statement) {
  if (!state?.snapshot) throw new Error('Synchronise ta sauvegarde une première fois.');
  if (!canAnnounce(state)) throw new Error('Ta retraite est déjà annoncée.');
  const text = String(statement || '').replace(/\r\n/g, '\n').trim().slice(0, STATEMENT_MAX);
  if (text.length < 20) throw new Error('Ton communiqué est trop court.');
  const before = state.retirement ? { ...state.retirement } : null;
  state.retirement = { status: 'announced', announcedOn: state.snapshot.gameDate, at: Date.now(), statement: text, ...(before ? { before } : {}) };
  return state.retirement;
}

// Avant l'édition d'adieu seulement : rien n'a encore été publié.
function cancelRetirement(state) {
  if (status(state) !== 'announced' || state.retirement.posted) throw new Error('Ta retraite ne peut plus être annulée : reprends ta carrière depuis Panthéon.');
  if (state.retirement.before) state.retirement = state.retirement.before;
  else delete state.retirement;
  return state.retirement || null;
}

function comeBack(state) {
  if (!isRetired(state)) throw new Error('Ta carrière n’est pas terminée.');
  state.retirement = { ...state.retirement, status: 'comeback', comebackOn: state.snapshot?.gameDate || null };
  return state.retirement;
}

// Ses clubs, du premier au dernier : saisons (5 matchs au moins), matchs, buts, passes, titres. La saison en cours est
// dans l'archive (src/world/seasons.js l'y met à chaque synchro).
function clubRoute(state) {
  const seasons = Object.values(state.seasons || {}).sort((a, b) => String(a.season).localeCompare(String(b.season)));
  const route = new Map();
  for (const s of seasons) {
    const r = route.get(s.club) || { club: s.club, seasons: 0, apps: 0, goals: 0, assists: 0, trophies: [], from: s.season, to: s.season };
    if ((s.stats?.apps || 0) >= MIN_APPS) r.seasons++;
    r.apps += s.stats?.apps || 0; r.goals += s.stats?.goals || 0; r.assists += s.stats?.assists || 0;
    r.trophies.push(...(s.trophies || []).map((t) => `${t.competition} ${s.season}`));
    r.to = s.season;
    route.set(s.club, r);
  }
  return [...route.values()];
}

// Son club de cœur : celui où il a joué le plus de matchs (à égalité, son dernier club).
function heartClub(route, current) {
  return [...route].sort((a, b) => b.apps - a.apps || (b.club === current) - (a.club === current))[0] || null;
}

// L'hommage de son club de cœur, selon ses saisons là-bas (S) et les titres gagnés sous ce maillot (T) :
// statue (S ≥ 7 et T ≥ 2, ou S ≥ 10), maillot retiré (S ≥ 5, ou S ≥ 3 et T ≥ 2), plaque (S ≥ 2 ou T ≥ 1), sinon rien.
function honourKind(seasons, trophies) {
  if ((seasons >= 7 && trophies >= 2) || seasons >= 10) return 'statue';
  if (seasons >= 5 || (seasons >= 3 && trophies >= 2)) return 'shirt';
  if (seasons >= 2 || trophies >= 1) return 'plaque';
  return null;
}

function honourFor(state, snapshot, route = clubRoute(state)) {
  const current = snapshot.club.name;
  const heart = heartClub(route, current);
  if (!heart) return null;
  // Au club actuel, ses saisons comptent aussi celles d'avant le suivi (date d'arrivée au club, clubStatus.js).
  const seasons = heart.club === current ? Math.max(heart.seasons, clubStatusOf(state, snapshot).seasons) : heart.seasons;
  const kind = honourKind(seasons, heart.trophies.length);
  if (!kind) return null;
  return { kind, club: heart.club, shirt: kind === 'shirt' && heart.club === current ? snapshot.player.shirt || null : null, seasons, trophies: heart.trophies.length };
}

const HONOUR_EN = { statue: 'a statue outside the stadium', shirt: 'his shirt number retired', plaque: 'his name on a plaque in the stadium tunnel' };

// Ce que les rédacteurs savent de sa retraite (CHANGES.retirement), chiffres exacts.
function farewellFacts(state, snapshot, honour, route = clubRoute(state)) {
  const r = state.retirement;
  const c = careerFacts(state);
  const year = Number(String(snapshot.gameDate).slice(0, 4));
  const life = lifeFacts(state);
  return {
    announced_on: r.announcedOn,
    statement: r.statement,
    statement_note: 'his own words, published on Kop under his name: quote only from it, exactly',
    last_club: snapshot.club.name,
    age: snapshot.player.profile?.age || undefined,
    career: {
      clubs: route.map(({ club, seasons, apps, goals, assists, trophies, from, to }) => ({ club, from, to, seasons, apps, goals, assists, trophies })),
      totals: { apps: c.totals.apps, goals: c.totals.goals, assists: c.totals.assists, trophies: c.totals.trophies },
      totals_cover_whole_career: c.totals_cover_whole_career,
      before_tracking: c.before_tracking || undefined,
    },
    club_status: state.clubStatus?.status ? { status: state.clubStatus.status, club: state.clubStatus.club } : undefined,
    career_score: state.careerScore ? { score: state.careerScore.score, out_of: 1000, tier: state.careerScore.tier } : undefined,
    childhood_promise: dreamFacts(state), // La Licence (src/world/licence.js) : sa promesse d’enfant, tenue ou non
    achievements_unlocked: Object.keys(state.achievements?.unlocked || {}).length || undefined,
    honour: honour ? { club: honour.club, tribute: HONOUR_EN[honour.kind], ...(honour.shirt ? { number: honour.shirt } : {}), seasons_at_club: honour.seasons, trophies_with_club: honour.trophies, note: 'decided and announced by the club on Kop in this edition' } : null,
    epilogue_year: Number.isFinite(year) ? year + 5 : undefined,
    // Sa vie hors du terrain (LifeStyle, son choix 4 du 2026-12-08) : l'épilogue peut s'en servir.
    life_off_pitch: life ? { ...life, note: 'his private life, exact: the epilogue may use it (where he lives, his family, his foundation, what he does with his money); articles and posts only mention what is public (his foundation, his charity work), never his savings' } : undefined,
  };
}

// À la synchro qui suit l'annonce : l'hommage, les posts écrits par LifeLegend (son communiqué, le merci de son
// dernier club, l'hommage du club de cœur) et ce que l'édition doit raconter. Les posts ne sortent qu'une fois, même si
// l'édition échoue et que la synchro suivante recommence.
function farewellTick(state, snapshot, { language = 'fr', clubAuthor, me }) {
  if (status(state) !== 'announced') return null;
  const r = state.retirement;
  const route = clubRoute(state);
  const honour = r.honour !== undefined ? r.honour : honourFor(state, snapshot, route);
  r.honour = honour;
  const posts = [];
  if (!r.posted) {
    const L = retirementTexts(language);
    const player = snapshot.player.name;
    const here = route.find((x) => x.club === snapshot.club.name) || { apps: 0, goals: 0, seasons: 0 };
    const v = { player, apps: here.apps, goals: here.goals, seasons: Math.max(here.seasons, 1) };
    const honourLine = honour && `${L[honour.kind]({ player, shirt: honour.shirt })}`;
    posts.push({ author: me, text: r.statement, statement: true, weight: 4, importance: 100 });
    if (honour && honour.club === snapshot.club.name) {
      posts.push({ author: clubAuthor({ name: snapshot.club.name }), text: `${L.thanks(v)}\n\n${honourLine}`, weight: 3, importance: 98 });
    } else {
      posts.push({ author: clubAuthor({ name: snapshot.club.name }), text: L.thanks(v), weight: 2.5, importance: 97 });
      if (honour) posts.push({ author: clubAuthor({ name: honour.club }), text: `${honourLine} ${L.tail({ seasons: honour.seasons, trophies: honour.trophies })}`, weight: 2.5, importance: 96 });
    }
    r.posted = true;
  }
  return {
    honour,
    posts,
    news: farewellFacts(state, snapshot, honour, route),
    chapter: { kind: 'retirement', club: snapshot.club.name, date: snapshot.gameDate, ...(honour ? { honour: `${HONOUR_EN[honour.kind]} at ${honour.club}` } : {}) },
  };
}

// L'édition d'adieu est publiée : la carrière est close.
function farewellDone(state, { gameDate, epilogue = null }) {
  if (status(state) !== 'announced') return null;
  const e = epilogue && typeof epilogue === 'object' ? { headline: String(epilogue.headline || '').trim().slice(0, 160), body: String(epilogue.body || '').trim().slice(0, 4000) } : null;
  Object.assign(state.retirement, { status: 'done', farewellOn: gameDate, epilogue: e?.headline && e.body ? e : null });
  return state.retirement;
}

// La synchro qui suit « Reprendre ma carrière » : l'édition raconte son retour (CHANGES.comeback).
function comebackFacts(state, snapshot) {
  if (status(state) !== 'comeback') return null;
  const r = state.retirement;
  return { retired_on: r.farewellOn || r.announcedOn, back_on: snapshot.gameDate, club: snapshot.club.name, ...(r.honour ? { honour_received: { club: r.honour.club, tribute: HONOUR_EN[r.honour.kind] } } : {}) };
}

function comebackDone(state, { gameDate }) {
  if (status(state) !== 'comeback') return null;
  state.retirement.status = 'back';
  state.retirement.backOn = gameDate;
  return state.retirement;
}

module.exports = {
  announceRetirement, cancelRetirement, comeBack, farewellTick, farewellDone, comebackFacts, comebackDone,
  honourFor, honourKind, clubRoute, heartClub, isRetired, canAnnounce, STATEMENT_MAX, HONOUR_EN,
};
