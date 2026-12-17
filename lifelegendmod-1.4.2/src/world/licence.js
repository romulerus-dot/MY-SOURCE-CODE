'use strict';
// La Licence (2026-12-09, son idée ; nom choisi par lui) : un questionnaire en 5 étapes pour un joueur CRÉÉ (jamais un
// joueur réel), à la création de la carrière ou plus tard depuis les Réglages. Version 2 (même jour, à sa demande : la
// première était trop proche de la création de carrière de Destiny Eleven) : des scènes de sa vie (le premier terrain,
// l'argent à la maison, un samedi soir à 16 ans, le jour où tout a basculé, ce que disent ses coéquipiers, les mots de son
// premier agent, la promesse faite enfant), nos propres questions et textes.
// Ses réponses :
// - l'IA en écrit son histoire, une seule fois, à la fin du questionnaire (writeLicenceStory, src/world/world.js) ;
//   il la relit et la corrige, puis elle devient sa biographie (presse, Kop, Panthéon) ;
// - elles changent LifeLegend (choix 2b) : ses proches dans LifeStyle (qui l'a élevé, ses frères et sœurs), son argent
//   de départ (l'argent à la maison), sa Discipline (ses samedis soir à 16 ans), le ton de son agent (ses premiers mots) ;
// - sa promesse d'enfant est suivie toute la carrière (dreamAtSync) : un article et un chapitre du Panthéon le jour où il
//   la tient, un mot dans l'épilogue de sa retraite sinon. Rien n'est écrit dans la sauvegarde du jeu.

// Les questions : ses réponses en anglais pour l'IA (les libellés affichés sont dans lifelegend/app.js).
const QUESTIONS = {
  // Où il a grandi (avant le 2026-12-14 : « où il a tapé ses premiers ballons », mêmes choix).
  grewUp: {
    suburb: 'grew up in the suburbs of a big city, among the tower blocks',
    bigCity: 'grew up in the middle of a big city',
    town: 'grew up in a small town where everyone knows everyone',
    village: 'grew up in a village in the countryside',
    abroad: 'grew up abroad, far from the country he plays for',
  },
  // Où il a commencé à jouer (2026-12-14) : facultatif pour le moteur, une Licence d'avant n'en a pas.
  startedAt: {
    cityPitch: 'started playing on the concrete five-a-side pitch near home, games until nightfall',
    school: 'started playing at school: the playground first, then the school team',
    club: 'joined a club straight away, registered as a small boy',
    home: 'started playing at home: the garden, the hallway, the garage wall',
    futsal: 'started with futsal, indoors, the ball glued to his foot',
    street: 'started playing in the street: bags for goalposts, made-up rules',
  },
  home: {
    comfortable: 'at home they never went without',
    gotBy: 'at home they got by, no more',
    tight: 'at home every coin counted',
  },
  raisedBy: {
    parents: 'raised by both his parents', mother: 'raised by his mother alone', father: 'raised by his father alone',
    grandparents: 'raised by his grandparents',
  },
  siblings: {
    only: 'an only child', bigBrother: 'he has an older brother', bigSister: 'he has an older sister',
    younger: 'he has a younger brother and a younger sister', big: 'he comes from a big family with many brothers and sisters',
  },
  teen: {
    pro: 'on a Saturday night at 16 he was already in bed early, his bag packed for the next day\'s game',
    balanced: 'on a Saturday night at 16 he was at the cinema with his friends, home on time',
    party: 'on a Saturday night at 16 he was out partying, and still made it to training on Sunday',
    work: 'on a Saturday night at 16 he was working a small job to help out at home',
  },
  turningPoint: {
    scout: 'the youth tournament where a scout noticed him',
    secondTrial: 'a failed trial, then a second one that went right',
    injury: 'an injury that nearly ended it all before it began',
    coach: 'a youth coach who believed in him before anyone else did',
    move: 'a family move that brought him close to a big club',
  },
  teammates: {
    joker: 'the dressing-room joker: always teasing, never short of a comeback',
    worker: 'the silent worker: few words, extra sessions',
    captain: 'a captain without the armband: he talks, rallies the others, puts the team first',
    hothead: 'hot-blooded: plays with his heart and sometimes boils over',
    artist: 'the artist: flair and tricks, he plays to entertain',
  },
  agent: {
    high: 'his first agent told him: "We aim for the top, and fast."',
    minutes: 'his first agent told him: "Playing time first, the money will follow."',
    home: 'his first agent told him: "Your club is your home."',
  },
  // Sa marque de fabrique : ce que les supporters retiennent de lui (1 ou 2), en plus du style de jeu lu dans le jeu.
  signature: {
    longShots: 'his long-range shots', freeKicks: 'his free kicks', dribbling: 'his dribbling and tricks', pace: 'his pace',
    heading: 'his heading', vision: 'his vision and passing', tackles: 'his tackles', pressing: 'his relentless pressing',
    penalties: 'his cool penalties', bigGames: 'his decisive moments in big games', reflexes: 'his reflex saves', passing: 'his distribution from the back',
  },
  // Face aux micros : ce que les journalistes savent de lui (ses mots, en conférence de presse, restent les siens).
  media: {
    goodClient: 'a good talker with the media: always a line for journalists',
    woodenTongue: 'with the media he sticks to set phrases: the group, the work, the next match',
    blunt: 'blunt and unfiltered with the media, even if it upsets people',
    avoids: 'he avoids microphones: the bare minimum, and quickly',
    communicator: 'he manages his image carefully: polished social media, a controlled public image',
  },
  // Sa formation : centre de formation ou non, détection… (facultatif pour le moteur).
  formation: {
    academy: 'a club academy that picked him up young: boarding house, school in the morning, training after',
    trial: 'an open trial day where he was picked out of a hundred kids, then the academy',
    federal: 'his country\'s national football academy',
    abroad: 'an academy abroad, after leaving home alone as a teenager',
    homeClub: 'his hometown club, a few streets from home, all the way to the first team',
    noAcademy: 'no academy at all: he came up through amateur football',
  },
  // Chez les jeunes : son plus bel exploit, son meilleur souvenir (facultatifs).
  youthFeat: {
    tournament: 'winning a youth tournament with his mates', finalGoal: 'scoring in a youth cup final', hatTrick: 'a hat-trick in a youth match',
    bigClub: 'beating a big club\'s academy side', captain: 'captaining his youth team', youthCall: 'being called up by his country\'s youth team',
  },
  youthMemory: {
    trip: 'a trip abroad with his youth team for a tournament', familySaw: 'the day his family saw him score from the stands',
    bigStadium: 'playing in a big professional stadium as a boy', idolMet: 'meeting his idol', teammates: 'the friends of that dressing room, friends for life',
    coachWord: 'a few words from his youth coach he never forgot',
  },
  // Sa célébration quand il marque.
  celebration: {
    signature: 'his own signature celebration, always the same', family: 'a gesture for his family in the stands', dance: 'a dance',
    crowd: 'he runs to the fans and jumps into the crowd', teammates: 'he runs to his teammates: the goal belongs to the group',
    sober: 'a sober celebration: a clenched fist, and back to work',
  },
  passions: {
    family: 'his family', friends: 'his friends', music: 'music', gaming: 'video games', fashion: 'fashion', cars: 'cars',
    faith: 'his faith', hood: 'giving back to the neighbourhood where he grew up',
  },
  dream: {
    worldCup: 'to play in a World Cup', family: 'to give his family a secure life (a home, or money put aside)', championsLeague: 'to win the Champions League (or his continent\'s top club cup)',
    country: 'to win a title with his national team', ballonDor: 'to be named the game\'s footballer of the year (the Ballon d\'Or)',
    heartClub: 'to wear the shirt of the club he supported as a boy',
  },
};
// Son caractère dans la vie de tous les jours (2026-12-14, à sa demande) : 1 à 3 traits. Pour chacun, ce qu'en savent
// les rédacteurs (en) et la façon dont ses coéquipiers lui parlent dans le groupe du vestiaire (mates).
const TRAITS = {
  discreet: { en: 'discreet: few words, a good listener', mates: 'they do not expect long messages from him, and a short answer from him is enough' },
  sunny: { en: 'sunny: always smiling, he lights up a room', mates: 'they count on him for the good mood' },
  calm: { en: 'calm and composed, hard to rattle', mates: 'they come to him when things get tense' },
  hotHead: { en: 'hot-headed: he flares up quickly and forgets quickly', mates: 'after a defeat they calm him down; before a big match they wind him up a little' },
  generous: { en: 'generous with his time and his money', mates: 'they joke that he always pays for everyone' },
  partyGoer: { en: 'loves going out and parties', mates: 'they ask him where the next night out is' },
  homebody: { en: 'a homebody: happiest at home, on the sofa or on the console', mates: 'they challenge him on the console and tease him for never going out' },
  perfectionist: { en: 'a perfectionist: nothing he does is ever good enough for him', mates: 'they tell him to relax after a bad game' },
  stubborn: { en: 'stubborn: once his mind is made up, nobody changes it', mates: 'they know arguing with him is pointless, and joke about it' },
  shy: { en: 'shy: uneasy in front of cameras and crowds', mates: 'they draw him into the conversation gently, never putting him on the spot' },
  joker: { en: 'a joker: always a prank or a joke ready', mates: 'they tease him and expect his jokes back' },
  proud: { en: 'proud: he hates losing face', mates: 'they rib him about his mistakes, carefully' },
  humble: { en: 'humble: he never shows off', mates: 'they push him to accept compliments' },
  dreamer: { en: 'a dreamer: head in the clouds, big plans', mates: 'they bring him back down to earth with a smile' },
  superstitious: { en: 'superstitious: the same rituals before every match', mates: 'they ask about his rituals before big matches' },
  talkative: { en: 'talkative: he never stops talking', mates: 'they joke about his long messages' },
  loyal: { en: 'loyal: the same friends since childhood', mates: 'the old hands of the squad know they can count on him' },
  ambitious: { en: 'ambitious: he wants everything, and fast', mates: 'they tease him about his big plans' },
};
// Deux traits contraires ne vont pas ensemble : le second est retiré.
const TRAITS_APART = [['discreet', 'talkative'], ['shy', 'talkative'], ['shy', 'sunny'], ['calm', 'hotHead'], ['partyGoer', 'homebody'], ['proud', 'humble']];
// Plus de limite (sa demande du 2026-12-14) : tous les traits, sauf deux contraires.
const TRAITS_MAX = Object.keys(TRAITS).length;
function cleanTraits(list) {
  const out = [];
  for (const t of Array.isArray(list) ? list : []) {
    if (!Object.hasOwn(TRAITS, t) || out.includes(t)) continue;
    if (TRAITS_APART.some(([x, y]) => (t === x && out.includes(y)) || (t === y && out.includes(x)))) continue;
    out.push(t);
    if (out.length >= TRAITS_MAX) break;
  }
  return out;
}
// Ses traits, si La Licence compte (pour LifeStyle et le groupe du vestiaire).
function traitsOf(state) {
  if (!state?.licence?.answers || state.playerKind === 'real') return [];
  return cleanTraits(upgradeLicence(state.licence.answers)?.traits);
}
// Ce qui pèse sur les situations de LifeStyle : ses traits, et son rapport aux médias (« media:… »).
function lifeKeysOf(state) {
  const t = traitsOf(state);
  if (!t.length && !state?.licence?.answers) return [];
  const media = state.playerKind === 'real' ? null : upgradeLicence(state.licence.answers)?.media;
  return Object.hasOwn(QUESTIONS.media, media) ? [...t, `media:${media}`] : t;
}
// Pour le groupe du vestiaire : son caractère, et comment ses coéquipiers lui parlent.
function huddlePersonality(state) {
  const t = traitsOf(state);
  return t.length ? { his_personality: t.map((x) => TRAITS[x].en), how_teammates_talk_to_him: t.map((x) => TRAITS[x].mates) } : {};
}

// À qui il a fait sa promesse : ceux qui l'ont élevé.
const PROMISED_TO = { parents: 'his parents', mother: 'his mother', father: 'his father', grandparents: 'his grandparents' };
const SINGLE = ['grewUp', 'home', 'raisedBy', 'teen', 'turningPoint', 'teammates', 'agent', 'dream'];
// Ses frères et sœurs (2026-12-14, à sa demande) : chacun ajouté à la main, jusqu'à 4, avec son prénom, aîné ou cadet,
// ce qu'il ou elle fait et leur lien. Personne : enfant unique. Les anciennes réponses (« siblings », un choix parmi
// cinq) restent valables et se lisent comme une liste (siblingsOf).
// Plus de limite à l’écran (sa demande du 2026-12-14) ; 12 au plus, pour garder la requête de l’IA raisonnable.
const SIB_MAX = 12;
// Ses clubs de jeunes, du premier au dernier : nom (obligatoire pour compter) et ville.
// Plus de limite à l’écran (sa demande du 2026-12-14) ; 12 au plus, pour garder la requête de l’IA raisonnable.
const CLUBS_MAX = 12;
function cleanClubs(list) {
  const t = (v, max) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, max);
  // Les saisons passées dans le club (facultatif) : de 1 à 20.
  const n = (v) => { const x = Math.round(Number(v)); return x >= 1 && x <= 20 ? x : null; };
  return (Array.isArray(list) ? list : []).map((c) => ({ name: t(c?.name, 40), city: t(c?.city, 40), seasons: n(c?.seasons) })).filter((c) => c.name).slice(0, CLUBS_MAX)
    .map((c) => ({ name: c.name, ...(c.city ? { city: c.city } : {}), ...(c.seasons ? { seasons: c.seasons } : {}) }));
}
const SIB_DOES = {
  football: 'also a footballer', school: 'still at school', studies: 'a student', work: 'working a regular job',
  artist: 'an artist', business: 'running their own business',
};
const SIB_BOND = { inseparable: 'they are inseparable', close: 'they are close', distant: 'they are not very close', tense: 'they are on bad terms' };
const LEGACY_SIBLINGS = {
  only: [], bigBrother: [{ sex: 'm', older: true }], bigSister: [{ sex: 'f', older: true }],
  younger: [{ sex: 'm', older: false }, { sex: 'f', older: false }], big: [{ sex: 'm', older: true }, { sex: 'f', older: false }],
};
function cleanSiblings(list) {
  return (Array.isArray(list) ? list : []).filter((s) => s && (s.sex === 'm' || s.sex === 'f')).slice(0, SIB_MAX).map((s) => {
    const out = { sex: s.sex, older: s.older !== false };
    const name = String(s.name || '').replace(/\s+/g, ' ').trim().slice(0, 30);
    if (name) out.name = name;
    if (Object.hasOwn(SIB_DOES, s.does)) out.does = s.does;
    out.bond = Object.hasOwn(SIB_BOND, s.bond) ? s.bond : 'close';
    return out;
  });
}
// Ses frères et sœurs, de la liste ou d'une ancienne réponse.
const siblingsOf = (a) => (Array.isArray(a?.siblingList) ? a.siblingList : LEGACY_SIBLINGS[a?.siblings] || []);
// Pour l'IA : « an older brother, Karim (also a footballer; they are inseparable); a younger sister… ».
function siblingsFact(a) {
  if (!Array.isArray(a.siblingList)) return QUESTIONS.siblings[a.siblings];
  if (!a.siblingList.length) return 'an only child';
  return a.siblingList.map((s) => {
    const who = `${s.older ? 'an older' : 'a younger'} ${s.sex === 'f' ? 'sister' : 'brother'}${s.name ? `, ${s.name}` : ''}`;
    const more = [SIB_DOES[s.does], SIB_BOND[s.bond]].filter(Boolean).join('; ');
    return more ? `${who} (${more})` : who;
  }).join('; ');
}
const TEXTS = { formationText: 120, formationClub: 40, youthFeatText: 120, youthFeatClub: 40, youthMemoryText: 120, youthMemoryClub: 40, celebrationText: 60, hometown: 40, idol: 40, heartClub: 40, fullName: 60, nickname: 30, birthPlace: 60, birthCity: 40, birthCountry: 40, nationalities: 60, motherOrigin: 40, fatherOrigin: 40, sportingNationality: 40 };
// Plus de limite (sa demande du 2026-12-14) : toutes les réponses peuvent être choisies.
const PASSIONS_MAX = Object.keys(QUESTIONS.passions).length;
const SIGNATURE_MAX = Object.keys(QUESTIONS.signature).length;
const cleanText = (v, max) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, max);

// La première version (même jour) : ses réponses converties, rien à refaire (src/store.js le fait au chargement).
const OLD = {
  origin: {
    home: { proSon: 'comfortable', academy: 'gotBy', futsal: 'gotBy', streets: 'tight', lateBloomer: 'tight', amateur: 'tight' },
    turningPoint: { proSon: 'coach', academy: 'scout', futsal: 'scout', streets: 'scout', lateBloomer: 'secondTrial', amateur: 'coach' },
  },
  entourage: { agent: { agent: 'high', family: 'minutes', friends: 'home' } },
  temperament: { teammates: { fire: 'hothead', ice: 'worker', leader: 'captain', fox: 'joker' } },
};
function upgradeLicence(raw) {
  if (!raw || typeof raw !== 'object' || !Object.keys(OLD).some((k) => k in raw)) return raw;
  const out = { ...raw };
  for (const [old, targets] of Object.entries(OLD)) {
    for (const [key, map] of Object.entries(targets)) if (out[key] === undefined && map[raw[old]]) out[key] = map[raw[old]];
    delete out[old];
  }
  return out;
}

// Les réponses gardées : seulement les choix connus. Rend null s'il manque une réponse obligatoire.
function cleanLicence(raw) {
  raw = upgradeLicence(raw);
  if (!raw || typeof raw !== 'object') return null;
  const out = {};
  for (const k of SINGLE) {
    if (!Object.hasOwn(QUESTIONS[k], raw[k])) return null;
    out[k] = raw[k];
  }
  // La liste de ses frères et sœurs remplace l'ancien choix ; une ancienne réponse reste telle quelle.
  if (Array.isArray(raw.siblingList)) out.siblingList = cleanSiblings(raw.siblingList);
  else if (Object.hasOwn(QUESTIONS.siblings, raw.siblings)) out.siblings = raw.siblings;
  if (Object.hasOwn(QUESTIONS.startedAt, raw.startedAt)) out.startedAt = raw.startedAt;
  const clubs = cleanClubs(raw.youthClubs);
  if (clubs.length) out.youthClubs = clubs;
  const traits = cleanTraits(raw.traits);
  if (traits.length) out.traits = traits;
  // Sa marque de fabrique (1 ou 2), face aux micros, sa célébration : facultatifs pour une Licence d'avant.
  const sig = [...new Set((Array.isArray(raw.signature) ? raw.signature : []).filter((x) => Object.hasOwn(QUESTIONS.signature, x)))].slice(0, SIGNATURE_MAX);
  if (sig.length) out.signature = sig;
  for (const k of ['media', 'celebration', 'youthFeat', 'youthMemory', 'formation']) if (Object.hasOwn(QUESTIONS[k], raw[k])) out[k] = raw[k];
  const age = Math.round(Number(raw.formationAge)); // l'âge où il est entré en formation
  if (age >= 6 && age <= 20) out.formationAge = age;
  const dreams = cleanDreams(raw.dreams);
  if (dreams.length) out.dreams = dreams;
  out.passions = [...new Set((Array.isArray(raw.passions) ? raw.passions : []).filter((p) => Object.hasOwn(QUESTIONS.passions, p)))].slice(0, PASSIONS_MAX);
  for (const [k, max] of Object.entries(TEXTS)) { const t = cleanText(raw[k], max); if (t) out[k] = t; }
  cleanBirth(raw, out);
  // « Porter le maillot de son club de cœur » sans club de cœur : impossible à suivre.
  if (out.dream === 'heartClub' && !out.heartClub) return null;
  return out;
}

// La Licence compte tant qu'elle est remplie et qu'il n'a pas dit incarner un joueur réel (Réglages › Ton histoire).
const active = (state) => Boolean(state?.licence?.answers) && state.playerKind !== 'real';
// Ses réponses, converties si elles datent de la première version.
const answersOf = (state) => upgradeLicence(state.licence.answers);

// Un moment de sa jeunesse : la carte, le club, ce qu'il en raconte (ses mots, entre guillemets).
const youthMoment = (what, club, text) => (what || text ? `${what || 'a moment from his youth'}${club ? ` (with ${club})` : ''}${text ? `: "${text}"` : ''}` : undefined);

// Sa formation : le parcours, le centre, l'âge, ce qu'il en raconte.
const formationFact = (a) => (QUESTIONS.formation[a.formation] || a.formationText
  ? `${QUESTIONS.formation[a.formation] || 'his path through youth football'}${a.formationClub ? ` (club: ${a.formationClub})` : ''}${a.formationAge ? `, from the age of ${a.formationAge}` : ''}${a.formationText ? `: "${a.formationText}"` : ''}`
  : undefined);

// Ce que les rédacteurs savent de ses origines (FACTS.licence), en anglais.
function licenceFacts(state) {
  if (!active(state)) return undefined;
  const l = state.licence;
  const a = answersOf(state), done = l.dreamDone;
  return {
    note: 'his origins, chosen by the player in « La Licence »: true in this world, never contradict them',
    grew_up: QUESTIONS.grewUp[a.grewUp], hometown: a.hometown || undefined, started_playing: QUESTIONS.startedAt[a.startedAt],
    youth_clubs: a.youthClubs?.length ? a.youthClubs.map((c, i) => `${c.name}${c.city ? ` (${c.city})` : ''}${c.seasons ? `, ${c.seasons} season${c.seasons > 1 ? 's' : ''}` : ''}${i === 0 ? ', his first club' : ''}`) : undefined,
    youth_formation: formationFact(a),
    youth_best_feat: youthMoment(QUESTIONS.youthFeat[a.youthFeat], a.youthFeatClub, a.youthFeatText),
    youth_best_memory: youthMoment(QUESTIONS.youthMemory[a.youthMemory], a.youthMemoryClub, a.youthMemoryText),
    money_at_home: QUESTIONS.home[a.home],
    raised_by: QUESTIONS.raisedBy[a.raisedBy], siblings: siblingsFact(a), teenage_years: QUESTIONS.teen[a.teen],
    turning_point: QUESTIONS.turningPoint[a.turningPoint], teammates_say: QUESTIONS.teammates[a.teammates], first_agent: QUESTIONS.agent[a.agent],
    personality: a.traits?.length ? cleanTraits(a.traits).map((t) => TRAITS[t].en) : undefined,
    cares_about: a.passions?.length ? a.passions.map((p) => QUESTIONS.passions[p]) : undefined,
    // Son jeu : son style vient du jeu (PLAYER) ; sa marque de fabrique, ce que les supporters retiennent de lui.
    trademark: a.signature?.length ? a.signature.map((x) => QUESTIONS.signature[x]) : undefined,
    with_the_media: QUESTIONS.media[a.media],
    goal_celebration: a.celebration ? `${QUESTIONS.celebration[a.celebration]}${a.celebrationText ? ` (${a.celebrationText})` : ''}; match reports and fans can mention it when he scores` : undefined,
    idol: a.idol || undefined, boyhood_club: a.heartClub || undefined,
    childhood_promise: `as a boy he promised ${PROMISED_TO[a.raisedBy] || 'his family'} ${QUESTIONS.dream[a.dream]}`,
    childhood_promise_status: done ? `kept on ${done.on}${done.detail ? ` (${done.detail})` : ''}` : 'not kept yet',
    // Ses rêves de gosse (jusqu'à 3), et où ils en sont.
    dreams: a.dreams?.length ? a.dreams.map((d) => { const k = dreamKey(d), ok = l.dreamsDone?.[k], over = l.dreamsBroken?.[k]; return `${dreamText(d)}${ok ? ` (came true on ${ok.on}: ${ok.detail})` : over ? ` (no longer possible: ${over.detail})` : ''}`; }) : undefined,
    identity: identityFacts(a, state.snapshot?.player?.nationality, l.capped),
  };
}

// Pour la requête qui écrit son histoire : le joueur (nom, âge, nationalité, poste, club) et ses réponses.
function storyFacts(answers, player = {}) {
  const facts = licenceFacts({ licence: { answers } });
  delete facts.childhood_promise_status;
  delete facts.note;
  // Sa carte d'identité, avec la sélection du jeu ; la question de la double nationalité ne concerne pas son enfance.
  facts.identity = identityFacts(upgradeLicence(answers), player.nationality, false);
  if (facts.identity) { delete facts.identity.tied_to_national_team; delete facts.identity.dual_nationality_note; }
  return {
    player: { name: player.name || undefined, age: player.age || undefined, nationality: player.nationality || undefined, position: player.position || undefined, current_club: player.club || undefined, league: player.league || undefined },
    origins: facts,
  };
}

// ---------- Ses proches (LifeStyle) ----------
// Qui l'a élevé et ses frères et sœurs. null : pas de Licence, LifeStyle invente comme avant.
// siblings : [{ role, name?, older, bond? }] ; le premier frère (et la première sœur) garde l'identifiant de son rôle.
const PARENTS = { parents: ['mother', 'father'], mother: ['mother'], father: ['father'], grandparents: ['grandmother', 'grandfather'] };
function licenceFamily(state) {
  if (!active(state)) return null;
  const a = answersOf(state);
  const seen = { brother: 0, sister: 0 };
  const siblings = siblingsOf(a).map((s) => {
    const role = s.sex === 'f' ? 'sister' : 'brother', n = ++seen[role];
    return { id: n === 1 ? role : `${role}${n}`, role, older: s.older !== false, ...(s.name ? { name: s.name } : {}), ...(s.bond ? { bond: s.bond } : {}) };
  });
  return { parents: PARENTS[a.raisedBy] || PARENTS.parents, siblings };
}

// Son argent de départ, selon l'argent à la maison : un coup de pouce des siens s'ils ne manquaient de rien ; il part de
// moins loin si chaque pièce comptait.
const CASH = { comfortable: { factor: 1, plus: 60000 }, gotBy: { factor: 1, plus: 0 }, tight: { factor: 0.6, plus: 0 } };
function licenceCash(state, cash) {
  const c = active(state) && CASH[answersOf(state).home];
  if (!c) return cash;
  return Math.max(5000, Math.round((cash * c.factor + c.plus) / 1000) * 1000);
}

// Sa Discipline : ses samedis soir à 16 ans restent une part de sa cible (LifeStyle › Discipline, « Ton adolescence »).
const TEEN_DISCIPLINE = { pro: 5, work: 3, balanced: 0, party: -6 };
const licenceDiscipline = (state) => (active(state) ? TEEN_DISCIPLINE[answersOf(state).teen] ?? 0 : 0);

// Son agent : le ton de ses mails selon ses premiers mots ; l'ambitieux écrit plus souvent (toutes les 4 semaines de
// jeu, au lieu de 6).
const AGENT = {
  high: 'ambitious: from day one he said "we aim for the top, and fast"; always pushes towards a bigger club and a move, sometimes faster than the player wants',
  minutes: 'patient: from day one he said "playing time first, the money will follow"; advises against any move that would leave him on the bench',
  home: 'loyal: from day one he said "your club is your home"; prefers a new contract to a transfer and only pushes for a move when the club lets him down',
};
const agentStyle = (state) => (active(state) ? AGENT[answersOf(state).agent] || null : null);
const agentReportDays = (state) => (active(state) && answersOf(state).agent === 'high' ? 28 : 42);

// ---------- Sa carte d'identité (2026-12-09, son idée) ----------
// Nom complet, surnom, naissance (jour, mois, année ; lieu), autres nationalités, origines de ses parents. Sa nationalité
// sportive, son âge, sa taille et son poste restent ceux du jeu (son choix : jamais une autre sélection que celle du jeu) ;
// tant que le jeu ne lui donne pas de sélection (joueur créé jamais rattaché), le pays qu'il a écrit.
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS_IN = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const pad2 = (n) => String(n).padStart(2, '0');
// Sa date de naissance gardée si elle existe (29 février compris) ; l'année est facultative (elle suit l'âge du jeu).
function cleanBirth(raw, out) {
  const d = Number(raw.birthDay), m = Number(raw.birthMonth), y = Number(raw.birthYear);
  if (!(Number.isInteger(m) && m >= 1 && m <= 12 && Number.isInteger(d) && d >= 1 && d <= DAYS_IN[m - 1])) return;
  out.birthDay = d;
  out.birthMonth = m;
  if (Number.isInteger(y) && y >= 1950 && y <= 2020) out.birthYear = y;
}
// L'année de naissance qui va avec son âge dans le jeu : né en 2008 s'il a 19 ans le 1er septembre 2027 et que son
// anniversaire est passé, en 2007 sinon. Sans âge connu (création de carrière), l'année donnée reste.
function alignBirthYear(answers, snapshot) {
  const age = snapshot?.player?.profile?.age, date = snapshot?.gameDate;
  if (!answers?.birthMonth || !answers.birthDay || !Number.isInteger(age) || !/^\d{4}-\d\d-\d\d$/.test(date || '')) return answers;
  const passed = `${pad2(answers.birthMonth)}-${pad2(answers.birthDay)}` <= date.slice(5);
  answers.birthYear = Number(date.slice(0, 4)) - age - (passed ? 0 : 1);
  return answers;
}
const birthText = (a) => (a.birthMonth ? `${a.birthDay} ${MONTHS_EN[a.birthMonth - 1]}${a.birthYear ? ` ${a.birthYear}` : ''}` : null);

// Pour les rédacteurs : qui il est sur le papier. sporting : sa sélection dans le jeu ; capped : il a joué un match
// officiel avec elle (une autre fédération ne peut plus le convoquer).
function identityFacts(a, sporting, capped) {
  const others = [a.nationalities, a.motherOrigin, a.fatherOrigin].some(Boolean);
  const born = birthText(a);
  // Sa ville et son pays de naissance (le pays : une liste des pays du jeu) ; une Licence d'avant : son lieu en un texte.
  const place = [a.birthCity, a.birthCountry].filter(Boolean).join(', ') || a.birthPlace;
  const out = {
    full_name: a.fullName || undefined, nickname: a.nickname || undefined,
    born: born || place ? [born, place && `in ${place}`].filter(Boolean).join(' ') : undefined,
    sporting_nationality: sporting || a.sportingNationality || undefined,
    other_nationalities: a.nationalities || undefined, mother_origin: a.motherOrigin || undefined, father_origin: a.fatherOrigin || undefined,
  };
  if (others) {
    out.tied_to_national_team = Boolean(capped);
    out.dual_nationality_note = capped
      ? 'he has played an official match for his national team (sporting_nationality): it is settled; his other roots can be mentioned with pride, never a switch'
      : 'if his other nationalities or his parents\' origins give him another country than sporting_nationality, that country\'s federation may still try to call him up until he plays an official match for his national team: the press may mention it now and then, as a rumour; never say he switched';
  }
  return Object.values(out).some((v) => v !== undefined) ? out : undefined;
}

// Les origines de ses parents → la langue de leurs prénoms dans LifeStyle (src/world/lifestyle.js). null : inconnue, les
// prénoms suivent sa sélection comme avant. Pays et adjectifs courants, en français et en anglais (sans accents).
const ORIGIN_LANG = [
  ['pt', /\b(portug\w*|bresil\w*|brazil\w*|angol\w*|cap vert\w*|cape verd\w*|cabo verde|capverdien\w*|mozambi\w*|guinee bissau)\b/],
  ['fr', /\b(franc[ea]|francais|french|senegal\w*|maroc\w*|morocc\w*|alger\w*|tunisi\w*|cote d ivoire|ivoir\w*|ivory coast|camerou?n\w*|mali\w*|guine\w*|congo\w*|gabon\w*|haiti\w*|martini\w*|guadeloup\w*|reunion\w*|beni[nm]\w*|burkina\w*|togo\w*|niger(ien\w*)?|suisse|belg\w*|luxembourg\w*|madagas\w*|monaco)\b/],
  ['en', /\b(angleterre|anglais\w*|england|english|royaume uni|united kingdom|britan\w*|britis\w*|ecoss\w*|scot\w*|irland\w*|ireland|irish|galles|wales|welsh|etats unis|united states|americ\w*|usa|canad\w*|australi\w*|nigeria\w*|ghan\w*|jamai\w*|kenya\w*|south africa\w*|afrique du sud|sud africain\w*|zeland\w*|zealand\w*|trinit\w*|ougand\w*|uganda\w*|zambi\w*|zimbabw\w*|tanzani\w*|botswan\w*)\b/],
  ['es', /\b(espagn\w*|spain|spanish|argentin\w*|mexi\w*|colombi\w*|urugua\w*|chil\w*|perou|peru\w*|venezuel\w*|equat\w*|ecuador\w*|paragua\w*|bolivi\w*|cuba\w*|costa ric\w*|dominicain\w*|dominican\w*|hondur\w*|guatemal\w*|salvador\w*|panam\w*|andorr\w*)\b/],
  ['it', /\b(itali\w*|saint marin\w*|san marin\w*)\b/],
  ['de', /\b(allemagne|allemand\w*|german\w*|autrich\w*|austria\w*|liechtenstein\w*)\b/],
  ['nl', /\b(pays bas|neerlandais\w*|hollan\w*|netherland\w*|dutch|surinam\w*|curacao)\b/],
  ['tr', /\b(turqu\w*|turc|turque|turkey|turkish|turkiye)\b/],
  ['ru', /\b(russ\w*|ukrain\w*|bielorus\w*|belarus\w*)\b/],
];
function originLang(text) {
  const t = norm(text);
  if (!t) return null;
  return ORIGIN_LANG.find(([, re]) => re.test(t))?.[0] || null;
}
function licenceOrigins(state) {
  if (!active(state)) return null;
  const a = answersOf(state);
  return { mother: originLang(a.motherOrigin), father: originLang(a.fatherOrigin) };
}

// À chaque synchro, sans IA : il a joué un match officiel avec sa sélection (une fois pour toutes), et son anniversaire
// tombé depuis la synchro d'avant (dans les 14 derniers jours de jeu). Rend { birthday: { date, turns } } ou {}.
const FRIENDLY = /amical|friendl|amistos|amichev|freundschaft/i;
function identityAtSync(state, snapshot, prevGameDate) {
  if (!active(state) || !snapshot) return {};
  const l = state.licence, a = answersOf(state);
  if (!l.capped && (snapshot.nationalTeam?.fixtures || []).some((f) => f.played && f.me?.minutes > 0 && !FRIENDLY.test(f.competition || ''))) l.capped = snapshot.gameDate;
  const now = snapshot.gameDate;
  if (!a.birthMonth || !prevGameDate || !now || prevGameDate >= now) return {};
  const md = `${pad2(a.birthMonth)}-${pad2(a.birthDay)}`;
  for (let y = Number(now.slice(0, 4)); y >= Number(prevGameDate.slice(0, 4)); y--) {
    // 29 février une année non bissextile : fêté le 28.
    const day = md === '02-29' && !(y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? '02-28' : md;
    const date = `${y}-${day}`;
    if (date > prevGameDate && date <= now) {
      if ((Date.parse(now) - Date.parse(date)) / 86400000 > 14) return {};
      return { birthday: { date, turns: a.birthYear ? y - a.birthYear : undefined } };
    }
  }
  return {};
}

// ---------- Sa promesse d'enfant ----------
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
// Le club de cœur reconnu dans le nom de son club (« OM » ne marche pas, « Marseille » oui) : un mot de 4 lettres ou plus en commun.
function sameClub(a, b) {
  const x = norm(a), y = norm(b);
  if (!x || !y) return false;
  if (x === y || x.includes(y) || y.includes(x)) return true;
  const words = (s) => s.split(' ').filter((w) => w.length >= 4 && !['club', 'football', 'futbol', 'calcio', 'sporting', 'olympique', 'athletic', 'united', 'city', 'real'].includes(w));
  const wy = new Set(words(y));
  return words(x).some((w) => wy.has(w));
}
const WORLD_CUP = /world cup|coupe du monde|mundial|weltmeisterschaft|copa do mundo|coppa del mondo/i;
const QUALIFIERS = /qualif|clasif/i;
const CONTINENTAL = /champions|libertadores/i;

// À chaque synchro, sans IA : sa promesse est-elle tenue ? Rend { dream, detail } la première fois, sinon null.
// career : la sauvegarde lue (footballeur de l'année).
function dreamAtSync(state, snapshot, { career = null } = {}) {
  const l = state.licence;
  if (!active(state) || l.dreamDone || !snapshot) return null;
  const a = answersOf(state), nt = snapshot.nationalTeam;
  let detail = null;
  if (a.dream === 'worldCup') {
    const f = (nt?.fixtures || []).find((x) => x.played && x.me && x.me.minutes > 0 && WORLD_CUP.test(x.competition || '') && !QUALIFIERS.test(x.competition || ''));
    if (f) detail = `${f.competition}, ${f.home} – ${f.away}`;
  } else if (a.dream === 'family') {
    const ls = state.lifestyle;
    const lent = (ls?.owned || []).some((o) => o.lent);
    if (lent) detail = 'a home for his family';
    else if (Number.isFinite(ls?.cash) && ls.cash >= 1000000) detail = 'more than one million euros saved';
  } else if (a.dream === 'championsLeague') {
    const t = Object.values(state.seasons || {}).flatMap((s) => s.trophies || []).find((x) => CONTINENTAL.test(x.competition || ''));
    if (t) detail = t.competition;
  } else if (a.dream === 'country') {
    const t = (nt?.trophies || [])[0];
    if (t) detail = `${t.competition} with ${nt.name}`;
  } else if (a.dream === 'ballonDor') {
    const since = Number(String(l.since || snapshot.gameDate).slice(0, 4)) - 1;
    const won = (career?.playerOfYear || []).find((y) => y.year >= since && y.podium?.[0]?.id === snapshot.player.id);
    if (won) detail = `footballer of the year ${won.year}`;
  } else if (a.dream === 'heartClub') {
    if (sameClub(snapshot.club?.name, a.heartClub)) detail = snapshot.club.name;
  }
  if (!detail) return null;
  l.dreamDone = { on: snapshot.gameDate, detail };
  return { dream: `he promised ${PROMISED_TO[a.raisedBy] || 'his family'} ${QUESTIONS.dream[a.dream]}`, detail };
}

// Pour l'épilogue de sa retraite (CHANGES.retirement) : sa promesse d'enfant, tenue ou non, et ses rêves.
function dreamFacts(state) {
  if (!active(state)) return undefined;
  const l = state.licence, done = l.dreamDone, a = answersOf(state);
  const dreams = (a.dreams || []).map((d) => {
    const k = dreamKey(d), ok = l.dreamsDone?.[k], over = l.dreamsBroken?.[k];
    // Joueur d'un seul club : tenu le jour de sa retraite s'il n'est jamais parti.
    if (d.kind === 'oneClub' && !over) return { dream: dreamText(d), kept: true, detail: `his whole career at ${d.club}` };
    return { dream: dreamText(d), kept: Boolean(ok), ...(ok ? { on: ok.on, detail: ok.detail } : over ? { over: true, detail: over.detail } : {}) };
  });
  return {
    promise: `as a boy he promised ${PROMISED_TO[a.raisedBy] || 'his family'} ${QUESTIONS.dream[a.dream]}`,
    kept: Boolean(done),
    ...(done ? { on: done.on, detail: done.detail } : { note: 'never kept: the farewell can say it with tenderness, never as a failure' }),
    ...(dreams.length ? { dreams } : {}),
  };
}

// ---------- Ses rêves (2026-12-14, à sa demande) ----------
// Jusqu'à 3 rêves composés dans La Licence, sous la promesse, suivis toute la carrière sans IA, comme elle :
// - meilleur buteur ou passeur de son championnat (une saison : les récompenses de Scoreline) ou d'une compétition du
//   jeu (le jour où tous ses matchs sont joués, d'après les feuilles de match de la sauvegarde) ;
// - N buts, passes ou matchs pour un club, pour sa sélection ou en club sur toute sa carrière (les saisons suivies par
//   LifeLegend) : un « record » est le nombre qu'il choisit, le jeu ne connaissant pas les vrais records ;
// - joueur d'un seul club : brisé s'il joue pour un autre club, tenu à sa retraite ;
// - gagner une compétition, avec son club ou sa sélection.
// Plus de limite à l’écran (sa demande du 2026-12-14) ; 10 au plus, pour garder la requête de l’IA raisonnable.
const DREAMS_MAX = 10;
const DREAM_KINDS = ['topScorer', 'topAssists', 'goals', 'assists', 'apps', 'oneClub', 'win'];
const DREAM_FOR = ['nation', 'club', 'career'];
const STAT_OF = { goals: 'goals', assists: 'assists', apps: 'apps' };
function cleanDreams(list) {
  const t = (v) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, 50);
  const out = [];
  for (const d of Array.isArray(list) ? list : []) {
    if (!d || !DREAM_KINDS.includes(d.kind)) continue;
    let x = null;
    if (d.kind === 'topScorer' || d.kind === 'topAssists') {
      x = t(d.competition) && d.in === 'cup' ? { kind: d.kind, in: 'cup', competition: t(d.competition) } : { kind: d.kind, in: 'league' };
    } else if (STAT_OF[d.kind]) {
      const n = Math.round(Number(d.n));
      const f = DREAM_FOR.includes(d.for) ? d.for : 'career';
      if (!(n >= 1 && n <= 2000) || (f === 'club' && !t(d.club))) continue;
      x = { kind: d.kind, n, for: f, ...(f === 'club' ? { club: t(d.club) } : {}) };
    } else if (d.kind === 'oneClub') {
      if (t(d.club)) x = { kind: 'oneClub', club: t(d.club) };
    } else if (d.kind === 'win') {
      if (t(d.competition)) x = { kind: 'win', competition: t(d.competition) };
    }
    if (x && !out.some((y) => dreamKey(y) === dreamKey(x))) out.push(x);
    if (out.length >= DREAMS_MAX) break;
  }
  return out;
}
const dreamKey = (d) => [d.kind, d.in, d.competition, d.n, d.for, d.club].map((v) => v ?? '').join('|');
// Le rêve, en anglais, pour l'IA.
function dreamText(d) {
  const what = { goals: 'score {n} goals', assists: 'provide {n} assists', apps: 'play {n} matches' }[d.kind];
  if (d.kind === 'topScorer' || d.kind === 'topAssists') {
    const top = d.kind === 'topScorer' ? 'top scorer' : 'top assist provider';
    return d.in === 'cup' ? `to be the ${top} of the ${d.competition}` : `to finish a season as the ${top} of his league`;
  }
  if (what) {
    const n = what.replace('{n}', d.n);
    if (d.for === 'nation') return d.kind === 'apps' ? `to win ${d.n} caps for his national team` : `to ${n} for his national team`;
    return d.for === 'club' ? `to ${n} for ${d.club}` : `to ${n} in his club career`;
  }
  if (d.kind === 'oneClub') return `to play his whole career for ${d.club} only, a one-club man`;
  return `to win the ${d.competition}`;
}
// Ses chiffres suivis : en club (toutes les saisons, ou celles d'un club) et en sélection.
function trackedTotal(state, d) {
  const k = STAT_OF[d.kind];
  let n = 0;
  for (const s of Object.values(state.seasons || {})) {
    if (d.for === 'nation') continue;
    if (d.for === 'career' || sameClub(s.club, d.club)) n += s.stats?.[k] || 0;
  }
  // En sélection : une saison compte une fois, même s'il a changé de club en cours de saison (deux fiches de saison).
  if (d.for === 'nation') {
    const best = new Map();
    for (const s of Object.values(state.seasons || {})) if (s.national) best.set(s.season, Math.max(best.get(s.season) || 0, s.national.stats?.[k] || 0));
    for (const v of best.values()) n += v;
  }
  return n;
}
// Meilleur buteur (ou passeur) d'une compétition finie, d'après les feuilles de match : lui, à égalité ou devant tous.
function topOfCompetition(career, name, playerId, key) {
  const ids = [...(career?.competitions || new Map())].filter(([, n]) => sameComp(n, name)).map(([id]) => id);
  for (const id of ids) {
    const ms = (career.matches || []).filter((m) => m.competitionId === id);
    if (ms.length < 3 || !ms.every((m) => m.played)) continue;
    const tally = new Map();
    for (const m of ms) for (const e of [...(m.homeLineup || []), ...(m.awayLineup || [])]) if (e[key]) tally.set(e.playerId, (tally.get(e.playerId) || 0) + e[key]);
    const mine = tally.get(playerId) || 0;
    if (mine > 0 && mine >= Math.max(...tally.values())) return { competition: career.competitions.get(id), n: mine };
  }
  return null;
}
const sameComp = (a, b) => { const x = norm(a), y = norm(b); return Boolean(x && y) && (x === y || x.includes(y) || y.includes(x)); };

// À chaque synchro : ses rêves réalisés ou devenus impossibles depuis la fois d'avant. [{ kind: 'kept'|'over', dream, detail }]
function dreamsAtSync(state, snapshot, { career = null } = {}) {
  const l = state.licence;
  if (!active(state) || !snapshot) return [];
  const a = answersOf(state), out = [];
  l.dreamsDone ||= {};
  l.dreamsBroken ||= {};
  for (const d of a.dreams || []) {
    const k = dreamKey(d);
    if (l.dreamsDone[k] || l.dreamsBroken[k]) continue;
    let detail = null, over = null;
    if (d.kind === 'topScorer' || d.kind === 'topAssists') {
      const key = d.kind === 'topScorer' ? 'goals' : 'assists';
      if (d.in === 'cup') {
        const top = topOfCompetition(career, d.competition, snapshot.player?.id, key);
        if (top) detail = `${top.competition}: ${top.n} ${key}`;
      } else {
        const won = Object.entries(state.awards?.seasons || {}).find(([, s]) => s.won?.includes(d.kind));
        if (won) detail = `${won[1].competition}, season ${won[0]}`;
      }
    } else if (STAT_OF[d.kind]) {
      const n = trackedTotal(state, d);
      if (n >= d.n) detail = `${n} ${d.kind === 'apps' && d.for === 'nation' ? 'caps' : d.kind}${d.for === 'nation' ? ' for his national team' : d.for === 'club' ? ` for ${d.club}` : ' in his club career'}`;
    } else if (d.kind === 'oneClub') {
      const other = Object.values(state.seasons || {}).find((s) => s.club && !sameClub(s.club, d.club) && (s.stats?.apps || 0) > 0);
      if (other) over = `he played for ${other.club}`;
    } else if (d.kind === 'win') {
      const club = Object.values(state.seasons || {}).flatMap((s) => [...(s.trophies || []), ...(s.national?.trophies || [])]);
      const t = [...club, ...(snapshot.nationalTeam?.trophies || [])].find((x) => sameComp(x.competition, d.competition));
      if (t) detail = t.competition;
    }
    if (detail) { l.dreamsDone[k] = { on: snapshot.gameDate, detail }; out.push({ kind: 'kept', dream: dreamText(d), detail }); }
    if (over) { l.dreamsBroken[k] = { on: snapshot.gameDate, detail: over }; out.push({ kind: 'over', dream: dreamText(d), detail: over }); }
  }
  return out;
}

// La requête qui écrit son histoire, une seule fois, à la fin de La Licence (writeLicenceStory, src/world/world.js).
const STORY_MAX = 2800;
function storyPrompt(answers, player = {}, language = 'French') {
  const system = `You write the origin story of a footballer created by the user in SP Football Life 2027 (Become a Legend), for LifeLegend, a fictional world that reacts to his career. This story becomes his official biography: the press, the social network and his career book will treat it as true.

Write it in ${language}: 3 or 4 short paragraphs, 1400 to 2400 characters in total, in the third person, in plain prose (no title, no list, no markdown). It goes from his childhood to the day he signs his first professional contract or arrives at his current club. Vivid and concrete (a place, a sound, a habit, a family scene), warm, never pompous.

Rules:
- Use every answer in ORIGINS and contradict none: where he grew up, where he started playing, his youth clubs (in order, with the seasons he spent there when given), his best feat and his best memory as a youth player, his training path (ORIGINS.youth_formation: academy, trial or none), money at home, who raised him, his brothers and sisters, his personality in daily life (ORIGINS.personality, shown through what he does, never as a list), his trademark on the pitch, how he is with the media, his goal celebration, his Saturday nights at 16, the day everything changed (turning_point), what his teammates say about him, the words of his first agent, what he cares about, his idol, his boyhood club, his boyhood dreams (ORIGINS.dreams, if any), the promise he made as a boy (end on it).
- Never invent first names for his family members or friends: use only the first names given in ORIGINS (his brothers and sisters); otherwise say "his mother", "his older brother"…
- His identity card (ORIGINS.identity) is true: his full name, nickname, birth date and birthplace, his other nationalities and his parents' origins may appear; his country on the pitch is ORIGINS.identity.sporting_nationality.
- Never invent figures: no age, no date (his birth date in ORIGINS.identity and the age given in ORIGINS.youth_formation are fine), no fee, no trophy, no statistic, no international cap, no club other than PLAYER.current_club, ORIGINS.boyhood_club, ORIGINS.youth_clubs and the club named in ORIGINS.youth_formation. Without ORIGINS.youth_clubs, his youth club stays unnamed.
- About real people: only that he admired his idol (ORIGINS.idol). Nothing else about them.
- PLAYER.age, PLAYER.position and PLAYER.nationality, when given, must fit the story.

Return JSON only, exactly this shape: {"story": "<the story, paragraphs separated by \\n\\n>"}. Nothing else: no notes, no checklist of the answers, no comments on the rules.`;
  const user = `PLAYER and ORIGINS (JSON):\n${JSON.stringify(storyFacts(answers, player), null, 1)}`;
  return { system, user };
}
// Ce que l'IA rend : {"story": "…"} (toutes les requêtes de LifeLegend sont en JSON). Un modèle qui rendrait du texte
// brut reste lu tel quel.
function storyFromReply(raw) {
  const text = String(raw || '').replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '').trim();
  const start = text.indexOf('{'), end = text.lastIndexOf('}');
  for (const chunk of [text, start >= 0 && end > start ? text.slice(start, end + 1) : null]) {
    if (!chunk) continue;
    try {
      const out = JSON.parse(chunk);
      const story = typeof out === 'string' ? out : out?.story ?? out?.text ?? out?.biography;
      if (typeof story === 'string') return cleanStory(story);
    } catch { /* on essaie la suite */ }
  }
  return start >= 0 ? '' : cleanStory(text);
}
// Une vraie histoire : assez longue, en phrases, pas une liste de vérification (« → included ») ni des puces.
function storyLooksRight(text) {
  const t = String(text || '');
  if (t.length < 600 || /→|=>|\bincluded\b/i.test(t)) return false;
  const lines = t.split('\n').filter((l) => l.trim());
  return lines.filter((l) => /^\s*([-*•]|\d+[.)])\s/.test(l)).length < 2 && (t.match(/[.!?…]/g) || []).length >= 6;
}
// Ce que l'IA rend : le texte seul, sans guillemets ni titre, coupé proprement à STORY_MAX.
function cleanStory(text) {
  let t = String(text || '').replace(/\r/g, '').trim();
  t = t.replace(/^#+ .*\n+/, '').replace(/\*\*/g, '').replace(/^["«]\s*|\s*["»]$/g, '').replace(/\n{3,}/g, '\n\n').trim();
  if (t.length > STORY_MAX) { const cut = t.lastIndexOf('.', STORY_MAX); t = t.slice(0, cut > STORY_MAX / 2 ? cut + 1 : STORY_MAX).trim(); }
  return t;
}

// Enregistre la Licence (réponses gardées). since : la date de jeu où elle est remplie (le footballeur de l'année
// d'avant ne compte pas).
// snapshot : sa date de naissance prend l'année qui va avec son âge dans le jeu (alignBirthYear).
function setLicence(state, answers, since, snapshot = state.snapshot) {
  const clean = cleanLicence(answers);
  if (!clean) throw new Error('La Licence n’est pas complète : réponds à toutes les questions.');
  alignBirthYear(clean, snapshot);
  const keepDone = state.licence?.answers?.dream === clean.dream ? state.licence.dreamDone : null;
  const capped = state.licence?.capped;
  state.licence = { answers: clean, since: since || state.licence?.since || null, ...(keepDone ? { dreamDone: keepDone } : {}), ...(capped ? { capped } : {}) };
  return state.licence;
}

module.exports = {
  TRAITS, TRAITS_APART, TRAITS_MAX, cleanTraits, traitsOf, lifeKeysOf, huddlePersonality, SIGNATURE_MAX,
  QUESTIONS, SINGLE, TEXTS, PASSIONS_MAX, CLUBS_MAX, SIB_MAX, SIB_DOES, SIB_BOND, siblingsOf, cleanLicence, licenceFacts, storyFacts, licenceFamily, licenceCash, licenceDiscipline,
  agentStyle, agentReportDays, dreamAtSync, dreamsAtSync, dreamText, dreamKey, cleanDreams, DREAMS_MAX, dreamFacts, setLicence, sameClub, storyPrompt, upgradeLicence, PROMISED_TO, alignBirthYear, identityFacts, identityAtSync, originLang, licenceOrigins, cleanStory, storyFromReply, storyLooksRight, active, STORY_MAX,
};
