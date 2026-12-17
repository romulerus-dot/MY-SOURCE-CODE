'use strict';
// Lecture d'une sauvegarde Become a Legend (BL00000000) de PES 2021 / Football Life.
// Offsets établis par rétro-ingénierie ; identiques en vanilla et en Football Life 2026/2027. Une sauvegarde agrandie
// par des modules Lua (FL Mod Studio) a ses tables ailleurs : src/save/layout.js les retrouve, et les lecteurs prennent
// ses places (L) ; les écarts à la fiche du joueur restent les mêmes.

const fs = require('fs');
const { decryptSave } = require('./pesCrypt');
const { readPlayerProfile } = require('./playerProfile');
const { readPhase } = require('./formations');
const { readStyle } = require('./playStyle');
const { readTraining } = require('./training');
const { readPreferredPositions } = require('./preferredPositions');
const { saveLayout, DAY_TAIL } = require('./layout');

const TEAM_STRIDE = 0x690;      // bloc équipe : ref u32 à +0x50, nom à +0x54, sigle à +0x9A, stade à +0xA0
const ROSTER_OFFSET = 0x19C;    // effectif : paires [u32 numéro interne][u32 id joueur], 40 places au plus
const ROSTER_MAX = 40;
const SHIRTS_OFFSET = 0x2EA;  // numéros de maillot : u16 par place de l'effectif, dans le même ordre (influenceWrite.js les écrit)
const rosterIdOk = (id) => (id >= 1000 && id < 4000000) || (id >= 0x80000000 && id - 0x80000000 < 4000000);
const TACTIC_A = 0x4B0;         // tactiques A et B du club (+0x4B0, +0x550) : 3 phases de 33 octets puis 61 octets de réglages
const COACH_TABLE = 0x133A38;   // nom de l'entraîneur de l'équipe 0 ; slot u32 à nom-8
const COACH_STRIDE = 0x258;
const COACH_TACTIC_1 = 0x48;    // 1re des 3 tactiques de l'entraîneur, depuis le début de sa fiche (nom - 0x10)
const COMP_TABLE = 0x1F1DFE;    // nom de la 1re compétition ; id u16 à nom-2
const COMP_STRIDE = 0x314;
const MATCH_TABLE = 0x329B08;    // 1er match (même numérotation que le jeu)
const MATCH_STRIDE = 0x254;
const MATCH_COUNT = 13001;
const PLAYER_REC = 0xB7E2C4;    // u32 id du joueur, nom à +8
const PLAYER_CLUB = 0xB7E3C0;   // ref d'équipe du club actuel ; ref de la sélection nationale juste après ;
                                // fin de contrat à +0x0C, salaire / 100 € à +0x30
const LAST_MATCH = 0xBE6388;    // compte rendu du dernier match joué : u32 numéro dans la table des matchs, puis date
const LAST_MATCH_SPAN = 0x2000; // compositions puis journal des buts (enregistrements de 40 octets)
const SLOTS_PER_SIDE = 17;      // 11 titulaires + 6 remplaçants
const CALENDAR = 0xA8D6CC;      // 365 cases d'un jour (0x2C4 octets) à partir du 1er janvier : u32 0xFFFFFFFF, u32, puis
const CALENDAR_DAY = 0x2C4;      // événements de 8 octets [u16 type][i16 param][date], type 0x3F = fin de liste
const CAREER_START_REC = 0x10C0078; // date de début de carrière à +4, id du joueur à +0x1C (vu sur les carrières vanilla en 1re saison)

const cstr = (buf, start, len) => {
  const b = buf.subarray(start, start + len);
  const end = b.indexOf(0);
  return b.subarray(0, end < 0 ? b.length : end).toString('utf8');
};
const pad = (n) => String(n).padStart(2, '0');

// Le jeu vanilla écrit beaucoup de noms en capitales (« M. DEPAY », « STADE DE REIMS »).
// On les remet en casse normale, en gardant les sigles (PSG, RC, OL…) et les particules en minuscules.
const ABBREVIATIONS = new Set(['AS', 'AC', 'OL', 'OM', 'US', 'AZ', 'AEK', 'AFC', 'CA', 'SE', 'EC', 'IF', 'IK', 'UD', 'CD', 'AD', 'AA', 'OGC', 'AJ', 'AJA', 'UE', 'CE', 'SL', 'UC', 'RB', 'WB', 'LB', 'CB', 'RN', 'II', 'III']);
const PARTICLES = new Set(['DE', 'DU', 'DES', 'LA', 'LE', 'LES', 'ET', 'DI', 'DA', 'DEL', 'DELLA', 'VAN', 'VON', 'DEN', 'DER', 'Y', 'E', 'D', 'L']);
function prettyName(raw) {
  const s = raw && raw.trim();
  if (!s || !/\p{Lu}/u.test(s) || /\p{Ll}/u.test(s)) return s;
  let prev = null;
  return s.replace(/[\p{L}.]+/gu, (word) => {
    const before = prev;
    prev = word;
    const letters = word.replace(/\./g, '');
    if (word.endsWith('.') && letters.length <= 2) return word;                   // initiale : « M. »
    // Particule en minuscule au milieu d'un nom (« Stade de Reims »), mais pas juste après
    // une initiale où elle commence le nom de famille (« M. Der Zakarian »).
    if (before && !before.endsWith('.') && PARTICLES.has(letters)) return word.toLowerCase();
    if (ABBREVIATIONS.has(letters) || (letters.length <= 3 && !/[AEIOUYÀ-ÖØ-Ý]/.test(letters))) return word;
    return word.charAt(0) + word.slice(1).toLowerCase();
  });
}

function readDescription(desc) {
  const parts = desc.toString('utf8').split(/[\0\n]+/).map((s) => s.trim()).filter(Boolean);
  const info = { slot: parts[0] || null };
  if (parts.length >= 4) {
    info.player = prettyName(parts[1]);
    const [club, ...league] = parts[2].split(' / ');
    info.club = prettyName(club);
    info.league = league.join(' / ');
    const options = headerDates(parts[3]);
    if (options.length) info.date = options[0];
    if (options.length > 1) info.dateOptions = options;
  }
  return info;
}

// La date de l'en-tête suit la langue du jeu : 23/11/2021 (jour/mois), 11/23/2021 (mois/jour, en anglais américain),
// 2021/11/23 (année d'abord). Rend les dates possibles et réelles, jour/mois d'abord ; deux quand 05/11/2021 se lit des
// deux façons (readCareer tranche avec les matchs). Avant : jour/mois toujours, et une date impossible (« 2021-23-11 »)
// faisait planter la synchro (« Invalid time value », 2026-11-16, PES 2021 sur Evoweb).
function headerDates(text) {
  const n = String(text || '').match(/\d+/g)?.map(Number) || [];
  if (n.length < 3) return [];
  const real = ([y, m, d]) => {
    if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1 || d > 31) return null;
    const iso = `${y}-${pad(m)}-${pad(d)}`;
    return new Date(`${iso}T12:00:00Z`).toISOString().slice(0, 10) === iso ? iso : null;
  };
  const year = (v) => (v < 100 ? 2000 + v : v);
  const out = n[0] >= 1000 ? [real([n[0], n[1], n[2]])] : [real([year(n[2]), n[1], n[0]]), real([year(n[2]), n[0], n[1]])];
  return [...new Set(out.filter(Boolean))];
}

function readTeams(d, L) {
  const teams = new Map();
  // Le jeu de base a 4 096 places ; une sauvegarde agrandie en a plus (Football Life 2027 : 5 225 équipes, signalé le
  // 2026-11-30 : 125 compétitions sans noms d'équipes dans Scoreline). Au-delà des 4 096, la table continue tant que
  // chaque fiche a un nom et porte son propre numéro de place (les 14 bits bas de sa ref), comme les 5 225 de sa
  // sauvegarde ; en deçà, rien ne change.
  for (let k = 0; k < 0x4000; k++) {
    const o = TEAM_STRIDE * k;
    if (o + 0x9A > d.length || d[o + 0x54] === 0 || d[o + 0x54] === 0xFF) break;
    const ref = d.readUInt32LE(o + 0x50);
    if (k >= 4096 && (ref & 0x3FFF) !== k) break;
    const team = {
      ref,
      id: ref >>> 14,
      slot: ref & 0x3FFF,
      name: prettyName(cstr(d, o + 0x54, 0x46)),
      short: cstr(d, o + 0x9A, 4) || null,
      stadium: cstr(d, o + 0xA0, 0x80) || null,
      coach: null,
    };
    // Écusson importé par l'option file : numéro du fichier TEMBLEM de la sauvegarde (0xFFFF = aucun).
    const slot = d.readUInt16LE(o + 0x2E8);
    team.emblemSlot = slot === 0xFFFF ? null : slot;
    // Sélection nationale : bit 2 de l'octet +0x473 (2026-12-09 : 143 sélections dans sa sauvegarde du GigaPack, 137 dans
    // celle de FL Mod Studio, 143 dans la sauvegarde de référence ; aucun club ne l'a).
    team.national = Boolean(d[o + 0x473] & 0x04);
    // Effectif : la liste s'arrête à la première place sans id de joueur. Le numéro interne ne compte pas : dans une
    // sauvegarde du GigaPack, il vaut 0xFFFF pour tous les joueurs (seul le joueur créé en a un), et s'y arrêter vidait
    // 1 839 effectifs sur 4 096, dont celui du joueur (2026-11-23). Un joueur créé a un id au bit haut (0x80000000 + n).
    team.roster = [];
    team.shirts = [];
    team.numbers = [];
    for (let r = 0; r < ROSTER_MAX; r++) {
      const pid = d.readUInt32LE(o + ROSTER_OFFSET + 8 * r + 4);
      if (!rosterIdOk(pid)) break;
      team.roster.push(pid);
      team.shirts.push(d.readUInt16LE(o + SHIRTS_OFFSET + 2 * r));
      // Numéro interne : les 16 bits bas du u32 avant l'id (les 16 bits hauts varient d'une sauvegarde à l'autre).
      team.numbers.push(d.readUInt16LE(o + ROSTER_OFFSET + 8 * r));
    }
    team.index = k;
    // Formation de la tactique A (1re phase), celle du plan de jeu : voir formations.js.
    team.formation = readPhase(d, o + TACTIC_A);
    const c = L.coach == null ? -1 : L.coach + COACH_STRIDE * team.slot;
    const hasCoach = c >= 8 && c + 0x40 < d.length && d.readUInt32LE(c - 8) === team.slot;
    if (hasCoach) team.coach = prettyName(cstr(d, c, 0x40)) || null;
    // Style de jeu (playStyle.js) : celui que le jeu affiche, la 1re tactique de l'entraîneur, sinon la tactique A du club.
    const coachTactic = c - 0x10 + COACH_TACTIC_1;
    team.style = (hasCoach && readPhase(d, coachTactic) && readStyle(d, coachTactic)) || readStyle(d, o + TACTIC_A);
    teams.set(ref, team);
  }
  return teams;
}

// Les fiches des compétitions (la place de leur nom). La table a des places vides (nom vide) au milieu : 21 dans une
// sauvegarde du GigaPack, 3 dans celle de Nancy (relevé le 2026-11-23). LifeLegend s'arrêtait à la première : 48 245
// matchs sur 59 664 restaient sans compétition dans le GigaPack (dont tous les siens, EFL League Two, fiche 328), 2 958
// sur 10 289 pour Nancy. On saute donc les places vides, et la table s'arrête à la première fiche qui n'est ni un nom
// ni vide (fiche 2002 du GigaPack, 302 d'une sauvegarde du jeu sans modules).
const MAX_COMPS = 4096;
function compRecords(d, L) {
  const out = [];
  for (let o = L.comp ?? d.length, k = 0; o + 0x80 <= d.length && k < MAX_COMPS; o += COMP_STRIDE, k++) {
    if (d[o] === 0) continue;
    if (d[o] < 0x20 || d[o] >= 0xF8) break;
    out.push(o);
  }
  return out;
}

function readCompetitions(d, L) {
  const comps = new Map();
  for (const o of compRecords(d, L)) {
    const id = d.readUInt16LE(o - 2);
    if (!comps.has(id)) comps.set(id, cstr(d, o, 0x46));
  }
  return comps;
}

// Logo de chaque compétition : numéro du fichier emblemLc du jeu (u16 à nom+0x7E).
function readCompetitionLogos(d, L) {
  const logos = new Map();
  for (const o of compRecords(d, L)) {
    const id = d.readUInt16LE(o - 2);
    if (!logos.has(id)) logos.set(id, d.readUInt16LE(o + 0x7E));
  }
  return logos;
}

function readLineup(d, o) {
  const out = [];
  for (let k = 0; k < SLOTS_PER_SIDE; k++) {
    const e = o + 16 * k;
    const slot = d.readUInt32LE(e), playerId = d.readUInt32LE(e + 4);
    if (slot === 0xFFFF || playerId === 0) continue;
    out.push(sheetEntry(playerId, d.readUInt32LE(e + 8), d.readUInt32LE(e + 12)));
  }
  return out;
}

// Une ligne de feuille de match : [slot][id][événements][packed] (u32 chacun).
function sheetEntry(playerId, events, packed) {
  return {
    playerId,
    // Titulaire : bit 21. Les 11 premières places de la feuille de match ne sont pas toujours les titulaires
    // (vérifié sur 1 032 compositions : 11 titulaires à chaque fois avec ce bit, la moitié fausses avec les places).
    starter: ((packed >>> 21) & 1) === 1,
    // Poste joué dans ce match (bits 14-17) : 0 gardien, 1 défenseur central, 2 latéral, 3 milieu défensif,
    // 4 milieu central, 5 milieu latéral, 6 milieu offensif, 7 second attaquant, 8 ailier, 9 avant-centre.
    // Le côté (gauche, droite) n'est pas dans ce champ.
    pos: (packed >>> 14) & 0xF,
    minutes: packed & 0x7F,
    // Note en dixièmes, 7 bits (7 à 13) : 58 = 5,8. Relevé le 2026-11-23 : les 22 notes de l'écran de fin de match du
    // jeu (Accrington – Colchester, GigaPack, module fair_rating) tombent toutes juste. Avant, LifeLegend ne lisait que
    // les bits 8 à 13 et arrondissait au demi-point.
    ratingRaw: (packed >>> 7) & 0x7F,
    goals: events & 0xFF,
    assists: (events >>> 8) & 0xFF,
    card: cardOf(packed),
  };
}

// Carton du match, bits 18 à 20 : bit 18 = expulsé, bit 19 = un jaune, bit 20 = l'expulsion vient d'un 2e jaune.
// Relevé le 2026-12-15 après le retour d'un joueur (« expulsé, LifeLegend a raconté un simple remplacement ») :
// 2 = un jaune (Sanogo à Sedan, 1 jaune dans l'écran « Résultats généraux » du jeu ; quatre autres en FL2027) ;
// 5 = deux jaunes puis le rouge (Tom Dutitre contre Nîmes, sorti à la 84e sans remplaçant : 2 jaunes et 1 rouge dans le
// même écran ; Ilan Morel à Dijon en PES 2021, sorti à la 43e). Le 2026-12-16 : 1 = rouge direct (Junior Kasaï contre
// HFX Wanderers, sorti à la 62e, « s'est pris un rouge, il va louper 3 matchs » dans le jeu ; avant, LifeLegend le lisait
// comme rien). 3 (un jaune puis un rouge direct) : un rouge. Le bit 20 sans le 18 n'a pas été vu : rien. Toute ligne aux
// bits 23 et plus allumés (restes d'autres données) ne donne rien. Les matchs simulés n'ont presque jamais de carton.
function cardOf(packed) {
  if (packed >>> 23) return null;
  const c = (packed >>> 18) & 7;
  if (c & 1) return c & 4 ? 'second_yellow' : 'red';
  return c & 2 ? 'yellow' : null;
}

// Dernière place de la table des matchs. Sauvegarde agrandie (FL Mod Studio) : toute la table, pas seulement la suite
// trouvée par sa forme (matchCount, qui s'arrête après 512 places vides), au cas où le jeu range plus loin des matchs
// créés en cours de saison (2026-12-11, retour d'un joueur du GigaPack en 2e division mexicaine : plus aucun match lu
// après l'Apertura). Dans deux vraies sauvegardes agrandies, au-delà de la suite il n'y avait que d'autres données (des
// dates sans équipes), écartées par le contrôle de readMatches.
const matchEnd = (L) => (L.standard ? L.matchCount : Math.max(L.matchCount || 0, L.matchCapacity || 0));

function readMatches(d, teams, comps, L) {
  const matches = [];
  const end = matchEnd(L);
  for (let i = 0; L.match != null && i < end; i++) {
    const o = L.match + i * MATCH_STRIDE;
    if (o + MATCH_STRIDE > d.length) break;
    const year = d.readUInt16LE(o);
    if (year < 2000 || year > 2100) continue;
    // Compétition (16 bits bas) et journée (8 bits suivants) : le u32 juste AVANT la date. Lu autrefois en fin de fiche
    // (+0x250), c'est-à-dire celui du match suivant : une journée sur deux héritait d'un match de la précédente.
    const comp = d.readUInt32LE(o - 4);
    const homeRef = d.readUInt32LE(o + 0x0C), awayRef = d.readUInt32LE(o + 0x10);
    // Après la suite : seulement une fiche sûre (date valide, deux équipes connues et différentes, compétition connue),
    // pas les restes d'autres données.
    if (i >= L.matchCount && !(d[o + 2] >= 1 && d[o + 2] <= 12 && d[o + 3] >= 1 && d[o + 3] <= 31 && homeRef !== awayRef
      && teams.has(homeRef) && teams.has(awayRef) && comps.has(comp & 0xFFFF))) continue;
    const teamOf = (ref) => teams.get(ref) || { ref, id: ref >>> 14, slot: ref & 0x3FFF, name: null, coach: null };
    const m = {
      key: i,
      date: `${year}-${pad(d[o + 2])}-${pad(d[o + 3])}`,
      hour: d.readUInt32LE(o + 8),
      competitionId: comp & 0xFFFF,
      competition: comps.get(comp & 0xFFFF) || null,
      round: (comp >>> 16) & 0xFF,
      home: teamOf(homeRef),
      away: teamOf(awayRef),
    };
    // Match joué = compositions enregistrées des deux côtés. Le bit 30 du champ compétition, utilisé avant,
    // n'est pas fiable : absent sur des matchs joués (matchs aller des barrages de Ligue des champions) et
    // présent sur des matchs retour encore à jouer (lus alors comme des 0-0 sans joueurs).
    const homeLineup = readLineup(d, o + 0x1C), awayLineup = readLineup(d, o + 0x1C + 16 * SLOTS_PER_SIDE);
    m.played = homeLineup.length >= 7 && awayLineup.length >= 7;
    if (m.played) {
      // Score final, prolongation comprise : +0x15 / +0x18 sont les buts de la prolongation (jamais remplis en championnat,
      // comptés par les buteurs des feuilles de match), +0x16 / +0x19 la séance de tirs au but. Vérifié le 2026-11-30 sur
      // 57 334 matchs d'une vraie sauvegarde après le rapport d'un joueur (src/world/matchResult.js).
      const ext = [d[o + 0x15], d[o + 0x18]], pens = [d[o + 0x16], d[o + 0x19]];
      m.score = [d[o + 0x14] + ext[0], d[o + 0x17] + ext[1]];
      if (ext[0] || ext[1]) m.aet = true;
      if (pens[0] || pens[1]) m.pens = pens;
      m.homeLineup = homeLineup;
      m.awayLineup = awayLineup;
    }
    matches.push(m);
  }
  matches.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.hour - b.hour));
  return matches;
}

// Son joueur aligné aussi par l'adversaire. Signalé le 2026-12-07 (Football Life 2027, carrière d'un joueur à Lecce) :
// 400 joueurs des effectifs y portent le numéro interne 0, celui du joueur créé ; quand l'adversaire de son club en
// aligne un, le jeu charge le joueur créé, qui joue alors pour les deux équipes (Como 2-3 Lecce : 90 minutes et 3 buts
// pour Lecce, 45 minutes et une passe décisive pour Como). Le jeu lui-même s'y perd (ses « Résultats de la saison » et
// son « Palmarès » ne donnent pas le même nombre de buts). La fiche du joueur, l'effectif, les buteurs et les
// classements de LifeLegend divergeaient de même : sa ligne chez l'adversaire n'est pas lui. Elle devient celle d'un
// joueur inconnu (un id par ligne, hors de toute base), et seule compte celle de son camp.
// Dans un match de son club : sa ligne dans l'autre équipe, s'il joue aussi pour son club ou si le match a lieu après
// son arrivée au club (avant, il a pu affronter son futur club). En sélection : seulement s'il est des deux côtés.
const GHOST_ID_BASE = 0xFF000000;
function dropGhostLines(matches, playerId, { clubRef, nationalRef = null, joinedClub = null } = {}) {
  let count = 0;
  for (const m of matches) {
    if (!m.played) continue;
    const own = [clubRef, nationalRef].find((ref) => ref != null && (ref === m.home.ref || ref === m.away.ref));
    if (own === undefined) continue;
    const [mine, other] = m.home.ref === own ? [m.homeLineup, m.awayLineup] : [m.awayLineup, m.homeLineup];
    if (!other.some((e) => e.playerId === playerId)) continue;
    const withUs = mine.some((e) => e.playerId === playerId);
    const afterJoining = own === clubRef && Boolean(joinedClub) && m.date >= joinedClub;
    if (!withUs && !afterJoining) continue;
    for (const e of other) if (e.playerId === playerId) { e.playerId = GHOST_ID_BASE + (m.key & 0xFFFFFF); e.ghost = true; count++; }
  }
  return count;
}

// Les joueurs des effectifs qui portent le numéro interne de son joueur : la cause des lignes de dropGhostLines. Dans
// une sauvegarde saine, un numéro ne désigne qu'un joueur (vérifié le 2026-12-07 sur 4 carrières : Football Life 2027
// standard, FL Mod Studio et GigaPack, aucun numéro partagé hors 0xFFFF, « sans numéro »). Dans celle du joueur de
// Lecce, 400 joueurs de 190 équipes portaient le 0 de son joueur créé. ownRefs : son club (et sa sélection) ; from :
// la date de la sauvegarde. Rend null si rien, sinon le numéro, le nombre de joueurs et d'équipes, et les prochains
// matchs de son équipe contre l'une d'elles (5 au plus, et leur nombre).
const NEXT_CLASHES = 5;
function numberClash(teams, matches, playerId, { ownRefs = [], from = '' } = {}) {
  const own = ownRefs.filter((ref) => ref != null);
  const mine = new Set();
  const ordered = [...own.map((ref) => teams.get(ref)).filter(Boolean), ...teams.values()];
  for (const t of ordered) (t.roster || []).forEach((id, r) => { if (id === playerId && t.numbers?.[r] != null) mine.add(t.numbers[r]); });
  mine.delete(0xFFFF);
  if (!mine.size) return null;
  const players = new Set(), byTeam = new Map();
  for (const t of teams.values()) {
    (t.roster || []).forEach((id, r) => {
      if (id === playerId || !mine.has(t.numbers?.[r])) return;
      players.add(id);
      byTeam.set(t.ref, (byTeam.get(t.ref) || 0) + 1);
    });
  }
  if (!players.size) return null;
  const next = [];
  for (const m of matches) {
    if (m.played || (from && m.date < from)) continue;
    const side = own.find((ref) => ref === m.home.ref || ref === m.away.ref);
    if (side === undefined) continue;
    const opp = m.home.ref === side ? m.away : m.home;
    if (byTeam.has(opp.ref)) next.push({ date: m.date, competition: m.competition || null, opponent: opp.name || null, players: byTeam.get(opp.ref) });
  }
  return { number: [...mine][0], players: players.size, teams: byTeam.size, next: next.slice(0, NEXT_CLASHES), nextCount: next.length };
}

// Matchs d'une compétition entre ses vraies équipes. La sauvegarde contient parfois un
// enregistrement isolé qui porte l'identifiant du championnat avec deux équipes étrangères
// (ex. Levante en Ligue 1) : on ne garde que les équipes présentes dans au moins la moitié
// des matchs de l'équipe la plus présente.
function competitionMatches(matches, competitionId) {
  const ms = matches.filter((m) => m.competitionId === competitionId);
  const count = new Map();
  for (const m of ms) for (const t of [m.home.ref, m.away.ref]) count.set(t, (count.get(t) || 0) + 1);
  const max = Math.max(0, ...count.values());
  return ms.filter((m) => count.get(m.home.ref) * 2 >= max && count.get(m.away.ref) * 2 >= max);
}

function leagueTable(matches, competitionId) {
  const rows = new Map();
  const row = (team) => {
    if (!rows.has(team.ref)) rows.set(team.ref, { ref: team.ref, team: team.name, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] });
    return rows.get(team.ref);
  };
  for (const m of competitionMatches(matches, competitionId)) {
    row(m.home); row(m.away);
    if (!m.played) continue;
    for (const [team, gf, ga] of [[m.home, m.score[0], m.score[1]], [m.away, m.score[1], m.score[0]]]) {
      const r = row(team);
      r.p++; r.gf += gf; r.ga += ga;
      if (gf > ga) { r.w++; r.pts += 3; r.form.push('V'); }
      else if (gf === ga) { r.d++; r.pts += 1; r.form.push('N'); }
      else { r.l++; r.form.push('D'); }
    }
  }
  const table = [...rows.values()].sort((a, b) =>
    b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || String(a.team).localeCompare(String(b.team)));
  table.forEach((r, i) => { r.pos = i + 1; r.form = r.form.slice(-5); });
  return table;
}

// Classement des buteurs par identifiant (les noms des autres joueurs ne sont pas dans la sauvegarde).
function scorers(matches, competitionId) {
  const goals = new Map();
  for (const m of competitionMatches(matches, competitionId)) {
    if (!m.played) continue;
    for (const [team, lineup] of [[m.home, m.homeLineup], [m.away, m.awayLineup]]) {
      for (const e of lineup) {
        if (!e.goals) continue;
        const g = goals.get(e.playerId) || { playerId: e.playerId, team: team.name, goals: 0 };
        g.goals += e.goals;
        g.team = team.name;
        goals.set(e.playerId, g);
      }
    }
  }
  return [...goals.values()].sort((a, b) => b.goals - a.goals);
}

// Journal des buts du dernier match joué (le jeu n'en garde qu'un). Il reste jusqu'au match suivant du club, les jours
// qui passent n'y touchent pas ; un match du club où le joueur ne joue pas l'efface (n° de match 0xFFFF) : vérifié sur
// 11 sauvegardes Football Life 2027 le 2026-12-07. Enregistrement de 40 octets : u32 ?, u32 minute, u32 période, u32 type,
// u32 numéro+u32 id du buteur, u32 numéro+u32 id du passeur (0xFFFF/0 si aucun), f32 distance du tir en mètres,
// u32 drapeaux.
// Le buteur et le passeur doivent figurer sur la feuille de ce match. Le filtre d'avant (numéros internes 0x900 à
// 0x2FFF, ids sous 1 000 000) était celui du jeu sans patch : en Football Life 2027 les numéros valent 0x429 à 0x510
// et le joueur créé a le numéro 0 et l'id 0x80000000 + n, si bien qu'aucun but n'y avait jamais été lu (relevé le
// 2026-12-07 : 8 buts dans le compte rendu d'un 8-0, 0 retenu).
// La minute compte depuis le début de sa période (le 8-0 : 3, 26, 37 en période 0, puis 5, 18, 23, 29, 37 en
// période 1, dans l'ordre des buts) : on ajoute le début de la période (45, 90, 105). Le jeu sans patch n'a pas été
// revu : si aucun but d'une période après la première n'a une minute plus petite que son début, le compte rendu est
// pris comme écrit en minutes du match.
const PERIOD_START = [0, 45, 90, 105];
function readLastMatchEvents(d, L, matches = null) {
  const LAST = L.player + (LAST_MATCH - PLAYER_REC);
  if (LAST + LAST_MATCH_SPAN > d.length) return null;
  const matchKey = d.readUInt32LE(LAST);
  const year = d.readUInt16LE(LAST + 4);
  if (matchKey >= matchEnd(L) || year < 2000 || year > 2100) return null;
  const m = matches?.find((x) => x.key === matchKey);
  if (!m?.played) return { matchKey, goals: [] };
  const onSheet = new Set([...m.homeLineup, ...m.awayLineup].map((e) => e.playerId));
  const goals = [];
  for (let o = LAST + 8; o + 40 <= LAST + LAST_MATCH_SPAN; o += 4) {
    const [first, minute, period, type, , sId, aSlot, aId] = [0, 4, 8, 12, 16, 20, 24, 28].map((k) => d.readUInt32LE(o + k));
    const distance = d.readFloatLE(o + 32);
    if (first > 1 || minute > 130 || period > 5 || type > 15) continue;
    if (!onSheet.has(sId)) continue;
    const noAssist = aSlot === 0xFFFF && aId === 0;
    if (!noAssist && !onSheet.has(aId)) continue;
    if (!(distance > 0.3 && distance < 80)) continue;
    goals.push({ minute, period, scorerId: sId, assistId: noAssist ? null : aId, distance: Math.round(distance), type });
    o += 36; // enregistrement suivant
  }
  const start = (p) => PERIOD_START[p] ?? 0;
  if (goals.some((g) => g.period > 0 && g.minute < start(g.period))) for (const g of goals) g.minute += start(g.period);
  goals.sort((a, b) => a.minute - b.minute); // tri stable : l'ordre du jeu à minute égale
  return { matchKey, goals };
}

// Parcours du joueur avant la saison en cours : premier club, club précédent, date d'arrivée,
// et débuts (en club puis en sélection). Enregistrements de débuts tous les 0x30 octets :
// u32 type (0 club, 2 sélection), u32 année, u32 mois, u32 compétition, u32 équipe, u32 adversaire.
function readDate(d, o) {
  const y = d.readUInt16LE(o), m = d[o + 2], day = d[o + 3];
  return y > 2000 && y < 2100 && m >= 1 && m <= 12 && day >= 1 && day <= 31 ? `${y}-${pad(m)}-${pad(day)}` : null;
}

function readPlayerHistory(d, teams, comps, PC = PLAYER_CLUB) {
  const team = (ref) => (ref === 0xFFFFFFFF ? null : teams.get(ref)?.name || null);
  const year = d.readUInt16LE(PC + 0x3C);
  const history = {
    firstClub: team(d.readUInt32LE(PC + 0x38)),
    previousClub: team(d.readUInt32LE(PC + 0x34)),
    joinedClub: year > 2000 && year < 2100 ? `${year}-${pad(d[PC + 0x3E])}-${pad(d[PC + 0x3F])}` : null,
    debuts: [],
  };
  for (let o = PC + 0x70; o <= PC + 0xA0; o += 0x30) {
    const kind = d.readUInt32LE(o), y = d.readUInt32LE(o + 4), m = d.readUInt32LE(o + 8);
    if ((kind !== 0 && kind !== 2) || y < 2000 || y > 2100 || m < 1 || m > 12) continue;
    history.debuts.push({
      kind: kind === 0 ? 'club' : 'national_team',
      date: `${y}-${pad(m)}`,
      competition: comps.get(d.readUInt32LE(o + 12)) || null,
      team: team(d.readUInt32LE(o + 16)),
      opponent: team(d.readUInt32LE(o + 20)),
    });
  }
  return history;
}

// Offres de contrat reçues par le joueur. La table n'a pas d'adresse fixe (vers 0x1217D8D en vanilla, 0x1282C02 en
// Football Life) : elle suit OFFER_MARKER, premier enregistrement à marqueur + 0x10.
// Enregistrements de 0x30 octets : u16 numéro à +0 (0xFFFF = emplacement libre : le jeu ignore ou efface l'offre),
// u32 ref du club à +4, état à +8 (1 = offre faite au joueur ; 2 = close ; 3 = acceptée, « Contrat planifié » dans le
// jeu : vu pour le Paris FC accepté le dernier jour du mercato, le 31/08/2021), u32 clé de
// carrière à +0x1C, id du joueur à +0x20, salaire / 100 € à +0x24, valeur de transfert du joueur / 100 € à +0x28
// (la même pour tous les clubs), fin du contrat proposé à +0x2C.
// Offres et négociations entre clubs partagent une suite de numéros : le jeu prend le plus petit numéro libre
// (Barry : négo Middlesbrough 0, offre 1, négo Heerenveen 2, offre 4…).
// L'offre d'un autre club n'est affichée par le jeu que si elle a aussi sa négociation (effacée à la fermeture du
// mercato, comme pour Nantes chez Augustin le 03/01/2021) et son bloc de date limite (voir DEADLINES). Une prolongation
// (offre du club actuel) n'a ni l'une ni l'autre ; acceptée, elle disparaît de la table. Acceptée hors mercato
// (Leeds pour Barry), une offre de transfert garde l'état 1 : cette acceptation-là ne se lit pas, seul le transfert
// se voit, au changement de club.
const OFFER_STRIDE = 0x30;
const OFFER_MARKER = Buffer.concat([Buffer.from('74450700', 'hex'), Buffer.alloc(12)]);
const OFFER_MAX = 40;
const OFFER_SEARCH_FROM = 0x1000000;
// Négociations entre clubs : 0xD5B8 octets après la ref du club de la 1re offre, enregistrements de 0x3C :
// u16 numéro à +4, ref du club acheteur à +8, ref du club vendeur à +0x20, id du joueur à +0x28.
const NEGO_FROM_OFFERS = 0xD5B8;
const NEGO_SIZE = 0x3C;
const NEGO_MAX = 64;
// Dates limites des offres d'autres clubs : 0x57F70 octets après le marqueur, 20 blocs de 100 octets
// [00][N][ff ff] puis 8 lignes de 12 octets [u16 numéro d'offre][01][x][date d'arrivée][date limite].
// La date limite est la fermeture du mercato en cours, ou du suivant pour une offre reçue hors mercato
// (Forest le 09/09/2020 : 31/01/2021). Vérifié en jeu le 16/10/2026 : une offre créée n'apparaît qu'avec ce bloc.
const DEADLINES = 0x57F70;
const DEADLINE_BLOCK = 100;
const DEADLINE_BLOCKS = 20;

function readOffers(d, teams, playerId, clubRef, from = OFFER_SEARCH_FROM) {
  const m = d.indexOf(OFFER_MARKER, from);
  if (m < 0) return [];
  const negotiating = new Set();
  for (let k = 0; k < NEGO_MAX; k++) {
    const o = m + 0x14 + NEGO_FROM_OFFERS + k * NEGO_SIZE;
    if (o + NEGO_SIZE > d.length) break;
    if (d.readUInt16LE(o + 4) !== 0xFFFF && d.readUInt32LE(o + 0x28) === playerId) negotiating.add(d.readUInt32LE(o + 8));
  }
  const deadlines = new Map();
  for (let b = 0; b < DEADLINE_BLOCKS; b++) {
    const o = m + DEADLINES + b * DEADLINE_BLOCK;
    if (o + DEADLINE_BLOCK > d.length || d[o] !== 0 || d[o + 2] !== 0xFF || d[o + 3] !== 0xFF) break;
    for (let k = 0; k < 8; k++) {
      const r = o + 4 + k * 12, id = d.readUInt16LE(r);
      if (id !== 0xFFFF && d[r + 2] === 1) deadlines.set(id, { receivedOn: readDate(d, r + 4), deadline: readDate(d, r + 8), dossier: d[o + 1] });
    }
  }
  const offers = [];
  for (let k = 0; k < OFFER_MAX; k++) {
    const o = m + 0x10 + k * OFFER_STRIDE;
    if (o + OFFER_STRIDE > d.length) break;
    const ref = d.readUInt32LE(o + 4);
    if (ref !== 0xFFFFFFFF && !teams.has(ref)) break; // fin de la table
    const id = d.readUInt16LE(o);
    if (id === 0xFFFF || ref === 0xFFFFFFFF || d.readUInt32LE(o + 0x20) !== playerId) continue;
    const open = d[o + 8] === 1 && (ref === clubRef || (negotiating.has(ref) && deadlines.has(id)));
    const planned = d[o + 8] === 3 && ref !== clubRef;
    offers.push({
      slot: k,
      id,
      clubRef: ref,
      club: teams.get(ref).name,
      status: planned ? 'accepted' : open ? 'pending' : 'closed',
      salary: d.readUInt32LE(o + 0x24) * 100,
      amount2: d.readUInt32LE(o + 0x28) * 100,
      contractUntil: readDate(d, o + 0x2C),
      receivedOn: deadlines.get(id)?.receivedOn || null,
      deadline: deadlines.get(id)?.deadline || null,
      // Dossier interne du jeu (N du bloc) : seules les vraies offres en ont un (255 = aucun). Sans dossier,
      // une offre acceptée ne mène jamais au transfert ; avec, on peut la réorienter vers un autre club.
      hasDossier: (deadlines.get(id)?.dossier ?? 0xFF) !== 0xFF,
    });
  }
  return offers;
}

// Salaire du contrat en cours (vérifié : passe de 4 041 500 € à 6 774 900 € quand Depay accepte la prolongation de l'OL).
function readSalary(d, PC = PLAYER_CLUB) {
  const raw = d.readUInt32LE(PC + 0x30);
  return raw > 0 && raw < 10000000 ? raw * 100 : null;
}

// Périodes de mercato du calendrier du jeu : types 3/4/5 = ouverture, veille de la fermeture, fermeture (été) ;
// 6/7/8 = la même chose en hiver. Même place en vanilla et en Football Life.
const WINDOW_EVENTS = { 3: ['ete', 'open'], 4: ['ete', 'eve'], 5: ['ete', 'close'], 6: ['hiver', 'open'], 7: ['hiver', 'eve'], 8: ['hiver', 'close'] };

function readTransferWindows(d, L = { calendar: CALENDAR, calendarDay: CALENDAR_DAY }) {
  const windows = new Map();
  if (L.calendar == null) return [];
  for (let k = 0; k < 365; k++) {
    const o = L.calendar + k * L.calendarDay;
    if (o + L.calendarDay > d.length || !DAY_TAIL.has(d.readUInt32LE(o))) return [];
    for (let e = o + 8; e + 8 <= o + L.calendarDay; e += 8) {
      const type = d.readUInt16LE(e);
      if (type === 0x3F) break;
      const ev = WINDOW_EVENTS[type];
      const date = ev && readDate(d, e + 4);
      if (!date) continue;
      const key = `${ev[0]}-${date.slice(0, 4)}`;
      const w = windows.get(key) || { kind: ev[0] === 'ete' ? 'été' : 'hiver' };
      w[ev[1]] = date;
      windows.set(key, w);
    }
  }
  // Été ou hiver d'après le mois d'ouverture : en MLS (sauvegarde de William, 2026-12-15), le jeu range le mercato de
  // janvier dans les types 3 à 5, ceux de l'été en Europe.
  return [...windows.values()].filter((w) => w.open && w.close)
    .map((w) => ({ ...w, kind: [5, 6, 7, 8, 9].includes(Number(w.open.slice(5, 7))) ? 'été' : 'hiver' }))
    .sort((a, b) => a.open.localeCompare(b.open));
}

// Clubs qui suivent le joueur (liste cachée du jeu, ~« Clubs intéressés ») : 0x56294 octets après la table des
// offres, enregistrements de 0x2C : u32 clé de carrière, u32 id du joueur, u32 ref du club, …, u8 à +0x1D (niveau ?),
// date de début de l'intérêt à +0x20, valeur du joueur pour ce club / 100 € à +0x24, u8 « offre faite » à +0x28.
// Le jeu vide la liste quand le joueur change de club. Vu sur Barry (Forest, Mouqabaram, Guingamp, Twente, Middlesbrough).
const INTERESTS_FROM_OFFERS = 0x56294;
const INTEREST_SIZE = 0x2C;

function readInterests(d, teams, playerId, from = OFFER_SEARCH_FROM) {
  const m = d.indexOf(OFFER_MARKER, from);
  if (m < 0) return [];
  const base = m + 0x14 + INTERESTS_FROM_OFFERS;
  const out = [];
  for (let k = 0; k < 64; k++) {
    const o = base + k * INTEREST_SIZE;
    if (o + INTEREST_SIZE > d.length) break;
    if (d.readUInt32LE(o + 4) !== playerId) continue;
    const club = teams.get(d.readUInt32LE(o + 8));
    if (!club) continue;
    out.push({
      clubRef: club.ref,
      club: club.name,
      since: readDate(d, o + 0x20),
      valuation: d.readUInt32LE(o + 0x24) * 100,
      offerMade: d[o + 0x28] === 1,
      level: d[o + 0x1D],
    });
  }
  return out;
}

// Footballeur de l'année, la récompense du jeu (vue dans Football Life 2027 le 2026-11-09 : Mbappé, 828 points, devant
// Haaland et Vinícius Júnior). Le jeu garde les dernières années dans des emplacements de 0x17D8 octets : u32 numéro de
// l'emplacement (0, 1, 2…), u32 année (0 tant qu'elle n'est pas décernée), puis le podium en enregistrements de 16 octets
// [u32 ?, u32 id du joueur, u32 ref de son club au moment du vote, u32 points], écrit deux fois. L'année de la carrière va
// dans l'emplacement 0, la précédente (créée au début de la carrière) dans le 1.
const POTY_TABLE = 0xBEE290;
const POTY_STRIDE = 0x17D8;
const POTY_SLOTS = 6;
const POTY_PODIUM = 3;
function readPlayerOfYear(d, L = null) {
  const out = [];
  const base = L ? L.player + (POTY_TABLE - PLAYER_REC) : POTY_TABLE;
  for (let k = 0; k < POTY_SLOTS; k++) {
    const o = base + k * POTY_STRIDE;
    if (o + 8 + POTY_PODIUM * 16 > d.length || d.readUInt32LE(o) !== k) break;
    const year = d.readUInt32LE(o + 4);
    if (year < 1990 || year > 2100) continue;
    const podium = [];
    for (let i = 0; i < POTY_PODIUM; i++) {
      const r = o + 8 + i * 16;
      const id = d.readUInt32LE(r + 4);
      if (!id || id === 0xFFFFFFFF) break;
      podium.push({ id, teamRef: d.readUInt32LE(r + 8), points: d.readUInt32LE(r + 12) });
    }
    if (podium.length) out.push({ year, podium });
  }
  return out.sort((a, b) => b.year - a.year);
}

function readCareer(savePath) {
  const file = decryptSave(fs.readFileSync(savePath));
  if (file.fileType !== 'BL') throw new Error(`Ce fichier est une sauvegarde « ${file.fileType} », pas Become a Legend (BL00000000).`);
  const d = file.data;
  const save = readDescription(file.description);
  // Les places des tables : celles du jeu, ou retrouvées dans une sauvegarde agrandie par des modules (layout.js).
  const L = saveLayout(d, { playerName: save.player || null });
  const P = L.player, PC = P + (PLAYER_CLUB - PLAYER_REC);
  const teams = readTeams(d, L);
  const competitions = readCompetitions(d, L);
  const competitionLogos = readCompetitionLogos(d, L);
  const matches = readMatches(d, teams, competitions, L);
  // Date de l'en-tête lisible de deux façons (05/11 : 5 novembre ou 11 mai) : pas avant le dernier match joué, et la
  // plus proche de lui (ou du premier match du monde, en début de carrière).
  if (save.dateOptions) {
    const last = matches.reduce((a, m) => (m.played && m.date > a ? m.date : a), '');
    const anchor = Date.parse(`${last || matches[0]?.date || save.dateOptions[0]}T12:00:00Z`);
    const ok = save.dateOptions.filter((x) => x >= last);
    save.date = (ok.length ? ok : save.dateOptions).sort((a, b) => Math.abs(Date.parse(`${a}T12:00:00Z`) - anchor) - Math.abs(Date.parse(`${b}T12:00:00Z`) - anchor))[0];
    delete save.dateOptions;
  }
  const clubRef = d.readUInt32LE(PC);
  const nationalTeam = teams.get(d.readUInt32LE(PC + 4));
  const history = readPlayerHistory(d, teams, competitions, PC);
  const ghostLines = dropGhostLines(matches, d.readUInt32LE(P), { clubRef, nationalRef: nationalTeam?.ref ?? null, joinedClub: history?.joinedClub || null });
  const clash = numberClash(teams, matches, d.readUInt32LE(P), { ownRefs: [clubRef, nationalTeam?.ref], from: save.date || '' });
  return {
    game: file.gameVersion,
    save,
    // Sauvegarde du jeu sans modules (standard) ou agrandie, et ses places (rapport de problème).
    layout: { standard: L.standard, ...(L.standard ? {} : Object.fromEntries(Object.entries(L).filter(([k]) => k !== 'standard').map(([k, v]) => [k, typeof v === 'number' && v > 0xFFFF ? `0x${v.toString(16)}` : v]))) },
    player: {
      id: d.readUInt32LE(P),
      name: prettyName(cstr(d, P + 8, 61)),
      nationality: nationalTeam?.name || null,
      contractUntil: readDate(d, PC + 0x0C),
      salary: readSalary(d, PC),
      history,
      offers: readOffers(d, teams, d.readUInt32LE(P), clubRef, Math.min(OFFER_SEARCH_FROM, P)),
      interests: readInterests(d, teams, d.readUInt32LE(P), Math.min(OFFER_SEARCH_FROM, P)),
      profile: readPlayerProfile(d, P),
      training: readTraining(d, P - 48),
      // Écran « Poste préféré » du jeu (13 postes : 0 aucune préférence, 1 souhaité, 2 non souhaité) ; null si introuvable.
      positionPrefs: readPreferredPositions(d, P),
      careerStart: L.careerStart != null && d.readUInt32LE(L.careerStart + 0x1C) === d.readUInt32LE(P) ? readDate(d, L.careerStart + 4) : null,
    },
    club: teams.get(clubRef) || { ref: clubRef, name: null },
    // Sélection : son effectif est le groupe convoqué en cours (le jeu le met à jour à chaque rassemblement).
    nationalTeam: nationalTeam || null,
    teams,
    competitions,
    competitionLogos,
    matches,
    // Lignes de son joueur retirées des équipes adverses (dropGhostLines) : noté dans le journal de la synchro.
    ghostLines,
    // Des joueurs d'autres équipes portent son numéro interne (numberClash) : Réglages › Sauvegarde le signale.
    numberClash: clash,
    lastMatchEvents: readLastMatchEvents(d, L, matches),
    transferWindows: readTransferWindows(d, L),
    playerOfYear: readPlayerOfYear(d, L),
  };
}

// Aperçu rapide d'une sauvegarde (joueur, club, date) sans tout déchiffrer.
function peekSave(savePath) {
  const file = decryptSave(fs.readFileSync(savePath), { descriptionOnly: true });
  return { fileType: file.fileType, game: file.gameVersion, ...readDescription(file.description) };
}

// Le nom d'un pays tel que le jeu l'écrit, à la typographie près : « Pays-bas » → « Pays-Bas », « Afrique Du Sud » →
// « Afrique du Sud », « Côte D'Ivoire » → « Côte d'Ivoire ».
const NATION_PARTICLES = new Set(['du', 'de', 'des', 'et', 'la', 'le', 'of', 'and', 'the', 'y', 'e', 'da', 'do', 'dos', 'del']);
function nationLabel(name) {
  const s = String(name || '').trim();
  if (!s) return s;
  let first = true;
  return s.replace(/[\p{L}]+('|’)?/gu, (word, apos, at) => {
    const lead = first; first = false;
    const bare = word.replace(/['’]$/, '').toLowerCase();
    if (!lead && (apos ? bare === 'd' || bare === 'l' : NATION_PARTICLES.has(bare))) return word.toLowerCase();
    return s[at - 1] === '-' || s[at - 1] === ' ' || s[at - 1] === '\'' || s[at - 1] === '’' || lead ? word[0].toUpperCase() + word.slice(1) : word;
  });
}
// Les pays du jeu, pour les listes de La Licence : ses sélections nationales, par ordre alphabétique.
function nationNames(teams) {
  const names = new Set();
  for (const t of teams?.values?.() || []) if (t.national && t.name) names.add(nationLabel(t.name));
  return [...names].sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }));
}

module.exports = { nationLabel, nationNames, readCareer, peekSave, competitionMatches, leagueTable, scorers, prettyName, readPlayerOfYear, headerDates, readTeams, sheetEntry, readCompetitions, dropGhostLines, numberClash, readLastMatchEvents, PLAYER_REC, LAST_MATCH };
