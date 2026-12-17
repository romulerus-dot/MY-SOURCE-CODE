'use strict';
// Les stars du football sur Kop (idée d'un joueur, 2026-11-28) : les grands joueurs de la base du jeu réagissent quand
// son post parle d'eux (« une bicyclette à la Ronaldo » : Ronaldo répond), et le soutiennent après une longue blessure.
// Leur compte Kop : leur nom suivi de « KOP » (@LeoMessiKOP, @ColePalmerKOP), certifié, comme il l'a demandé.
// Le niveau des joueurs ne se lit pas dans la base du jeu : la liste ci-dessous dit qui est une star et à quel point
// (3 : icône mondiale, 2 : superstar, 1 : star). Seules celles que la synchro trouve dans un effectif du monde de sa
// carrière sont gardées (state.stars), avec leur club du moment. Le joueur de l'année de son monde s'y ajoute.
// Qui répond est décidé par le code, selon sa notoriété face à la leur : pas de requête en plus.

const { slugHandle } = require('./mentions');

// [nom, niveau, { handle : base du pseudo si ce n'est pas le nom, aka : façons de les citer dans un post }]
// aka : seulement des mots sans ambiguïté (pas « Silva », « Jesus », « Rice », « Dias », ni « Doué » ou « Sané », que les
// accents retirés confondent avec « doué » et « sane »).
const STARS = [
  ['Lionel Messi', 3, { handle: 'LeoMessi', aka: ['Messi', 'Leo Messi'] }],
  ['Cristiano Ronaldo', 3, { aka: ['Ronaldo', 'CR7'] }],
  ['Kylian Mbappé', 3, { aka: ['Mbappé', 'Mbappe', 'KM7'] }],
  ['Erling Haaland', 3, { aka: ['Haaland'] }],
  ['Vinícius Júnior', 3, { handle: 'ViniJr', aka: ['Vinícius', 'Vinicius', 'Vini Jr', 'Vini'] }],
  ['Lamine Yamal', 3, { aka: ['Yamal'] }],
  ['Jude Bellingham', 3, { aka: ['Bellingham'] }],
  ['Mohamed Salah', 3, { handle: 'MoSalah', aka: ['Salah', 'Mo Salah'] }],
  ['Neymar', 3, { handle: 'NeymarJr', aka: ['Neymar'] }],
  ['Harry Kane', 3, { aka: ['Kane'] }],
  ['Kevin De Bruyne', 2, { aka: ['De Bruyne', 'KDB'] }],
  ['Robert Lewandowski', 2, { aka: ['Lewandowski', 'Lewy'] }],
  ['Rodri', 2, { aka: ['Rodri'] }],
  ['Pedri', 2, { aka: ['Pedri'] }],
  ['Bukayo Saka', 2, { aka: ['Saka'] }],
  ['Phil Foden', 2, { aka: ['Foden'] }],
  ['Cole Palmer', 2, { aka: ['Palmer'] }],
  ['Florian Wirtz', 2, { aka: ['Wirtz'] }],
  ['Jamal Musiala', 2, { aka: ['Musiala'] }],
  ['Federico Valverde', 2, { aka: ['Valverde', 'Fede Valverde'] }],
  ['Raphinha', 2, { aka: ['Raphinha'] }],
  ['Lautaro Martínez', 2, { aka: ['Lautaro'] }],
  ['Antoine Griezmann', 2, { aka: ['Griezmann', 'Grizi'] }],
  ['Ousmane Dembélé', 2, { aka: ['Dembélé', 'Dembele'] }],
  ['Achraf Hakimi', 2, { aka: ['Hakimi'] }],
  ['Virgil van Dijk', 2, { aka: ['Van Dijk', 'VVD'] }],
  ['Thibaut Courtois', 2, { aka: ['Courtois'] }],
  ['Son Heung-min', 2, { handle: 'SonHeungmin', aka: ['Son Heung-min', 'Heung-min Son'] }],
  ['Luka Modrić', 2, { aka: ['Modrić', 'Modric'] }],
  ['Khvicha Kvaratskhelia', 2, { aka: ['Kvaratskhelia', 'Kvara'] }],
  ['Victor Osimhen', 2, { aka: ['Osimhen'] }],
  ['Martin Ødegaard', 2, { handle: 'MartinOdegaard', aka: ['Ødegaard', 'Odegaard'] }],
  ['Declan Rice', 2, { aka: ['Declan Rice'] }],
  ['Bruno Fernandes', 2, { aka: ['Bruno Fernandes'] }],
  ['Alexander Isak', 2, { aka: ['Isak'] }],
  ['Michael Olise', 2, { aka: ['Olise'] }],
  ['Julián Álvarez', 2, { aka: ['Julián Álvarez', 'Julian Alvarez', 'La Araña'] }],
  ['Nico Williams', 2, { aka: ['Nico Williams'] }],
  ['Joshua Kimmich', 2, { aka: ['Kimmich'] }],
  ['William Saliba', 2, { aka: ['Saliba'] }],
  ['Karim Benzema', 2, { aka: ['Benzema', 'KB9'] }],
  ['Gianluigi Donnarumma', 2, { aka: ['Donnarumma', 'Gigio'] }],
  ['Alisson Becker', 2, { aka: ['Alisson'] }],
  ['Rafael Leão', 2, { aka: ['Rafael Leão', 'Rafael Leao'] }],
  ['Viktor Gyökeres', 2, { aka: ['Gyökeres', 'Gyokeres'] }],
  ['Trent Alexander-Arnold', 2, { aka: ['Alexander-Arnold', 'Trent'] }],
  ['Luis Díaz', 2, { aka: ['Luis Díaz', 'Luis Diaz'] }],
  ['Désiré Doué', 2, { aka: ['Désiré Doué', 'Desire Doue'] }],
  ['Vitinha', 2, { aka: ['Vitinha'] }],
  ['João Neves', 2, { aka: ['João Neves', 'Joao Neves'] }],
  ['Nuno Mendes', 2, { aka: ['Nuno Mendes'] }],
  ['Paulo Dybala', 1, { aka: ['Dybala'] }],
  ['Ángel Di María', 1, { aka: ['Di María', 'Di Maria'] }],
  ['Sadio Mané', 1, { aka: ['Sadio Mané', 'Sadio Mane'] }],
  ['N\'Golo Kanté', 1, { aka: ['Kanté', 'Kante'] }],
  ['Riyad Mahrez', 1, { aka: ['Mahrez'] }],
  ['Bernardo Silva', 1, { aka: ['Bernardo Silva'] }],
  ['Rúben Dias', 1, { aka: ['Rúben Dias', 'Ruben Dias'] }],
  ['Kai Havertz', 1, { aka: ['Havertz'] }],
  ['Marcus Rashford', 1, { aka: ['Rashford'] }],
  ['Dani Olmo', 1, { aka: ['Dani Olmo'] }],
  ['Frenkie de Jong', 1, { aka: ['Frenkie de Jong', 'Frenkie'] }],
  ['Rodrygo', 1, { aka: ['Rodrygo'] }],
  ['Endrick', 1, { aka: ['Endrick'] }],
  ['Eduardo Camavinga', 1, { aka: ['Camavinga'] }],
  ['Aurélien Tchouaméni', 1, { aka: ['Tchouaméni', 'Tchouameni'] }],
  ['Dušan Vlahović', 1, { aka: ['Vlahović', 'Vlahovic'] }],
  ['Kenan Yıldız', 1, { aka: ['Yıldız', 'Yildiz'] }],
  ['Arda Güler', 1, { aka: ['Arda Güler', 'Arda Guler'] }],
  ['Nicolò Barella', 1, { aka: ['Barella'] }],
  ['Alessandro Bastoni', 1, { aka: ['Bastoni'] }],
  ['Hakan Çalhanoğlu', 1, { aka: ['Çalhanoğlu', 'Calhanoglu'] }],
  ['Ademola Lookman', 1, { aka: ['Lookman'] }],
  ['Theo Hernández', 1, { aka: ['Theo Hernández', 'Theo Hernandez'] }],
  ['Christian Pulisic', 1, { aka: ['Pulisic'] }],
  ['Benjamin Šeško', 1, { aka: ['Šeško', 'Sesko'] }],
  ['Xavi Simons', 1, { aka: ['Xavi Simons'] }],
  ['Mason Greenwood', 1, { aka: ['Greenwood'] }],
  ['Ollie Watkins', 1, { aka: ['Ollie Watkins'] }],
  ['Gabriel Martinelli', 1, { aka: ['Martinelli'] }],
  ['Darwin Núñez', 1, { aka: ['Darwin Núñez', 'Darwin Nunez'] }],
  ['Cody Gakpo', 1, { aka: ['Gakpo'] }],
  ['Dominik Szoboszlai', 1, { aka: ['Szoboszlai'] }],
  ['Alexis Mac Allister', 1, { aka: ['Mac Allister'] }],
  ['Enzo Fernández', 1, { aka: ['Enzo Fernández', 'Enzo Fernandez'] }],
  ['Moisés Caicedo', 1, { aka: ['Caicedo'] }],
  ['Bruno Guimarães', 1, { aka: ['Bruno Guimarães', 'Bruno Guimaraes'] }],
  ['Anthony Gordon', 1, { aka: ['Anthony Gordon'] }],
  ['Jack Grealish', 1, { aka: ['Grealish'] }],
  ['Mike Maignan', 1, { aka: ['Maignan', 'Magic Mike'] }],
  ['Bradley Barcola', 1, { aka: ['Barcola'] }],
  ['Warren Zaïre-Emery', 1, { aka: ['Zaïre-Emery', 'Zaire-Emery', 'WZE'] }],
  ['Rayan Cherki', 1, { aka: ['Cherki'] }],
  ['Hugo Ekitike', 1, { aka: ['Ekitike', 'Ekitiké'] }],
  ['Jonathan David', 1, { aka: ['Jonathan David'] }],
  ['Kingsley Coman', 1, { aka: ['Coman'] }],
  ['Leroy Sané', 1, { aka: ['Leroy Sané', 'Leroy Sane'] }],
  ['Pedro Neto', 1, { aka: ['Pedro Neto'] }],
  ['Jérémy Doku', 1, { aka: ['Doku'] }],
  ['Josko Gvardiol', 1, { aka: ['Gvardiol'] }],
  ['Jan Oblak', 1, { aka: ['Oblak'] }],
  ['M. ter Stegen', 1, { handle: 'MarcAndreterStegen', aka: ['ter Stegen'] }],
  ['Emiliano Martínez', 1, { aka: ['Dibu', 'Emi Martínez', 'Emi Martinez'] }],
  ['Mauro Icardi', 1, { aka: ['Icardi'] }],
  ['Victor Boniface', 1, { aka: ['Boniface'] }],
  ['Serhou Guirassy', 1, { aka: ['Guirassy'] }],
  ['Mason Mount', 1, { aka: ['Mason Mount'] }],
  ['Raheem Sterling', 1, { aka: ['Sterling'] }],
];

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[ıİ]/g, 'i').replace(/[øØ]/g, 'o').replace(/[đĐ]/g, 'd').replace(/[łŁ]/g, 'l').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
// Le pseudo : le nom sans accents ni espaces (Ø, ı, đ, ł translittérés, sinon slugHandle les perdrait), puis « KOP ».
const handleOf = (name, base) => `${slugHandle(String(base || name).replace(/Ø/g, 'O').replace(/ø/g, 'o').replace(/ı/g, 'i').replace(/İ/g, 'I').replace(/[đĐ]/g, 'd').replace(/[łŁ]/g, 'l'))}KOP`;
const starList = () => STARS.filter(([, tier]) => tier > 0);

// À la synchro : les stars présentes dans un effectif du monde de sa carrière, avec leur club du moment.
// teams : Map ref → { name, roster: [ids] } ; nameOf(id) → nom affiché ; leagueOf(club) → son championnat (ou null) ;
// extra : [{ name, why }] joueurs du moment de son monde (joueur de l'année…), ajoutés au niveau 1 s'ils n'y sont pas.
function worldStars({ teams, nameOf, leagueOf = () => null, me = null, extra = [] }) {
  const clubOf = new Map();
  for (const t of teams?.values?.() || []) {
    if (t.national) continue;
    for (const id of t.roster || []) {
      const n = nameOf(id);
      if (n && !clubOf.has(norm(n))) clubOf.set(norm(n), { name: n, club: t.name });
    }
  }
  const out = [];
  const seen = new Set([norm(me)]);
  const push = (name, tier, opts = {}) => {
    const hit = clubOf.get(norm(name));
    if (!hit || seen.has(norm(hit.name))) return;
    seen.add(norm(hit.name));
    out.push({ name: hit.name, handle: handleOf(hit.name, opts.handle), tier, club: hit.club, league: leagueOf(hit.club) || null, aka: opts.aka || [], ...(opts.why ? { why: opts.why } : {}) });
  };
  for (const [name, tier, opts] of starList()) push(name, tier, opts);
  for (const e of extra) if (e?.name) push(e.name, 1, { why: e.why });
  return out;
}

// Les stars citées dans un texte : par leur pseudo Kop (@…KOP), leur nom complet ou l'un de leurs surnoms (mot entier).
function starsIn(text, stars) {
  const t = ` ${norm(text)} `;
  const handles = new Set([...String(text || '').matchAll(/@(\w{2,30})/g)].map((m) => m[1].toLowerCase()));
  return (stars || []).filter((s) => handles.has(s.handle.toLowerCase())
    || [s.name, ...(s.aka || [])].some((a) => norm(a).length >= 3 && t.includes(` ${norm(a)} `)));
}

// Chances qu'une star réponde (ou aime) son post, selon ses abonnés à lui face à son niveau à elle : une icône mondiale
// répond rarement à un inconnu. Son club, son championnat ou son prochain adversaire rapprochent.
const REPLY = { 3: [[1e7, 0.6], [1e6, 0.3], [1e5, 0.1], [0, 0.03]], 2: [[5e6, 0.7], [5e5, 0.45], [5e4, 0.2], [0, 0.06]], 1: [[2e6, 0.8], [2e5, 0.6], [2e4, 0.35], [0, 0.12]] };
function starOdds(star, { followers = 0, league = null, club = null, opponent = null } = {}) {
  const row = REPLY[star.tier] || REPLY[1];
  let reply = row.find(([min]) => followers >= min)[1];
  if (club && star.club === club) reply = 1;
  else if (opponent && star.club === opponent) reply = Math.min(0.9, reply * 2);
  else if (league && star.league === league) reply = Math.min(0.85, reply * 1.5);
  return { reply, like: Math.min(0.9, reply * 2 + 0.05) };
}

// Ce que fait chaque star citée : 'reply' (elle répond, écrit par l'IA dans la requête des réponses), 'like' ou rien.
function starReactions(stars, ctx, rand = Math.random) {
  return stars.map((s) => {
    const o = starOdds(s, ctx);
    const r = rand();
    return { star: s, act: r < o.reply ? 'reply' : r < o.like ? 'like' : 'silence' };
  });
}

// Longue blessure : qui le soutient sous son post. Ses coéquipiers toujours ; des stars s'il est connu (d'abord celles
// de son championnat), sinon des joueurs des autres clubs de son championnat.
const LONG_INJURY_DAYS = 45;
function supportCast({ injuredDays = 0, followers = 0, teammates = [], stars = [], leaguePlayers = [], league = null, club = null }, rand = Math.random) {
  if (injuredDays < LONG_INJURY_DAYS) return [];
  const pick = (list, n) => [...list].sort(() => rand() - 0.5).slice(0, n);
  const out = pick(teammates, 3).map((p) => ({ ...p, why: 'teammate' }));
  const famous = followers >= 1e6 ? 3 : followers >= 2e5 ? 2 : followers >= 5e4 ? 1 : 0;
  const near = stars.filter((s) => s.club !== club).sort((a, b) => (b.league === league) - (a.league === league) || b.tier - a.tier);
  const fitting = near.filter((s) => (s.tier === 3 ? followers >= 1e6 : s.tier === 2 ? followers >= 2e5 : true));
  out.push(...pick(fitting.slice(0, 8), famous).map((s) => ({ name: s.name, handle: s.handle, team: s.club, why: 'star' })));
  if (famous < 2) out.push(...pick(leaguePlayers.filter((p) => p.team !== club), 2 - famous).map((p) => ({ ...p, why: 'league' })));
  return out;
}

module.exports = { STARS, worldStars, starsIn, starOdds, starReactions, supportCast, handleOf, LONG_INJURY_DAYS, norm };
