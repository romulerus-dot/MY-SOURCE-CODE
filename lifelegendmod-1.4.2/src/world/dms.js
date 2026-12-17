'use strict';
// Messages privés sur Kop : avec ses coéquipiers, les supporters et n'importe quel joueur du jeu (idée d'un joueur,
// 2026-11-07 : « écrire à Mbappé, qui nous ignore si on n'est pas assez connu »), pas avec la presse ni les comptes officiels.
// Un joueur d'un autre club répond ou non selon sa notoriété face à la sienne, décidé par le code (pas de requête quand il
// l'ignore) ; une fois qu'il a répondu, la conversation continue.
// L'IA ne répond que lorsqu'il écrit (comme Mails), jamais à la synchro. Ce qui arrive tout seul après un match vient
// du code, sans IA : un message tous les 14 jours au plus. Ce qui se dit ici reste privé : rien n'en part vers l'édition.

const { mentionDirectory, slugHandle } = require('./mentions');
const { starOdds } = require('./stars');
const { postTexts } = require('./postTexts');

const FAN_TYPES = new Set(['fan', 'rival']);
const INBOUND_EVERY_DAYS = 14;
const MAX_MESSAGES = 200, MAX_CONTEXT = 24;
const days = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;
const same = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();

// Ceux à qui il peut écrire : ses coéquipiers du moment et les supporters vus sur Kop.
function dmContacts(state) {
  const out = new Map();
  const add = (e) => { const k = e.handle.toLowerCase(); if (!out.has(k)) out.set(k, e); };
  for (const e of mentionDirectory(state)) {
    if (e.kind === 'player' && e.side === 'teammate') add({ handle: e.handle, name: e.name, type: 'player', kind: 'teammate', verified: true });
  }
  const fan = (a) => {
    if (a?.handle && !a.isMe && FAN_TYPES.has(a.type) && !same(a.handle, state.profile?.handle)) add({ handle: a.handle, name: a.name || a.handle, type: a.type, kind: 'fan' });
  };
  for (const p of state.feed || []) for (const x of [p, ...(p.replies || [])]) fan(x.author);
  for (const [handle, a] of Object.entries(state.accounts || {})) fan({ handle, name: a.name, type: a.type });
  return [...out.values()];
}

// Les joueurs du monde (effectifs des clubs dans les scores du jeu) : nom, pseudo Kop (« …KOP » pour une star), club.
const plainOf = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function worldPlayers(state, scores) {
  const clubs = new Set();
  for (const c of scores?.comps || []) if (c.kind === 'league') for (const row of c.table || []) clubs.add(row[0]);
  const stars = new Map((state.stars || []).map((x) => [x.name, x]));
  const me = state.snapshot?.player?.name;
  const out = new Map();
  for (const [ref, t] of Object.entries(scores?.teams || {})) {
    if (!clubs.has(Number(ref))) continue; // sélections nationales et équipes sans championnat : écartées
    for (const name of t[4] || []) {
      if (!name || name === me || out.has(name)) continue;
      const star = stars.get(name);
      out.set(name, { handle: star?.handle || slugHandle(name), name, type: 'player', kind: 'player', team: t[0], verified: true, ...(star ? { star: star.tier } : {}) });
    }
  }
  // Les stars dont le club n'a pas encore de match dans la sauvegarde (MLS en août) : relevées à la synchro avec leur club.
  for (const x of stars.values()) if (!out.has(x.name) && x.name !== me) out.set(x.name, { handle: x.handle, name: x.name, type: 'player', kind: 'player', team: x.club, verified: true, star: x.tier });
  return out;
}

// Recherche d'un joueur à qui écrire (au moins 3 lettres) : ses coéquipiers sont déjà dans dmContacts.
function dmSearch(state, scores, query, limit = 20) {
  const q = plainOf(query).trim();
  if (q.length < 3) return [];
  const mates = new Set(dmContacts(state).filter((c) => c.kind === 'teammate').map((c) => c.name));
  // Sur le nom seulement (le pseudo collé mélangerait les mots : « messi » dans « EdedemEssien ») ; « @… » cherche le pseudo.
  const byHandle = q.startsWith('@'), qq = byHandle ? q.slice(1) : q;
  const word = (p) => (` ${plainOf(p.name)}`).includes(` ${qq}`);
  const hits = [...worldPlayers(state, scores).values()].filter((p) => !mates.has(p.name) && (byHandle ? plainOf(p.handle).startsWith(qq) : plainOf(p.name).includes(qq)));
  return hits.sort((a, b) => (b.star || 0) - (a.star || 0) || word(b) - word(a) || a.name.localeCompare(b.name)).slice(0, limit);
}

// Répondra-t-il ? Une star : comme sur Kop (src/world/stars.js). Un autre joueur : plus volontiers, davantage s'il est
// connu ou du même championnat. Tiré une fois par jour de jeu : réessayer le même jour ne change rien.
function playerAnswers(state, thread, rand = Math.random) {
  if (thread.accepted) return true;
  const today = state.snapshot?.gameDate || null;
  if (thread.seenOn && thread.seenOn === today) return false;
  const s = state.snapshot || {};
  const followers = state.profile?.followers || 0;
  const star = (state.stars || []).find((x) => x.name === thread.name);
  const league = (s.table || []).some((r) => r.team === thread.team);
  const odds = star ? starOdds(star, { followers, league: league ? star.league : null }).reply
    : Math.min(0.95, (followers >= 2e5 ? 0.85 : followers >= 2e4 ? 0.65 : 0.45) * (league ? 1.3 : 1));
  if (rand() < odds) { thread.accepted = true; delete thread.seenOn; return true; }
  thread.seenOn = today;
  thread.ignored = (thread.ignored || 0) + 1;
  return false;
}

const findDm = (state, handle) => (state.dms || []).find((t) => same(t.handle, handle)) || null;

// Sa conversation avec ce compte, créée au premier message s'il peut lui écrire (scores : pour un joueur du monde).
function dmThread(state, handle, newId, scores = null) {
  const known = findDm(state, handle);
  if (known) return known;
  const c = dmContacts(state).find((x) => same(x.handle, handle)) || [...worldPlayers(state, scores).values()].find((x) => same(x.handle, handle));
  if (!c) throw new Error('Ce compte ne reçoit pas de messages privés.');
  const thread = { id: newId(), ...c, unread: false, closed: false, messages: [] };
  state.dms = [...(state.dms || []), thread];
  return thread;
}

function addDmMessage(thread, who, text, gameDate) {
  thread.messages.push({ who, text, gameDate, at: Date.now() });
  thread.messages = thread.messages.slice(-MAX_MESSAGES);
  if (who === 'them') thread.unread = true;
}

// Après un match, sans IA : un coéquipier ou un supporter lui écrit quand il a marqué ou fait une passe décisive, un
// supporter déçu après une défaite où il a été mauvais. Pas de relance à qui attend déjà sa réponse.
function dmInbound(state, snapshot, changes, { language = 'fr', newId }) {
  const f = (changes.newResults || []).filter((r) => r.me?.minutes > 0).at(-1);
  if (!f?.score || changes.firstSync) return null;
  if (state.dmInboundOn && days(state.dmInboundOn, snapshot.gameDate) < INBOUND_EVERY_DAYS) return null;
  const [scored, conceded] = f.venue === 'domicile' ? f.score : [f.score[1], f.score[0]];
  const good = f.me.goals > 0 || f.me.assists > 0;
  const bad = scored < conceded && (f.me.rating ?? 6) <= 5;
  if (!good && !bad) return null;
  const free = (c) => { const t = findDm(state, c.handle); return !t || (!t.closed && t.messages.at(-1)?.who !== 'them'); };
  const contacts = dmContacts(state).filter(free);
  const played = new Set((f.clubLineup || []).map((l) => l.name));
  const mates = contacts.filter((c) => c.kind === 'teammate' && played.has(c.name));
  const fans = contacts.filter((c) => c.type === 'fan');
  const n = state.dmInboundCount || 0;
  const pickFrom = (list) => list[n % list.length];
  const L = postTexts(language).dmInbound;
  const opp = f.venue === 'domicile' ? f.away : f.home;
  let to = null, text = null;
  if (good && mates.length && (n % 2 === 0 || !fans.length)) { to = pickFrom(mates); text = f.me.goals > 0 ? L.teammateGoal(opp) : L.teammateAssist(opp); }
  else if (good && fans.length) { to = pickFrom(fans); text = L.fanGood(opp); }
  else if (bad && fans.length) { to = pickFrom(fans); text = L.fanAngry(opp); }
  if (!to) return null;
  const thread = dmThread(state, to.handle, newId);
  addDmMessage(thread, 'them', text, snapshot.gameDate);
  state.dmInboundOn = snapshot.gameDate;
  state.dmInboundCount = n + 1;
  return thread;
}

// Ce que l'IA reçoit de la conversation : qui écrit, ce qu'il a dit en public sur Kop, les derniers messages.
function dmContext(state, thread) {
  const said = [];
  for (const p of state.feed || []) {
    for (const x of [p, ...(p.replies || [])]) {
      if (!x.author?.isMe && same(x.author?.handle, thread.handle)) said.push({ date: x.gameDate || p.gameDate, text: String(x.text || '').slice(0, 200) });
    }
  }
  const key = Object.keys(state.accounts || {}).find((k) => same(k, thread.handle));
  const former = thread.kind === 'teammate' && !dmContacts(state).some((c) => c.kind === 'teammate' && same(c.handle, thread.handle));
  return {
    with: { name: thread.name, handle: thread.handle, kind: thread.kind, type: thread.type, bio: key ? state.accounts[key].bio || undefined : undefined, former_teammate: former || undefined,
      ...(thread.kind === 'player' ? { club: thread.team, star: thread.star ? ['', 'star', 'superstar', 'global icon'][thread.star] : undefined, same_league: (state.snapshot?.table || []).some((r) => r.team === thread.team) || undefined } : {}) },
    their_public_posts: said.slice(-6),
    messages: thread.messages.slice(-MAX_CONTEXT).map((m) => ({ who: m.who, text: m.text, date: m.gameDate })),
  };
}

module.exports = { dmContacts, dmSearch, worldPlayers, playerAnswers, findDm, dmThread, addDmMessage, dmInbound, dmContext };
