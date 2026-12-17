'use strict';
// LifeStyle : sa vie hors du terrain (plan validé le 2026-11-25). Étape 1, sans IA :
// - l'argent : son salaire lu dans la sauvegarde et ses contrats d'équipementier (src/world/sponsors.js), versés jour de
//   jeu après jour de jeu, moins son train de vie (loyer, entretien de ce qu'il possède) ;
// - les achats (src/world/lifestyleCatalog.js) : gammes ouvertes selon son salaire, revente possible ;
// - trois jauges sur 100 : Moral, Discipline, Vestiaire. Chacune tend vers une cible tirée de la sauvegarde (forme, temps
//   de jeu, résultats, blessure, sanctions du club) et de sa vie (logement, proches, argent) ; ses achats et ses écarts
//   la font bouger tout de suite, puis le temps la ramène vers sa cible ;
// - ses proches : famille et ami d'enfance inventés une fois (il peut les renommer), son ou sa partenaire s'il l'ajoute.
// L'argent de LifeStyle n'existe que dans LifeLegend : rien n'est écrit dans la sauvegarde. Les jauges agissent un peu sur
// l'Influence (src/world/influence.js) et les dons sur l'image dans la presse (src/world/notoriety.js).
// Les événements (étape 2) s'ajouteront ici, au rythme choisi dans les réglages (lifestylePace).

const crypto = require('crypto');
const { licenceFamily, licenceCash, licenceDiscipline, licenceOrigins } = require('./licence');
const { CATALOG, TIERS, TIER_ORDER, itemById, isKept, itemName, itemEn } = require('./lifestyleCatalog');
const SHOP_IMAGES = require('../data/shopImages.json');
const { langOf, LAST_NAMES } = require('./tribunePlan');

const GAUGES = ['moral', 'discipline', 'vestiaire'];
const PACES = ['rare', 'normal', 'intense'];
// Part de l'écart avec la cible rattrapée en une semaine de jeu : le moral suit vite les résultats, la discipline se
// regagne lentement.
const WEEKLY = { moral: 0.25, discipline: 0.1, vestiaire: 0.15 };
const RELATION_WEEKLY = 0.05;
const RELATION_BASE = { mother: 65, father: 65, grandmother: 65, grandfather: 65, brother: 65, sister: 65, friend: 60, partner: 60 };
const FAMILY = ['mother', 'father', 'grandmother', 'grandfather', 'brother', 'sister'];
const MAX_DAYS = 400;         // au-delà (une sauvegarde reprise des mois plus tard), on ne paie pas plus d'un an
const TRIP_GAP = 10;          // jours sans match de son club pour partir en vacances
const IMAGE_DAYS = 60;        // un don s'efface de la presse en deux mois
const RENT_RATE = 0.06, RENT_MIN = 8000; // loyer de l'appartement loué, par an, tant qu'il n'a rien acheté
const LET_RATE = 0.04;        // ce que rapporte par an un logement qu'il met en location (part du prix d'achat)
const HEIR_SHARE = 0.25;      // La Relève, « son fils » : la part de la fortune de son père qu'il reçoit au départ
const KEEP_LEDGER = 200, KEEP_LOG = 80, KEEP_BOUGHT = 80, KEEP_SEEN = 60;
const ROLE_EN = { mother: 'his mother', father: 'his father', grandmother: 'his grandmother, who raised him', grandfather: 'his grandfather, who raised him', brother: 'his brother', sister: 'his sister', friend: 'his childhood friend', partner: 'his partner' };

// « his older brother » quand La Licence dit s'il est aîné ou cadet.
const roleEn = (r) => ((r.role === 'brother' || r.role === 'sister') && typeof r.older === 'boolean' ? `his ${r.older ? 'older' : 'younger'} ${r.role}` : ROLE_EN[r.role] || r.role);
const noon = (iso) => Date.parse(`${iso}T12:00:00Z`);
const daysBetween = (a, b) => Math.round((noon(b) - noon(a)) / 864e5);
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const round = (n, step = 1) => Math.round(n / step) * step;
const tenth = (n) => Math.round(n * 10) / 10;
function hash(str) { let h = 7; for (const c of String(str)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
const newId = () => crypto.randomBytes(6).toString('hex');

// ---------- Les proches ----------
// Prénoms par génération : ceux de ses parents, ceux de sa génération (frère, sœur, ami d'enfance, partenaire).
const NAMES = {
  fr: { pm: ['Patrick', 'Laurent', 'Philippe', 'Pascal', 'Thierry', 'Éric', 'Frédéric', 'Karim', 'Mamadou', 'Rachid', 'Didier', 'Joël'],
    pf: ['Sylvie', 'Nathalie', 'Isabelle', 'Valérie', 'Sandrine', 'Catherine', 'Christine', 'Fatima', 'Aminata', 'Véronique', 'Corinne', 'Nadia'],
    ym: ['Lucas', 'Hugo', 'Théo', 'Nathan', 'Enzo', 'Yanis', 'Maxime', 'Rayan', 'Kylian', 'Mehdi', 'Bastien', 'Ibrahim'],
    yf: ['Léa', 'Chloé', 'Inès', 'Manon', 'Camille', 'Jade', 'Sarah', 'Lina', 'Océane', 'Maëlle', 'Yasmine', 'Clara'] },
  en: { pm: ['Paul', 'Mark', 'Steve', 'Gary', 'Andrew', 'David', 'Neil', 'Tony', 'Kevin', 'Ian', 'Richard', 'Simon'],
    pf: ['Karen', 'Julie', 'Sarah', 'Lisa', 'Claire', 'Joanne', 'Michelle', 'Helen', 'Tracy', 'Nicola', 'Amanda', 'Louise'],
    ym: ['Jack', 'Harry', 'Charlie', 'George', 'Callum', 'Josh', 'Ryan', 'Lewis', 'Jordan', 'Kieran', 'Alfie', 'Reece'],
    yf: ['Emily', 'Sophie', 'Olivia', 'Amelia', 'Megan', 'Chloe', 'Ellie', 'Holly', 'Grace', 'Lucy', 'Hannah', 'Jess'] },
  es: { pm: ['José', 'Antonio', 'Manuel', 'Francisco', 'Javier', 'Miguel', 'Rafael', 'Fernando', 'Luis', 'Carlos', 'Juan', 'Ricardo'],
    pf: ['María', 'Carmen', 'Pilar', 'Isabel', 'Rosa', 'Ana', 'Mercedes', 'Teresa', 'Lourdes', 'Elena', 'Cristina', 'Raquel'],
    ym: ['Álvaro', 'Pablo', 'Sergio', 'Diego', 'Iker', 'Adrián', 'Hugo', 'Marcos', 'Rubén', 'Dani', 'Unai', 'Mario'],
    yf: ['Lucía', 'Paula', 'Marta', 'Alba', 'Nerea', 'Laura', 'Claudia', 'Irene', 'Sara', 'Andrea', 'Carla', 'Noelia'] },
  it: { pm: ['Giuseppe', 'Antonio', 'Massimo', 'Roberto', 'Stefano', 'Paolo', 'Claudio', 'Fabrizio', 'Salvatore', 'Maurizio', 'Gianni', 'Franco'],
    pf: ['Maria', 'Anna', 'Patrizia', 'Laura', 'Rosa', 'Daniela', 'Paola', 'Antonella', 'Silvia', 'Monica', 'Rita', 'Lucia'],
    ym: ['Luca', 'Marco', 'Matteo', 'Lorenzo', 'Davide', 'Andrea', 'Riccardo', 'Simone', 'Federico', 'Tommaso', 'Gabriele', 'Nicolò'],
    yf: ['Giulia', 'Chiara', 'Sara', 'Martina', 'Francesca', 'Alessia', 'Giorgia', 'Valentina', 'Elisa', 'Aurora', 'Beatrice', 'Elena'] },
  de: { pm: ['Thomas', 'Michael', 'Andreas', 'Stefan', 'Frank', 'Jürgen', 'Uwe', 'Ralf', 'Markus', 'Dirk', 'Peter', 'Klaus'],
    pf: ['Sabine', 'Petra', 'Andrea', 'Claudia', 'Susanne', 'Monika', 'Birgit', 'Karin', 'Heike', 'Martina', 'Anja', 'Silke'],
    ym: ['Lukas', 'Jonas', 'Felix', 'Leon', 'Niklas', 'Tim', 'Finn', 'Jan', 'Moritz', 'Paul', 'Max', 'Elias'],
    yf: ['Lena', 'Anna', 'Lea', 'Laura', 'Sophie', 'Hannah', 'Mia', 'Julia', 'Marie', 'Lisa', 'Emma', 'Johanna'] },
  pt: { pm: ['José', 'António', 'Manuel', 'Carlos', 'Paulo', 'Rui', 'Luís', 'Jorge', 'Fernando', 'Sérgio', 'Marcelo', 'Roberto'],
    pf: ['Maria', 'Ana', 'Fátima', 'Isabel', 'Paula', 'Cristina', 'Teresa', 'Sandra', 'Rosa', 'Lúcia', 'Cláudia', 'Helena'],
    ym: ['João', 'Tiago', 'Diogo', 'Pedro', 'Rodrigo', 'Gabriel', 'Lucas', 'Rafael', 'Bruno', 'Gonçalo', 'Matheus', 'Vinícius'],
    yf: ['Beatriz', 'Mariana', 'Inês', 'Sofia', 'Carolina', 'Leonor', 'Larissa', 'Juliana', 'Rita', 'Joana', 'Camila', 'Letícia'] },
  nl: { pm: ['Jan', 'Peter', 'Hans', 'Kees', 'Erik', 'Marco', 'Johan', 'Ronald', 'Frank', 'Henk', 'Martin', 'Gerard'],
    pf: ['Marja', 'Ingrid', 'Monique', 'Petra', 'Anja', 'Sandra', 'Linda', 'Esther', 'Marieke', 'Annemiek', 'Wilma', 'Karin'],
    ym: ['Daan', 'Sem', 'Bram', 'Thijs', 'Jesse', 'Lars', 'Ruben', 'Stijn', 'Luuk', 'Milan', 'Niels', 'Tim'],
    yf: ['Emma', 'Julia', 'Sanne', 'Lotte', 'Fleur', 'Anouk', 'Eva', 'Iris', 'Femke', 'Noor', 'Lieke', 'Sophie'] },
  tr: { pm: ['Mehmet', 'Mustafa', 'Ahmet', 'Ali', 'Hasan', 'Hüseyin', 'İbrahim', 'Osman', 'Murat', 'Yusuf', 'Kemal', 'Halil'],
    pf: ['Ayşe', 'Fatma', 'Emine', 'Hatice', 'Zeynep', 'Elif', 'Meryem', 'Şerife', 'Sultan', 'Hacer', 'Gülsüm', 'Nurcan'],
    ym: ['Emre', 'Burak', 'Can', 'Kerem', 'Arda', 'Barış', 'Umut', 'Kaan', 'Furkan', 'Enes', 'Onur', 'Cem'],
    yf: ['Selin', 'Elif', 'Zeynep', 'Merve', 'Büşra', 'Ece', 'Defne', 'İrem', 'Esra', 'Damla', 'Ceren', 'Gizem'] },
  ru: { pm: ['Sergei', 'Alexander', 'Andrei', 'Vladimir', 'Igor', 'Oleg', 'Yuri', 'Mikhail', 'Viktor', 'Nikolai', 'Dmitri', 'Pavel'],
    pf: ['Elena', 'Olga', 'Natalia', 'Irina', 'Svetlana', 'Tatiana', 'Marina', 'Galina', 'Lyudmila', 'Yelena', 'Larisa', 'Vera'],
    ym: ['Artyom', 'Nikita', 'Maxim', 'Ivan', 'Kirill', 'Egor', 'Daniil', 'Denis', 'Roman', 'Alexei', 'Ilya', 'Matvei'],
    yf: ['Anastasia', 'Daria', 'Polina', 'Anna', 'Sofia', 'Ksenia', 'Alina', 'Maria', 'Viktoria', 'Yulia', 'Ekaterina', 'Valeria'] },
};
// Sa sélection (nom anglais du jeu) → la langue des prénoms de sa famille.
const NATION_LANG = {
  France: 'fr', Belgium: 'fr', Switzerland: 'fr', Senegal: 'fr', 'Ivory Coast': 'fr', "Côte d'Ivoire": 'fr', Cameroon: 'fr', Mali: 'fr', Guinea: 'fr', Morocco: 'fr', Algeria: 'fr', Tunisia: 'fr', 'DR Congo': 'fr', Gabon: 'fr', 'Burkina Faso': 'fr', Haiti: 'fr',
  England: 'en', Scotland: 'en', Wales: 'en', 'Northern Ireland': 'en', 'Republic of Ireland': 'en', Ireland: 'en', 'United States': 'en', USA: 'en', Canada: 'en', Australia: 'en', Nigeria: 'en', Ghana: 'en', Jamaica: 'en', 'New Zealand': 'en', 'South Africa': 'en',
  Spain: 'es', Argentina: 'es', Mexico: 'es', Colombia: 'es', Uruguay: 'es', Chile: 'es', Peru: 'es', Ecuador: 'es', Paraguay: 'es', Venezuela: 'es', Bolivia: 'es', 'Costa Rica': 'es',
  Italy: 'it', Germany: 'de', Austria: 'de', Portugal: 'pt', Brazil: 'pt', Angola: 'pt', 'Cape Verde': 'pt', Netherlands: 'nl', Holland: 'nl', Turkey: 'tr', 'Türkiye': 'tr', Russia: 'ru',
};
const LEAGUE_LANG = { be: 'fr', el: 'en', da: 'en' };

function namesLang(snapshot, fallback) {
  const byNation = NATION_LANG[snapshot.player?.nationality];
  if (byNation) return byNation;
  const l = langOf(snapshot.league?.name);
  const lang = LEAGUE_LANG[l] || l;
  return NAMES[lang] ? lang : NAMES[fallback] ? fallback : 'fr';
}

// Sa famille porte son nom ; son ami d'enfance, un nom de son pays.
// Avec La Licence (src/world/licence.js), qui l'a élevé et ses frères et sœurs suivent ses réponses ; sans elle, ses deux
// parents, un frère ou une sœur, et un ami d'enfance.
function makeRelatives(state, snapshot, language = 'fr') {
  const lang = namesLang(snapshot, language), N = NAMES[lang];
  const surname = String(snapshot.player?.name || '').trim().split(/\s+/).at(-1) || '';
  const key = state.careerId || snapshot.player?.id || surname;
  const pick = (list, salt) => list[hash(`${key}|${salt}`) % list.length];
  const lasts = LAST_NAMES[lang] || LAST_NAMES.fr;
  const sister = hash(`${key}|fratrie`) % 2 === 1;
  const friendF = hash(`${key}|ami`) % 4 === 0;
  const person = (role, gender, first, last, relation) => ({ id: role, role, gender, name: `${first}${last ? ` ${last}` : ''}`, relation });
  const family = licenceFamily(state);
  // Les origines de ses parents (carte d'identité de La Licence) : des prénoms de leur pays ; ses grands-parents, ceux
  // du côté de son père (ils portent son nom).
  const origins = licenceOrigins(state) || {};
  const M = NAMES[origins.mother] || N, F = NAMES[origins.father] || N;
  const make = {
    mother: () => person('mother', 'f', pick(M.pf, 'mère'), surname, 78),
    father: () => person('father', 'm', pick(F.pm, 'père'), surname, 72),
    // Ses grands-parents l'ont élevé : les prénoms de la génération de ses parents, faute d'une liste plus ancienne.
    grandmother: () => person('grandmother', 'f', pick(F.pf, 'grand-mère'), surname, 82),
    grandfather: () => person('grandfather', 'm', pick(F.pm, 'grand-père'), surname, 76),
    brother: () => person('brother', 'm', pick(N.ym, 'frère'), surname, 70),
    sister: () => person('sister', 'f', pick(N.yf, 'sœur'), surname, 70),
  };
  // Un frère ou une sœur de La Licence : son prénom s'il l'a donné, aîné ou cadet, leur lien comme relation de départ.
  // Le premier de chaque rôle garde l'identifiant (et le prénom tiré) d'avant la liste.
  const sibling = (s) => {
    const f = s.role === 'sister', n = s.id === s.role ? '' : s.id.slice(s.role.length);
    const first = s.name || pick(f ? N.yf : N.ym, `${f ? 'sœur' : 'frère'}${n}`);
    return { ...person(s.role, f ? 'f' : 'm', first, surname, SIB_RELATION[s.bond] ?? 70), id: s.id, older: s.older };
  };
  let roles = family ? [...family.parents] : ['mother', 'father', sister ? 'sister' : 'brother'];
  // Le fils d'une ancienne carrière (La Relève) a toujours son père, la légende, même s'il ne l'a pas élevé.
  if (state.heir?.relation === 'son' && !roles.includes('father')) roles = [...roles.filter((r) => r !== 'grandfather'), 'father'];
  return [...roles.map((r) => make[r]()), ...(family ? family.siblings.map(sibling) : []),
    person('friend', friendF ? 'f' : 'm', pick(friendF ? N.yf : N.ym, 'ami-prénom'), pick(lasts, 'ami-nom'), 72)];
}
// Leur lien (La Licence) donne la relation de départ d'un frère ou d'une sœur.
const SIB_RELATION = { inseparable: 88, close: 70, distant: 50, tense: 32 };

// La Licence remplie quand LifeStyle tourne déjà : ses parents (ou grands-parents) et ses frères et sœurs suivent ses
// réponses. Ceux qui restent gardent leur nom et leur relation ; son ami d'enfance et son ou sa partenaire ne bougent pas.
// Un frère ou une sœur que La Licence nomme prend ce prénom ; aîné ou cadet suit aussi (sa relation, elle, reste).
function applyLicenceFamily(state, snapshot, language = 'fr') {
  const ls = state.lifestyle, family = licenceFamily(state);
  if (!ls?.relatives || !family) return false;
  const wanted = makeRelatives(state, snapshot, language).filter((r) => FAMILY.includes(r.role));
  const keep = new Map(wanted.map((r) => [r.id, r]));
  const sig = () => JSON.stringify(ls.relatives.map((r) => [r.id, r.name, r.older]));
  const before = sig();
  ls.relatives = ls.relatives.filter((r) => !FAMILY.includes(r.role) || keep.has(r.id));
  for (const s of family.siblings) {
    const r = ls.relatives.find((x) => x.id === s.id);
    if (!r) continue;
    if (s.name) r.name = keep.get(s.id).name;
    r.older = s.older;
  }
  for (const r of wanted) if (!ls.relatives.some((x) => x.id === r.id)) ls.relatives.splice(ls.relatives.findIndex((x) => !FAMILY.includes(x.role)) >>> 0, 0, r);
  return sig() !== before;
}

// ---------- Les jauges ----------
const resultOf = (f) => {
  if (!Array.isArray(f.score)) return 0;
  const mine = f.venue === 'domicile' ? 0 : 1, a = f.score[mine], b = f.score[1 - mine];
  return a > b ? 1 : a < b ? -1 : 0;
};
// Où il habite : le plus confortable de ses logements, hors ceux qu'il loue à d'autres ou prête à sa famille (un
// déménagement, src/world/lifestyleEvents.js). Sans logement à lui, il loue un appartement.
const homeAway = (o) => Boolean(o.let || o.lent);
const residence = (ls) => (ls?.owned || []).map((o) => ({ o, x: itemById(o.item) })).filter(({ o, x }) => x?.cat === 'home' && !homeAway(o))
  .sort((a, b) => b.x.comfort - a.x.comfort)[0]?.o || null;
const bestHome = (ls) => { const o = residence(ls); return o ? itemById(o.item) : null; };
// Ce que rapportent par an ses logements en location.
const letIncome = (o) => (o.let ? round((o.price || 0) * LET_RATE, 100) : 0);
const ownedComfort = (ls) => (ls?.owned || []).map((o) => itemById(o.item)).filter((x) => x && x.cat !== 'home' && x.comfort).reduce((n, x) => n + x.comfort, 0);
const relativesOf = (ls) => (ls?.relatives || []).filter((r) => Number.isFinite(r.relation));

// La cible de chaque jauge et ce qui la fait : { moral: { value, parts }, ... }. parts : points arrondis, par raison.
function lifeTargets(state, snapshot) {
  const ls = state.lifestyle || {}, s = snapshot, today = s.gameDate;
  const played = (s.fixtures || []).filter((f) => f.played && (!today || f.date <= today));
  const last5 = played.slice(-5);
  const rated = played.filter((f) => f.me && f.me.minutes >= 30 && Number.isFinite(f.me.rating)).slice(-5);
  const joined = s.player?.history?.joinedClub || '';
  const atClub = played.filter((f) => f.date >= joined).slice(-5);
  const share = atClub.length ? atClub.filter((f) => f.me?.starter).length / atClub.length : null;
  const results = last5.reduce((n, f) => n + resultOf(f), 0);
  const months = joined && today ? Math.max(0, daysBetween(joined, today) / 30.4) : 0;
  const rel = relativesOf(ls);
  const relAvg = rel.length ? rel.reduce((n, r) => n + r.relation, 0) / rel.length : 60;

  const moral = {
    form: rated.length ? clamp((rated.reduce((n, f) => n + f.me.rating, 0) / rated.length - 6.3) * 10, -12, 12) : 0,
    time: share === null ? 0 : (share - 0.5) * 16,
    results: results * 2,
    injury: (s.player?.profile?.unavailableDays || 0) > 0 ? -6 : 0,
    home: bestHome(ls)?.comfort || 0,
    charity: ownedComfort(ls),
    family: clamp((relAvg - 60) / 4, -6, 6),
    money: Number.isFinite(ls.cash) && ls.cash < 0 ? -8 : 0,
  };
  const vestiaire = {
    time: share === null ? 0 : (share - 0.5) * 20,
    seniority: clamp((months / 24) * 10, 0, 10),
    results: results * 1.5,
  };
  const stage = state.conduct?.stage || 0;
  const discipline = { conduct: -12 * stage, ...(licenceDiscipline(state) ? { youth: licenceDiscipline(state) } : {}) };
  const pack = (base, parts, lo, hi) => {
    const r = Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, Math.round(v)]));
    return { value: clamp(Math.round(base + Object.values(parts).reduce((n, v) => n + v, 0)), lo, hi), base, parts: r };
  };
  return { moral: pack(50, moral, 5, 95), discipline: pack(75, discipline, 15, 90), vestiaire: pack(45, vestiaire, 5, 95) };
}

function note(ls, on, gauge, delta, why, item = undefined) {
  if (!delta) return;
  ls.log = [...(ls.log || []), { on, gauge, delta: tenth(delta), why, ...(item ? { item } : {}) }].slice(-KEEP_LOG);
}
function bump(ls, gauge, delta, on, why, item) {
  const before = ls.gauges[gauge];
  ls.gauges[gauge] = tenth(clamp(before + delta, 0, 100));
  note(ls, on, gauge, ls.gauges[gauge] - before, why, item);
}

// ---------- L'argent ----------
const salaryOf = (snapshot) => (Number.isFinite(snapshot?.player?.salary) && snapshot.player.salary > 0 ? snapshot.player.salary : 0);
const rentOf = (salary) => round(Math.max(RENT_MIN, salary * RENT_RATE), 100);
// Ce que coûte sa vie par an : le loyer tant qu'il n'a pas acheté, l'entretien de ce qu'il possède.
function upkeepOf(ls, salary) {
  const lines = (ls.owned || []).map((o) => itemById(o.item)).filter((x) => x?.upkeep).map((x) => ({ item: x.id, amount: x.upkeep }));
  if (!bestHome(ls)) lines.unshift({ item: 'rent', amount: rentOf(salary) });
  return { lines, total: lines.reduce((n, l) => n + l.amount, 0) };
}
function tierOf(salary) {
  return [...TIER_ORDER].reverse().find((t) => salary >= TIERS[t]) || 'starter';
}
const tierOpen = (tier, salary) => TIER_ORDER.indexOf(tier) <= TIER_ORDER.indexOf(tierOf(salary));

// Ses contrats d'équipementier, en cours ou finis : { id, fee, bonus, since, end, contributions }.
function sponsorDeals(state) {
  const sp = state.sponsor || {};
  const list = (sp.history || []).filter((h) => h.status === 'ended' && h.since).map((h) => ({ ...h, end: h.on || h.until }));
  if (sp.deal) list.push({ ...sp.deal, end: sp.deal.until });
  return list;
}

function book(ls, entry) {
  if (!entry.amount && !(entry.kind === 'placement_back' && entry.gain)) return;
  ls.cash = round(ls.cash + entry.amount);
  ls.ledger = [...(ls.ledger || []), entry].slice(-KEEP_LEDGER);
  // Le bilan de la saison en cours (src/world/lifestyleSeasons.js) : les mêmes postes que le bilan de Fortune.
  const t = ls.season && totalsEntry(entry);
  if (t) { const b = (ls.season.by[t.key] ||= { kind: t.kind, brand: t.brand, amount: 0 }); b.amount = round(b.amount + t.amount); }
}
// Ce qu'une ligne du registre compte dans un bilan. Placer de l'argent n'est pas une dépense : un placement compte pour
// ce qu'il a rapporté ou perdu quand il le récupère (gain), ses loyers comme un revenu.
function totalsEntry(e) {
  if (e.kind === 'start' || e.kind === 'placement') return null;
  if (e.kind === 'placement_out' || e.kind === 'placement_back') return e.gain ? { key: 'placement_gain', kind: 'placement_gain', brand: null, amount: e.gain } : null;
  if (!e.amount) return null;
  return { key: e.kind === 'sponsor' || e.kind === 'bonus' ? `${e.kind}:${e.brand || ''}` : e.kind, kind: e.kind, brand: e.brand || null, amount: e.amount };
}

// Le prochain match de son club (ou de sa sélection) : les vacances attendent qu'il soit loin.
function nextMatchIn(snapshot) {
  const today = snapshot?.gameDate;
  const next = (snapshot?.fixtures || []).filter((f) => !f.played && f.date >= today).sort((a, b) => (a.date < b.date ? -1 : 1))[0];
  return next ? daysBetween(today, next.date) : null;
}
const tripOpen = (snapshot) => { const n = nextMatchIn(snapshot); return n === null || n >= TRIP_GAP; };

// ---------- Démarrage et synchro ----------
// L'argent de départ d'une carrière déjà lancée (son choix 2a) : ce qu'un joueur met de côté de son salaire depuis ses
// débuts (un tiers environ), plus un matelas de départ.
function startingCash(snapshot) {
  const today = snapshot.gameDate, salary = salaryOf(snapshot);
  const from = snapshot.player?.careerStart || snapshot.player?.history?.joinedClub || null;
  const years = from && today && from < today ? Math.min(20, daysBetween(from, today) / 365) : 0;
  return Math.max(10000, round(salary * (0.15 + 0.35 * years), 1000));
}

const incidentKey = (i) => `${i.date}|${i.source}|${String(i.quote || '').slice(0, 30)}`;

// ---------- La Relève (src/world/heir.js) ----------
// Ce qu'une carrière laisse à la suivante : sa fortune, sa plus belle maison (même louée), son ou sa partenaire.
function lifeLegacy(old) {
  const ls = old?.lifestyle;
  if (!ls) return null;
  const homes = (ls.owned || []).map((o) => ({ o, x: itemById(o.item) })).filter(({ x }) => x?.cat === 'home').sort((a, b) => b.x.comfort - a.x.comfort);
  const p = (ls.relatives || []).find((r) => r.role === 'partner');
  return { cash: Math.max(0, round(ls.cash || 0)), home: homes[0] ? { item: homes[0].x.id, price: homes[0].o.price || homes[0].x.price } : null, partner: p ? { name: p.name, gender: p.gender } : null };
}
// « Son fils » (pas « son protégé ») commence avec une part de la fortune de son père et la maison de famille ; son
// père est l'ancien joueur, sa mère la compagne qu'il avait. Une seule fois, au démarrage de LifeStyle.
function inherit(state, ls, today) {
  const h = state.heir, life = h?.life;
  if (h?.relation !== 'son' || !life || ls.inherited) return null;
  const share = round(Math.max(0, life.cash || 0) * HEIR_SHARE, 1000);
  if (share) book(ls, { on: today, kind: 'inherit', amount: share, note: h.name || '' });
  const home = life.home && itemById(life.home.item);
  if (home?.cat === 'home') ls.owned.push({ id: newId(), item: home.id, on: today, price: life.home.price || home.price, inherited: true });
  const father = ls.relatives.find((r) => r.id === 'father');
  if (father && h.name) Object.assign(father, { name: h.name, relation: 85, legend: true });
  const mother = ls.relatives.find((r) => r.id === 'mother');
  if (mother && life.partner?.gender === 'f' && cleanName(life.partner.name).length >= 2) Object.assign(mother, { name: cleanName(life.partner.name), relation: 85 });
  ls.inherited = { from: h.name || null, cash: share, home: home?.cat === 'home' ? home.id : null };
  return ls.inherited;
}

function startLifestyle(state, snapshot, { language = 'fr' } = {}) {
  const today = snapshot.gameDate, cash = licenceCash(state, startingCash(snapshot)); // son milieu (La Licence)
  const ls = state.lifestyle = {
    v: 1, since: today, paidUpTo: today, cash: 0, ledger: [], log: [], owned: [], bought: [],
    relatives: makeRelatives(state, snapshot, language), gauges: { moral: 50, discipline: 75, vestiaire: 50 },
    sponsorPaid: Object.fromEntries(sponsorDeals(state).map((d) => [d.id, d.contributions || 0])),
    seen: (state.conduct?.incidents || []).map(incidentKey).slice(-KEEP_SEEN), last: null, paused: false,
  };
  book(ls, { on: today, kind: 'start', amount: cash });
  inherit(state, ls, today);
  const t = lifeTargets(state, snapshot);
  for (const g of GAUGES) ls.gauges[g] = t[g].value;
  ls.last = { on: today, from: { ...ls.gauges }, to: { ...ls.gauges }, cash: [cash, cash] };
  return ls;
}

// À chaque synchro, sans IA : verse ce qui est dû depuis la dernière, fait vivre les jauges et les relations, compte ses
// écarts. Rend { started } au premier passage, { days, income, spent } ensuite, null s'il est désactivé.
function lifestyleTick(state, snapshot, { enabled = true, language = 'fr' } = {}) {
  const today = snapshot?.gameDate;
  if (!today || !snapshot.player) return null;
  let ls = state.lifestyle;
  if (!enabled) {
    // En pause : rien ne court, et rien n'est rattrapé quand il le rallume.
    if (ls) { ls.paused = true; if (today > ls.paidUpTo) ls.paidUpTo = today; }
    return null;
  }
  if (!ls) { startLifestyle(state, snapshot, { language }); return { started: true }; }
  ls.paused = false;
  const from = { ...ls.gauges }, cash0 = ls.cash;
  let income = 0, spent = 0;
  const days = daysBetween(ls.paidUpTo, today);
  if (days > 0) {
    const n = Math.min(days, MAX_DAYS), start = ls.paidUpTo;
    const salary = salaryOf(snapshot);
    const pay = round((salary * n) / 365);
    if (pay) { book(ls, { on: today, kind: 'salary', amount: pay, days: n }); income += pay; }
    for (const d of sponsorDeals(state)) {
      const a = d.since > start ? d.since : start, b = d.end < today ? d.end : today;
      const overlap = Math.min(n, Math.max(0, daysBetween(a, b)));
      const fee = round(((d.fee || 0) * overlap) / 365);
      if (fee) { book(ls, { on: today, kind: 'sponsor', amount: fee, brand: d.brand, days: overlap }); income += fee; }
    }
    // Ses logements en location (un déménagement) : le loyer depuis qu'il les loue.
    for (const o of ls.owned) {
      const year = letIncome(o);
      if (!year) continue;
      const d = Math.min(n, Math.max(0, daysBetween(o.let > start ? o.let : start, today)));
      const amount = round((year * d) / 365);
      if (amount) { book(ls, { on: today, kind: 'rent_in', amount, item: o.item, days: d }); income += amount; }
    }
    const up = upkeepOf(ls, salary);
    const cost = round((up.total * n) / 365);
    if (cost) { book(ls, { on: today, kind: 'upkeep', amount: -cost, days: n }); spent += cost; }
    // Ses placements (src/world/lifestyleInvest.js) : intérêts, loyers, mois de bourse, affaires arrivées à leur terme.
    const inv = require('./lifestyleInvest').investTick(state, ls, { start, today, n });
    income += inv.income;
    ls.paidUpTo = today;
    // Les jauges et les relations tendent vers leur cible, d'autant plus que le temps a passé.
    const t = lifeTargets(state, snapshot);
    for (const g of GAUGES) {
      const f = 1 - (1 - WEEKLY[g]) ** (n / 7);
      const before = ls.gauges[g];
      ls.gauges[g] = tenth(clamp(before + (t[g].value - before) * f, 0, 100));
      note(ls, today, g, ls.gauges[g] - before, 'drift');
    }
    const fr = 1 - (1 - RELATION_WEEKLY) ** (n / 7);
    // Son ou sa partenaire : la cible suit l'étape de leur histoire (src/world/lifestyleLove.js).
    const partnerBase = require('./lifestyleLove').partnerBase(ls);
    for (const r of relativesOf(ls)) r.relation = tenth(clamp(r.relation + ((r.role === 'partner' ? partnerBase : RELATION_BASE[r.role] ?? 60) - r.relation) * fr, 0, 100));
  }
  // Une sauvegarde plus ancienne (days < 0) : rien n'est payé deux fois, on attend que la date repasse paidUpTo.
  // Primes : chaque but ou passe décisive que son contrat a comptés depuis la dernière fois.
  for (const d of sponsorDeals(state)) {
    const paid = ls.sponsorPaid[d.id] ?? 0, now = d.contributions || 0;
    if (now > paid && d.bonus) { const amount = (now - paid) * d.bonus; book(ls, { on: today, kind: 'bonus', amount, brand: d.brand, count: now - paid }); income += amount; }
    ls.sponsorPaid[d.id] = Math.max(paid, now);
  }
  // Ses écarts (src/world/conduct.js) : la discipline en prend un coup, le vestiaire aussi quand il visait ses coéquipiers.
  const seen = new Set(ls.seen || []);
  for (const i of state.conduct?.incidents || []) {
    const k = incidentKey(i);
    if (seen.has(k) || i.date < ls.since || i.source === 'lifestyle') continue;
    seen.add(k);
    bump(ls, 'discipline', -4 * (i.level || 1), today, 'incident');
    if (i.target === 'teammates') bump(ls, 'vestiaire', -3 * (i.level || 1), today, 'incident');
  }
  ls.seen = [...seen].slice(-KEEP_SEEN);
  if (days > 0 || GAUGES.some((g) => ls.gauges[g] !== from[g]) || ls.cash !== cash0) ls.last = { on: today, from, to: { ...ls.gauges }, cash: [cash0, ls.cash] };
  return { days, income, spent };
}

// ---------- Ses gestes ----------
function needLife(state) {
  const ls = state.lifestyle;
  if (!ls) throw new Error('LifeStyle démarre à ta prochaine synchro.');
  if (ls.paused) throw new Error('LifeStyle est en pause dans les réglages.');
  return ls;
}

function buyItem(state, itemId, { relativeId = null } = {}) {
  const ls = needLife(state), snapshot = state.snapshot || {}, on = snapshot.gameDate || ls.paidUpTo;
  const item = itemById(itemId);
  if (!item) throw new Error('Cet achat n’existe pas.');
  if (!tierOpen(item.tier, salaryOf(snapshot))) throw new Error('Ton salaire n’ouvre pas encore cette gamme.');
  if ((item.cat === 'home' || item.unique) && ls.owned.some((o) => o.item === item.id)) throw new Error('Tu l’as déjà.');
  if (item.window && !tripOpen(snapshot)) throw new Error('Les vacances attendent la trêve ou l’intersaison.');
  const to = item.forRelative ? relativesOf(ls).find((r) => r.id === relativeId) : null;
  if (item.forRelative && !to) throw new Error('Choisis à qui l’offrir.');
  if (ls.cash < item.price) throw new Error('Tu n’as pas assez d’argent pour cet achat.');
  book(ls, { on, kind: 'buy', amount: -item.price, item: item.id, ...(to ? { to: to.id } : {}) });
  if (isKept(item)) ls.owned.push({ id: newId(), item: item.id, on, price: item.price });
  else ls.bought = [...ls.bought, { id: newId(), item: item.id, on, price: item.price, ...(to ? { to: to.id } : {}) }].slice(-KEEP_BOUGHT);
  if (item.boost) bump(ls, 'moral', item.boost, on, 'buy', item.id);
  // Étape 3 : ce qui se voit (une belle voiture, une grosse montre, une maison, un don) part dans l'édition suivante.
  const seen = item.cat === 'car' ? item.price >= 100000 : item.cat === 'watch' ? item.price >= 15000 : item.cat === 'home' ? item.price >= 1000000 : item.cat === 'charity';
  if (seen) {
    const what = item.cat === 'car' || item.cat === 'watch' ? `He bought a ${item.brand} ${item.model}.`
      : item.cat === 'home' ? 'He bought a new, more luxurious home.'
      : item.id === 'd-club' ? `He made a donation to his youth club${snapshot.player?.history?.firstClub ? ` (${snapshot.player.history.firstClub})` : ''}.`
      : item.id === 'd-foundation' ? 'He launched his own charitable foundation.' : 'He made a donation to a local charity.';
    ls.newsQueue = [...(ls.newsQueue || []), { id: newId(), on, kind: 'purchase', what, flashy: item.cat !== 'charity' }].slice(-10);
  }
  if (to && item.rel) to.relation = tenth(clamp(to.relation + item.rel, 0, 100));
  if (item.relFamily) for (const r of relativesOf(ls).filter((x) => FAMILY.includes(x.role))) r.relation = tenth(clamp(r.relation + item.relFamily, 0, 100));
  if (item.cat === 'trip') for (const r of relativesOf(ls).filter((x) => x.role === 'partner')) r.relation = tenth(clamp(r.relation + 5, 0, 100));
  return ls;
}

// Revendre ce qu'il possède (sa fondation se ferme, sans rien rendre).
function sellItem(state, ownedId) {
  const ls = needLife(state), on = state.snapshot?.gameDate || ls.paidUpTo;
  const o = ls.owned.find((x) => x.id === ownedId);
  if (!o) throw new Error('Tu ne possèdes plus cet objet.');
  const item = itemById(o.item);
  const amount = round((o.price || 0) * (item?.resale || 0), 100);
  ls.owned = ls.owned.filter((x) => x.id !== ownedId);
  if (amount) book(ls, { on, kind: 'sell', amount, item: o.item });
  else ls.ledger = [...ls.ledger, { on, kind: 'close', amount: 0, item: o.item }].slice(-KEEP_LEDGER);
  return ls;
}

const cleanName = (name) => String(name || '').replace(/\s+/g, ' ').trim().slice(0, 40);
function renameRelative(state, id, name) {
  const ls = needLife(state), r = ls.relatives.find((x) => x.id === id), n = cleanName(name);
  if (!r) throw new Error('Ce proche n’existe pas.');
  if (n.length < 2) throw new Error('Écris un nom d’au moins deux lettres.');
  r.name = n;
  return ls;
}
// Son ou sa partenaire : il l'ajoute, la renomme ou dit qu'il est seul (partner null).
// Son histoire d'amour suit (src/world/lifestyleLove.js) : seul, elle s'arrête ; un ou une partenaire ajouté alors
// qu'il était seul commence à « en couple » ; renommé, il ou elle garde sa relation et l'étape de leur histoire.
function setPartner(state, partner) {
  const ls = needLife(state);
  const L = require('./lifestyleLove'), on = state.snapshot?.gameDate || ls.paidUpTo;
  const before = ls.relatives.find((r) => r.role === 'partner');
  if (!partner) { L.endLove(state, on, { manual: true }); return ls; }
  const n = cleanName(partner.name);
  if (n.length < 2) throw new Error('Écris un nom d’au moins deux lettres.');
  ls.relatives = ls.relatives.filter((r) => r.role !== 'partner');
  ls.relatives.push({ ...(before || {}), id: 'partner', role: 'partner', gender: partner.gender === 'm' ? 'm' : 'f', name: n, relation: before?.relation ?? 70 });
  L.partnerAdded(state, on);
  return ls;
}

// Les effets d'une décision (src/world/lifestyleEvents.js), fixés par le code : l'argent, les jauges, ses proches
// (un id, « family » pour toute sa famille), l'image dans la presse (s'efface en deux mois), un départ de son ou sa
// partenaire. Rend ce qui a vraiment changé, pour l'afficher.
function applyLifeEffects(state, fx = {}, { on, label = '' } = {}) {
  const ls = state.lifestyle, done = {};
  if (!ls) return done;
  on = on || state.snapshot?.gameDate || ls.paidUpTo;
  if (fx.cash) { book(ls, { on, kind: 'event', amount: round(fx.cash), note: label }); done.cash = round(fx.cash); }
  for (const g of GAUGES) {
    if (!fx[g]) continue;
    const before = ls.gauges[g];
    bump(ls, g, fx[g], on, 'event');
    const d = tenth(ls.gauges[g] - before);
    if (d) done[g] = d;
  }
  for (const [who, delta] of fx.rel || []) {
    const list = who === 'family' ? relativesOf(ls).filter((r) => FAMILY.includes(r.role)) : relativesOf(ls).filter((r) => r.id === who);
    for (const r of list) {
      const before = r.relation;
      r.relation = tenth(clamp(r.relation + delta, 0, 100));
      if (r.relation !== before) (done.rel ||= []).push({ id: r.id, name: r.name, delta: tenth(r.relation - before) });
    }
  }
  if (fx.image) { ls.imageBoosts = [...(ls.imageBoosts || []), { on, value: fx.image }].slice(-40); done.image = fx.image; }
  if (fx.partnerLeaves && ls.relatives.some((r) => r.role === 'partner')) { require('./lifestyleLove').endLove(state, on, {}); done.partnerLeft = true; }
  // Une étape de son histoire d'amour (src/world/lifestyleLove.js).
  if (fx.love) { const l = require('./lifestyleLove').applyLove(state, fx.love, on); if (l) done.love = l; }
  if (Array.isArray(fx.home)) { const h = moveHome(ls, fx.home[0], fx.home[1], on); if (h) done.home = h; }
  return done;
}

// Un déménagement (src/world/lifestyleEvents.js) : il vend son logement, le met en location ou le prête à sa famille.
// Le logement a pu être vendu entre-temps : rien ne se passe alors.
function moveHome(ls, action, ownedId, on) {
  const o = (ls.owned || []).find((x) => x.id === ownedId);
  const item = o && itemById(o.item);
  if (item?.cat !== 'home') return null;
  if (action === 'sell') {
    const amount = round((o.price || 0) * (item.resale || 0), 100);
    ls.owned = ls.owned.filter((x) => x.id !== o.id);
    book(ls, { on, kind: 'sell', amount, item: o.item });
    return { action, item: o.item, amount };
  }
  if (action === 'let') { delete o.lent; o.let = on; return { action, item: o.item, amount: letIncome(o) }; }
  if (action === 'family') { delete o.let; o.lent = 'family'; return { action, item: o.item }; }
  return null;
}
// Il revient habiter un logement qu'il louait ou prêtait à sa famille.
function moveIntoHome(state, ownedId) {
  const ls = needLife(state);
  const o = ls.owned.find((x) => x.id === ownedId);
  if (itemById(o?.item)?.cat !== 'home') throw new Error('Tu ne possèdes plus ce logement.');
  delete o.let;
  delete o.lent;
  return ls;
}

// Sa vie hors du terrain, pour son adieu (src/world/retirement.js) : ce qui est vrai, sans rien inventer.
function lifeFacts(state) {
  const ls = state?.lifestyle;
  if (!ls || ls.paused) return undefined;
  const kept = (ls.owned || []).map((o) => ({ o, x: itemById(o.item) })).filter(({ x }) => x);
  const homes = kept.filter(({ x }) => x.cat === 'home')
    .map(({ o, x }) => ({ home: itemEn(x), status: o.let ? 'rented out to tenants' : o.lent ? 'his family lives there' : 'where he lives' }));
  const list = (cat) => { const l = kept.filter(({ x }) => x.cat === cat).map(({ x }) => itemEn(x)); return l.length ? l : undefined; };
  const gifts = (ls.bought || []).filter((b) => itemById(b.item)?.cat === 'charity').length;
  const bond = (n) => (n >= 80 ? 'very close' : n >= 60 ? 'close' : n >= 40 ? 'strained' : 'estranged');
  const choices = (ls.events || []).filter((e) => e.status === 'done' && e.title && !e.auto && (e.pub || e.kind === 'turning')).slice(-3)
    .map((e) => { const ch = e.choices.find((c) => c.id === e.choice); return { title: e.title, his_choice: ch?.label || ch?.what || '' }; });
  return {
    savings_eur: Math.max(0, round(ls.cash || 0, 1000)),
    homes: homes.length ? homes : 'he rents a flat',
    cars: list('car'), watches: list('watch'),
    own_foundation: kept.some(({ x }) => x.id === 'd-foundation') || undefined,
    charity_donations: gifts || undefined,
    family: relativesOf(ls).map((r) => ({ name: r.name, is: roleEn(r), bond: bond(r.relation) })),
    memorable_choices: choices.length ? choices : undefined,
  };
}

// ---------- Ce que les autres modules lisent ----------
// Influence : un bon moral et un vestiaire soudé l'aident auprès de son coach (jusqu'à ±8 points).
function lifeInfluence(state) {
  const ls = state?.lifestyle;
  if (!ls || ls.paused) return 0;
  const part = (g) => clamp((ls.gauges[g] - 50) / 7.5, -4, 4);
  return Math.round(part('moral') + part('vestiaire'));
}
// Image dans la presse : ses dons s'en souviennent deux mois, sa fondation tant qu'elle existe.
function lifeImage(state, today) {
  const ls = state?.lifestyle;
  if (!ls || ls.paused || !today) return 0;
  const kept = ls.owned.map((o) => itemById(o.item)?.imageKeep || 0).reduce((n, v) => n + v, 0);
  const recent = ls.bought.map((b) => {
    const item = itemById(b.item), age = daysBetween(b.on, today);
    return item?.image && age >= 0 && age < IMAGE_DAYS ? item.image * (1 - age / IMAGE_DAYS) : 0;
  }).reduce((n, v) => n + v, 0);
  // Ses décisions (LifeStyle, étape 2) : une bonne action aide, un écart public abîme, puis tout s'efface en deux mois.
  const choices = (ls.imageBoosts || []).map((b) => { const age = daysBetween(b.on, today); return age >= 0 && age < IMAGE_DAYS ? b.value * (1 - age / IMAGE_DAYS) : 0; })
    .reduce((n, v) => n + v, 0);
  return clamp(Math.round(kept + recent + choices), -10, 10);
}

// Ce que l'interface affiche : tout est calculé ici, l'interface ne fait que montrer.
function lifestyleView(state, settings = {}) {
  const ls = state?.lifestyle, s = state?.snapshot;
  if (!ls || !s) return { ready: false, enabled: settings.lifestyle !== false };
  const salary = salaryOf(s), tier = tierOf(salary), up = upkeepOf(ls, salary);
  const deal = state.sponsor?.deal || null;
  const ownedCount = new Map();
  for (const o of ls.owned) ownedCount.set(o.item, (ownedCount.get(o.item) || 0) + 1);
  const trip = tripOpen(s);
  const catalog = CATALOG.map((x) => {
    const locked = !tierOpen(x.tier, salary), have = ownedCount.get(x.id) || 0;
    const blocked = locked ? 'tier' : (x.cat === 'home' || x.unique) && have ? 'owned' : x.window && !trip ? 'window' : ls.cash < x.price ? 'cash' : null;
    return { ...x, name: itemName(x), owned: have, blocked, minSalary: TIERS[x.tier], img: Boolean(SHOP_IMAGES[x.id]) };
  });
  const t = lifeTargets(state, s);
  return {
    ready: true, enabled: settings.lifestyle !== false, paused: Boolean(ls.paused), pace: PACES.includes(settings.lifestylePace) ? settings.lifestylePace : 'normal',
    today: s.gameDate, since: ls.since, cash: ls.cash, tier, salary,
    income: { salary, sponsor: deal ? { brand: deal.brand, fee: deal.fee, bonus: deal.bonus, until: deal.until } : null, rentals: ls.owned.reduce((n, o) => n + letIncome(o), 0) },
    upkeep: up, gauges: { ...ls.gauges }, targets: t, last: ls.last, log: ls.log.slice(-30),
    influence: lifeInfluence(state), image: lifeImage(state, s.gameDate),
    ledger: ls.ledger.slice(-40), totals: ledgerTotals(ls.ledger), catalog, tripOpen: trip, nextMatchIn: nextMatchIn(s),
    owned: ls.owned.map((o) => { const it = itemById(o.item); return { ...o, name: it ? itemName(it) : o.item, cat: it?.cat, img: Boolean(SHOP_IMAGES[o.item]), resaleValue: round((o.price || 0) * (it?.resale || 0), 100), upkeep: it?.upkeep || 0, letIncome: letIncome(o) }; }),
    bought: ls.bought.slice(-20).map((b) => { const it = itemById(b.item); return { ...b, name: it ? itemName(it) : b.item, cat: it?.cat }; }),
    home: bestHome(ls)?.id || 'rent', rent: bestHome(ls) ? 0 : rentOf(salary),
    relatives: ls.relatives.map((r) => ({ ...r })), agent: state.agent?.name || null, firstClub: s.player?.history?.firstClub || null,
    // Les décisions (étape 2) : demandé à l'affichage pour éviter un require circulaire.
    events: require('./lifestyleEvents').eventsView(state),
    // Fortune : placements et courbe ; Saisons : un bilan par saison (ses choix du 2026-12-15).
    invest: require('./lifestyleInvest').investView(state),
    seasons: require('./lifestyleSeasons').seasonsView(state),
    love: require('./lifestyleLove').loveView(state),
  };
}

// Le bilan de Fortune : ce qui est entré et sorti, poste par poste, sur tout le registre gardé (200 lignes au plus).
// La somme de départ n'y est pas : c'est ce qu'il avait, pas un mouvement. `since` : la date de la plus vieille ligne.
function ledgerTotals(ledger = []) {
  const by = new Map();
  for (const e of ledger) {
    const t = totalsEntry(e);
    if (!t) continue;
    const r = by.get(t.key) || { kind: t.kind, brand: t.brand, amount: 0 };
    r.amount += t.amount;
    by.set(t.key, r);
  }
  const lines = [...by.values()].map((r) => ({ ...r, amount: round(r.amount) })).filter((r) => r.amount);
  return { since: ledger[0]?.on || null, lines };
}

module.exports = {
  NAMES, namesLang,
  applyLicenceFamily,
  ledgerTotals,
  lifestyleTick, startLifestyle, lifeTargets, lifeInfluence, lifeImage, lifestyleView, buyItem, sellItem, renameRelative, setPartner,
  applyLifeEffects, book, needLife, relativesOf, totalsEntry, startingCash, upkeepOf, tierOf, tripOpen, nextMatchIn, makeRelatives, salaryOf, hash, daysBetween, GAUGES, PACES, FAMILY,
  residence, moveIntoHome, letIncome, lifeFacts, lifeLegacy, ROLE_EN, LET_RATE, HEIR_SHARE,
};
