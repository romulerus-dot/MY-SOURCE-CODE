'use strict';
// LifeStyle, le bilan de fin de saison (ses choix du 2026-12-15) : un onglet « Saisons », une carte par saison, et une
// notification quand le bilan est prêt. Sans IA : tout vient de ce que LifeStyle a compté pendant la saison (l'argent
// gagné et dépensé poste par poste, sa fortune au début et à la fin, ses achats, ses décisions marquantes, ses jauges et
// ses relations avec ses proches, son histoire d'amour).
// La saison court de la fin de la précédente (ou du début du bilan) à la fin du championnat de son club
// (changes.seasonComplete) ; si la synchro l'a manquée, le changement de saison du jeu la ferme. Le registre ne garde
// que 200 lignes : l'argent est donc compté au fil de l'eau (ls.season.by, dans book de src/world/lifestyle.js).

const { daysBetween, GAUGES, relativesOf } = require('./lifestyle');
const { worthNow } = require('./lifestyleInvest');

const KEEP = 20, MIN_DAYS = 14, MAX_TRACK = 60, NOTABLE = 6;
const round = (n) => Math.round(n);

function openSeason(ls, snapshot, { label = snapshot.season || null, after = null } = {}) {
  ls.season = {
    label, after, from: snapshot.gameDate, club: snapshot.club?.name || null,
    gauges: { ...ls.gauges }, low: { ...ls.gauges }, high: { ...ls.gauges }, track: [{ on: snapshot.gameDate, ...ls.gauges }],
    worth: worthNow(ls), rel: Object.fromEntries(relativesOf(ls).map((r) => [r.id, { name: r.name, role: r.role, gender: r.gender, relation: r.relation }])),
    by: {},
  };
  return ls.season;
}

// Ses jauges à chaque synchro : la plus basse, la plus haute, et une courbe (au plus 60 points, les plus anciens espacés).
function track(s, ls, today) {
  for (const g of GAUGES) { s.low[g] = Math.min(s.low[g], ls.gauges[g]); s.high[g] = Math.max(s.high[g], ls.gauges[g]); }
  const p = { on: today, ...ls.gauges };
  if (s.track.at(-1)?.on === today) s.track[s.track.length - 1] = p;
  else s.track.push(p);
  if (s.track.length > MAX_TRACK) s.track = [s.track[0], ...s.track.slice(1, -20).filter((_, i) => i % 2 === 1), ...s.track.slice(-20)];
}

function closeSeason(state, snapshot, today) {
  const ls = state.lifestyle, s = ls.season;
  const lines = Object.values(s.by).filter((b) => round(b.amount)).map((b) => ({ kind: b.kind, brand: b.brand, amount: round(b.amount) }));
  const income = lines.filter((l) => l.amount > 0).sort((a, b) => b.amount - a.amount);
  const spent = lines.filter((l) => l.amount < 0).sort((a, b) => a.amount - b.amount);
  const inside = (d) => d && d >= s.from && d <= today;
  const bought = (ls.bought || []).filter((b) => inside(b.on)).map((b) => ({ item: b.item, on: b.on, price: b.price, ...(b.to ? { to: b.to } : {}) }));
  const done = (ls.events || []).filter((e) => e.status === 'done' && inside(e.decidedOn || e.on));
  const notable = done.filter((e) => e.title && (e.kind === 'turning' || e.moment || e.pub || e.love)).slice(-NOTABLE).map((e) => {
    const ch = e.choices.find((c) => c.id === e.choice);
    return { id: e.id, type: e.type, title: e.title, choice: ch?.label || null, on: e.decidedOn || e.on, auto: Boolean(e.auto) };
  });
  const now = relativesOf(ls);
  const relations = [
    ...now.map((r) => ({ id: r.id, name: r.name, role: r.role, gender: r.gender, from: s.rel[r.id]?.relation ?? null, to: r.relation })),
    // Un proche parti pendant la saison (une rupture) : il reste dans le bilan, sans relation de fin.
    ...Object.entries(s.rel).filter(([id]) => !now.some((r) => r.id === id)).map(([id, r]) => ({ id, name: r.name, role: r.role, gender: r.gender, from: r.relation, to: null, left: true })),
  ];
  const recap = {
    id: `${s.label || snapshot.season || today}|${s.from}`, label: s.label || snapshot.season || null, from: s.from, to: today,
    clubs: [...new Set([s.club, snapshot.club?.name].filter(Boolean))],
    money: { income, spent, net: lines.reduce((n, l) => n + l.amount, 0) },
    worth: { from: s.worth, to: worthNow(ls) },
    bought, decisions: { total: done.length, answered: done.filter((e) => !e.auto).length, notable },
    gauges: { from: s.gauges, to: { ...ls.gauges }, low: s.low, high: s.high, track: s.track },
    relations, love: (ls.love?.history || []).filter((h) => inside(h.on)),
  };
  ls.seasons = [...(ls.seasons || []), recap].slice(-KEEP);
  return recap;
}

// À chaque synchro, après le train de vie et les décisions. Rend le bilan qui vient de se fermer, sinon null.
function seasonTick(state, snapshot, changes = null) {
  const ls = state.lifestyle, today = snapshot?.gameDate;
  if (!ls || ls.paused || !today) return null;
  if (!ls.season) { openSeason(ls, snapshot); return null; }
  const s = ls.season;
  if (today < s.from) return null; // une sauvegarde plus ancienne : on attend que la date repasse
  track(s, ls, today);
  const label = snapshot.season || null;
  const end = (next) => {
    // Quelques jours seulement (le bilan a commencé juste avant la fin) : rien à raconter, la saison suivante commence.
    const recap = daysBetween(s.from, today) >= MIN_DAYS ? closeSeason(state, snapshot, today) : null;
    openSeason(ls, snapshot, next);
    return recap;
  };
  if (changes?.seasonComplete) return end({ label: null, after: s.label || label });
  if (label && s.label === null) { if (label !== s.after) s.label = label; return null; }
  if (label && s.label && label !== s.label) return end({ label });
  return null;
}

// Ce que l'onglet affiche : les bilans, le plus récent d'abord, et la saison en cours (ce qui est déjà compté).
function seasonsView(state) {
  const ls = state?.lifestyle;
  if (!ls) return null;
  const s = ls.season;
  const current = s ? {
    label: s.label || null, from: s.from, to: state.snapshot?.gameDate || null,
    money: (() => { const l = Object.values(s.by).filter((b) => round(b.amount)); return { income: round(l.filter((b) => b.amount > 0).reduce((n, b) => n + b.amount, 0)), spent: round(-l.filter((b) => b.amount < 0).reduce((n, b) => n + b.amount, 0)) }; })(),
    worth: { from: s.worth, to: worthNow(ls) }, gauges: { from: s.gauges, to: { ...ls.gauges } },
  } : null;
  return { list: [...(ls.seasons || [])].reverse(), current };
}

module.exports = { seasonTick, seasonsView, openSeason, closeSeason };
