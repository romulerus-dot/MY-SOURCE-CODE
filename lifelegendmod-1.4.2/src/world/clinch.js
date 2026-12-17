'use strict';
// Ce qui est joué d'avance dans son championnat (demandé par un joueur le 2026-11-26) : le titre, la montée directe et
// la relégation directe, dès qu'ils sont mathématiquement acquis, sans attendre la dernière journée. Calculé sans IA
// sur le classement et les matchs qui restent à chaque équipe (le jeu les a déjà au calendrier : snapshot.table[].left).
// Prudence d'abord, pour ne jamais annoncer un titre qui n'est pas fait :
// - seulement un championnat aller-retour complet au calendrier (chaque équipe joue 2 × (n − 1) matchs) ;
// - pas les championnats décidés par des play-offs ou une seconde phase (NO_EARLY) ;
// - une égalité de points encore possible compte comme « pas fait » (les départages changent d'un pays à l'autre) ;
// - montée et relégation : les places directes seulement, pour les championnats dont on les connaît (ZONES).
// Chaque annonce ne sort qu'une fois par saison ; à la toute première synchro, ce qui est déjà acquis est noté sans bruit.

const { clinchTexts } = require('./clinchTexts');

const NO_EARLY = /Jupiler|Pro League|Belgi|Croky|Scottish|Scotland|Superliga|Austria|Österreich|MLS|Major League Soccer|Liga MX|Apertura|Clausura/i;
// Places directes [montée, relégation] d'après le nom du championnat dans le jeu (saison 2026-2027). L'ordre compte :
// les noms précis d'abord (« LaLiga 2 » avant « LaLiga », « 2. Bundesliga » avant « Bundesliga »).
const ZONES = [
  [/League Two/i, [3, 2]],
  [/League One/i, [2, 4]],
  [/Championship/i, [2, 3]],
  [/^(English )?Premier League/i, [0, 3]],
  [/^Ligue 2/i, [2, 2]],
  [/^Ligue 1/i, [0, 2]],
  [/^Serie B/i, [2, 3]],
  [/^Serie A/i, [0, 3]],
  [/LaLiga 2|Hypermotion|Segunda/i, [2, 4]],
  [/^LaLiga|Primera Divisi/i, [0, 3]],
  [/^2\. Bundesliga/i, [2, 2]],
  [/^Bundesliga/i, [0, 2]],
  [/Eredivisie/i, [0, 2]],
  [/Liga Portugal 2/i, [2, 2]],
  [/Liga Portugal|Liga NOS/i, [0, 2]],
];
const zonesOf = (league) => ZONES.find(([re]) => re.test(String(league || '')))?.[1] || [0, 0];

// Ce qui est acquis à l'instant, ou null si ce championnat ne s'y prête pas : { title, promoted, relegated } (lignes du
// classement). Un titre ne compte que si plus personne ne peut atteindre ses points ; une montée, si moins d'équipes que
// de places peuvent encore l'atteindre ; une relégation, si assez d'équipes ont déjà plus de points qu'il ne peut en faire.
function clinchedNow(snapshot) {
  const table = snapshot?.table || [], n = table.length, league = snapshot?.league?.name;
  if (n < 8 || NO_EARLY.test(String(league || ''))) return null;
  if (!table.every((r) => Number.isFinite(r.left) && Number.isFinite(r.pts) && r.p + r.left === 2 * (n - 1))) return null;
  if (!table.some((r) => r.left > 0)) return null; // saison finie : le bilan de fin de saison s'en charge
  const max = (r) => r.pts + 3 * r.left;
  const others = (r) => table.filter((x) => x.ref !== r.ref);
  const [up, down] = zonesOf(league);
  const lead = table[0];
  const title = others(lead).every((x) => max(x) < lead.pts) ? lead : null;
  const promoted = up ? table.filter((r) => others(r).filter((x) => max(x) >= r.pts).length < up) : [];
  const relegated = down ? table.filter((r) => others(r).filter((x) => x.pts > max(r)).length >= n - down) : [];
  return { title, promoted, relegated };
}

// À chaque synchro : les nouvelles de la saison, une seule fois chacune. Rend { news, posts } : news pour les rédactions
// (l'édition et La Transversale), posts écrits par LifeLegend (le compte de son club, celui du championnat).
function clinchTick(state, snapshot, { language = 'fr', clubAuthor, leagueAuthor = null, firstSync = false } = {}) {
  const out = { news: [], posts: [] };
  const now = clinchedNow(snapshot);
  const key = `${snapshot?.league?.id}|${snapshot?.season}`;
  if (!state.clinched || state.clinched.key !== key) state.clinched = { key, title: null, promoted: [], relegated: [], chapter: false };
  const c = state.clinched;
  if (!now) return out;
  const L = clinchTexts(language), league = snapshot.league.name, club = snapshot.club;
  const found = [];
  if (now.title && !c.title) { c.title = now.title.ref; found.push(['title', now.title]); }
  for (const r of now.promoted) if (!c.promoted.includes(r.ref)) { c.promoted.push(r.ref); found.push(['promotion', r]); }
  for (const r of now.relegated) if (!c.relegated.includes(r.ref)) { c.relegated.push(r.ref); found.push(['relegation', r]); }
  if (firstSync) return out;
  for (const [what, r] of found) {
    const mine = r.ref === club.ref;
    // Le titre emporte la montée : pas deux annonces pour son club le même jour.
    if (what === 'promotion' && mine && found.some(([w, x]) => w === 'title' && x.ref === r.ref)) continue;
    out.news.push({
      what, team: r.team, yours: mine || undefined, matches_left: r.left, points: r.pts, position: r.pos,
      note: what === 'title' ? `${r.team} can no longer be caught: the ${league} title is mathematically won with ${r.left} match(es) left. The season goes on, but it is done: this is the big news of the day.`
        : what === 'promotion' ? `${r.team} is mathematically sure to go up (direct promotion) with ${r.left} match(es) left. The season goes on, but it is done.`
        : `${r.team} is mathematically relegated with ${r.left} match(es) left.`,
    });
    const v = { club: r.team, league, n: r.left, season: snapshot.season || '' };
    if (mine && clubAuthor) out.posts.push({ key: `clinch|${what}|${key}`, author: clubAuthor(club), weight: what === 'relegation' ? 0.8 : 2.5, importance: what === 'relegation' ? 90 : 99, text: L[what](v) });
    if (what === 'title' && leagueAuthor) out.posts.push({ key: `clinch|league|${key}`, author: leagueAuthor, weight: 1.6, importance: mine ? 98 : 85, text: L.champion(v) });
  }
  return out;
}

module.exports = { clinchedNow, clinchTick, zonesOf, NO_EARLY };
