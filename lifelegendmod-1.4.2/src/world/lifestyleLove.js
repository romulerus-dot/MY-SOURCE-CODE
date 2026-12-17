'use strict';
// LifeStyle, l'histoire d'amour (ses choix du 2026-12-15). Une rencontre où deux personnes inventées (une femme et un
// homme, jamais une vraie célébrité) lui plaisent : il choisit, ou laisse passer. Puis, étape par étape : premier
// rendez-vous, couple officiel (rendu public ou gardé discret), emménager ensemble, fiançailles, mariage. Une crise
// arrive si la relation se dégrade ; elle peut finir en rupture. Son ou sa partenaire est un proche comme les autres
// (Proches, Mails) ; la presse et Kop n'en parlent que si c'est public, sans aucun détail intime.
// Le code choisit le moment et les effets (src/world/lifestyleEvents.js, types love_*), l'IA écrit seulement le texte.
// Un ou une partenaire ajouté à la main dans Proches commence l'histoire à « en couple ».

const { NAMES, namesLang, daysBetween, hash } = require('./lifestyle');
const { langOf, LAST_NAMES } = require('./tribunePlan');

const STAGES = ['single', 'met', 'dating', 'couple', 'living', 'engaged', 'married'];
const STAGE_EN = { met: 'they have just met', dating: 'they are dating', couple: 'in a relationship', living: 'they live together', engaged: 'engaged', married: 'married' };
// L'étape suivante : la décision, les jours depuis l'étape d'avant, la relation qu'il faut avec son ou sa partenaire.
const NEXT = {
  met: { type: 'love_first_date', days: 7, relation: 0 },
  dating: { type: 'love_official', days: 30, relation: 55 },
  couple: { type: 'partner_move_in', days: 90, relation: 60 },
  living: { type: 'love_proposal', days: 240, relation: 65 },
  engaged: { type: 'love_wedding', days: 120, relation: 0, calm: true },
};
// Vers quoi tend sa relation avec son ou sa partenaire, selon l'étape (src/world/lifestyle.js, chaque semaine).
const PARTNER_BASE = { met: 55, dating: 60, couple: 62, living: 65, engaged: 68, married: 70 };
const LOVE_TYPES = ['love_meet', 'love_first_date', 'love_official', 'partner_move_in', 'love_proposal', 'love_wedding', 'love_crisis'];
const FIRST_MEET = [20, 80], MEET_AGAIN = [60, 120], AFTER_BREAKUP = [90, 150];
const CRISIS_BELOW = 35, CRISIS_GAP = 90, BREAKUP_BELOW = 15;
const JOBS = { physio: 'a physiotherapist', architect: 'an architect', teacher: 'a primary school teacher', designer: 'a graphic designer', nurse: 'a nurse', lawyer: 'a lawyer', chef: 'a chef', photographer: 'a photographer', student: 'a medical student', musician: 'a musician', engineer: 'an engineer', vet: 'a vet' };
const PLACES = ['at a friend\'s birthday party', 'at a charity gala', 'in a café near the training ground', 'at a padel court', 'at a concert', 'at an art exhibition', 'at his cousin\'s wedding', 'at a restaurant opening'];
const KEEP_HISTORY = 30;

const addDays = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const span = (key, [a, b]) => a + (hash(key) % (b - a + 1));
const partnerOf = (ls) => (ls.relatives || []).find((r) => r.role === 'partner') || null;
const isLoveType = (type) => LOVE_TYPES.includes(type);

// Son histoire, créée au premier passage : en couple s'il a déjà un ou une partenaire, sinon célibataire.
function ensureLove(state, on) {
  const ls = state.lifestyle;
  if (ls.love) return ls.love;
  const p = partnerOf(ls);
  // Ils vivaient déjà ensemble (la décision d'avant l'histoire d'amour) : l'histoire part de là.
  const moved = p && (ls.events || []).some((e) => e.type === 'partner_move_in' && e.status === 'done' && e.choice === 'yes');
  ls.love = p ? { stage: moved ? 'living' : 'couple', since: on, public: false, history: [{ on, stage: moved ? 'living' : 'couple', name: p.name, manual: true }] }
    : { stage: 'single', since: on, public: false, history: [], next: addDays(on, span(`${state.careerId}|amour|${on}`, FIRST_MEET)) };
  return ls.love;
}
function remember(love, entry) { love.history = [...(love.history || []), entry].slice(-KEEP_HISTORY); }

// Deux personnes rencontrées le même soir : une femme et un homme, des prénoms du pays où il joue.
function candidates(state, snapshot, seed) {
  const l = langOf(snapshot.league?.name);
  const lang = NAMES[l] ? l : namesLang(snapshot, 'fr'), N = NAMES[lang], lasts = LAST_NAMES[lang] || LAST_NAMES.fr;
  const pick = (list, salt) => list[hash(`${seed}|${salt}`) % list.length];
  const jobs = Object.keys(JOBS);
  const age = (salt) => {
    const mine = Number.isFinite(snapshot.player?.age) ? snapshot.player.age : 22;
    return Math.max(19, mine - 2 + (hash(`${seed}|${salt}`) % 6));
  };
  const a = { gender: 'f', name: `${pick(N.yf, 'f')} ${pick(lasts, 'nf')}`, job: pick(jobs, 'jf'), age: age('af') };
  let b = { gender: 'm', name: `${pick(N.ym, 'm')} ${pick(lasts, 'nm')}`, job: pick(jobs, 'jm'), age: age('am') };
  if (b.job === a.job) b = { ...b, job: jobs[(jobs.indexOf(a.job) + 5) % jobs.length] };
  return { a, b, place: pick(PLACES, 'lieu') };
}

// À chaque synchro (eventsTick) : l'étape suivante de son histoire, quand c'est le moment, attend dans ls.moments comme
// un moment de carrière. Une relation au plus bas amène une crise ; tout en bas, son ou sa partenaire le quitte.
// Rend les moments ajoutés et { breakup } si la rupture vient de se faire.
function loveTick(state, snapshot, { applyLifeEffects }) {
  const ls = state.lifestyle, today = snapshot.gameDate;
  const love = ensureLove(state, today);
  const added = [];
  const p = partnerOf(ls);
  // Un ou une partenaire ajouté ou retiré à la main dans Proches (setPartner) : l'histoire suit.
  if (p && love.stage === 'single') { Object.assign(love, { stage: 'couple', since: today, public: false }); remember(love, { on: today, stage: 'couple', name: p.name, manual: true }); }
  if (!p && love.stage !== 'single') endLove(state, today, { manual: true });
  const pending = (ls.moments || []).some((m) => isLoveType(m.type)) || (ls.events || []).some((e) => isLoveType(e.type) && (e.status === 'queued' || e.status === 'open'));
  if (pending) return { added };
  const add = (type, data = {}) => { const m = { type, on: today, due: today, data }; (ls.moments ||= []).push(m); added.push(m); };
  if (love.stage === 'single') {
    if (!love.next || today >= love.next) add('love_meet', candidates(state, snapshot, `${state.careerId}|${today}|rencontre`));
    return { added };
  }
  if (p && p.relation < BREAKUP_BELOW && love.stage !== 'met') {
    const name = p.name;
    applyLifeEffects(state, { partnerLeaves: true, moral: -6 }, { on: today });
    ls.followUps = [...(ls.followUps || []), { type: 'love_breakup', due: today, data: { name } }];
    return { added, breakup: name };
  }
  const lastCrisis = (ls.events || []).filter((e) => e.type === 'love_crisis').map((e) => e.on).sort().at(-1);
  if (p && p.relation < CRISIS_BELOW && love.stage !== 'met' && (!lastCrisis || daysBetween(lastCrisis, today) >= CRISIS_GAP)) { add('love_crisis', { name: p.name, stage: love.stage }); return { added }; }
  const next = NEXT[love.stage];
  if (!next || !p || daysBetween(love.since, today) < next.days || p.relation < next.relation) return { added };
  if (next.calm) { const { nextMatchIn } = require('./lifestyle'); const n = nextMatchIn(snapshot); if (n !== null && n < 7) return { added }; }
  add(next.type, { name: p.name });
  return { added };
}

// Les effets d'une décision de son histoire (fx.love, appliqué par applyLifeEffects).
// { partner } : il fait connaissance avec cette personne ; { stage, public } : l'étape franchie ; { pass } : il laisse
// passer la rencontre ; { wait } : l'étape attend ; { end } : l'histoire s'arrête là.
function applyLove(state, lv, on) {
  const ls = state.lifestyle, love = ensureLove(state, on);
  if (lv.partner) {
    ls.relatives = (ls.relatives || []).filter((r) => r.role !== 'partner');
    const x = lv.partner;
    ls.relatives.push({ id: 'partner', role: 'partner', gender: x.gender === 'm' ? 'm' : 'f', name: x.name, relation: 55, ...(x.job ? { job: x.job } : {}), ...(x.age ? { age: x.age } : {}) });
  }
  if (lv.end) return endLove(state, on, {});
  if (lv.pass) { love.next = addDays(on, span(`${state.careerId}|amour|${on}`, MEET_AGAIN)); return null; }
  if (lv.wait) { love.since = on; return null; }
  if (lv.stage && STAGES.includes(lv.stage)) {
    love.stage = lv.stage;
    love.since = on;
    if (typeof lv.public === 'boolean') love.public = lv.public;
    if (lv.stage === 'engaged' || lv.stage === 'married') love.public = true;
    remember(love, { on, stage: lv.stage, name: partnerOf(ls)?.name || null, ...(typeof lv.public === 'boolean' ? { public: lv.public } : {}) });
    return { stage: lv.stage };
  }
  return null;
}

// La fin de son histoire : une rupture (décision, relation au plus bas) ou un retrait à la main dans Proches.
function endLove(state, on, { manual = false } = {}) {
  const ls = state.lifestyle, love = ensureLove(state, on);
  const p = partnerOf(ls), name = p?.name || love.history?.at(-1)?.name || null;
  if (p) ls.relatives = ls.relatives.filter((r) => r.role !== 'partner');
  if (love.stage === 'single') return null;
  Object.assign(love, { stage: 'single', since: on, public: false, next: addDays(on, span(`${state.careerId}|apres|${on}`, AFTER_BREAKUP)) });
  remember(love, { on, stage: 'single', name, ...(manual ? { manual: true } : { breakup: true }) });
  return { stage: 'single', breakup: !manual };
}

// Un ou une partenaire ajouté à la main dans Proches alors qu'il était seul : « en couple ».
function partnerAdded(state, on) {
  const love = ensureLove(state, on), p = partnerOf(state.lifestyle);
  if (love.stage !== 'single' || !p) return;
  Object.assign(love, { stage: 'couple', since: on, public: false });
  remember(love, { on, stage: 'couple', name: p.name, manual: true });
}

// Vers quoi tend la relation avec son ou sa partenaire.
const partnerBase = (ls) => PARTNER_BASE[ls?.love?.stage] ?? 60;

// Pour l'édition : ce que tout le monde sait de sa vie amoureuse, seulement si c'est public.
function loveFacts(state) {
  const ls = state?.lifestyle, love = ls?.love;
  if (!ls || ls.paused || !love?.public || love.stage === 'single') return undefined;
  const p = partnerOf(ls);
  if (!p) return undefined;
  return { partner: p.name, partner_is: p.gender === 'm' ? 'a man' : 'a woman', status: STAGE_EN[love.stage], since: love.since };
}

// Ce que l'interface affiche (Proches) : l'étape, depuis quand, les étapes franchies.
function loveView(state) {
  const ls = state?.lifestyle;
  if (!ls?.love) return null;
  const love = ls.love;
  return { stage: love.stage, since: love.since, public: Boolean(love.public), history: [...(love.history || [])].reverse(), stages: STAGES.slice(1) };
}

module.exports = { ensureLove, partnerAdded, loveTick, applyLove, endLove, partnerBase, loveFacts, loveView, candidates, isLoveType, STAGES, STAGE_EN, JOBS, LOVE_TYPES };
