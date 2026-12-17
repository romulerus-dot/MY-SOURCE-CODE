'use strict';
// La Licence (src/world/licence.js) : réponses gardées, effets dans LifeStyle et chez l'agent, promesse d'enfant suivie.
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../src/world/licence');
const { makeRelatives, applyLicenceFamily, lifeTargets } = require('../src/world/lifestyle');
const { reportDue, agentFacts } = require('../src/world/agent');

const ANSWERS = { grewUp: 'suburb', home: 'tight', raisedBy: 'mother', siblings: 'bigBrother', teen: 'pro', turningPoint: 'scout', teammates: 'hothead', agent: 'high', passions: ['music', 'family'], dream: 'worldCup' };
const snap = (extra = {}) => ({ gameDate: '2027-09-01', season: '2027/2028', player: { id: 7, name: 'Hugo Martin', nationality: 'France' }, club: { name: 'AS Nancy Lorraine', ref: 1 }, league: { name: 'Ligue 2' }, ...extra });
const created = (answers = ANSWERS) => { const st = { careerId: 'c1', playerKind: 'created' }; L.setLicence(st, answers, '2027-08-01'); return st; };

test('La Licence : seules les réponses connues sont gardées, une réponse manquante refuse tout', () => {
  const clean = L.cleanLicence({ ...ANSWERS, passions: ['music', 'music', 'piano', 'cars', 'faith', 'hood', 'gaming'], hometown: '  Saint-Denis  ', bad: 1 });
  assert.deepEqual(clean.passions, ['music', 'cars', 'faith', 'hood', 'gaming'], 'connues, sans doublon, sans limite');
  assert.equal(clean.hometown, 'Saint-Denis');
  assert.equal(clean.bad, undefined);
  assert.equal(L.cleanLicence({ ...ANSWERS, teen: 'nope' }), null);
  assert.equal(L.cleanLicence({ ...ANSWERS, dream: 'heartClub' }), null, 'club de cœur obligatoire pour ce rêve');
  assert.ok(L.cleanLicence({ ...ANSWERS, dream: 'heartClub', heartClub: 'OM' }));
  assert.throws(() => L.setLicence({}, { grewUp: 'suburb' }), /pas complète/);
});

// La première version (même jour, trop proche de Destiny Eleven) : ses réponses converties, rien à refaire.
test('La Licence v1 : ses réponses sont converties dans les nouvelles questions', () => {
  const v1 = { grewUp: 'abroad', origin: 'proSon', raisedBy: 'mother', siblings: 'only', teen: 'balanced', entourage: 'agent', temperament: 'ice', passions: ['faith'], dream: 'country' };
  const up = L.cleanLicence(v1);
  assert.deepEqual({ home: up.home, turningPoint: up.turningPoint, agent: up.agent, teammates: up.teammates }, { home: 'comfortable', turningPoint: 'coach', agent: 'high', teammates: 'worker' });
  assert.equal(up.origin, undefined);
  assert.equal(up.dream, 'country');
  assert.equal(L.cleanLicence({ ...v1, origin: 'lateBloomer', entourage: 'friends', temperament: 'fox' }).turningPoint, 'secondTrial');
  // Une carrière enregistrée avec la v1 (avant le chargement par src/store.js) : ses effets restent justes.
  const st = { careerId: 'c1', playerKind: 'created', licence: { answers: v1 } };
  assert.equal(L.licenceCash(st, 100000), 160000);
  assert.equal(L.agentReportDays(st), 28);
  assert.match(L.licenceFacts(st).teammates_say, /silent worker/);
  assert.equal(L.upgradeLicence(ANSWERS), ANSWERS, 'les nouvelles réponses ne bougent pas');
});

test('La Licence : les rédacteurs reçoivent ses origines, jamais pour un joueur réel', () => {
  const st = created();
  const f = L.licenceFacts(st);
  assert.match(f.raised_by, /mother alone/);
  assert.equal(f.childhood_promise, 'as a boy he promised his mother to play in a World Cup');
  assert.equal(f.childhood_promise_status, 'not kept yet');
  assert.match(f.turning_point, /scout/);
  assert.match(f.first_agent, /We aim for the top/);
  assert.match(f.money_at_home, /every coin counted/);
  st.playerKind = 'real';
  assert.equal(L.licenceFacts(st), undefined);
  assert.equal(L.licenceFamily(st), null);
  assert.equal(L.licenceCash(st, 100000), 100000);
});

test('LifeStyle : ses proches suivent qui l’a élevé et ses frères et sœurs', () => {
  const roles = (st) => makeRelatives(st, snap(), 'fr').map((r) => r.role);
  assert.deepEqual(roles(created()), ['mother', 'brother', 'friend']);
  assert.deepEqual(roles(created({ ...ANSWERS, raisedBy: 'grandparents', siblings: 'only' })), ['grandmother', 'grandfather', 'friend']);
  assert.deepEqual(roles(created({ ...ANSWERS, raisedBy: 'parents', siblings: 'younger' })), ['mother', 'father', 'brother', 'sister', 'friend']);
  // Sans Licence : comme avant (deux parents, un frère ou une sœur, un ami).
  assert.equal(roles({ careerId: 'c1' }).length, 4);
  // Le fils d'une ancienne carrière garde son père, la légende.
  const heir = created({ ...ANSWERS, raisedBy: 'grandparents' });
  heir.heir = { relation: 'son', name: 'Old Legend' };
  assert.ok(roles(heir).includes('father'));
  assert.ok(roles(heir).includes('grandmother'));
});

test('LifeStyle déjà commencé : la famille change, les autres gardent leur nom et leur relation', () => {
  const st = { careerId: 'c1', playerKind: 'created' };
  st.lifestyle = { relatives: makeRelatives(st, snap(), 'fr') };
  st.lifestyle.relatives.push({ id: 'partner', role: 'partner', gender: 'f', name: 'Léa', relation: 70 });
  const friend = { ...st.lifestyle.relatives.find((r) => r.role === 'friend') };
  st.lifestyle.relatives.find((r) => r.role === 'mother').relation = 91;
  L.setLicence(st, { ...ANSWERS, raisedBy: 'mother', siblings: 'bigSister' });
  assert.equal(applyLicenceFamily(st, snap(), 'fr'), true);
  const rel = st.lifestyle.relatives;
  assert.deepEqual(rel.map((r) => r.role), ['mother', 'sister', 'friend', 'partner']);
  assert.equal(rel.find((r) => r.role === 'mother').relation, 91);
  assert.deepEqual(rel.find((r) => r.role === 'friend'), friend);
  assert.equal(applyLicenceFamily(st, snap(), 'fr'), false, 'rien à changer la deuxième fois');
});

test('Ses frères et sœurs : ajoutés un par un (prénom, aîné ou cadet, ce qu’il fait, leur lien), sans limite à l’écran', () => {
  const list = [{ sex: 'm', name: '  Karim ', older: true, does: 'football', bond: 'inseparable' }, { sex: 'f', older: false, does: 'nope', bond: 'x' },
    { sex: 'x' }, { sex: 'm', older: false }, { sex: 'f' }];
  const st = created({ ...ANSWERS, siblingList: list });
  const a = st.licence.answers;
  assert.deepEqual(a.siblingList, [
    { sex: 'm', older: true, name: 'Karim', does: 'football', bond: 'inseparable' }, { sex: 'f', older: false, bond: 'close' },
    { sex: 'm', older: false, bond: 'close' }, { sex: 'f', older: true, bond: 'close' },
  ]);
  assert.equal(a.siblings, undefined, 'la liste remplace l’ancien choix');
  assert.equal(L.cleanLicence({ ...ANSWERS, siblingList: Array.from({ length: 15 }, () => ({ sex: 'f' })) }).siblingList.length, L.SIB_MAX, '12 au plus, pour la requête de l’IA');
  assert.equal(L.licenceFacts(st).siblings, 'an older brother, Karim (also a footballer; they are inseparable); a younger sister (they are close); a younger brother (they are close); an older sister (they are close)');
  const rel = makeRelatives(st, snap(), 'fr');
  assert.deepEqual(rel.map((r) => r.id), ['mother', 'brother', 'sister', 'brother2', 'sister2', 'friend']);
  const karim = rel.find((r) => r.id === 'brother');
  assert.equal(karim.name, 'Karim Martin');
  assert.equal(karim.relation, 88, 'inséparables');
  assert.equal(karim.older, true);
  assert.equal(rel.find((r) => r.id === 'sister').older, false);
  // Personne : il est enfant unique.
  const solo = created({ ...ANSWERS, siblingList: [] });
  assert.equal(L.licenceFacts(solo).siblings, 'an only child');
  assert.deepEqual(makeRelatives(solo, snap(), 'fr').map((r) => r.role), ['mother', 'friend']);
  // Une ancienne réponse reste lue comme avant.
  assert.equal(L.licenceFacts(created()).siblings, 'he has an older brother');
});

test('Quartier : où il a grandi, où il a commencé à jouer, ses clubs de jeunes (nom et ville), tous facultatifs pour le moteur', () => {
  const st = created({ ...ANSWERS, grewUp: 'town', startedAt: 'futsal', youthClubs: [{ name: ' AS  Bondy ', city: 'Bondy' }, { name: '', city: 'Paris' }, { name: 'Paris FC' }, 'x', { name: 'A' }, { name: 'B' }, { name: 'C' }] });
  const a = st.licence.answers;
  assert.equal(a.startedAt, 'futsal');
  assert.deepEqual(a.youthClubs, [{ name: 'AS Bondy', city: 'Bondy' }, { name: 'Paris FC' }, { name: 'A' }, { name: 'B' }, { name: 'C' }], 'les clubs sans nom tombent');
  assert.equal(L.cleanLicence({ ...ANSWERS, youthClubs: Array.from({ length: 15 }, (_, i) => ({ name: `Club ${i}` })) }).youthClubs.length, L.CLUBS_MAX, '12 au plus, pour la requête de l’IA');
  const f = L.licenceFacts(st);
  assert.equal(f.grew_up, 'grew up in a small town where everyone knows everyone');
  assert.match(f.started_playing, /futsal/);
  assert.deepEqual(f.youth_clubs.slice(0, 2), ['AS Bondy (Bondy), his first club', 'Paris FC']);
  // Une Licence d'avant (sans ces réponses) reste complète.
  const old = created();
  assert.equal(old.licence.answers.startedAt, undefined);
  assert.equal(L.licenceFacts(old).youth_clubs, undefined);
  assert.equal(L.cleanLicence({ ...ANSWERS, startedAt: 'nope' }).startedAt, undefined);
});

test('LifeStyle déjà commencé : un frère nommé dans La Licence prend son prénom, garde sa relation', () => {
  const st = created();
  st.lifestyle = { relatives: makeRelatives(st, snap(), 'fr') };
  const brother = st.lifestyle.relatives.find((r) => r.id === 'brother');
  brother.relation = 41;
  L.setLicence(st, { ...ANSWERS, siblingList: [{ sex: 'm', name: 'Karim', older: false, bond: 'inseparable' }, { sex: 'f', older: true }] }, '2027-08-01');
  assert.equal(applyLicenceFamily(st, snap(), 'fr'), true);
  const rel = st.lifestyle.relatives;
  assert.deepEqual(rel.map((r) => r.id), ['mother', 'brother', 'sister', 'friend']);
  assert.equal(rel[1].name, 'Karim Martin');
  assert.equal(rel[1].relation, 41, 'sa relation a vécu : elle reste');
  assert.equal(rel[1].older, false);
  assert.equal(applyLicenceFamily(st, snap(), 'fr'), false, 'rien à changer la deuxième fois');
});

test('Argent de départ et Discipline : l’argent à la maison et ses samedis soir à 16 ans', () => {
  assert.equal(L.licenceCash(created({ ...ANSWERS, home: 'comfortable' }), 100000), 160000);
  assert.equal(L.licenceCash(created({ ...ANSWERS, home: 'tight' }), 100000), 60000);
  assert.equal(L.licenceCash(created({ ...ANSWERS, home: 'gotBy' }), 100000), 100000);
  assert.equal(L.licenceCash(created({ ...ANSWERS, home: 'tight' }), 6000), 5000, 'jamais moins de 5 000 €');
  const s = snap({ fixtures: [], stats: {}, squad: [] });
  const pro = lifeTargets(created({ ...ANSWERS, teen: 'pro' }), s).discipline;
  const party = lifeTargets(created({ ...ANSWERS, teen: 'party' }), s).discipline;
  const none = lifeTargets({ careerId: 'c1' }, s).discipline;
  assert.equal(pro.parts.youth, 5);
  assert.equal(party.parts.youth, -6);
  assert.equal(lifeTargets(created({ ...ANSWERS, teen: 'work' }), s).discipline.parts.youth, 3, 'un petit boulot pour aider à la maison');
  assert.equal(none.parts.youth, undefined);
  assert.ok(pro.value > party.value);
});

test('Son agent : ambitieux, il écrit toutes les 4 semaines ; son ton va aux rédacteurs', () => {
  const st = created();
  assert.equal(L.agentReportDays(st), 28);
  assert.equal(L.agentReportDays(created({ ...ANSWERS, agent: 'minutes' })), 42);
  assert.match(L.agentStyle(created({ ...ANSWERS, agent: 'home' })), /loyal/);
  const agent = { name: 'A', agency: 'B', stance: 'open', lastReportOn: '2027-08-01', reported: { windowOpen: false, offers: [], extension: 50 },
    view: { computedOn: '2027-09-01', windowOpen: false, offers: [], clubs: [], extension: 50, contractUntil: '2029-06-30' } };
  assert.equal(reportDue(agent, agent.view), false, '31 jours : pas encore pour un agent ordinaire');
  assert.equal(reportDue(agent, agent.view, 28), true);
  assert.match(agentFacts(agent, L.agentStyle(st)).agent_personality, /ambitious/);
  assert.equal(agentFacts(agent).agent_personality, undefined);
});

test('Sa promesse : chacune se reconnaît dans la sauvegarde, une seule fois', () => {
  const wc = created();
  const nt = (fixtures, trophies = []) => ({ name: 'France', fixtures, trophies });
  assert.equal(L.dreamAtSync(wc, snap({ nationalTeam: nt([{ played: true, me: { minutes: 12 }, competition: 'FIFA World Cup qualifiers', home: 'France', away: 'Italie' }]) })), null, 'les qualifications ne comptent pas');
  assert.equal(L.dreamAtSync(wc, snap({ nationalTeam: nt([{ played: true, me: { minutes: 0 }, competition: 'FIFA World Cup', home: 'France', away: 'Brésil' }]) })), null, 'sur le banc ne compte pas');
  const done = L.dreamAtSync(wc, snap({ nationalTeam: nt([{ played: true, me: { minutes: 9 }, competition: 'FIFA World Cup', home: 'France', away: 'Brésil' }]) }));
  assert.match(done.detail, /FIFA World Cup, France – Brésil/);
  assert.equal(done.dream, 'he promised his mother to play in a World Cup');
  assert.equal(wc.licence.dreamDone.on, '2027-09-01');
  assert.equal(L.dreamAtSync(wc, snap()), null, 'une seule fois');
  assert.equal(L.dreamFacts(wc).kept, true);
  assert.match(L.dreamFacts(wc).promise, /promised his mother/);

  const fam = created({ ...ANSWERS, dream: 'family' });
  fam.lifestyle = { cash: 400000, owned: [] };
  assert.equal(L.dreamAtSync(fam, snap()), null);
  fam.lifestyle.owned.push({ id: 'x', item: 'villa', lent: true });
  assert.ok(L.dreamAtSync(fam, snap()));

  const ucl = created({ ...ANSWERS, dream: 'championsLeague' });
  ucl.seasons = { a: { trophies: [{ competition: 'Coupe de France' }] } };
  assert.equal(L.dreamAtSync(ucl, snap()), null);
  ucl.seasons.b = { trophies: [{ competition: 'UEFA Champions League' }] };
  assert.equal(L.dreamAtSync(ucl, snap()).detail, 'UEFA Champions League');

  const country = created({ ...ANSWERS, dream: 'country' });
  assert.match(L.dreamAtSync(country, snap({ nationalTeam: nt([], [{ competition: 'UEFA EURO', final: 'France 2-1 Spain' }]) })).detail, /UEFA EURO with France/);

  const ballon = created({ ...ANSWERS, dream: 'ballonDor' });
  const career = (year, id) => ({ playerOfYear: [{ year, podium: [{ id, teamRef: 1, points: 300 }] }] });
  assert.equal(L.dreamAtSync(ballon, snap(), { career: career(2025, 7) }), null, 'avant sa Licence');
  assert.equal(L.dreamAtSync(ballon, snap(), { career: career(2027, 8) }), null, 'un autre joueur');
  assert.match(L.dreamAtSync(ballon, snap(), { career: career(2027, 7) }).detail, /2027/);

  const heart = created({ ...ANSWERS, dream: 'heartClub', heartClub: 'Marseille' });
  assert.equal(L.dreamAtSync(heart, snap()), null);
  assert.ok(L.dreamAtSync(heart, snap({ club: { name: 'Olympique de Marseille', ref: 2 } })));
});

test('Sa promesse : en changer repart de zéro, garder la même garde la date', () => {
  const st = created({ ...ANSWERS, dream: 'heartClub', heartClub: 'Nancy' });
  L.dreamAtSync(st, snap());
  assert.ok(st.licence.dreamDone);
  L.setLicence(st, { ...ANSWERS, dream: 'heartClub', heartClub: 'Nancy', teen: 'party' });
  assert.ok(st.licence.dreamDone, 'même rêve');
  L.setLicence(st, { ...ANSWERS, dream: 'ballonDor' });
  assert.equal(st.licence.dreamDone, undefined);
  assert.equal(L.dreamFacts(st).kept, false);
});

test('Son histoire : la requête porte ses réponses et le joueur, le texte rendu est nettoyé', () => {
  const { system, user } = L.storyPrompt(L.cleanLicence({ ...ANSWERS, idol: 'Zidane' }), { name: 'Hugo Martin', club: 'AS Nancy Lorraine', age: 19 });
  assert.match(system, /Never invent first names for his family members or friends: use only the first names given in ORIGINS/);
  assert.match(system, /no club other than PLAYER.current_club, ORIGINS.boyhood_club, ORIGINS.youth_clubs and the club named in ORIGINS.youth_formation/);
  assert.match(user, /"current_club": "AS Nancy Lorraine"/);
  assert.match(user, /"idol": "Zidane"/);
  assert.doesNotMatch(user, /childhood_promise_status/);
  assert.match(user, /"childhood_promise": "as a boy he promised his mother/);
  assert.equal(L.cleanStory('# Son histoire\n« Il a grandi **là**.\r\n\n\n\nPuis il est parti. »'), 'Il a grandi là.\n\nPuis il est parti.');
  const long = `${'Une phrase assez longue pour remplir. '.repeat(100)}`;
  assert.ok(L.cleanStory(long).length <= L.STORY_MAX);
  assert.ok(L.cleanStory(long).endsWith('.'));
});

// Toutes les requêtes de LifeLegend sont en JSON (Gemini y est forcé) : l'histoire revient dans {"story": "…"}.
// Premier essai réel (Gemini 3.6 Flash, 2026-12-09) : du texte libre demandé, sa vérification rendue à la place.
test('Son histoire : lue dans le JSON, et une liste de vérification n’est jamais prise pour une histoire', () => {
  const { system } = L.storyPrompt(L.cleanLicence(ANSWERS), {});
  assert.match(system, /Return JSON only, exactly this shape: \{"story": "<the story, paragraphs separated by \\n\\n>"\}/);
  const para = 'Il a grandi au pied des tours, entre le parking et le city-stade. Sa mère rentrait tard. Le ballon ne le quittait pas. ';
  const story = `${para.repeat(3).trim()}\n\n${para.repeat(3).trim()}`;
  assert.equal(L.storyFromReply(JSON.stringify({ story })), story);
  assert.equal(L.storyFromReply('```json\n' + JSON.stringify({ story: `« ${story} »` }) + '\n```'), story);
  assert.equal(L.storyFromReply(`Voici : ${JSON.stringify({ story })} Bonne lecture.`), story);
  assert.equal(L.storyFromReply(story), story, 'un modèle qui rend du texte brut reste lu');
  assert.ok(L.storyLooksRight(story));
  const checklist = ': "Élevé par ses deux parents" → included.\n    - siblings: "son frère aîné" → included.\n    - teenage_years: "À l\'adolescence… sérieux aux entraînements et insouciant avec ses amis" → included.';
  assert.equal(L.storyLooksRight(L.storyFromReply(checklist)), false);
  assert.equal(L.storyLooksRight(L.storyFromReply('{"story": "Trop court."}')), false);
  assert.equal(L.storyLooksRight(L.storyFromReply('{"checks": {"raised_by": "ok"}}')), false, 'du JSON sans histoire');
  const bullets = `- ${para}\n- ${para}\n- ${para}\n- ${para}\n- ${para}\n- ${para}`;
  assert.equal(L.storyLooksRight(bullets), false);
});

// ---------- Sa carte d'identité ----------
const ID = { fullName: '  William James  Marshall ', nickname: 'Le Petit Prince', birthDay: 14, birthMonth: 3, birthYear: 1999, birthPlace: 'Bolton, Angleterre', motherOrigin: 'Nigériane', fatherOrigin: 'Portugal' };
const game = (extra = {}) => ({ gameDate: '2027-09-01', player: { id: 7, name: 'William Marshall', nationality: 'England', profile: { age: 19 } }, ...extra });

test('Carte d’identité : gardée et nettoyée, jamais obligatoire pour le moteur ; l’année suit l’âge du jeu', () => {
  const clean = L.cleanLicence({ ...ANSWERS, ...ID });
  assert.equal(clean.fullName, 'William James Marshall');
  assert.equal(clean.birthDay, 14);
  assert.equal(L.cleanLicence({ ...ANSWERS, birthDay: 31, birthMonth: 2 }).birthDay, undefined, 'pas de 31 février');
  assert.equal(L.cleanLicence({ ...ANSWERS, birthDay: 29, birthMonth: 2 }).birthDay, 29);
  assert.ok(L.cleanLicence(ANSWERS), 'une Licence sans carte d’identité reste valable');
  const st = { careerId: 'c1', playerKind: 'created', snapshot: game() };
  L.setLicence(st, { ...ANSWERS, ...ID }, '2027-09-01');
  assert.equal(st.licence.answers.birthYear, 2008, '19 ans le 1er septembre 2027, anniversaire passé');
  L.setLicence(st, { ...ANSWERS, ...ID, birthMonth: 12 });
  assert.equal(st.licence.answers.birthYear, 2007, 'anniversaire pas encore passé');
  // À la création de carrière (pas d'âge connu) : l'année donnée reste, puis la première synchro l'aligne.
  const fresh = { careerId: 'c2', playerKind: 'created' };
  L.setLicence(fresh, { ...ANSWERS, ...ID }, null, null);
  assert.equal(fresh.licence.answers.birthYear, 1999);
});

test('Carte d’identité : les rédacteurs la reçoivent, avec la sélection du jeu et la double nationalité', () => {
  const st = { careerId: 'c1', playerKind: 'created', snapshot: game() };
  L.setLicence(st, { ...ANSWERS, ...ID }, '2027-09-01');
  const id = L.licenceFacts(st).identity;
  assert.equal(id.born, '14 March 2008 in Bolton, Angleterre');
  assert.equal(id.sporting_nationality, 'England');
  assert.equal(id.tied_to_national_team, false);
  assert.match(id.dual_nationality_note, /may still try to call him up/);
  // Sans autre nationalité ni origine : rien sur une autre sélection.
  L.setLicence(st, { ...ANSWERS, birthDay: 2, birthMonth: 5 });
  assert.equal(L.licenceFacts(st).identity.dual_nationality_note, undefined);
  assert.equal(L.licenceFacts({ careerId: 'c', playerKind: 'created', licence: { answers: ANSWERS } }).identity, undefined);
  // Le pays qu'il a écrit compte tant que le jeu ne lui donne pas de sélection ; ensuite, celui du jeu.
  L.setLicence(st, { ...ANSWERS, sportingNationality: 'Nigeria' });
  assert.equal(L.licenceFacts(st).identity.sporting_nationality, 'England');
  st.snapshot.player.nationality = null;
  assert.equal(L.licenceFacts(st).identity.sporting_nationality, 'Nigeria');
  // Son histoire : sa carte, sans la question de la sélection.
  const { system, user } = L.storyPrompt(L.cleanLicence({ ...ANSWERS, ...ID }), { name: 'William Marshall', nationality: 'England' });
  assert.match(system, /His identity card \(ORIGINS\.identity\) is true/);
  assert.match(user, /"full_name": "William James Marshall"/);
  assert.match(user, /"sporting_nationality": "England"/);
  assert.doesNotMatch(user, /dual_nationality_note/);
});

test('Carte d’identité : son anniversaire tombe une fois, dans les 14 jours ; un match officiel le lie à sa sélection', () => {
  const st = { careerId: 'c1', playerKind: 'created', snapshot: game() };
  L.setLicence(st, { ...ANSWERS, ...ID }, '2027-09-01');
  const at = (now, prev, extra) => L.identityAtSync(st, { gameDate: now, ...extra }, prev);
  assert.deepEqual(at('2028-03-20', '2028-03-01').birthday, { date: '2028-03-14', turns: 20 });
  assert.deepEqual(at('2028-03-14', '2028-03-13').birthday, { date: '2028-03-14', turns: 20 }, 'le jour même');
  assert.equal(at('2028-03-30', '2028-03-15').birthday, undefined, 'déjà fêté à la synchro d’avant');
  assert.equal(at('2028-04-20', '2028-03-01').birthday, undefined, 'trop ancien : plus de 14 jours');
  assert.equal(at('2028-03-20', null).birthday, undefined, 'pas à la première synchro');
  const leap = { careerId: 'c3', playerKind: 'created' };
  L.setLicence(leap, { ...ANSWERS, birthDay: 29, birthMonth: 2, birthYear: 2008 }, null, null);
  assert.equal(L.identityAtSync(leap, { gameDate: '2027-03-01' }, '2027-02-20').birthday.date, '2027-02-28', '29 février fêté le 28');
  // Un match amical ne compte pas ; un match officiel, oui, et ça reste même après une nouvelle Licence.
  at('2027-10-10', '2027-10-01', { nationalTeam: { fixtures: [{ played: true, me: { minutes: 30 }, competition: 'International Friendly' }] } });
  assert.equal(st.licence.capped, undefined);
  at('2027-11-12', '2027-11-01', { nationalTeam: { fixtures: [{ played: true, me: { minutes: 30 }, competition: 'FIFA World Cup qualifiers' }] } });
  assert.equal(st.licence.capped, '2027-11-12');
  L.setLicence(st, { ...ANSWERS, ...ID, nickname: 'Willy' });
  assert.equal(st.licence.capped, '2027-11-12');
  assert.equal(L.licenceFacts(st).identity.tied_to_national_team, true);
});

test('Carte d’identité : les origines de ses parents donnent leurs prénoms dans LifeStyle', () => {
  assert.equal(L.originLang('Nigériane'), 'en');
  assert.equal(L.originLang('Cap-Vert'), 'pt');
  assert.equal(L.originLang('Guinée-Bissau'), 'pt');
  assert.equal(L.originLang('Sénégal'), 'fr');
  assert.equal(L.originLang('Japon'), null);
  const st = created({ ...ANSWERS, raisedBy: 'parents', motherOrigin: 'Brésil', fatherOrigin: 'Turquie' });
  const rel = makeRelatives(st, snap(), 'fr');
  const first = (role) => rel.find((r) => r.role === role).name.split(' ')[0];
  const { NAMES } = require('../src/world/lifestyle');
  assert.ok(NAMES.pt.pf.includes(first('mother')), first('mother'));
  assert.ok(NAMES.tr.pm.includes(first('father')), first('father'));
  assert.ok(NAMES.fr.ym.includes(first('brother')), 'ses frères et sœurs : les prénoms de son pays');
});

test('Carte d’identité : sa ville et son pays de naissance (la liste des pays du jeu), ou son lieu d’avant', () => {
  const st = { careerId: 'c1', playerKind: 'created', snapshot: game() };
  L.setLicence(st, { ...ANSWERS, birthDay: 14, birthMonth: 3, birthCity: 'Bolton', birthCountry: 'Angleterre' }, '2027-09-01');
  assert.equal(L.licenceFacts(st).identity.born, '14 March 2008 in Bolton, Angleterre');
  L.setLicence(st, { ...ANSWERS, birthDay: 14, birthMonth: 3, birthCountry: 'Pays-Bas' });
  assert.equal(L.licenceFacts(st).identity.born, '14 March 2008 in Pays-Bas');
  L.setLicence(st, { ...ANSWERS, birthPlace: 'Lagos' });
  assert.equal(L.licenceFacts(st).identity.born, 'in Lagos', 'une Licence d’avant les listes');
  // Les noms des pays du jeu qui manquaient pour les prénoms de ses parents.
  assert.equal(L.originLang('Cabo Verde'), 'pt');
  assert.equal(L.originLang('Curacao'), 'nl');
  assert.equal(L.originLang('Honduras'), 'es');
  assert.equal(L.originLang('Nouvelle-Zélande'), 'en');
});

test('La Licence : ses rêves composés sont nettoyés (complets, sans doublon, 10 au plus)', () => {
  const d = L.cleanDreams([
    { kind: 'topScorer', in: 'cup', competition: '  UEFA Champions League ' },
    { kind: 'goals', n: '150', for: 'nation' },
    { kind: 'goals', n: 150, for: 'nation' },
    { kind: 'apps', n: 0, for: 'nation' },
    { kind: 'assists', n: 40, for: 'club' },
    { kind: 'oneClub', club: 'AS Nancy Lorraine' },
    { kind: 'win', competition: 'Ligue 1' },
  ]);
  assert.deepEqual(d, [
    { kind: 'topScorer', in: 'cup', competition: 'UEFA Champions League' },
    { kind: 'goals', n: 150, for: 'nation' },
    { kind: 'oneClub', club: 'AS Nancy Lorraine' },
    { kind: 'win', competition: 'Ligue 1' },
  ]);
  assert.equal(L.cleanDreams(Array.from({ length: 14 }, (_, i) => ({ kind: 'win', competition: 'Coupe ' + i }))).length, L.DREAMS_MAX);
  assert.deepEqual(L.cleanDreams([{ kind: 'topAssists', in: 'cup' }]), [{ kind: 'topAssists', in: 'league' }], 'sans compétition : son championnat');
  const clean = L.cleanLicence({ ...ANSWERS, dreams: [{ kind: 'win', competition: 'Coupe de France' }, { kind: 'nope' }] });
  assert.deepEqual(clean.dreams, [{ kind: 'win', competition: 'Coupe de France' }]);
  assert.equal(L.cleanLicence(ANSWERS).dreams, undefined);
  assert.match(L.dreamText({ kind: 'apps', n: 100, for: 'nation' }), /100 caps for his national team/);
  assert.match(L.dreamText({ kind: 'oneClub', club: 'AS Nancy Lorraine' }), /one-club man/);
});

test('La Licence : ses rêves sont suivis à chaque synchro, réalisés ou devenus impossibles, une seule fois', () => {
  const dreams = [
    { kind: 'goals', n: 10, for: 'nation' },
    { kind: 'topScorer', in: 'league' },
    { kind: 'oneClub', club: 'AS Nancy Lorraine' },
  ];
  const st = created({ ...ANSWERS, dreams });
  assert.ok(L.licenceFacts(st).dreams.length === 3);
  const season = (key, club, extra = {}) => ({ season: key, club, stats: { apps: 30, goals: 12, assists: 4 }, trophies: [], ...extra });
  // Une saison coupée en deux par un transfert : ses buts en sélection ne comptent qu'une fois.
  st.seasons = {
    '2027/2028|1': season('2027/2028', 'AS Nancy Lorraine', { national: { name: 'France', stats: { apps: 5, goals: 6, assists: 1 }, trophies: [] } }),
    '2027/2028|2': season('2027/2028', 'AS Nancy Lorraine B', { stats: { apps: 0, goals: 0, assists: 0 }, national: { name: 'France', stats: { apps: 5, goals: 6, assists: 1 }, trophies: [] } }),
  };
  assert.deepEqual(L.dreamsAtSync(st, snap()), [], 'pas encore : 6 buts en sélection, pas de titre de meilleur buteur');
  st.seasons['2028/2029|1'] = season('2028/2029', 'AS Nancy Lorraine', { national: { name: 'France', stats: { apps: 6, goals: 5, assists: 0 }, trophies: [] } });
  st.awards = { seasons: { '2028/2029': { competition: 'Ligue 2', won: ['topScorer'] } } };
  const now = L.dreamsAtSync(st, snap({ gameDate: '2029-05-30' }));
  assert.deepEqual(now.map((x) => x.kind), ['kept', 'kept']);
  assert.match(now[0].detail, /11 goals for his national team/);
  assert.match(now[1].detail, /Ligue 2, season 2028\/2029/);
  assert.deepEqual(L.dreamsAtSync(st, snap({ gameDate: '2029-06-02' })), [], 'une seule fois');
  // Joueur d'un seul club : brisé le jour où il joue pour un autre.
  st.seasons['2029/2030|9'] = season('2029/2030', 'Olympique de Marseille');
  const over = L.dreamsAtSync(st, snap({ gameDate: '2029-09-01' }));
  assert.equal(over.length, 1);
  assert.equal(over[0].kind, 'over');
  assert.match(over[0].detail, /Olympique de Marseille/);
  const facts = L.dreamFacts(st).dreams;
  assert.deepEqual(facts.map((x) => x.kept), [true, true, false]);
  assert.equal(facts[2].over, true);
  assert.match(L.licenceFacts(st).dreams[2], /no longer possible/);
});

test('La Licence : un rêve de compétition (la gagner, en finir meilleur buteur) se lit dans la sauvegarde', () => {
  const st = created({ ...ANSWERS, dreams: [{ kind: 'win', competition: 'Coupe de France' }, { kind: 'topScorer', in: 'cup', competition: 'Coupe de France' }, { kind: 'oneClub', club: 'AS Nancy Lorraine' }] });
  const line = (id, goals) => ({ playerId: id, goals, assists: 0 });
  const m = (date, home, away, played = true) => ({ competitionId: 5, date, played, homeLineup: home, awayLineup: away });
  const career = { competitions: new Map([[5, 'Coupe de France'], [6, 'Ligue 2']]), matches: [
    m('2028-01-10', [line(7, 2)], [line(30, 1)]), m('2028-02-10', [line(7, 1)], [line(31, 2)]), m('2028-05-01', [line(7, 0)], [line(30, 1)], false),
  ] };
  assert.deepEqual(L.dreamsAtSync(st, snap(), { career }), [], 'la coupe n’est pas finie');
  career.matches[2].played = true;
  st.seasons = { '2027/2028|1': { season: '2027/2028', club: 'AS Nancy Lorraine', stats: { apps: 30, goals: 3 }, trophies: [{ competition: 'Coupe de France' }] } };
  const now = L.dreamsAtSync(st, snap(), { career });
  assert.deepEqual(now.map((x) => x.detail), ['Coupe de France', 'Coupe de France: 3 goals']);
  // Joueur d'un seul club, jamais parti : tenu le jour de sa retraite.
  assert.deepEqual(L.dreamFacts(st).dreams.map((x) => x.kept), [true, true, true]);
});

test('La Licence : son caractère (1 à 3 traits, jamais deux contraires) va aux rédacteurs, au groupe et à LifeStyle', () => {
  assert.deepEqual(L.cleanTraits(['shy', 'talkative', 'shy', 'nope', 'joker', 'calm', 'hotHead']), ['shy', 'joker', 'calm']);
  assert.deepEqual(L.cleanTraits(['partyGoer', 'homebody', 'proud', 'humble']), ['partyGoer', 'proud']);
  const st = created({ ...ANSWERS, traits: ['partyGoer', 'joker'] });
  assert.deepEqual(st.licence.answers.traits, ['partyGoer', 'joker']);
  assert.match(L.licenceFacts(st).personality.join(' | '), /parties.*joker/);
  assert.match(L.storyPrompt(st.licence.answers).system, /his personality in daily life/);
  const h = L.huddlePersonality(st);
  assert.equal(h.his_personality.length, 2);
  assert.match(h.how_teammates_talk_to_him[1], /tease him/);
  assert.deepEqual(L.huddlePersonality(created()), {}, 'une Licence d’avant, sans traits : rien');
  st.playerKind = 'real';
  assert.deepEqual(L.traitsOf(st), [], 'un joueur réel n’a pas de Licence');
  const E = require('../src/world/lifestyleEvents');
  assert.equal(E.traitWeight(['partyGoer'], 'party_eve'), 2.5);
  assert.equal(E.traitWeight(['homebody', 'joker'], 'gaming_night'), 2.2 * 1.4);
  assert.equal(E.traitWeight(['superstitious'], 'party_eve'), 1);
  for (const id of Object.values(E.TRAIT_WEIGHTS).flatMap(Object.keys)) assert.ok(E.TYPES.some((t) => t.id === id), id);
});

test('La Licence : sa marque de fabrique, face aux micros et sa célébration vont aux rédacteurs et pèsent sur LifeStyle', () => {
  const st = created({ ...ANSWERS, signature: ['freeKicks', 'freeKicks', 'nope', 'bigGames', 'pace'], media: 'avoids', celebration: 'family', celebrationText: '  un cœur  pour sa mère ' });
  const a = st.licence.answers;
  assert.deepEqual(a.signature, ['freeKicks', 'bigGames', 'pace'], 'connues, sans doublon, sans limite');
  assert.equal(a.celebrationText, 'un cœur pour sa mère');
  const facts = L.licenceFacts(st);
  assert.deepEqual(facts.trademark, ['his free kicks', 'his decisive moments in big games', 'his pace']);
  assert.match(facts.with_the_media, /avoids microphones/);
  assert.match(facts.goal_celebration, /family in the stands \(un cœur pour sa mère\)/);
  assert.match(L.storyPrompt(a).system, /his trademark on the pitch, how he is with the media, his goal celebration/);
  assert.deepEqual(L.lifeKeysOf(st), ['media:avoids']);
  const E = require('../src/world/lifestyleEvents');
  assert.equal(E.traitWeight(L.lifeKeysOf(st), 'podcast'), 0.4);
  const old = created();
  assert.equal(L.licenceFacts(old).with_the_media, undefined, 'une Licence d’avant : rien');
  assert.deepEqual(L.lifeKeysOf(old), []);
  assert.equal(L.cleanLicence({ ...ANSWERS, media: 'loud' }).media, undefined);
});

test('1ère licence : son plus bel exploit, son meilleur souvenir (facultatifs) et ses saisons en club de jeunes', () => {
  const st = created({ ...ANSWERS, youthClubs: [{ name: 'AS Bondy', city: 'Bondy', seasons: '3' }, { name: 'Paris FC', seasons: 40 }],
    youthFeat: 'finalGoal', youthFeatClub: 'AS Bondy', youthFeatText: '  la finale de la Gambardella ', youthMemory: 'nope', youthMemoryText: 'le car pour l’Espagne' });
  const a = st.licence.answers;
  assert.deepEqual(a.youthClubs, [{ name: 'AS Bondy', city: 'Bondy', seasons: 3 }, { name: 'Paris FC' }], 'de 1 à 20 saisons');
  assert.equal(a.youthMemory, undefined);
  const f = L.licenceFacts(st);
  assert.equal(f.youth_clubs[0], 'AS Bondy (Bondy), 3 seasons, his first club');
  assert.equal(f.youth_best_feat, 'scoring in a youth cup final (with AS Bondy): "la finale de la Gambardella"');
  assert.equal(f.youth_best_memory, 'a moment from his youth: "le car pour l’Espagne"', 'le récit seul suffit');
  assert.equal(L.licenceFacts(created()).youth_best_feat, undefined);
  assert.match(L.storyPrompt(a).system, /his best feat and his best memory as a youth player/);
});

test('Adolescence : sa formation (centre, détection, sans centre…), le centre, l’âge, le récit, tous facultatifs pour le moteur', () => {
  const st = created({ ...ANSWERS, formation: 'trial', formationClub: ' Paris FC ', formationAge: '13', formationText: 'recalé à Rennes' });
  const a = st.licence.answers;
  assert.deepEqual([a.formation, a.formationClub, a.formationAge], ['trial', 'Paris FC', 13]);
  assert.equal(L.licenceFacts(st).youth_formation, 'an open trial day where he was picked out of a hundred kids, then the academy (club: Paris FC), from the age of 13: "recalé à Rennes"');
  const bad = L.cleanLicence({ ...ANSWERS, formation: 'nope', formationAge: 40 });
  assert.equal(bad.formation, undefined);
  assert.equal(bad.formationAge, undefined, 'de 6 à 20 ans');
  assert.equal(L.licenceFacts(created()).youth_formation, undefined, 'une ancienne Licence reste valable');
  const sys = L.storyPrompt(a).system;
  assert.match(sys, /his training path \(ORIGINS\.youth_formation/);
  assert.match(sys, /the club named in ORIGINS\.youth_formation/);
});
