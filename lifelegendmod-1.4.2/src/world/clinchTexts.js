'use strict';
// Posts écrits par LifeLegend quand un titre, une montée ou une relégation est acquis d'avance (src/world/clinch.js),
// dans les 8 langues. v : { club, league, n (matchs qui lui restent), season }.

const ruPl = (n, one, few, many) => { const a = Math.abs(Number(n)) % 100, b = a % 10; return a > 10 && a < 20 ? many : b === 1 ? one : b >= 2 && b <= 4 ? few : many; };

const T = {
  fr: (left) => ({
    title: (v) => `🏆 CHAMPIONS !\n\n${v.club} est champion de ${v.league} ${left(v.n)}. Merci à tous : joueurs, staff et supporters !`,
    promotion: (v) => `⬆️ C’EST FAIT !\n\n${v.club} est assuré de monter ${left(v.n)}. Quelle saison !`,
    relegation: (v) => `${v.club} ne pourra pas se maintenir en ${v.league} : la relégation est mathématiquement actée ${left(v.n)}. Nous ferons tout pour revenir. Merci à nos supporters.`,
    champion: (v) => `🏆 ${v.club} est champion de ${v.league}${v.season ? ` ${v.season}` : ''} ! Titre assuré ${left(v.n)}.`,
  }),
  en: (left) => ({
    title: (v) => `🏆 CHAMPIONS!\n\n${v.club} are ${v.league} champions ${left(v.n)}. Thank you to everyone: players, staff and fans!`,
    promotion: (v) => `⬆️ WE’RE GOING UP!\n\n${v.club} have secured promotion ${left(v.n)}. What a season!`,
    relegation: (v) => `${v.club} can no longer stay up in ${v.league}: relegation is mathematically confirmed ${left(v.n)}. We will do everything to come back. Thank you to our fans.`,
    champion: (v) => `🏆 ${v.club} are the ${v.league}${v.season ? ` ${v.season}` : ''} champions! Title sealed ${left(v.n)}.`,
  }),
  es: (left) => ({
    title: (v) => `🏆 ¡CAMPEONES!\n\n${v.club} se proclama campeón de ${v.league} ${left(v.n)}. ¡Gracias a todos: jugadores, cuerpo técnico y afición!`,
    promotion: (v) => `⬆️ ¡ASCENSO!\n\n${v.club} asegura el ascenso ${left(v.n)}. ¡Qué temporada!`,
    relegation: (v) => `${v.club} ya no puede salvarse en ${v.league}: el descenso es matemático ${left(v.n)}. Lo daremos todo para volver. Gracias a nuestra afición.`,
    champion: (v) => `🏆 ¡${v.club}, campeón de ${v.league}${v.season ? ` ${v.season}` : ''}! Título asegurado ${left(v.n)}.`,
  }),
  it: (left) => ({
    title: (v) => `🏆 CAMPIONI!\n\n${v.club} è campione di ${v.league} ${left(v.n)}. Grazie a tutti: giocatori, staff e tifosi!`,
    promotion: (v) => `⬆️ PROMOZIONE!\n\n${v.club} conquista la promozione ${left(v.n)}. Che stagione!`,
    relegation: (v) => `${v.club} non può più salvarsi in ${v.league}: la retrocessione è matematica ${left(v.n)}. Faremo di tutto per tornare. Grazie ai nostri tifosi.`,
    champion: (v) => `🏆 ${v.club} campione di ${v.league}${v.season ? ` ${v.season}` : ''}! Titolo assicurato ${left(v.n)}.`,
  }),
  pt: (left) => ({
    title: (v) => `🏆 CAMPEÕES!\n\n${v.club} é campeão de ${v.league} ${left(v.n)}. Obrigado a todos: jogadores, comissão técnica e torcida!`,
    promotion: (v) => `⬆️ ACESSO!\n\n${v.club} garante o acesso ${left(v.n)}. Que temporada!`,
    relegation: (v) => `${v.club} não pode mais escapar em ${v.league}: o rebaixamento é matemático ${left(v.n)}. Vamos fazer de tudo para voltar. Obrigado à nossa torcida.`,
    champion: (v) => `🏆 ${v.club} é campeão de ${v.league}${v.season ? ` ${v.season}` : ''}! Título garantido ${left(v.n)}.`,
  }),
  de: (left) => ({
    title: (v) => `🏆 MEISTER!\n\n${v.club} ist Meister der ${v.league}, ${left(v.n)}. Danke an alle: Spieler, Staff und Fans!`,
    promotion: (v) => `⬆️ AUFSTIEG!\n\n${v.club} hat den Aufstieg sicher, ${left(v.n)}. Was für eine Saison!`,
    relegation: (v) => `${v.club} kann den Klassenerhalt in der ${v.league} nicht mehr schaffen: Der Abstieg steht fest, ${left(v.n)}. Wir tun alles, um zurückzukommen. Danke an unsere Fans.`,
    champion: (v) => `🏆 ${v.club} ist Meister der ${v.league}${v.season ? ` ${v.season}` : ''}! Titel gesichert, ${left(v.n)}.`,
  }),
  ru: (left) => ({
    title: (v) => `🏆 ЧЕМПИОНЫ!\n\n${v.club} — чемпион ${v.league} ${left(v.n)}. Спасибо всем: игрокам, штабу и болельщикам!`,
    promotion: (v) => `⬆️ ПОВЫШЕНИЕ!\n\n${v.club} обеспечил повышение в классе ${left(v.n)}. Вот это сезон!`,
    relegation: (v) => `${v.club} уже не сохранит место в ${v.league}: вылет математически решён ${left(v.n)}. Мы сделаем всё, чтобы вернуться. Спасибо нашим болельщикам.`,
    champion: (v) => `🏆 ${v.club} — чемпион ${v.league}${v.season ? ` ${v.season}` : ''}! Титул обеспечен ${left(v.n)}.`,
  }),
  vi: (left) => ({
    title: (v) => `🏆 VÔ ĐỊCH!\n\n${v.club} lên ngôi vô địch ${v.league} ${left(v.n)}. Cảm ơn tất cả: cầu thủ, ban huấn luyện và người hâm mộ!`,
    promotion: (v) => `⬆️ THĂNG HẠNG!\n\n${v.club} chắc chắn thăng hạng ${left(v.n)}. Một mùa giải tuyệt vời!`,
    relegation: (v) => `${v.club} không thể trụ hạng ở ${v.league}: việc xuống hạng đã được xác định ${left(v.n)}. Chúng tôi sẽ làm mọi thứ để trở lại. Cảm ơn người hâm mộ.`,
    champion: (v) => `🏆 ${v.club} vô địch ${v.league}${v.season ? ` ${v.season}` : ''}! Chức vô địch được đảm bảo ${left(v.n)}.`,
  }),
};
// « à 3 matchs de la fin » ; s'il a déjà fini ses matchs (les autres jouent encore), « avant la fin de la saison ».
const LEFT = {
  fr: (n) => (n > 0 ? `à ${n} ${n === 1 ? 'match' : 'matchs'} de la fin` : 'avant la fin de la saison'),
  en: (n) => (n > 0 ? `with ${n} ${n === 1 ? 'game' : 'games'} left` : 'before the end of the season'),
  es: (n) => (n > 0 ? `a falta de ${n} ${n === 1 ? 'partido' : 'partidos'}` : 'antes del final de la temporada'),
  it: (n) => (n > 0 ? `a ${n} ${n === 1 ? 'partita' : 'partite'} dalla fine` : 'prima della fine della stagione'),
  pt: (n) => (n > 0 ? `a ${n} ${n === 1 ? 'jogo' : 'jogos'} do fim` : 'antes do fim da temporada'),
  de: (n) => (n > 0 ? `${n} ${n === 1 ? 'Spiel' : 'Spiele'} vor Schluss` : 'vor Saisonende'),
  ru: (n) => (n > 0 ? `за ${n} ${ruPl(n, 'матч', 'матча', 'матчей')} до конца` : 'до конца сезона'),
  vi: (n) => (n > 0 ? `khi còn ${n} trận` : 'trước khi mùa giải kết thúc'),
};

const clinchTexts = (language) => (T[language] || T.fr)(LEFT[language] || LEFT.fr);

module.exports = { clinchTexts, LANGS: Object.keys(T) };
