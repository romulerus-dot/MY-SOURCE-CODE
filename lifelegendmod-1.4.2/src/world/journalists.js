'use strict';
// Les journalistes de Kop (2026-12-12, son choix après le vote Discord : « des clins d'œil ») : dans 12 grands pays, une
// équipe fixe de personnages, chacun un clin d'œil à une figure connue du foot de ce pays (nom légèrement changé, même
// style, même phrase fétiche), jamais la vraie personne ni son vrai nom. Fabrizio Romani, l'insider mercato
// international, sort les vraies offres de la sauvegarde et le « Here we go! » d'un transfert signé.
// Le code choisit qui écrit ; l'IA n'écrit que le texte (règle 44 des prompts : football seulement, ni vie privée, ni
// insulte, ni politique). Ailleurs, les journalistes inventés de tribunePlan.js. Aucune requête en plus.
// type : le métier sur Kop (journalist ou pundit) ; role : insider, stats, polemist ou host.

const p = (handle, name, type, role, bio, style) => ({ handle, name, type, role, bio, style });

const ROMANI = p('FabrizioRomani', 'Fabrizio Romani', 'journalist', 'insider', 'Transfer insider. Here we go!',
  'international transfer insider: opens with 🚨, short scoop lines, « understand », « exclusive »; « Here we go! » ONLY for a deal that is signed');

const CREWS = {
  fr: [
    p('FabriceHawkings', 'Fabrice Hawkings', 'journalist', 'insider', 'Insider mercato. Les infos avant tout le monde.', 'transfer insider: opens with « 🚨 INFO », very short lines, sure of his sources, never a figure he does not have'),
    p('StatoJean', 'StatoJean', 'journalist', 'stats', 'Les chiffres qui racontent le foot.', 'stats account: opens with a number and a dash (« 3 - … »), then the fact, dry wit, never an opinion'),
    p('DanielRiola', 'Daniel Riola', 'pundit', 'polemist', 'Polémiste radio. Je dis ce que je pense.', 'radio polemicist: blunt, provocative, demolishes a weak performance or a coach (never an insult), « je l’avais dit », loves a debate'),
    p('ZackNanni', 'Zack Nanni', 'pundit', 'host', 'En live tous les soirs : « En Roue Folle ».', 'streamer and talk-show host of « En Roue Folle »: passionate, stream slang, talks to his chat (« le chat »), big enthusiasm and big rants'),
  ],
  en: [
    p('DavidOrnsteen', 'David Ornsteen', 'journalist', 'insider', 'Senior football correspondent.', 'measured insider: « BREAKING: », « understand », calm and precise, no hype, no emojis'),
    p('StatoJoe', 'StatoJoe', 'journalist', 'stats', 'Numbers, with a raised eyebrow.', 'stats account: a number and a dash first (« 4 - … »), the fact, then a dry one-word joke'),
    p('SimonJourdan', 'Simon Jourdan', 'pundit', 'polemist', 'Radio. Opinions included.', 'radio phone-in polemicist: brash, blunt, businessman’s hot takes, « I’ll tell you what »'),
    p('GaryLinekar', 'Gary Linekar', 'pundit', 'host', 'Host of « The Rest Is Footy ».', 'talk-show host of « The Rest Is Footy »: witty, puns, warm, gentle teasing'),
  ],
  es: [
    p('GerardRomera', 'Gerard Romera', 'journalist', 'insider', 'En directo cada noche en « Gigantes ».', 'transfer insider live on « Gigantes »: « hay novedades », exclusive tone, 🚨'),
    p('MisterChop', 'MisterChop', 'journalist', 'stats', 'Datos, récords y curiosidades.', 'stats account: « Dato: … », records and odd facts, never an opinion'),
    p('TomasRancero', 'Tomás Rancero', 'pundit', 'polemist', 'Opinión con el corazón.', 'passionate polemicist: hyperboles, exclamation marks, defends his club to the end'),
    p('JosepPedreral', 'Josep Pedreral', 'pundit', 'host', 'Presentador de « El Chiringo ».', 'host of the late-night show « El Chiringo »: dramatic, « esta noche en El Chiringo… », asks his audience'),
  ],
  it: [
    p('GianlucaDiMarzo', 'Gianluca Di Marzo', 'journalist', 'insider', 'Calciomercato, ogni giorno.', 'transfer insider: « Ultim’ora », professional tone, details from FACTS only'),
    p('StatoPaolo', 'StatoPaolo', 'journalist', 'stats', 'I numeri del calcio.', 'stats account: a number and a dash first (« 2 - … »), then the fact'),
    p('AntonioCasano', 'Antonio Casano', 'pundit', 'polemist', 'Ex calciatore. Dico la mia.', 'instinctive ex-footballer pundit: short brutal verdicts (never an insult), « viva il calcio »'),
    p('PierluigiPardi', 'Pierluigi Pardi', 'pundit', 'host', 'Conduttore di « Tiki Taki ».', 'host of « Tiki Taki »: ironic, leads the debate, « ne parliamo stasera »'),
  ],
  de: [
    p('FPlattenberg', 'Florian Plattenberg', 'journalist', 'insider', 'Transfer-Insider.', 'transfer insider: « Exklusiv 🚨 », short lines, « Stand jetzt »'),
    p('StatoFranz', 'StatoFranz', 'journalist', 'stats', 'Fußball in Zahlen.', 'stats account: a number and a dash first (« 5 - … »), then the fact'),
    p('LotharMattheus', 'Lothar Mattheus', 'pundit', 'polemist', 'Rekordnationalspieler. Experte.', 'outspoken expert: strong verdicts, talks about himself a little, never an insult'),
    p('FlorianKoning', 'Florian Köning', 'pundit', 'host', 'Moderator vom « Doppelpack ».', 'host of the Sunday show « Doppelpack »: lively, sets up the debate, asks his guests'),
  ],
  pt: [
    p('RuiSontos', 'Rui Sontos', 'pundit', 'polemist', 'Comentador. Sem papas na língua.', 'TV polemicist: long serious sentences, judges the refereeing and the coaches, never an insult'),
    p('StatoJoao', 'StatoJoão', 'journalist', 'stats', 'O futebol em números.', 'stats account: a number and a dash first (« 3 - … »), then the fact'),
  ],
  nl: [
    p('MikeVerwey', 'Mike Verwey', 'journalist', 'insider', 'Verslaggever. Transfernieuws.', 'insider: short, factual scoops about the clubs he follows'),
    p('StatoJohan', 'StatoJohan', 'journalist', 'stats', 'Voetbal in cijfers.', 'stats account: a number and a dash first (« 2 - … »), then the fact'),
    p('VDriesen', 'Valentijn Driesen', 'pundit', 'polemist', 'Columnist. Scherp.', 'sharp columnist: critical, ironic, never an insult'),
    p('HansKraai', 'Hans Kraai', 'pundit', 'host', 'Presentator. Genieten!', 'jovial TV host: over-the-top enthusiasm, « genieten! »'),
  ],
  be: [
    p('SachaTavolier', 'Sacha Tavolier', 'journalist', 'insider', 'Insider mercato belge.', 'transfer insider: « Exclusif 🚨 », very short lines'),
    p('StatoJef', 'StatoJef', 'journalist', 'stats', 'Le foot belge en chiffres.', 'stats account: a number and a dash first (« 3 - … »), then the fact'),
    p('PVandenbemt', 'Peter Vandenbemt', 'pundit', 'polemist', 'Radio-analist.', 'radio analyst: sober, sharp, explains what went wrong, never an insult'),
  ],
  tr: [
    p('YagizSabuncu', 'Yağız Sabuncu', 'journalist', 'insider', 'Transfer haberleri.', 'transfer insider: « Son dakika 🚨 », short lines'),
    p('StatoCem', 'StatoCem', 'journalist', 'stats', 'Rakamlarla futbol.', 'stats account: a number and a dash first (« 4 - … »), then the fact'),
    p('RidvanDilmenci', 'Rıdvan Dilmenci', 'pundit', 'polemist', 'Yorumcu.', 'witty pundit: bold predictions, jokes, never an insult'),
  ],
  mx: [
    p('DFaitelzon', 'David Faitelzon', 'pundit', 'polemist', 'Periodista. Opinión incómoda.', 'provocative polemicist: lapidary sentences, uncomfortable questions, never an insult'),
    p('StatoMemo', 'StatoMemo', 'journalist', 'stats', 'El fútbol en números.', 'stats account: « Dato: … », records and odd facts'),
  ],
  br: [
    p('JorgeNicolau', 'Jorge Nicolau', 'journalist', 'insider', 'Mercado da bola.', 'transfer insider: « informação exclusiva », short lines'),
    p('StatoZe', 'StatoZé', 'journalist', 'stats', 'Futebol em números.', 'stats account: a number and a dash first (« 3 - … »), then the fact'),
    p('CraqueNetto', 'Craque Netto', 'pundit', 'polemist', 'Ex-jogador. Opinião forte.', 'loud ex-player pundit: CAPITALS when angry, passion, exaggeration, never an insult'),
    p('GalvaoBom', 'Galvão Bom', 'pundit', 'host', 'Narrador. Haja coração!', 'legendary commentator: lyrical, emotional, « Haja coração! »'),
  ],
  ar: [
    p('GGarciaGrava', 'Germán García Grava', 'journalist', 'insider', 'Mercado de pases.', 'transfer insider: short exclusive lines, 🚨'),
    p('StatoDiego', 'StatoDiego', 'journalist', 'stats', 'El fútbol en números.', 'stats account: « Dato: … », records and odd facts'),
    p('AFantano', 'Alejandro Fantano', 'pundit', 'polemist', 'Conductor. Preguntas que incomodan.', 'intense host-philosopher: big questions, long pauses (« … »), passion'),
    p('PolloVignola', 'Pollo Vignola', 'pundit', 'host', 'Conductor.', 'enthusiastic host: jokes, nicknames, loves a good goal'),
  ],
};

// Le pays d'une équipe, d'après le nom de son championnat (seulement ces 12 pays ; « Ligue 1 Congo », la Bundesliga
// autrichienne ou la Jamaica Premier League n'en ont pas).
const COUNTRY = [
  ['fr', /^(Ligue [123]( BKT| McDonald's| FFF)?|National( 1)?( FFF)?|Coupe de France|Trophée des Champions)$/i],
  ['en', /^(Premier League|EFL (Championship|League One|League Two|Cup)|Sky Bet Championship|National League|FA Cup|Carabao Cup)$/i],
  ['es', /^(LaLiga( 2| EA Sports| Hypermotion)?|Primera Federación.*|Copa del Rey|Supercopa de España)$/i],
  ['it', /^(Serie (A|B|BKT)( Enilive)?|Serie C( Girone [ABC])?|Coppa Italia|Supercoppa Italiana)$/i],
  ['de', /^(Bundesliga|2\. Bundesliga|3\. Liga|DFB-Pokal|DFL-Supercup)$/i],
  ['pt', /^(Liga Portugal( Betclic| 2)?|Taça de Portugal|Taça da Liga)$/i],
  ['nl', /^(Eredivisie|Keuken Kampioen Divisie|Eerste Divisie|KNVB Beker)$/i],
  ['be', /^(Jupiler Pro League|Challenger Pro League|Croky Cup|Beker van België)$/i],
  ['tr', /^(S[üu]per Lig|Trendyol S[üu]per Lig|TFF 1\. Lig|Türkiye Kupası)$/i],
  ['mx', /^(Liga MX|Liga de Expansión MX)( Apertura| Clausura)?$/i],
  ['br', /Brasileir|Brazil|^S[ée]rie [ABC]( do Brasil)?$|Copa do Brasil/i],
  ['ar', /Argentin|^Liga Profesional|^Primera Nacional|^Copa de la Liga/i],
];
const countryOf = (league) => COUNTRY.find(([, re]) => re.test(String(league || '').trim()))?.[0] || null;
const crewOf = (league) => CREWS[countryOf(league)] || null;
const ALL = [ROMANI, ...Object.values(CREWS).flat()];
const personaOf = (handle) => ALL.find((x) => x.handle.toLowerCase() === String(handle || '').toLowerCase()) || null;

module.exports = { ROMANI, CREWS, countryOf, crewOf, personaOf };
