'use strict';
// Le mail d'un proche (retour d'un joueur, 2026-12-15 : « on m'a listé plein de proches, mais aucun ne me contacte »).
// Le code choisit qui écrit et pourquoi, d'après sa carrière : sa blessure, son transfert, une rumeur sur lui, un grand
// match, sinon un repas ou une réunion de famille (et, sans LifeStyle, un coup de main d'argent : avec LifeStyle, ces
// demandes sont déjà des décisions qui touchent son argent). L'IA l'écrit dans la requête de l'édition (MEMORY.family_mail) :
// aucune requête de plus. Au plus un mail tous les 28 jours de jeu (sa blessure : 7), jamais à la première édition. Le
// fil garde le proche (thread.relative) : sa réponse passe par celle des proches, qui ne ferment jamais la conversation.

const { makeRelatives, ROLE_EN, hash } = require('./lifestyle');

const EVERY_DAYS = 28, INJURY_DAYS = 7, KEEP = 12;
const PARENTS = ['mother', 'father', 'grandmother', 'grandfather'];
const SIBLINGS = ['brother', 'sister'];

const noon = (iso) => Date.parse(`${iso}T12:00:00Z`);
const daysBetween = (a, b) => Math.round((noon(b) - noon(a)) / 864e5);

// Ses proches : ceux de LifeStyle (La Licence comprise) ; LifeStyle jamais lancé, les mêmes, tirés de la même façon.
function relativesFor(state, snapshot, language) {
  const list = state.lifestyle?.relatives?.length ? state.lifestyle.relatives : makeRelatives(state, snapshot, language);
  return list.filter((r) => r.name && r.role !== 'partner');
}

// Pourquoi il écrit, du plus fort au plus léger, et qui écrit en premier pour chaque raison.
function reasonOf({ changes, rumor, snapshot, lifestyleOn }) {
  const ref = snapshot.club?.ref;
  const last = (changes.newResults || []).filter((m) => m.homeRef === ref || m.awayRef === ref || m.me).at(-1);
  const me = last?.me || {};
  if (changes.injury) return { kind: 'injury', who: PARENTS, about: `he has just been injured (CHANGES.injury: out for about ${changes.injury.days} days); worried, asks how he feels, offers to come; no diagnosis, no cause` };
  if (changes.transfer?.to) return { kind: 'transfer', who: PARENTS, about: `he has just signed for ${changes.transfer.to} (CHANGES.transfer): pride, a little worry about the move, the family's plans to come and watch him` };
  if (rumor) return { kind: 'rumour', who: [...SIBLINGS, 'friend', ...PARENTS], about: 'reacts to the transfer rumour about him in the press (FACTS.transfer_rumour): asks if it is true, what he wants, and what the family thinks; never states the rumour as a fact' };
  if ((me.goals || 0) + (me.assists || 0) > 0 || (me.rating || 0) >= 7.5) return { kind: 'big_match', who: [...PARENTS, ...SIBLINGS, 'friend'], about: `his match ${last.home} – ${last.away} (CHANGES.newResults, exact numbers only): how the family watched it, pride, a detail of his game they loved` };
  if (!lifestyleOn) return { kind: 'money', who: [...SIBLINGS, 'friend'], about: 'asks him, a little embarrassed, for a helping hand with money for a personal project or a hard month (no amount unless he asks); he may say yes or no in his reply' };
  return { kind: 'family_meal', who: [...PARENTS, ...SIBLINGS], about: 'invites him to a family meal or a family gathering on a free day (no date the fixtures in FACTS make impossible): news from home, the family misses him' };
}

// Le mail à écrire dans cette édition, ou null. rumor : la rumeur mercato sur lui de cette synchro (src/world/rumors.js).
function familyMailDue(state, snapshot, changes, { rumor = null, language = 'fr', lifestyleOn = true } = {}) {
  if (changes.firstSync || !snapshot.gameDate) return null;
  const last = state.familyMail?.at(-1)?.on || null;
  const wait = changes.injury ? INJURY_DAYS : EVERY_DAYS;
  if (last && daysBetween(last, snapshot.gameDate) < wait) return null;
  const relatives = relativesFor(state, snapshot, language);
  if (!relatives.length) return null;
  const reason = reasonOf({ changes, rumor, snapshot, lifestyleOn });
  // Le plus proche des rôles voulus ; à égalité, chacun son tour (celui qui a écrit le moins récemment).
  const sent = new Map((state.familyMail || []).map((m) => [m.relative, m.on]));
  const pool = relatives.filter((r) => reason.who.includes(r.role));
  const cands = (pool.length ? pool : relatives).map((r) => ({ r, rank: reason.who.indexOf(r.role), last: sent.get(r.id) || '' }));
  cands.sort((a, b) => a.last.localeCompare(b.last) || (a.rank < 0) - (b.rank < 0) || a.rank - b.rank || hash(`${snapshot.gameDate}|${a.r.id}`) % 7 - hash(`${snapshot.gameDate}|${b.r.id}`) % 7);
  const r = cands[0].r;
  const closeness = Number.isFinite(r.relation) ? Math.round(r.relation) : null;
  return {
    relative: r.id, name: r.name, role: r.role,
    who: `${ROLE_EN[r.role] || `his ${r.role}`}${r.older === true ? ' (older)' : r.older === false ? ' (younger)' : ''}`,
    ...(closeness !== null ? { closeness_out_of_100: closeness } : {}),
    reason: reason.kind,
    about: reason.about,
  };
}

// Toutes les lettres comptent (un nom en cyrillique ne devient pas vide), sans accents ni espaces.
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\p{L}]/gu, '');

// Après l'édition : le mail du proche, retrouvé parmi ceux de l'IA (même nom, sinon même prénom). Rend { source : le mail
// de l'IA, mail : celui à garder, avec le proche }, ou null si l'IA ne l'a pas écrit.
function takeFamilyMail(state, brief, emails, gameDate) {
  if (!brief) return null;
  const family = (emails || []).filter((e) => e.role === 'family' || e.role === 'friend');
  const full = norm(brief.name), first = norm(String(brief.name).split(' ')[0]);
  if (!full) return null;
  const e = family.find((x) => norm(x.from) === full) || (first ? family.find((x) => norm(x.from).includes(first)) : null);
  if (!e) return null;
  state.familyMail = [...(state.familyMail || []), { on: gameDate, relative: brief.relative, reason: brief.reason }].slice(-KEEP);
  return { source: e, mail: { ...e, from: brief.name, role: brief.role === 'friend' ? 'friend' : 'family', relative: brief.relative } };
}

module.exports = { familyMailDue, takeFamilyMail, relativesFor };
