'use strict';
// Posts écrits par LifeLegend pour sa retraite (src/world/retirement.js), dans les 8 langues : le merci de son dernier
// club et l'hommage de son club de cœur (plaque, maillot retiré, statue).
// v : { player, apps, goals, seasons, trophies, shirt }

const ruPl = (n, one, few, many) => { const a = Math.abs(Number(n)) % 100, b = a % 10; return a > 10 && a < 20 ? many : b === 1 ? one : b >= 2 && b <= 4 ? few : many; };
const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`;

const T = {
  fr: {
    thanks: (v) => (v.apps ? `Merci pour tout, ${v.player}.\n\n${pl(v.apps, 'match', 'matchs')}, ${pl(v.goals, 'but', 'buts')}${v.seasons > 1 ? ` et ${v.seasons} saisons` : ''} sous nos couleurs. Bonne retraite, et à bientôt au stade.` : `Merci pour tout, ${v.player}. Bonne retraite.`),
    statue: (v) => `Une statue de ${v.player} sera érigée devant notre stade.`,
    shirt: (v) => (v.shirt ? `Le numéro ${v.shirt} ne sera plus jamais porté au club : il reste à ${v.player}.` : `Le maillot de ${v.player} est retiré : plus personne ne portera son numéro au club.`),
    plaque: (v) => `Le nom de ${v.player} sera gravé sur une plaque dans le couloir du stade.`,
    tail: (v) => `${pl(v.seasons, 'saison', 'saisons')}${v.trophies ? ` et ${pl(v.trophies, 'titre', 'titres')}` : ''} chez nous. Merci.`,
  },
  en: {
    thanks: (v) => (v.apps ? `Thank you for everything, ${v.player}.\n\n${pl(v.apps, 'appearance', 'appearances')}, ${pl(v.goals, 'goal', 'goals')}${v.seasons > 1 ? ` and ${v.seasons} seasons` : ''} in our colours. Enjoy your retirement, and see you at the stadium.` : `Thank you for everything, ${v.player}. Enjoy your retirement.`),
    statue: (v) => `A statue of ${v.player} will stand outside our stadium.`,
    shirt: (v) => (v.shirt ? `The number ${v.shirt} will never be worn at the club again: it belongs to ${v.player}.` : `${v.player}’s shirt is retired: no one will wear his number at the club again.`),
    plaque: (v) => `${v.player}’s name will be engraved on a plaque in the stadium tunnel.`,
    tail: (v) => `${pl(v.seasons, 'season', 'seasons')}${v.trophies ? ` and ${pl(v.trophies, 'trophy', 'trophies')}` : ''} with us. Thank you.`,
  },
  es: {
    thanks: (v) => (v.apps ? `Gracias por todo, ${v.player}.\n\n${pl(v.apps, 'partido', 'partidos')}, ${pl(v.goals, 'gol', 'goles')}${v.seasons > 1 ? ` y ${v.seasons} temporadas` : ''} con nuestros colores. Feliz retiro, y nos vemos en el estadio.` : `Gracias por todo, ${v.player}. Feliz retiro.`),
    statue: (v) => `Una estatua de ${v.player} se levantará frente a nuestro estadio.`,
    shirt: (v) => (v.shirt ? `Nadie volverá a llevar el número ${v.shirt} en el club: es de ${v.player}.` : `La camiseta de ${v.player} queda retirada: nadie volverá a llevar su número en el club.`),
    plaque: (v) => `El nombre de ${v.player} quedará grabado en una placa en el túnel del estadio.`,
    tail: (v) => `${pl(v.seasons, 'temporada', 'temporadas')}${v.trophies ? ` y ${pl(v.trophies, 'título', 'títulos')}` : ''} con nosotros. Gracias.`,
  },
  it: {
    thanks: (v) => (v.apps ? `Grazie di tutto, ${v.player}.\n\n${pl(v.apps, 'presenza', 'presenze')}, ${v.goals} gol${v.seasons > 1 ? ` e ${v.seasons} stagioni` : ''} con i nostri colori. Goditi il meritato riposo, e ci vediamo allo stadio.` : `Grazie di tutto, ${v.player}. Goditi il meritato riposo.`),
    statue: (v) => `Una statua di ${v.player} sorgerà davanti al nostro stadio.`,
    shirt: (v) => (v.shirt ? `Il numero ${v.shirt} non sarà più indossato nel club: appartiene a ${v.player}.` : `La maglia di ${v.player} viene ritirata: nessuno indosserà più il suo numero nel club.`),
    plaque: (v) => `Il nome di ${v.player} sarà inciso su una targa nel tunnel dello stadio.`,
    tail: (v) => `${pl(v.seasons, 'stagione', 'stagioni')}${v.trophies ? ` e ${pl(v.trophies, 'trofeo', 'trofei')}` : ''} con noi. Grazie.`,
  },
  pt: {
    thanks: (v) => (v.apps ? `Obrigado por tudo, ${v.player}.\n\n${pl(v.apps, 'jogo', 'jogos')}, ${pl(v.goals, 'gol', 'gols')}${v.seasons > 1 ? ` e ${v.seasons} temporadas` : ''} com a nossa camisa. Boa aposentadoria, e até breve no estádio.` : `Obrigado por tudo, ${v.player}. Boa aposentadoria.`),
    statue: (v) => `Uma estátua de ${v.player} será erguida em frente ao nosso estádio.`,
    shirt: (v) => (v.shirt ? `A camisa ${v.shirt} nunca mais será usada no clube: ela é de ${v.player}.` : `A camisa de ${v.player} está aposentada: ninguém mais usará o seu número no clube.`),
    plaque: (v) => `O nome de ${v.player} será gravado em uma placa no túnel do estádio.`,
    tail: (v) => `${pl(v.seasons, 'temporada', 'temporadas')}${v.trophies ? ` e ${pl(v.trophies, 'título', 'títulos')}` : ''} com a gente. Obrigado.`,
  },
  de: {
    thanks: (v) => (v.apps ? `Danke für alles, ${v.player}.\n\n${pl(v.apps, 'Spiel', 'Spiele')}, ${pl(v.goals, 'Tor', 'Tore')}${v.seasons > 1 ? ` und ${v.seasons} Spielzeiten` : ''} in unseren Farben. Genieß den Ruhestand, und bis bald im Stadion.` : `Danke für alles, ${v.player}. Genieß den Ruhestand.`),
    statue: (v) => `Vor unserem Stadion wird eine Statue von ${v.player} errichtet.`,
    shirt: (v) => (v.shirt ? `Die Nummer ${v.shirt} wird bei uns nie wieder vergeben: Sie gehört ${v.player}.` : `Das Trikot von ${v.player} wird nicht mehr vergeben: Niemand wird seine Nummer bei uns wieder tragen.`),
    plaque: (v) => `Der Name von ${v.player} wird auf einer Tafel im Spielertunnel verewigt.`,
    tail: (v) => `${pl(v.seasons, 'Spielzeit', 'Spielzeiten')}${v.trophies ? ` und ${v.trophies} Titel` : ''} bei uns. Danke.`,
  },
  ru: {
    thanks: (v) => (v.apps ? `Спасибо за всё, ${v.player}.\n\n${v.apps} ${ruPl(v.apps, 'матч', 'матча', 'матчей')}, ${v.goals} ${ruPl(v.goals, 'гол', 'гола', 'голов')}${v.seasons > 1 ? ` и ${v.seasons} ${ruPl(v.seasons, 'сезон', 'сезона', 'сезонов')}` : ''} в наших цветах. Удачи в новой жизни, и до встречи на стадионе.` : `Спасибо за всё, ${v.player}. Удачи в новой жизни.`),
    statue: (v) => `Перед нашим стадионом появится статуя в честь игрока ${v.player}.`,
    shirt: (v) => (v.shirt ? `Клуб навсегда закрепляет номер ${v.shirt} за игроком ${v.player}: больше никто его не наденет.` : `Клуб выводит из обращения игровой номер ${v.player}: больше никто в клубе его не наденет.`),
    plaque: (v) => `Имя ${v.player} будет высечено на табличке в тоннеле стадиона.`,
    tail: (v) => `${v.seasons} ${ruPl(v.seasons, 'сезон', 'сезона', 'сезонов')}${v.trophies ? ` и ${v.trophies} ${ruPl(v.trophies, 'трофей', 'трофея', 'трофеев')}` : ''} с нами. Спасибо.`,
  },
  vi: {
    thanks: (v) => (v.apps ? `Cảm ơn vì tất cả, ${v.player}.\n\n${v.apps} trận, ${v.goals} bàn thắng${v.seasons > 1 ? ` và ${v.seasons} mùa giải` : ''} trong màu áo của chúng tôi. Chúc anh nghỉ hưu trọn vẹn, hẹn gặp lại trên khán đài.` : `Cảm ơn vì tất cả, ${v.player}. Chúc anh nghỉ hưu vui vẻ.`),
    statue: (v) => `Một bức tượng của ${v.player} sẽ được dựng trước sân vận động của chúng tôi.`,
    shirt: (v) => (v.shirt ? `Số áo ${v.shirt} sẽ không bao giờ được sử dụng lại ở câu lạc bộ: nó mãi thuộc về ${v.player}.` : `Số áo của ${v.player} được treo vĩnh viễn: không ai ở câu lạc bộ mặc lại số áo ấy.`),
    plaque: (v) => `Tên của ${v.player} sẽ được khắc trên một tấm biển trong đường hầm sân vận động.`,
    tail: (v) => `${v.seasons} mùa giải${v.trophies ? ` và ${v.trophies} danh hiệu` : ''} cùng chúng tôi. Cảm ơn.`,
  },
};

const retirementTexts = (language) => T[language] || T.fr;

module.exports = { retirementTexts, LANGS: Object.keys(T) };
