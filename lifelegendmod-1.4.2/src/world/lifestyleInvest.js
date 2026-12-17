'use strict';
// LifeStyle, Fortune (ses choix du 2026-12-15) : ses placements et la courbe de sa fortune. L'argent de LifeStyle
// seulement, jamais celui du jeu. Tout est fixé par le code, avec des tirages reproductibles, sans IA.
// - Livret : sûr, 2 % par an, les intérêts s'ajoutent chaque jour de jeu ; il retire quand il veut, tout ou une partie.
// - Immobilier locatif : un appartement à louer (dès 40 000 €), 4 % par an de loyers versés à chaque synchro ; sa valeur
//   bouge un peu chaque mois de jeu (en moyenne +2 % par an) ; 6 % de frais à la revente.
// - Fonds en bourse : chaque mois de jeu, un rendement tiré au sort (en moyenne 6 % par an, ±15 % sur l'année).
// - Affaire d'un proche : son ami, son frère ou sa sœur ouvre un commerce avec son argent ; au bout de 6 à 14 mois, elle
//   double, rapporte un peu, rend la mise ou perd tout. Sa relation avec ce proche suit. Le résultat arrive dans
//   Décisions comme une suite (texte de l'IA), l'argent tout de suite.
// La courbe : un point par synchro (l'argent de côté, les placements, ce qu'il possède au prix de revente), reconstituée
// depuis le registre la première fois.

const crypto = require('crypto');
const { book, needLife, applyLifeEffects, daysBetween, ROLE_EN } = require('./lifestyle');
const { itemById } = require('./lifestyleCatalog');

const KINDS = {
  savings: { min: 500, rate: 0.02 },
  property: { min: 40000, rent: 0.04, mu: 0.02, vol: 0.06, fee: 0.06 },
  fund: { min: 1000, mu: 0.06, vol: 0.15 },
  business: { min: 5000 },
};
const PROJECTS = ['restaurant', 'clothing', 'barber', 'padel', 'cafe', 'foodtruck'];
const PROJECT_EN = { restaurant: 'a restaurant', clothing: 'a clothing brand', barber: 'a barber shop', padel: 'a padel club', cafe: 'a coffee shop', foodtruck: 'a food truck' };
const BUSINESS_ROLES = ['friend', 'brother', 'sister'];
// Ce que devient l'affaire : [issue, chance, multiplicateur de la mise, relation, moral].
const OUTCOMES = [['double', 0.25, 2, 6, 4], ['good', 0.35, 1.3, 3, 2], ['even', 0.15, 1, 0, 0], ['lost', 0.25, 0, -5, -4]];
const BUSINESS_DAYS = [180, 420], EARLY_SHARE = 0.6, EARLY_REL = -6, START_REL = 5;
const KEEP_CLOSED = 30, MAX_POINTS = 360, KEEP_RECENT = 120, MAX_MONTHS = 24;

const round = (n, step = 1) => Math.round(n / step) * step;
const rnd = (key) => crypto.createHash('sha1').update(String(key)).digest().readUInt32BE(0) / 4294967296;
// Un tirage normal reproductible (Box-Muller).
function normal(key) {
  const u = Math.max(1e-9, rnd(`${key}|u`)), v = rnd(`${key}|v`);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
const newId = () => crypto.randomBytes(6).toString('hex');
const monthOf = (iso) => String(iso || '').slice(0, 7);
function nextMonth(m) {
  const [y, mo] = m.split('-').map(Number);
  return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`;
}
const addDays = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

function ensure(ls) {
  ls.placements ||= [];
  ls.placementsClosed ||= [];
  return ls;
}
const relativeOf = (ls, id) => (ls.relatives || []).find((r) => r.id === id) || null;

// ---------- Ses gestes ----------
// Il place de l'argent : le livret et le fonds se remplissent (un seul de chaque), chaque appartement est à part, une
// affaire par proche à la fois.
function invest(state, kind, amount, { relativeId = null } = {}) {
  const ls = ensure(needLife(state)), k = KINDS[kind];
  if (!k) throw new Error('Placement inconnu.');
  amount = round(Number(amount) || 0, 100);
  if (amount < k.min) throw new Error(`Il faut au moins ${k.min.toLocaleString('fr-FR')} € pour ce placement.`);
  if (amount > ls.cash) throw new Error('Tu n’as pas assez d’argent de côté.');
  const on = state.snapshot?.gameDate || ls.paidUpTo;
  let p = (kind === 'savings' || kind === 'fund') ? ls.placements.find((x) => x.kind === kind) : null;
  if (kind === 'business') {
    const r = relativeOf(ls, relativeId);
    if (!r || !BUSINESS_ROLES.includes(r.role)) throw new Error('Choisis ton ami, ton frère ou ta sœur.');
    if (ls.placements.some((x) => x.kind === 'business' && x.rel === r.id)) throw new Error(`Tu as déjà une affaire en cours avec ${r.name}.`);
    const n = ls.placementsClosed.filter((x) => x.kind === 'business' && x.rel === r.id).length;
    const key = `${state.careerId}|${r.id}|${n}`;
    const span = BUSINESS_DAYS[1] - BUSINESS_DAYS[0];
    p = { id: newId(), kind, on, principal: 0, value: 0, rel: r.id, project: PROJECTS[Math.floor(rnd(`${key}|projet`) * PROJECTS.length)], due: addDays(on, BUSINESS_DAYS[0] + Math.floor(rnd(`${key}|jours`) * span)) };
    applyLifeEffects(state, { rel: [[r.id, START_REL]] }, { on });
  }
  if (!p) { p = { id: newId(), kind, on, principal: 0, value: 0, last: on, month: monthOf(on) }; }
  if (!ls.placements.includes(p)) ls.placements.push(p);
  p.principal = round(p.principal + amount);
  p.value = round(p.value + amount);
  book(ls, { on, kind: 'placement', amount: -amount, placement: kind, id: p.id });
  recordWorth(ls, on);
  return ls;
}

// Il récupère son argent : tout, ou une partie pour le livret et le fonds. L'appartement se revend avec 6 % de frais ;
// une affaire quittée avant son terme rend 60 % de la mise et froisse le proche.
function withdraw(state, id, amount = null) {
  const ls = ensure(needLife(state));
  const p = ls.placements.find((x) => x.id === id);
  if (!p) throw new Error('Ce placement n’existe plus.');
  const on = state.snapshot?.gameDate || ls.paidUpTo, k = KINDS[p.kind];
  const partial = (p.kind === 'savings' || p.kind === 'fund') && Number(amount) > 0 && round(Number(amount), 100) < p.value;
  if (partial) {
    const out = round(Number(amount), 100), share = out / p.value, principal = round(p.principal * share);
    p.value = round(p.value - out);
    p.principal = round(p.principal - principal);
    book(ls, { on, kind: 'placement_out', amount: out, placement: p.kind, id: p.id, gain: out - principal });
    recordWorth(ls, on);
    return ls;
  }
  let out = round(p.value), result = 'withdrawn';
  if (p.kind === 'property') out = round(p.value * (1 - k.fee), 100);
  if (p.kind === 'business') {
    out = round(p.principal * EARLY_SHARE, 100);
    result = 'early';
    applyLifeEffects(state, { rel: [[p.rel, EARLY_REL]] }, { on });
  }
  close(ls, p, { on, out, result });
  book(ls, { on, kind: 'placement_out', amount: out, placement: p.kind, id: p.id, gain: out - p.principal });
  recordWorth(ls, on);
  return ls;
}

function close(ls, p, { on, out, result }) {
  ls.placements = ls.placements.filter((x) => x !== p);
  ls.placementsClosed = [...ls.placementsClosed, { id: p.id, kind: p.kind, on: p.on, closed: on, principal: p.principal, out, result, ...(p.rel ? { rel: p.rel, project: p.project } : {}) }].slice(-KEEP_CLOSED);
}

// ---------- À chaque synchro (lifestyleTick) ----------
// n jours de jeu payés depuis `start` : intérêts du livret, loyers et valeur des appartements, mois du fonds, affaires
// arrivées à leur terme. Rend { income, results } : les loyers versés et les affaires terminées.
function investTick(state, ls, { start, today, n }) {
  ensure(ls);
  let income = 0;
  const results = [];
  for (const p of [...ls.placements]) {
    const k = KINDS[p.kind];
    if (p.kind === 'savings' && n > 0) { p.value = round(p.value * (1 + k.rate) ** (n / 365)); p.last = today; }
    if (p.kind === 'property' && n > 0) {
      const d = Math.min(n, Math.max(0, daysBetween(p.last && p.last > start ? p.last : start, today)));
      const rent = round((p.value * k.rent * d) / 365);
      if (rent) { book(ls, { on: today, kind: 'placement_in', amount: rent, placement: 'property', id: p.id, days: d }); income += rent; }
      p.last = today;
    }
    if (p.kind === 'property' || p.kind === 'fund') stepMonths(state, p, today);
    if (p.kind === 'business' && p.due <= today) results.push(settleBusiness(state, ls, p, today));
  }
  recordWorth(ls, today);
  return { income, results };
}

// Chaque mois de jeu passé : la valeur bouge (moyenne mu par an, écart vol sur l'année), au plus ±35 % en un mois.
function stepMonths(state, p, today) {
  const k = KINDS[p.kind], now = monthOf(today);
  let m = p.month || monthOf(p.on), steps = 0;
  while (m < now && steps < MAX_MONTHS) {
    m = nextMonth(m);
    const r = Math.max(-0.35, Math.min(0.35, k.mu / 12 + (k.vol / Math.sqrt(12)) * normal(`${state.careerId}|${p.id}|${m}`)));
    p.value = round(p.value * (1 + r));
    steps++;
  }
  p.month = now;
}

function settleBusiness(state, ls, p, today) {
  const roll = rnd(`${state.careerId}|${p.id}|issue`);
  let acc = 0, o = OUTCOMES.at(-1);
  for (const x of OUTCOMES) { acc += x[1]; if (roll < acc) { o = x; break; } }
  const [result, , mult, rel, moral] = o;
  const out = round(p.principal * mult, 100);
  if (out) book(ls, { on: today, kind: 'placement_back', amount: out, placement: 'business', id: p.id, gain: out - p.principal });
  else book(ls, { on: today, kind: 'placement_back', amount: 0, placement: 'business', id: p.id, gain: -p.principal });
  applyLifeEffects(state, { rel: [[p.rel, rel]], moral }, { on: today });
  close(ls, p, { on: today, out, result });
  // La nouvelle arrive dans Décisions comme une suite (src/world/lifestyleEvents.js, venture_result).
  const r = relativeOf(ls, p.rel);
  ls.followUps = [...(ls.followUps || []), { type: 'venture_result', due: today, data: { result, amount: p.principal, out, name: r?.name || null, role: r?.role || null, project: p.project } }];
  return { id: p.id, result, out, principal: p.principal, rel: p.rel };
}

// Le texte de l'affaire pour l'IA (suite venture_result).
function ventureBrief(x) {
  const who = x.name ? `${x.name} (${ROLE_EN[x.role] || 'a relative'})` : 'a relative';
  const what = PROJECT_EN[x.project] || 'a small business';
  const money = (n) => `${Math.round(n).toLocaleString('en-US')} euros`;
  const end = {
    double: `it is a big success: his share is now worth ${money(x.out)}, twice what he put in (${money(x.amount)})`,
    good: `it is doing well: he gets back ${money(x.out)} for the ${money(x.amount)} he put in`,
    even: `it barely breaks even: he gets back exactly the ${money(x.amount)} he put in`,
    lost: `it has closed down: the ${money(x.amount)} he put in are lost`,
  }[x.result] || 'it is over';
  return `${who} opened ${what} with his money some months ago; ${end}.`;
}

// ---------- La courbe ----------
// Ce qu'il possède au prix de revente.
function assetsOf(ls, at = null) {
  return (ls.owned || []).filter((o) => !at || !o.on || o.on <= at).reduce((n, o) => n + round((o.price || 0) * (itemById(o.item)?.resale || 0), 100), 0);
}
const placedOf = (ls) => (ls.placements || []).reduce((n, p) => n + (p.value || 0), 0);
// Sa fortune aujourd'hui : l'argent de côté, les placements, ce qu'il possède au prix de revente.
const worthNow = (ls) => round((ls.cash || 0) + placedOf(ls) + assetsOf(ls));

// Un point par jour de jeu (le dernier de la journée l'emporte) ; au-delà de 360, les plus anciens sont espacés.
function recordWorth(ls, on) {
  if (!ls.worth) ls.worth = backfillWorth(ls);
  const point = { on, cash: round(ls.cash), placed: round(placedOf(ls)), assets: assetsOf(ls) };
  if (ls.worth.at(-1)?.on === on) ls.worth[ls.worth.length - 1] = point;
  else if (!ls.worth.length || ls.worth.at(-1).on < on) ls.worth.push(point);
  else return; // une sauvegarde plus ancienne : la courbe attend que la date repasse
  if (ls.worth.length > MAX_POINTS) {
    const old = ls.worth.slice(0, -KEEP_RECENT), recent = ls.worth.slice(-KEEP_RECENT);
    ls.worth = [...old.filter((_, i) => i % 2 === 0), ...recent];
  }
}

// Avant cette fonction, la courbe se reconstitue depuis le registre : l'argent de côté à la fin de chaque jour, en
// repartant d'aujourd'hui ; ce qu'il possède encore, depuis le jour de l'achat.
function backfillWorth(ls) {
  const days = [];
  for (const e of ls.ledger || []) { const g = days.at(-1); if (g && g.on === e.on) g.sum += e.amount || 0; else days.push({ on: e.on, sum: e.amount || 0 }); }
  let cash = ls.cash;
  const out = [];
  for (let i = days.length - 1; i >= 0; i--) { out.push({ on: days[i].on, cash: round(cash), placed: 0, assets: assetsOf(ls, days[i].on) }); cash -= days[i].sum; }
  return out.reverse();
}

// ---------- Ce que l'interface affiche ----------
function investView(state) {
  const ls = state?.lifestyle;
  if (!ls) return null;
  ensure(ls);
  const rel = (id) => { const r = relativeOf(ls, id); return r ? { id: r.id, name: r.name, role: r.role, gender: r.gender } : null; };
  const placements = ls.placements.map((p) => ({
    id: p.id, kind: p.kind, on: p.on, principal: p.principal, value: p.value, gain: p.value - p.principal,
    ...(p.kind === 'property' ? { rentYear: round(p.value * KINDS.property.rent), saleValue: round(p.value * (1 - KINDS.property.fee), 100) } : {}),
    ...(p.kind === 'business' ? { relative: rel(p.rel), project: p.project, due: p.due, earlyValue: round(p.principal * EARLY_SHARE, 100) } : {}),
  }));
  const closed = ls.placementsClosed.slice(-10).reverse().map((p) => ({ ...p, gain: p.out - p.principal, ...(p.rel ? { relative: rel(p.rel) } : {}) }));
  const busy = new Set(ls.placements.filter((p) => p.kind === 'business').map((p) => p.rel));
  const partners = (ls.relatives || []).filter((r) => BUSINESS_ROLES.includes(r.role) && Number.isFinite(r.relation)).map((r) => ({ ...rel(r.id), busy: busy.has(r.id) }));
  const kinds = Object.entries(KINDS).map(([id, k]) => ({ id, min: k.min, blocked: ls.cash < k.min ? 'cash' : id === 'business' && !partners.some((p) => !p.busy) ? 'nobody' : null }));
  if (!ls.worth) ls.worth = backfillWorth(ls);
  const now = { on: state.snapshot?.gameDate || ls.paidUpTo, cash: round(ls.cash), placed: round(placedOf(ls)), assets: assetsOf(ls) };
  const worth = ls.worth.at(-1)?.on === now.on ? [...ls.worth.slice(0, -1), now] : [...ls.worth, now];
  return { placements, closed, partners, kinds, worth: worth.map((w) => ({ ...w, total: w.cash + w.placed + w.assets })), placed: now.placed, assets: now.assets };
}

module.exports = { worthNow, invest, withdraw, investTick, investView, recordWorth, backfillWorth, ventureBrief, KINDS, OUTCOMES, PROJECT_EN, BUSINESS_ROLES };
