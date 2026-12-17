'use strict';
// Style de jeu d'une équipe : les 7 consignes oui/non de chaque tactique, juste après ses 3 phases de formation
// (99 octets), une par octet, dans l'ordre de l'écran du jeu « Plan de jeu › Tactiques définies ».
// Vérifié en jeu le 16/11/2026 (Football Life 2027, Watford) : les octets 0, 2, 4 et 6 inversés dans les 5 tactiques
// du club ont changé exactement les lignes 1, 3, 5 et 7 de l'écran (Contre-attaque → Jeu de possession, Centre →
// Écarté, Pressing attaquants → Défense totale, Prudent → Agressif). Les mots des valeurs 1, 3 et 5 non vues à
// l'écran (Passe longue, Flexible, Centre) suivent les consignes de PES 2021.
// L'écran du jeu montre la 1re tactique de l'entraîneur (fiche de l'entraîneur +0x48), pas la tactique A du club.
//
// Puis les 3 curseurs de 1 à 10, aux octets 41, 43 et 44 après les consignes. Vérifié en jeu le 15/12/2026 (Football
// Life 2027, Jong KAA Gent) : 2, 9 et 4 écrits dans la 1re tactique de l'entraîneur, l'écran a montré 2 barres sur 10
// pour « Distance de soutien », 9 pour « Ligne défensive », 4 pour « Bloc équipe ». La 2e tactique de l'entraîneur
// (et la tactique B du club) est sa variante défensive : mêmes consignes, curseurs décalés (+1, −2, +1 en général).
// Un style lu a donc 10 valeurs (7 consignes puis 3 curseurs), ou 7 quand les curseurs sont illisibles.

const STYLE_AT = 99;
// [clé, nom de la consigne à l'écran, [valeur 0, valeur 1], noms anglais pour l'IA]
const STYLE = [
  ['attacking_style', 'Style offensif', ['Contre-attaque', 'Jeu de possession'], ['attacking style', ['counter attack', 'possession game']]],
  ['build_up', 'Construction', ['Passe longue', 'Passe courte'], ['build-up', ['long passes', 'short passes']]],
  ['attacking_area', 'Zone d’attaque', ['Écarté', 'Centre'], ['attacking area', ['wide', 'centre']]],
  ['positioning', 'Placement', ['Conserver la formation', 'Flexible'], ['positioning', ['maintain formation', 'flexible']]],
  ['defensive_style', 'Style défensif', ['Pressing attaquants', 'Défense totale'], ['defensive style', ['frontline pressure', 'all-out defence']]],
  ['containment_area', 'Zone de pressing', ['Centre', 'Écarté'], ['containment area', ['middle', 'wide']]],
  ['pressuring', 'Pressing constant', ['Agressif', 'Prudent'], ['pressuring', ['aggressive', 'conservative']]],
];
// [clé, nom à l'écran, octet après les consignes, nom anglais pour l'IA] ; valeurs de 1 à 10.
const SLIDERS = [
  ['support_range', 'Distance de soutien', 41, 'support range'],
  ['defensive_line', 'Ligne défensive', 43, 'defensive line'],
  ['compactness', 'Bloc équipe', 44, 'compactness'],
];
const N = STYLE.length, FULL = N + SLIDERS.length;

const isSlider = (x) => Number.isInteger(x) && x >= 1 && x <= 10;
const validStyle = (v) => Array.isArray(v) && (v.length === N || v.length === FULL) && v.every((x, i) => (i < N ? x === 0 || x === 1 : isSlider(x)));

// Les consignes (et les curseurs) d'une tactique commençant à `at`, ou null si ces octets ne sont pas des oui/non.
function readStyle(d, at) {
  const s = at + STYLE_AT;
  if (at < 0 || s + STYLE.length > d.length) return null;
  const v = [...d.subarray(s, s + STYLE.length)];
  if (!validStyle(v)) return null;
  const sliders = SLIDERS.map(([, , o]) => (s + o < d.length ? d[s + o] : 0));
  return sliders.every(isSlider) ? [...v, ...sliders] : v;
}

function writeStyle(d, at, values) {
  if (!validStyle(values)) throw new Error('Style de jeu illisible.');
  values.forEach((v, i) => { d[at + STYLE_AT + (i < N ? i : SLIDERS[i - N][2])] = v; });
}

// Le style `values` correspond-il à ce qui est lu (les curseurs ne comptent que si `values` en a) ?
const sameStyle = (read, values) => Array.isArray(read) && read.length >= values.length && values.every((v, i) => read[i] === v);

// Ce que coûte un changement : 1 par consigne, et par curseur 1 pour 1 à 3 crans, 2 pour 4 à 6, 3 au-delà.
function styleCost(values, previous) {
  if (!validStyle(values) || !validStyle(previous) || values.length !== previous.length) return null;
  return values.reduce((n, v, i) => n + (i < N ? Number(v !== previous[i]) : Math.ceil(Math.abs(v - previous[i]) / 3)), 0);
}
// Le plus cher possible depuis `previous` (chaque curseur poussé à son bout le plus loin).
const maxStyleCost = (previous) => (validStyle(previous) ? N + previous.slice(N).reduce((n, x) => n + Math.ceil(Math.max(x - 1, 10 - x) / 3), 0) : 0);
// Un style qui coûte exactement `n` depuis `previous` (pour la table des chances), ou null si c'est hors d'atteinte :
// d'abord les consignes, puis les curseurs, chacun vers son bout le plus loin.
function styleWithCost(previous, n) {
  if (!validStyle(previous) || n < 0 || n > maxStyleCost(previous)) return null;
  const v = previous.map((x, i) => (i < N && i < n ? 1 - x : x));
  let left = Math.max(0, n - N);
  for (let i = N; i < v.length && left > 0; i++) {
    const room = Math.max(v[i] - 1, 10 - v[i]), c = Math.min(left, Math.ceil(room / 3));
    const step = Math.min(room, 3 * c - 2);
    v[i] += v[i] - 1 >= 10 - v[i] ? -step : step;
    left -= c;
  }
  return v;
}

// Pour l'IA : les réglages qui changent, en anglais (« attacking style: possession game (was counter attack) »,
// « defensive line: 8/10 (was 6/10) »).
function styleChangesEn(values, previous) {
  if (!validStyle(values)) return [];
  return values.flatMap((v, i) => {
    if (previous && previous[i] === v) return [];
    if (i >= N) return [`${SLIDERS[i - N][3]}: ${v}/10${previous && isSlider(previous[i]) ? ` (was ${previous[i]}/10)` : ''}`];
    const [name, words] = STYLE[i][3];
    return [`${name}: ${words[v]}${previous ? ` (was ${words[previous[i]]})` : ''}`];
  });
}
const styleEn = (values) => (validStyle(values) ? Object.fromEntries(values.map((v, i) => (i < N ? [STYLE[i][0], STYLE[i][3][1][v]] : [SLIDERS[i - N][0], `${v}/10`]))) : null);

module.exports = { STYLE, SLIDERS, STYLE_AT, validStyle, readStyle, writeStyle, sameStyle, styleCost, maxStyleCost, styleWithCost, styleChangesEn, styleEn };
