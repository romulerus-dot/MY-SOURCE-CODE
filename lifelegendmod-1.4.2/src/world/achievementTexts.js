'use strict';
// Les noms des succès de carrière (src/world/achievements.js) dans les 8 langues, et l'annonce de Scoreline sur Kop.
// Fichier écrit depuis les traductions de l'interface : mêmes noms dans Panthéon et sur Kop.

const LABELS = {
  first_goal: {
    fr: "Premier but",
    en: "First goal",
    es: "Primer gol",
    it: "Primo gol",
    pt: "Primeiro golo",
    de: "Erstes Tor",
    ru: "Первый гол",
    vi: "Bàn thắng đầu tiên"
  },
  brace: {
    fr: "Doublé",
    en: "Brace",
    es: "Doblete",
    it: "Doppietta",
    pt: "Bis",
    de: "Doppelpack",
    ru: "Дубль",
    vi: "Cú đúp"
  },
  hat_trick: {
    fr: "Triplé",
    en: "Hat-trick",
    es: "Triplete",
    it: "Tripletta",
    pt: "Hat-trick",
    de: "Dreierpack",
    ru: "Хет-трик",
    vi: "Hat-trick"
  },
  poker: {
    fr: "Quadruplé",
    en: "Four in a match",
    es: "Póker",
    it: "Poker",
    pt: "Póquer",
    de: "Viererpack",
    ru: "Покер",
    vi: "Cú poker"
  },
  goals_50: {
    fr: "50 buts",
    en: "50 goals",
    es: "50 goles",
    it: "50 gol",
    pt: "50 golos",
    de: "50 Tore",
    ru: "50 голов",
    vi: "50 bàn thắng"
  },
  goals_100: {
    fr: "100 buts",
    en: "100 goals",
    es: "100 goles",
    it: "100 gol",
    pt: "100 golos",
    de: "100 Tore",
    ru: "100 голов",
    vi: "100 bàn thắng"
  },
  season_20: {
    fr: "20 buts en une saison",
    en: "20 goals in a season",
    es: "20 goles en una temporada",
    it: "20 gol in una stagione",
    pt: "20 golos numa temporada",
    de: "20 Tore in einer Saison",
    ru: "20 голов за сезон",
    vi: "20 bàn trong một mùa"
  },
  first_assist: {
    fr: "Première passe décisive",
    en: "First assist",
    es: "Primera asistencia",
    it: "Primo assist",
    pt: "Primeira assistência",
    de: "Erste Vorlage",
    ru: "Первая голевая передача",
    vi: "Kiến tạo đầu tiên"
  },
  assists_3: {
    fr: "Trois passes décisives",
    en: "Three assists",
    es: "Tres asistencias",
    it: "Tre assist",
    pt: "Três assistências",
    de: "Drei Vorlagen",
    ru: "Три голевые передачи",
    vi: "Ba kiến tạo"
  },
  assists_50: {
    fr: "50 passes décisives",
    en: "50 assists",
    es: "50 asistencias",
    it: "50 assist",
    pt: "50 assistências",
    de: "50 Vorlagen",
    ru: "50 голевых передач",
    vi: "50 kiến tạo"
  },
  apps_50: {
    fr: "50 matchs",
    en: "50 matches",
    es: "50 partidos",
    it: "50 partite",
    pt: "50 jogos",
    de: "50 Spiele",
    ru: "50 матчей",
    vi: "50 trận"
  },
  apps_100: {
    fr: "100 matchs",
    en: "100 matches",
    es: "100 partidos",
    it: "100 partite",
    pt: "100 jogos",
    de: "100 Spiele",
    ru: "100 матчей",
    vi: "100 trận"
  },
  apps_300: {
    fr: "300 matchs",
    en: "300 matches",
    es: "300 partidos",
    it: "300 partite",
    pt: "300 jogos",
    de: "300 Spiele",
    ru: "300 матчей",
    vi: "300 trận"
  },
  rating_8: {
    fr: "Grand match",
    en: "Big game",
    es: "Partidazo",
    it: "Grande partita",
    pt: "Grande jogo",
    de: "Starkes Spiel",
    ru: "Большой матч",
    vi: "Trận đấu lớn"
  },
  rating_9: {
    fr: "Match parfait",
    en: "Perfect game",
    es: "Partido perfecto",
    it: "Partita perfetta",
    pt: "Jogo perfeito",
    de: "Perfektes Spiel",
    ru: "Идеальный матч",
    vi: "Trận đấu hoàn hảo"
  },
  motm: {
    fr: "Homme du match",
    en: "Man of the match",
    es: "Jugador del partido",
    it: "Migliore in campo",
    pt: "Homem do jogo",
    de: "Spieler des Spiels",
    ru: "Лучший игрок матча",
    vi: "Cầu thủ hay nhất trận"
  },
  motm_10: {
    fr: "10 fois homme du match",
    en: "Man of the match ×10",
    es: "Jugador del partido ×10",
    it: "Migliore in campo ×10",
    pt: "Homem do jogo ×10",
    de: "Spieler des Spiels ×10",
    ru: "Лучший игрок матча ×10",
    vi: "Cầu thủ hay nhất trận ×10"
  },
  team_of_round: {
    fr: "Équipe type de la journée",
    en: "Team of the round",
    es: "Once ideal de la jornada",
    it: "Top 11 della giornata",
    pt: "Equipa da jornada",
    de: "Elf des Spieltags",
    ru: "Сборная тура",
    vi: "Đội hình tiêu biểu vòng đấu"
  },
  fans_player: {
    fr: "Chouchou des supporters",
    en: "Fans’ favourite",
    es: "Favorito de la afición",
    it: "Beniamino dei tifosi",
    pt: "Preferido dos adeptos",
    de: "Liebling der Fans",
    ru: "Любимец болельщиков",
    vi: "Người hùng của CĐV"
  },
  season_award: {
    fr: "Distinction de la saison",
    en: "Season award",
    es: "Premio de la temporada",
    it: "Premio della stagione",
    pt: "Prémio da temporada",
    de: "Saisonauszeichnung",
    ru: "Награда сезона",
    vi: "Giải thưởng mùa giải"
  },
  first_trophy: {
    fr: "Premier trophée",
    en: "First trophy",
    es: "Primer trofeo",
    it: "Primo trofeo",
    pt: "Primeiro troféu",
    de: "Erster Titel",
    ru: "Первый трофей",
    vi: "Danh hiệu đầu tiên"
  },
  league_title: {
    fr: "Champion",
    en: "Champion",
    es: "Campeón",
    it: "Campione",
    pt: "Campeão",
    de: "Meister",
    ru: "Чемпион",
    vi: "Nhà vô địch"
  },
  promotion: {
    fr: "Montée",
    en: "Promotion",
    es: "Ascenso",
    it: "Promozione",
    pt: "Subida",
    de: "Aufstieg",
    ru: "Повышение в классе",
    vi: "Thăng hạng"
  },
  first_cap: {
    fr: "Première sélection",
    en: "First cap",
    es: "Primera internacionalidad",
    it: "Prima presenza in nazionale",
    pt: "Primeira internacionalização",
    de: "Erstes Länderspiel",
    ru: "Первый матч за сборную",
    vi: "Lần đầu khoác áo ĐTQG"
  },
  nt_goal: {
    fr: "But en sélection",
    en: "International goal",
    es: "Gol con la selección",
    it: "Gol in nazionale",
    pt: "Golo pela seleção",
    de: "Länderspieltor",
    ru: "Гол за сборную",
    vi: "Bàn thắng cho ĐTQG"
  },
  club_legend: {
    fr: "Légende du club",
    en: "Club legend",
    es: "Leyenda del club",
    it: "Leggenda del club",
    pt: "Lenda do clube",
    de: "Vereinslegende",
    ru: "Легенда клуба",
    vi: "Huyền thoại CLB"
  }
};

// L'annonce : le nom du succès, puis le match (adversaire et date) quand il y en a un.
const POST = {
  fr: (p, l, m) => `🏅 Succès débloqué pour ${p} : « ${l} »${m ? ` (contre ${m.opponent}, ${m.date})` : ''}.`,
  en: (p, l, m) => `🏅 Achievement unlocked for ${p}: “${l}”${m ? ` (vs ${m.opponent}, ${m.date})` : ''}.`,
  es: (p, l, m) => `🏅 Logro desbloqueado para ${p}: «${l}»${m ? ` (contra ${m.opponent}, ${m.date})` : ''}.`,
  it: (p, l, m) => `🏅 Traguardo sbloccato per ${p}: «${l}»${m ? ` (contro ${m.opponent}, ${m.date})` : ''}.`,
  pt: (p, l, m) => `🏅 Conquista desbloqueada para ${p}: “${l}”${m ? ` (contra ${m.opponent}, ${m.date})` : ''}.`,
  de: (p, l, m) => `🏅 Erfolg freigeschaltet für ${p}: „${l}“${m ? ` (gegen ${m.opponent}, ${m.date})` : ''}.`,
  ru: (p, l, m) => `🏅 Новое достижение — ${p}: «${l}»${m ? ` (против ${m.opponent}, ${m.date})` : ''}.`,
  vi: (p, l, m) => `🏅 Thành tích mới của ${p}: “${l}”${m ? ` (gặp ${m.opponent}, ${m.date})` : ''}.`,
};

const achievementLabel = (id, language = 'fr') => LABELS[id]?.[language] || LABELS[id]?.fr || id;
// match : { opponent, date } avec la date déjà écrite dans la langue.
const achievementPost = (language, player, id, match = null) => (POST[language] || POST.fr)(player, achievementLabel(id, language), match);

module.exports = { LABELS, achievementLabel, achievementPost, LANGS: ["fr","en","es","it","pt","de","ru","vi"] };
