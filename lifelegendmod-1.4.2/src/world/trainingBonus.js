'use strict';
// Bonus d'entraînement (grand ajout n° 1, demandé le 2026-11-24, plan revu le 2026-12-08 d'après sa vidéo de référence) :
// chaque mois de jeu, le coach fait le point avec le staff sur ses objectifs, sa relation avec lui et son influence au
// club, et lui donne un bonus de −3 à +3 points d'entraînement par rapport à ce que le jeu lui donne. Le bonus est un
// niveau, pas un cumul : à chaque bilan, seul l'écart avec le niveau déjà écrit dans le jeu est à écrire
// (src/save/trainingWrite.js : les points restants, jamais le total), jeu fermé, sur un bouton de Mails. Un bilan pas
// encore écrit est remplacé par le suivant. Sans IA : le mail du coach est écrit par le code dans sa langue.

const { postTexts } = require('./postTexts');
const { progressOf } = require('./objectives');
const { relationOf } = require('./conduct');
const { bonusMoves } = require('../save/trainingWrite');
const { BARS } = require('../save/training');

const MAX = 3;
// Les seuils des jauges de LifeStyle (src/world/lifestyle.js) pour le bilan du mois.
const LIFE = { disciplineGood: 70, moralGood: 60, disciplineLow: 35, moralLow: 25 };
const KEEP = 12;
const monthOf = (iso) => String(iso || '').slice(0, 7);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function ensureTrainingBonus(state) {
  return (state.trainingBonus ||= { level: 0, applied: 0, lastReview: null, pending: null, history: [], reviews: [] });
}

// Ce qui compte ce mois-ci, chaque raison avec ses points (de −2 à +2).
function bonusFactors(state, snapshot, { influence = null } = {}) {
  const out = [];
  const date = snapshot.gameDate;
  // 1. Les objectifs du coach : ceux en cours (atteints jusqu'ici), sinon le dernier bilan de la saison.
  const o = state.objectives;
  const sets = [o?.season, o?.comeback].filter(Boolean);
  const items = sets.flatMap((set) => progressOf(set, snapshot));
  const met = items.filter((x) => x.met).length;
  const review = (o?.history || []).filter((h) => h.status === 'reviewed' && h.season === snapshot.season).at(-1);
  if (items.length && met === items.length) out.push({ key: 'objectives_all', points: 2 });
  else if (items.length && met) out.push({ key: 'objectives_some', points: 1, met, of: items.length });
  else if (!items.length && review?.verdict === 'all') out.push({ key: 'objectives_all', points: 2 });
  else if (!items.length && review?.verdict === 'most') out.push({ key: 'objectives_most', points: 1 });
  else if (!items.length && review?.verdict === 'none') out.push({ key: 'objectives_none', points: -1 });
  // 2. Sa relation avec le coach (src/world/conduct.js), et une mise à l'écart en cours.
  const rel = relationOf(state, date);
  const stage = state.conduct?.stage || 0;
  if (rel.coach === 'broken') out.push({ key: 'coach_broken', points: -2 });
  else if (rel.coach === 'tense') out.push({ key: 'coach_tense', points: -1 });
  else if (!stage) out.push({ key: 'coach_good', points: 1 });
  if (state.conduct?.pending) out.push({ key: 'left_out', points: -1 });
  // 3. Son influence au club (jauge de 0 à 100, src/world/influence.js).
  if (Number.isFinite(influence) && influence >= 70) out.push({ key: 'influence_high', points: 1, score: influence });
  else if (Number.isFinite(influence) && influence <= 30) out.push({ key: 'influence_low', points: -1, score: influence });
  // 4. Sa vie hors du terrain (LifeStyle, son choix du 2026-12-15) : sérieux et bon moral, un point de plus ; une
  // discipline ou un moral au plus bas, un point de moins. Rien quand LifeStyle est en pause.
  const g = state.lifestyle && !state.lifestyle.paused ? state.lifestyle.gauges : null;
  if (g && g.discipline < LIFE.disciplineLow) out.push({ key: 'life_discipline', points: -1 });
  else if (g && g.moral < LIFE.moralLow) out.push({ key: 'life_moral', points: -1 });
  else if (g && g.discipline >= LIFE.disciplineGood && g.moral >= LIFE.moralGood) out.push({ key: 'life_good', points: 1 });
  return out;
}

const levelOf = (factors) => clamp(factors.reduce((n, f) => n + f.points, 0), -MAX, MAX);

// Les 12 octets du bloc de l'écran Entraînement, d'après l'instantané (pour montrer ce qui sera écrit).
const valuesOf = (t) => (t ? [...BARS.map(([k]) => t.focus[k] ?? 0), t.skill?.points || 0, t.position?.points || 0, t.remaining, t.total] : null);

// L'entraînement de l'instantané après l'écriture, pour que l'app le montre sans attendre la synchro suivante.
function withValues(t, v) {
  if (!t || !v) return t;
  return { ...t, focus: Object.fromEntries(BARS.map(([k], i) => [k, v[i]])), skill: t.skill && { ...t.skill, points: v[8] }, position: t.position && { ...t.position, points: v[9] }, remaining: v[10], total: v[11] };
}

// À chaque synchro : au premier passage d'un nouveau mois de jeu, le bilan du mois. Rend { mail, review } : le mail du
// coach quand le bonus change, et le bilan (pour le journal).
function trainingBonusAtSync(state, snapshot, { language = 'fr', newId, influence = null }) {
  const out = { mail: null, review: null };
  const training = snapshot.player?.training;
  const coach = snapshot.club?.coach || snapshot.coaches?.mine || null;
  if (!training || !coach || !snapshot.gameDate) return out;
  const tb = ensureTrainingBonus(state);
  if (tb.lastReview && monthOf(tb.lastReview) === monthOf(snapshot.gameDate)) return out;
  const date = snapshot.gameDate;
  const factors = bonusFactors(state, snapshot, { influence });
  const level = levelOf(factors);
  tb.lastReview = date;
  tb.level = level;
  out.review = { date, level, applied: tb.applied, factors };
  tb.reviews = [...(tb.reviews || []), { date, level, factors }].slice(-KEEP);
  // Le bilan d'avant, pas encore écrit, ne compte plus : celui-ci le remplace (ou il n'y a plus rien à écrire).
  if (tb.pending && !tb.pending.applied) {
    tb.history = [...tb.history, { ...tb.pending, status: level === tb.applied ? 'cancelled' : 'replaced', closed: date }].slice(-KEEP);
    tb.pending = null;
  }
  if (level === tb.applied) return out;
  const delta = level - tb.applied;
  const preview = bonusMoves(valuesOf(training), delta);
  tb.pending = { id: newId(), decided: date, from: tb.applied, to: level, delta, factors, preview: preview.moves, applied: null };
  const L = postTexts(language).trainingBonus;
  const reasons = factors.map((f) => ({ text: typeof L.reason[f.key] === 'function' ? L.reason[f.key](f) : L.reason[f.key], points: f.points }));
  out.mail = {
    id: newId(), from: coach, role: 'coach', club: snapshot.club?.name || '', subject: delta > 0 ? L.subjectUp(delta) : L.subjectDown(-delta),
    unread: true, closed: false, trainingBonus: tb.pending.id,
    messages: [{ who: 'them', body: L.body({ reasons, from: tb.applied, to: level, delta }), gameDate: date }],
  };
  return out;
}

// Après l'écriture dans la sauvegarde : le niveau écrit, et ce qui a vraiment bougé.
function markApplied(state, { done, moves, backup, on }) {
  const tb = ensureTrainingBonus(state);
  const p = tb.pending;
  if (!p || p.applied) throw new Error('Aucun bonus d’entraînement à écrire.');
  tb.applied = p.from + done;
  p.applied = { on, done, moves, backup };
  tb.history = [...tb.history, { ...p, status: 'applied', closed: on }].slice(-KEEP);
  return p;
}

module.exports = { trainingBonusAtSync, bonusFactors, levelOf, valuesOf, withValues, markApplied, ensureTrainingBonus, MAX };
