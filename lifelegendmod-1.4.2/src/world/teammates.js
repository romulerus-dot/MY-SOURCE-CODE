'use strict';
// Ses coéquipiers dans les médias (retour d'un joueur, 2026-12-15 : « les médias devraient connaître le nom de mes
// coéquipiers et me poser des questions sur eux », avec leur personnalité). Son choix : un caractère public pour chacun,
// choisi par l'IA d'après ce qu'elle sait du vrai joueur, et des questions sur eux ; rien de leur vie privée, aucun
// scandale inventé.
// - Le passage en revue de l'effectif : quand des coéquipiers n'ont pas encore de caractère (début de carrière, nouveau
//   club, arrivées), au plus tous les 45 jours de jeu. Les noms partent dans la requête de l'édition
//   (MEMORY.teammates_to_profile) et l'IA rend leur caractère (teammate_characters) : aucune requête de plus. Un caractère
//   ne change plus ensuite.
// - Chaque édition, le code choisit un coéquipier dont on parle (teammateAngle) : son concurrent au poste, celui avec qui
//   il vient de combiner, une recrue, ou les mots d'un coéquipier sur lui. La conférence de presse lui consacre une
//   question, Kop un post.

const { rosterOf } = require('./huddle');

// Les caractères possibles : public et sur le terrain seulement.
const TRAITS = {
  leader: 'a natural leader: speaks for the group, demanding, protective of the young players',
  quiet: 'quiet and discreet: few words, lets his football do the talking',
  joker: 'the joker of the dressing room: banter, teasing, always laughing',
  hothead: 'hot-blooded on the pitch: passionate, quick to react, wears his heart on his sleeve',
  workhorse: 'a hard worker: humble, first at training, all effort',
  showman: 'a showman: loves the spotlight, flair, bold words',
  mentor: 'an experienced mentor: calm, gives advice to the others',
  perfectionist: 'a perfectionist: self-critical, analytical, never satisfied',
  competitor: 'a fierce competitor: hates losing, wants to start every match',
};
const SCAN_DAYS = 45, MAX_SCAN = 24, MIN_NEW = 2, IMAGE_MAX = 160;

const noon = (iso) => Date.parse(`${iso}T12:00:00Z`);
const daysBetween = (a, b) => Math.round((noon(b) - noon(a)) / 864e5);
const key = (n) => String(n || '').trim().toLowerCase();

function bookOf(state, snapshot) {
  const ref = snapshot.club?.ref ?? null;
  const t = state.teammates;
  return t && t.club === ref ? t : null;
}

// Les coéquipiers à décrire dans cette édition (les plus utilisés d'abord), ou null.
function teammatesToProfile(state, snapshot) {
  const roster = rosterOf(snapshot);
  if (roster.length < 3 || !snapshot.gameDate) return null;
  const book = bookOf(state, snapshot);
  const known = new Set(Object.keys(book?.traits || {}).map(key));
  const fresh = roster.filter((n) => !known.has(key(n)));
  if (!fresh.length) return null;
  if (book?.scanned && daysBetween(book.scanned, snapshot.gameDate) < SCAN_DAYS) return null;
  if (book && fresh.length < MIN_NEW && daysBetween(book.scanned || snapshot.gameDate, snapshot.gameDate) < SCAN_DAYS * 2) return null;
  const used = new Map((snapshot.squad || []).filter((p) => p.name).map((p) => [key(p.name), p]));
  return fresh.sort((a, b) => (used.get(key(b))?.minutes || 0) - (used.get(key(a))?.minutes || 0)).slice(0, MAX_SCAN)
    .map((name) => { const p = used.get(key(name)); return p ? { name, appearances: p.apps, goals: p.goals } : { name }; });
}

// Après l'édition : les caractères rendus par l'IA, gardés pour ce club (noms de son effectif, caractères de la liste).
function applyTeammateTraits(state, snapshot, list, asked) {
  if (!asked?.length) return 0;
  const want = new Map(asked.map((x) => [key(x.name), x.name]));
  const book = bookOf(state, snapshot) || { club: snapshot.club?.ref ?? null, traits: {} };
  let n = 0;
  for (const x of Array.isArray(list) ? list : []) {
    const name = want.get(key(x?.name));
    const trait = String(x?.character || '').toLowerCase().trim();
    if (!name || !TRAITS[trait] || book.traits[name]) continue;
    const image = String(x.public_image || '').replace(/\s+/g, ' ').trim().slice(0, IMAGE_MAX);
    book.traits[name] = { trait, ...(image ? { image } : {}), on: snapshot.gameDate };
    n++;
  }
  book.scanned = snapshot.gameDate;
  state.teammates = book;
  return n;
}

// Le caractère d'un coéquipier pour l'IA, ou undefined.
function characterOf(state, snapshot, name) {
  const t = bookOf(state, snapshot)?.traits?.[name] || Object.entries(bookOf(state, snapshot)?.traits || {}).find(([n]) => key(n) === key(name))?.[1];
  return t ? { character: t.trait, ...(t.image ? { public_image: t.image } : {}) } : undefined;
}

// Le caractère de chacun, pour le Vestiaire : { nom: description }.
function charactersOf(state, snapshot, names) {
  const out = {};
  for (const n of names || []) { const c = characterOf(state, snapshot, n); if (c) out[n] = TRAITS[c.character]; }
  return Object.keys(out).length ? out : undefined;
}

// Le coéquipier dont on parle dans cette édition, chacun son tour selon l'actualité, ou null.
function teammateAngle(state, snapshot, changes, edition = 0) {
  const me = snapshot.player?.name, club = snapshot.club?.name;
  const roster = new Set(rosterOf(snapshot).map(key));
  const ok = (n) => n && n !== me && roster.has(key(n));
  const out = [];
  const rival = snapshot.positionBattle?.rival?.name;
  if (ok(rival)) out.push({ name: rival, angle: 'the competition with him for the starting place: who deserves it, how they get along; a healthy sporting rivalry, a little friction on the pitch at most, never a scandal' });
  const last = (changes.newResults || []).filter((m) => m.me?.minutes).at(-1);
  const goals = last?.goalTimeline || [];
  const link = goals.filter((g) => g.team === club && (g.scorer === me || g.assist === me)).map((g) => (g.scorer === me ? g.assist : g.scorer)).find(ok);
  if (link) out.push({ name: link, angle: `their understanding on the pitch: they combined for a goal in ${last.home} – ${last.away} (CHANGES.newResults)` });
  const arrival = (state.transfers || []).filter((t) => t.direction === 'arrivée' && ok(t.player) && daysBetween(t.gameDate, snapshot.gameDate) <= 60).at(-1);
  if (arrival) out.push({ name: arrival.player, angle: `a new teammate (arrived${arrival.from ? ` from ${arrival.from}` : ''}): how he has settled in, what he brings, how they play together` });
  const book = bookOf(state, snapshot)?.traits || {};
  const talkers = Object.entries(book).filter(([n, t]) => ok(n) && ['leader', 'joker', 'mentor', 'showman'].includes(t.trait)).map(([n]) => n);
  if (talkers.length) out.push({ name: talkers[edition % talkers.length], angle: 'what this teammate said about him publicly (in his character: praise, teasing, advice), and what he thinks of it' });
  if (!out.length) return null;
  const pick = out[edition % out.length];
  return { ...pick, ...(characterOf(state, snapshot, pick.name) || {}) };
}

module.exports = { TRAITS, teammatesToProfile, applyTeammateTraits, characterOf, charactersOf, teammateAngle };
