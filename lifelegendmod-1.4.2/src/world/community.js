'use strict';
// La communauté des supporters sur Kop (sa demande du 2026-12-14 : « on enlève le blog des supporters et il devient une
// communauté sur KOP comme sur X »). Ses choix : la communauté garde le nom du blog et son rédacteur, qui en devient
// l'administrateur ; à chaque synchro, quelques supporters y postent (créneaux « community » du plan de Kop), et après un
// match ou une grosse nouvelle l'administrateur y publie un post long (l'ancien billet, gardé aussi dans l'édition pour la
// mémoire du monde) ; il peut y poster lui-même ; seule celle de son club est active, celles des anciens clubs restent
// lisibles. Les anciens billets deviennent des posts longs, à leur date.

const COMMUNITY_REV = 1;

// Pas de post long les jours sans match ni grosse nouvelle : avant-match, sélection, rôle, geste appris, rumeurs du mercato.
const QUIET = /^(MATCH DAY PREVIEW|INTERNATIONAL|CALL-UP|TEAM ROLE|NEW SKILL|MERCATO:)/;
function longPostDue({ kind, changes = {}, chant = false, clubStatus = false } = {}) {
  if (!QUIET.test(String(kind || ''))) return true;
  if (/^CALL-UP/.test(kind) && changes.callUp?.first) return true; // sa première sélection : une grosse nouvelle
  return Boolean(chant || clubStatus); // le chant et son nouveau statut au club sont présentés par l'administrateur
}

const slug = (name) => String(name || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]/g, '').slice(0, 15);

// L'administrateur : le rédacteur du blog, avec son compte Kop s'il en a un (même nom), sinon un pseudo tiré de son nom.
function adminAuthor(state, name) {
  const n = String(name || '').trim();
  if (!n) return null;
  const hit = Object.entries(state.accounts || {}).find(([, a]) => a?.name === n);
  return { handle: hit ? hit[0] : slug(n) || 'Admin', name: n, type: hit?.[1]?.type || 'journalist' };
}

// Le nom de la communauté d'une édition : celui du blog où elle a paru (les anciennes éditions sans journal noté : celui
// du premier club suivi, comme l'affichait le blog).
function communityOf(state, ei) {
  const eds = state.editions || [];
  return eds[ei]?.paper?.name || (state.pastPapers?.length && ei < eds.length - 1 ? state.pastPapers[0].name : null) || state.localPaper?.name || null;
}

// Les posts longs des billets d'une édition. Le titre est gardé à part, le texte entier dans le post.
function billetPosts(state, ei, { newId, likesFor, now = Date.now() }) {
  const e = (state.editions || [])[ei];
  const community = e && communityOf(state, ei);
  if (!community) return [];
  const writer = state.writers?.local_beat_writer || null;
  const out = [];
  (e.local || []).forEach((a, i) => {
    const text = String(a?.body || '').trim();
    const author = text && adminAuthor(state, a.author || writer);
    if (!author) return;
    const likes = likesFor(author);
    out.push({ id: newId(), author, text, ...(a.headline ? { headline: String(a.headline).trim() } : {}), billet: { edition: e.id, i }, community,
      gameDate: e.gameDate, createdAt: e.createdAt || now, replies: [], likes, reposts: Math.round(likes * 0.08) });
  });
  return out;
}

// Range des posts dans le fil à leur moment (le fil va du plus ancien au plus récent).
function insertByTime(feed, posts) {
  const out = [...feed];
  for (const p of posts) {
    const k = out.findIndex((x) => (x.createdAt || 0) > (p.createdAt || 0));
    if (k < 0) out.push(p); else out.splice(k, 0, p);
  }
  return out;
}

// Une seule fois par carrière : les billets déjà écrits deviennent des posts longs de la communauté.
function migrateCommunity(state, opts) {
  if (!state || !Array.isArray(state.feed) || state.communityRev === COMMUNITY_REV) return false;
  const have = new Set(state.feed.filter((p) => p.billet).map((p) => `${p.billet.edition}:${p.billet.i}`));
  const add = (state.editions || []).flatMap((e, ei) => billetPosts(state, ei, opts)).filter((p) => !have.has(`${p.billet.edition}:${p.billet.i}`));
  state.feed = insertByTime(state.feed, add);
  state.communityRev = COMMUNITY_REV;
  return true;
}

// Le fil garde ses 400 derniers posts ; les posts longs de la communauté restent tous (comme les billets du blog).
function capFeed(feed, max = 400) {
  let drop = feed.length - max;
  if (drop <= 0) return feed;
  return feed.filter((p) => (drop > 0 && !p.billet ? (drop--, false) : true));
}

module.exports = { COMMUNITY_REV, longPostDue, adminAuthor, communityOf, billetPosts, insertByTime, migrateCommunity, capFeed };
