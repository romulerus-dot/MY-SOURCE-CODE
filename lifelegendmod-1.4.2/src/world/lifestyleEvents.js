'use strict';
// LifeStyle, étape 2 : les décisions de sa vie hors du terrain (plan validé le 2026-11-25). Le code choisit le moment,
// les personnes, les réponses possibles et leurs effets chiffrés ; l'IA n'écrit que le texte (titre, scène, libellé de
// chaque réponse), dans la requête d'édition qui part déjà : aucune requête en plus. Si elle ne l'écrit pas, l'événement
// attend l'édition suivante.
// - Rythme (réglage lifestylePace) : rare, normal ou intense ; deux décisions en attente au plus ; les grands tournants
//   sont plus espacés.
// - Délai : jusqu'à la synchro suivante (son choix 5a) ; sans réponse, la réponse la plus passive s'applique.
// - Suites : certains choix en amènent d'autres plus tard (un prêt remboursé… ou pas, des photos d'une soirée).
// - Tentations (son choix 4a) : paris et alcool existent, avec une grosse pénalité de discipline si il accepte.
// Les effets passent par applyLifeEffects (src/world/lifestyle.js). Les réactions publiques viendront à l'étape 3
// (pub : true sur les choix qui se voient).
// - Moments de carrière (2026-12-08) : un transfert (déménagement, chanson d'arrivée, cours de langue), une longue
//   blessure, une sélection, une prolongation, la fin de saison, un départ annoncé amènent leur décision (noteMoments).

const crypto = require('crypto');
const { applyLifeEffects, nextMatchIn, salaryOf, daysBetween, residence, ROLE_EN } = require('./lifestyle');
const { itemById, itemEn } = require('./lifestyleCatalog');
const { recordLifeIncident } = require('./conduct');
const { langOf } = require('./tribunePlan');
const { lifeKeysOf } = require('./licence');
const { loveTick, isLoveType, JOBS } = require('./lifestyleLove');
const { ventureBrief } = require('./lifestyleInvest');

// Son caractère (La Licence) : un fêtard reçoit plus d'invitations, un généreux plus de demandes d'aide, un casanier plus
// de soirées jeux vidéo, un timide moins d'interviews… Multiplicateurs du poids de chaque situation, cumulés.
const TRAIT_WEIGHTS = {
  partyGoer: { party_eve: 2.5, drinks_night: 2.5, supporters_bar: 1.6 },
  homebody: { party_eve: 0.4, drinks_night: 0.4, supporters_bar: 0.6, gaming_night: 2.2 },
  generous: { cousin_loan: 1.8, charity_five: 1.8, fan_hospital: 1.5, sibling_help: 1.5, friend_restaurant: 1.5 },
  talkative: { podcast: 2, journalist_off: 2, documentary: 1.5 },
  shy: { podcast: 0.4, local_ad: 0.5, documentary: 0.5, ambassador: 0.6 },
  discreet: { podcast: 0.6, journalist_off: 0.5, local_ad: 0.7 },
  sunny: { teammate_dinner: 1.6, podcast: 1.3, local_ad: 1.3 },
  joker: { teammate_dinner: 1.4, gaming_night: 1.4 },
  hotHead: { troll_family: 2 },
  proud: { troll_family: 1.5 },
  perfectionist: { nutritionist: 2.2 },
  dreamer: { break_trip: 1.6, book_offer: 1.5, agent_invest: 1.4 },
  loyal: { youth_coach: 2, friend_restaurant: 1.4 },
  humble: { youth_coach: 1.4, charity_five: 1.3 },
  // Face aux micros (La Licence, étape « Vestiaire »).
  'media:goodClient': { podcast: 1.6, journalist_off: 1.5 },
  'media:woodenTongue': { podcast: 0.7 },
  'media:blunt': { journalist_off: 1.4, troll_family: 1.3 },
  'media:avoids': { podcast: 0.4, journalist_off: 0.4, documentary: 0.5 },
  'media:communicator': { local_ad: 1.6, ambassador: 1.5, documentary: 1.5, podcast: 1.2 },
};
function traitWeight(traits, id) {
  let w = 1;
  for (const t of traits) w *= TRAIT_WEIGHTS[t]?.[id] ?? 1;
  return w;
}

const INTERVAL = { rare: 18, normal: 7, intense: 3 };      // jours de jeu entre deux décisions
const TURNING_GAP = { rare: 60, normal: 30, intense: 15 }; // entre deux grands tournants
const MAX_PENDING = 2, TYPE_COOLDOWN = 60, QUEUE_DAYS = 21, KEEP_DONE = 80;
// Les moments de sa carrière : attendus trois semaines au plus ; certains pas trop souvent (jours depuis le dernier).
const MOMENT_DAYS = 21, MOMENT_COOLDOWN = { injury_rehab: 60, nt_dropped: 120 }, REHAB_DAYS = 14;
const addDays = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const newId = () => crypto.randomBytes(6).toString('hex');
// Tirage reproductible et bien réparti (le petit hash de lifestyle.js donnait des valeurs trop proches d'un jour à l'autre).
const rnd = (key) => crypto.createHash('sha1').update(String(key)).digest().readUInt32BE(0) / 4294967296;
const money = (n) => `${Math.round(n).toLocaleString('en-US')} euros`;

// ---------- Les situations ----------
// kind : daily (2 réponses), turning (3 réponses, plus rares), outcome (une suite qu'il prend connaissance, 1 réponse).
// when(c) : possible maintenant ? cast(c) : les personnes et montants (gardés pour les suites). brief : la situation pour
// l'IA (en anglais). choices : what (pour l'IA), fx (effets), follow (suites possibles), passive (sans réponse), pub (se voit).
const T = (id, kind, def) => ({ id, kind, weight: 1, when: () => true, cast: () => ({}), ...def });
// p % de son salaire annuel, arrondi à la centaine (au moins min).
const pct = (c, p, min) => Math.max(min, Math.round((c.salary * p) / 10000) * 100);
const nameOf = (c, id) => c.rel(id)?.name || id;

const TYPES = [
  T('party_eve', 'daily', {
    when: (c) => c.nextIn !== null && c.nextIn <= 2 && c.mates.length >= 2,
    cast: (c) => ({ mate: c.pick(c.mates) }),
    brief: (c, x) => `${x.mate}, a teammate, throws a party at his place tonight with most of the squad; the next match is in ${c.nextIn} day(s).`,
    choices: [
      { id: 'go', what: 'he goes and stays late', fx: { moral: 3, discipline: -8, vestiaire: 4 }, follow: { pick: [['party_photos', 0.35]], days: [2, 6] } },
      { id: 'home', what: 'he declines and rests at home', fx: { discipline: 2, vestiaire: -2 }, passive: true },
    ],
  }),
  T('podcast', 'daily', {
    brief: () => 'A popular football podcast invites him for a long, relaxed interview about his life and his career.',
    choices: [
      { id: 'yes', what: 'he accepts the interview', fx: { moral: 2, image: 2 }, pub: true },
      { id: 'no', what: 'he politely declines', fx: {}, passive: true },
    ],
  }),
  T('cousin_loan', 'daily', {
    cast: (c) => ({ amount: pct(c, 1, 1500) }),
    when: (c) => c.cash > 4 * pct(c, 1, 1500),
    brief: (c, x) => `His cousin asks to borrow ${money(x.amount)} to repair his car, and promises to pay it back within two months (no name needed for the cousin).`,
    choices: [
      { id: 'lend', what: 'he lends him the money', fx: (c, x) => ({ cash: -x.amount, rel: [['family', 4]] }), follow: { pick: [['loan_back', 0.7], ['loan_lost', 0.3]], days: [30, 60] } },
      { id: 'refuse', what: 'he says no', fx: { rel: [['family', -3]] }, passive: true },
    ],
  }),
  T('fan_hospital', 'daily', {
    brief: () => 'A seriously ill young fan in hospital dreams of meeting him; the hospital has contacted the club.',
    choices: [
      { id: 'visit', what: 'he visits the child at the hospital', fx: { moral: 4, image: 2 }, pub: true },
      { id: 'shirt', what: 'he sends a signed shirt', fx: { moral: 1 }, passive: true },
    ],
  }),
  T('parent_birthday', 'daily', {
    when: (c) => c.parents.length > 0,
    cast: (c) => ({ who: c.pick(c.parents).id }),
    brief: (c, x) => `It is the birthday of ${nameOf(c, x.who)} (${ROLE_EN[c.rel(x.who)?.role] || 'a parent'}), and he is away with the team today.`,
    choices: [
      { id: 'call', what: 'he calls on video and sends a gift', fx: (c, x) => ({ cash: -600, rel: [[x.who, 5]], moral: 1 }) },
      { id: 'forget', what: 'the day goes by without a word from him', fx: (c, x) => ({ rel: [[x.who, -6]], moral: -1 }), passive: true },
    ],
  }),
  T('charity_five', 'daily', {
    brief: () => 'A local association invites him to a charity five-a-side tournament on his day off.',
    choices: [
      { id: 'play', what: 'he plays in the tournament', fx: { moral: 2, image: 2, discipline: 1 }, pub: true },
      { id: 'no', what: 'he keeps his day off', fx: {}, passive: true },
    ],
  }),
  T('local_ad', 'daily', {
    cast: (c) => ({ fee: pct(c, 3, 3000) }),
    brief: (c, x) => `A regional company (not a sports brand) offers him ${money(x.fee)} to appear in a local advertising campaign.`,
    choices: [
      { id: 'yes', what: 'he signs for the campaign', fx: (c, x) => ({ cash: x.fee, moral: 1, vestiaire: -1 }), pub: true },
      { id: 'no', what: 'he turns it down', fx: {}, passive: true },
    ],
  }),
  T('gaming_night', 'daily', {
    when: (c) => c.nextIn !== null && c.nextIn <= 3,
    brief: () => 'Friends want him in an online video-game tournament streamed late tonight, the evening before training.',
    choices: [
      { id: 'play', what: 'he plays until late at night', fx: { moral: 3, discipline: -5 } },
      { id: 'sleep', what: 'he goes to bed early', fx: { discipline: 1 }, passive: true },
    ],
  }),
  T('teammate_dinner', 'daily', {
    when: (c) => c.mates.length > 0,
    cast: (c) => ({ mate: c.pick(c.mates) }),
    brief: (c, x) => `${x.mate}, a teammate, invites him to dinner at his home with his family.`,
    choices: [
      { id: 'go', what: 'he accepts the invitation', fx: { vestiaire: 4, moral: 2 } },
      { id: 'no', what: 'he declines', fx: { vestiaire: -2 }, passive: true },
    ],
  }),
  T('troll_family', 'daily', {
    when: (c) => c.badLast,
    brief: () => 'After his last match, an anonymous account insults his family in the replies to his posts on Kop.',
    choices: [
      { id: 'answer', what: 'he answers the account publicly', fx: { moral: 1, discipline: -4, image: -2 }, pub: true },
      { id: 'ignore', what: 'he ignores it', fx: { moral: -2 }, passive: true },
    ],
  }),
  T('nutritionist', 'daily', {
    brief: () => 'The club nutritionist offers him a strict personal diet plan for the coming weeks.',
    choices: [
      { id: 'yes', what: 'he follows the plan', fx: { moral: -2, discipline: 4 } },
      { id: 'no', what: 'he keeps his habits', fx: { discipline: -1 }, passive: true },
    ],
  }),
  T('youth_coach', 'daily', {
    when: (c) => c.firstClub && c.firstClub !== c.club,
    brief: (c) => `His first coach at ${c.firstClub}'s academy asks him to come back one afternoon and meet the young players.`,
    choices: [
      { id: 'visit', what: 'he goes back to meet the youngsters', fx: { moral: 3, image: 1 }, pub: true },
      { id: 'no', what: 'he says he has no time', fx: {}, passive: true },
    ],
  }),
  T('partner_dinner', 'daily', {
    when: (c) => c.partner && c.nextIn !== null && c.nextIn <= 2,
    brief: (c) => `${c.partner.name}, his partner, wants a romantic dinner out tonight; the next match is in ${c.nextIn} day(s).`,
    choices: [
      { id: 'dinner', what: 'he takes his partner out', fx: { rel: [['partner', 5]], discipline: -2, moral: 2 } },
      { id: 'later', what: 'he asks to do it after the match', fx: { rel: [['partner', -4]] }, passive: true },
    ],
  }),
  T('sibling_help', 'daily', {
    when: (c) => c.sibling,
    brief: (c) => `${c.sibling.name}, ${ROLE_EN[c.sibling.role]}, is looking for an internship and asks whether he could talk to people at his club.`,
    choices: [
      { id: 'help', what: 'he asks around at the club', fx: (c) => ({ rel: [[c.sibling.id, 5]], vestiaire: -1 }) },
      { id: 'no', what: 'he says he cannot mix family and club', fx: (c) => ({ rel: [[c.sibling.id, -4]] }), passive: true },
    ],
  }),
  T('friend_restaurant', 'daily', {
    when: (c) => c.friend && c.cash > 3 * pct(c, 5, 5000),
    cast: (c) => ({ amount: pct(c, 5, 5000) }),
    brief: (c, x) => `${c.friend.name}, ${ROLE_EN.friend}, is opening a restaurant and asks him to invest ${money(x.amount)}.`,
    choices: [
      { id: 'invest', what: 'he invests in the restaurant', fx: (c, x) => ({ cash: -x.amount, rel: [['friend', 6]] }), follow: { pick: [['business_ok', 0.5], ['business_ko', 0.5]], days: [60, 120] } },
      { id: 'no', what: 'he does not invest', fx: { rel: [['friend', -5]] }, passive: true },
    ],
  }),
  T('journalist_off', 'daily', {
    brief: () => 'A journalist asks him for an off-the-record chat about the atmosphere between the coach and the squad.',
    choices: [
      { id: 'talk', what: 'he talks off the record', fx: { discipline: -6 }, follow: { pick: [['leak', 0.4]], days: [3, 10] } },
      { id: 'no', what: 'he declines', fx: { discipline: 1 }, passive: true },
    ],
  }),
  T('supporters_bar', 'daily', {
    when: (c) => c.wonLast,
    brief: () => 'After the win, a group of supporters invites him to celebrate in their bar.',
    choices: [
      { id: 'go', what: 'he joins the supporters', fx: { moral: 3, image: 2, discipline: -3 }, pub: true },
      { id: 'no', what: 'he thanks them and goes home', fx: {}, passive: true },
    ],
  }),
  T('break_trip', 'daily', {
    when: (c) => c.friend && (c.nextIn === null || c.nextIn >= 10),
    cast: (c) => ({ cost: pct(c, 1, 2000) }),
    brief: (c, x) => `${c.friend.name} and other friends propose a few days away together during the break (about ${money(x.cost)} for him).`,
    choices: [
      { id: 'go', what: 'he goes away with his friends', fx: (c, x) => ({ cash: -x.cost, moral: 6, rel: [['friend', 4]] }) },
      { id: 'train', what: 'he stays and trains', fx: { discipline: 3, rel: [['friend', -2]] }, passive: true },
    ],
  }),
  T('ambassador', 'daily', {
    brief: () => "A children's charity asks him to be its ambassador for the season.",
    choices: [
      { id: 'yes', what: 'he becomes the ambassador', fx: { moral: 2, image: 3, discipline: 1 }, pub: true },
      { id: 'no', what: 'he declines', fx: {}, passive: true },
    ],
  }),
  // Tentations (son choix 4a) : écrites sobrement, jamais glamour ; grosse pénalité s'il accepte.
  T('bet_tip', 'daily', {
    weight: 0.5,
    brief: () => 'An acquaintance offers him a "sure tip" to bet on a match of another league. Footballers are forbidden to bet on football.',
    choices: [
      { id: 'bet', what: 'he places the bet', fx: { discipline: -25, moral: 1 }, follow: { pick: [['bet_found', 0.3]], days: [5, 20] } },
      { id: 'no', what: 'he refuses', fx: { discipline: 2 }, passive: true },
    ],
  }),
  T('drinks_night', 'daily', {
    weight: 0.6,
    when: (c) => c.nextIn !== null && c.nextIn <= 3,
    brief: (c) => `Friends from outside football take him to a nightclub; drinks are flowing and the next match is in ${c.nextIn} day(s).`,
    choices: [
      { id: 'drink', what: 'he drinks and stays until closing time', fx: { moral: 3, discipline: -12 }, follow: { pick: [['party_photos', 0.4]], days: [1, 5] } },
      { id: 'early', what: 'he sticks to soft drinks and leaves early', fx: { discipline: 1 }, passive: true },
    ],
  }),
  // Grands tournants.
  T('rival_contact', 'turning', {
    brief: () => 'An official of another club contacts him privately: they would like him next season and propose a discreet meeting.',
    choices: [
      { id: 'meet', what: 'he meets them in secret', fx: { discipline: -6, moral: 2 } },
      { id: 'agent', what: 'he lets his agent listen, without any commitment', fx: { moral: 1 } },
      { id: 'loyal', what: 'he refuses out of loyalty to his club', fx: { vestiaire: 3, discipline: 2 }, passive: true },
    ],
  }),
  T('documentary', 'turning', {
    cast: (c) => ({ fee: pct(c, 8, 20000) }),
    brief: (c, x) => `A streaming platform wants to film a documentary series about his season (up to ${money(x.fee)} for him).`,
    choices: [
      { id: 'full', what: 'he gives full access, dressing room included', fx: (c, x) => ({ cash: x.fee, image: 4, vestiaire: -5 }), pub: true },
      { id: 'limited', what: 'he accepts, but without cameras in the dressing room', fx: (c, x) => ({ cash: Math.round(x.fee / 200) * 100, image: 2 }), pub: true },
      { id: 'no', what: 'he refuses', fx: {}, passive: true },
    ],
  }),
  T('relative_ill', 'turning', {
    when: (c) => c.parents.length > 0,
    cast: (c) => ({ who: c.pick(c.parents).id, cost: pct(c, 1, 3000) }),
    brief: (c, x) => `${nameOf(c, x.who)} (${ROLE_EN[c.rel(x.who)?.role] || 'a parent'}) has been taken to hospital; it is not life-threatening but it is worrying.`,
    choices: [
      { id: 'home', what: 'he goes home for a few days', fx: (c, x) => ({ rel: [[x.who, 10]], discipline: -3, moral: -1 }) },
      { id: 'care', what: 'he pays for the best care and calls every day', fx: (c, x) => ({ cash: -x.cost, rel: [[x.who, 6]], moral: -2 }) },
      { id: 'focus', what: 'he stays focused on football', fx: (c, x) => ({ rel: [[x.who, -4]], moral: -4 }), passive: true },
    ],
  }),
  T('agent_invest', 'turning', {
    when: (c) => c.agent && c.cash > 2 * pct(c, 15, 15000), // jamais plus de la moitié de ce qu'il a de côté
    cast: (c) => ({ big: pct(c, 15, 15000) }),
    brief: (c, x) => `His agent proposes a risky investment: ${money(x.big)} in a property project abroad, which could double in a few months, or be lost.`,
    choices: [
      { id: 'big', what: 'he invests the whole amount', fx: (c, x) => ({ cash: -x.big }), follow: { pick: [['invest_ok', 0.45], ['invest_ko', 0.55]], days: [90, 150], data: (x) => ({ amount: x.big }) } },
      { id: 'small', what: 'he invests a third of it', fx: (c, x) => ({ cash: -Math.round(x.big / 300) * 100 }), follow: { pick: [['invest_ok', 0.45], ['invest_ko', 0.55]], days: [90, 150], data: (x) => ({ amount: Math.round(x.big / 300) * 100 }) } },
      { id: 'no', what: 'he keeps his money', fx: {}, passive: true },
    ],
  }),
  T('book_offer', 'turning', {
    cast: (c) => ({ fee: pct(c, 4, 8000) }),
    brief: (c, x) => `A publisher offers him ${money(x.fee)} for a book about his young career.`,
    choices: [
      { id: 'yes', what: 'he accepts, with a ghostwriter', fx: (c, x) => ({ cash: x.fee, image: 3, moral: 2 }), pub: true },
      { id: 'later', what: 'he asks to wait a few years', fx: { moral: 1 } },
      { id: 'no', what: 'he refuses', fx: {}, passive: true },
    ],
  }),
  // Une étape de son histoire d'amour depuis le 2026-12-15 (src/world/lifestyleLove.js), plus tirée au sort.
  T('partner_move_in', 'turning', {
    love: true,
    brief: (c) => `${c.partner?.name || 'His partner'}, his partner, wants them to move in together.`,
    choices: [
      { id: 'yes', what: 'he says yes', fx: { rel: [['partner', 10]], moral: 5, love: { stage: 'living' } } },
      { id: 'notyet', what: 'he says it is too early', fx: { rel: [['partner', -5]], love: { wait: true } }, passive: true },
      { id: 'end', what: 'he ends the relationship', fx: { moral: -8, partnerLeaves: true } },
    ],
  }),
  T('father_agent', 'turning', {
    when: (c) => c.rel('father') && c.agent,
    brief: (c) => `${c.rel('father').name}, his father, wants a bigger part in his career and to sit in on the talks with his agent.`,
    choices: [
      { id: 'yes', what: 'he agrees', fx: { rel: [['father', 6]], moral: 1, discipline: -1 } },
      { id: 'small', what: 'he gives him a smaller role', fx: { rel: [['father', 2]] } },
      { id: 'no', what: 'he refuses', fx: { rel: [['father', -5]] }, passive: true },
    ],
  }),
  // Les suites (from : la décision d'où elles viennent).
  T('party_photos', 'turning', {
    follow: true,
    pub: true,
    brief: () => 'Photos of him at that night out are circulating on social media.',
    choices: [
      { id: 'sorry', what: 'he apologises publicly', fx: { discipline: 3, image: -1, moral: -2 }, pub: true },
      { id: 'laugh', what: 'he laughs it off on Kop', fx: { image: -4, discipline: -4 }, pub: true },
      { id: 'silent', what: 'he says nothing', fx: { image: -2, moral: -2 }, passive: true },
    ],
  }),
  T('bet_found', 'turning', {
    follow: true,
    pub: true,
    brief: () => 'The league integrity unit has spotted his bet and opened an inquiry.',
    choices: [
      { id: 'confess', what: 'he admits it and cooperates', fx: { discipline: -5, image: -3, moral: -3 }, pub: true },
      { id: 'deny', what: 'he denies everything', fx: { discipline: -15, image: -5 }, pub: true },
      { id: 'lawyer', what: 'he lets a lawyer handle it', fx: (c) => ({ discipline: -8, cash: -pct(c, 2, 5000) }), passive: true },
    ],
  }),
  T('loan_back', 'outcome', { follow: true, brief: (c, x) => `His cousin pays back the ${money(x.amount)} he lent him, with a thank-you message.`, choices: [{ id: 'ok', what: 'he takes note', fx: (c, x) => ({ cash: x.amount, rel: [['family', 3]] }), passive: true }] }),
  T('loan_lost', 'outcome', { follow: true, brief: (c, x) => `His cousin cannot pay back the ${money(x.amount)} and now avoids him.`, choices: [{ id: 'ok', what: 'he takes note', fx: { moral: -2, rel: [['family', -3]] }, passive: true }] }),
  T('business_ok', 'outcome', { follow: true, brief: (c, x) => `The restaurant of ${c.friend?.name || 'his friend'} is a success; his share brings him ${money(x.amount * 1.4)}.`, choices: [{ id: 'ok', what: 'he takes note', fx: (c, x) => ({ cash: Math.round(x.amount * 14 / 1000) * 100, rel: [['friend', 4]], moral: 2 }), passive: true }] }),
  T('business_ko', 'outcome', { follow: true, brief: () => 'The restaurant closes after a few months; the money he invested is lost.', choices: [{ id: 'ok', what: 'he takes note', fx: { moral: -3, rel: [['friend', -2]] }, passive: true }] }),
  T('invest_ok', 'outcome', { follow: true, brief: (c, x) => `The property project paid off: he gets back ${money(x.amount * 2)}.`, choices: [{ id: 'ok', what: 'he takes note', fx: (c, x) => ({ cash: x.amount * 2, moral: 3 }), passive: true }] }),
  T('invest_ko', 'outcome', { follow: true, brief: () => 'The property project has collapsed; the money is lost.', choices: [{ id: 'ok', what: 'he takes note', fx: { moral: -5 }, passive: true }] }),
  T('leak', 'outcome', { follow: true, brief: () => 'What he said off the record appears in an article, quoted as "a source close to the squad"; people at the club suspect him.', choices: [{ id: 'ok', what: 'he takes note', fx: { discipline: -6, vestiaire: -4 }, passive: true }] }),

  // Les moments de sa carrière (ses choix 1 et 2 du 2026-12-08) : déclenchés par ce que la synchro voit (noteMoments :
  // transfert, blessure, sélection, prolongation, fin de saison, départ annoncé), jamais tirés au sort.
  // Le déménagement : il possède son logement (même pays ou à l'étranger), ou il louait.
  T('move_home', 'turning', {
    moment: true,
    brief: (c, x) => `He has just signed for ${x.to}, in the same country; his home (${x.home}) is near his former club, ${x.from}.`,
    choices: [
      { id: 'sell', what: 'he sells his home and rents a place near his new club', fx: (c, x) => ({ home: ['sell', x.ownedId], moral: -1 }) },
      { id: 'let', what: 'he keeps his home, rents it out to tenants and rents a place near his new club', fx: (c, x) => ({ home: ['let', x.ownedId] }), passive: true },
      { id: 'commute', what: 'he keeps living there and makes the long drive to training every day', fx: { moral: 1, discipline: -4, vestiaire: -3 } },
    ],
  }),
  T('move_home_abroad', 'turning', {
    moment: true,
    brief: (c, x) => `He has just signed for ${x.to}, abroad; his home (${x.home}) is in the country of his former club, ${x.from}.`,
    choices: [
      { id: 'sell', what: 'he sells his home before leaving', fx: (c, x) => ({ home: ['sell', x.ownedId], moral: -2 }) },
      { id: 'let', what: 'he keeps his home and rents it out to tenants while he is abroad', fx: (c, x) => ({ home: ['let', x.ownedId] }), passive: true },
      { id: 'family', what: 'he lets his family live in it while he is abroad', fx: (c, x) => ({ home: ['family', x.ownedId], rel: [['family', 6]], moral: 1 }) },
    ],
  }),
  T('move_flat', 'daily', {
    moment: true,
    cast: (c) => ({ cost: pct(c, 1, 2000) }),
    brief: (c, x) => `He has just signed for ${x.to}${x.abroad ? ', abroad' : ''} and needs somewhere to live; the club offers him a furnished flat next to the training ground.`,
    choices: [
      { id: 'club', what: 'he takes the furnished flat offered by the club', fx: { discipline: 2, vestiaire: 2, moral: -1 }, passive: true },
      { id: 'own', what: 'he finds a place he likes himself, in a lively neighbourhood', fx: (c, x) => ({ cash: -x.cost, moral: 3 }) },
    ],
  }),
  T('new_club_song', 'daily', {
    moment: true,
    brief: (c, x) => `At ${x.club}, tradition says every new player sings a song standing on a chair in front of the whole squad; his turn has come.`,
    choices: [
      { id: 'sing', what: 'he sings loudly and with conviction', fx: { vestiaire: 5, moral: 1 } },
      { id: 'shy', what: 'he mumbles a few words and sits down quickly', fx: { vestiaire: -1 }, passive: true },
    ],
  }),
  T('language_lessons', 'daily', {
    moment: true,
    brief: (c, x) => `To help him settle abroad, ${x.club} offers him intensive lessons in the local language, three evenings a week.`,
    choices: [
      { id: 'learn', what: 'he takes the lessons seriously', fx: { vestiaire: 5, discipline: 2, moral: -1 } },
      { id: 'later', what: 'he gets by in English for now', fx: { vestiaire: -3 }, passive: true },
    ],
  }),
  T('injury_rehab', 'turning', {
    moment: true,
    cast: (c) => ({ cost: pct(c, 2, 5000) }),
    brief: (c, x) => `He is injured and out for about ${x.days} days; he must choose where to do his rehabilitation.`,
    choices: [
      { id: 'private', what: 'he pays for a renowned private rehabilitation centre abroad', fx: (c, x) => ({ cash: -x.cost, moral: 4, vestiaire: -2 }) },
      { id: 'club', what: 'he does his rehabilitation at the club, close to his teammates', fx: { vestiaire: 3, discipline: 2, moral: -1 }, passive: true },
      { id: 'family', what: 'he rests near his family between his sessions', fx: { rel: [['family', 5]], moral: 3, vestiaire: -2 } },
    ],
  }),
  T('first_callup', 'daily', {
    moment: true,
    cast: (c) => ({ cost: pct(c, 0.5, 1500) }),
    brief: (c, x) => `He has been called up by ${x.team} for the first time; his family dreams of being in the stands${x.next ? ` for ${x.next}` : ''}.`,
    choices: [
      { id: 'invite', what: 'he invites his whole family and pays for their trip', fx: (c, x) => ({ cash: -x.cost, rel: [['family', 6]], moral: 3 }) },
      { id: 'focus', what: 'he asks them to watch on television so he can stay focused', fx: { discipline: 2, rel: [['family', -2]] }, passive: true },
    ],
  }),
  T('nt_dropped', 'daily', {
    moment: true,
    brief: (c, x) => `He has not been selected in the latest ${x.team} squad; journalists ask him for a reaction.`,
    choices: [
      { id: 'react', what: 'he says publicly that he does not understand the decision', fx: { moral: 1, discipline: -4, image: -2 }, pub: true },
      { id: 'silent', what: 'he declines to comment and keeps working', fx: { moral: -2, discipline: 1 }, passive: true },
    ],
  }),
  T('contract_party', 'turning', {
    moment: true,
    cast: (c) => ({ gift: pct(c, 3, 5000), dinner: pct(c, 0.5, 2000) }),
    brief: (c, x) => `He has just extended his contract with ${x.club}${x.until ? ` until ${String(x.until).slice(0, 4)}` : ''}; it is a moment to celebrate.`,
    choices: [
      { id: 'parents', what: 'he gives his parents a big present to thank them', fx: (c, x) => ({ cash: -x.gift, rel: [['family', 6]], moral: 2 }) },
      { id: 'squad', what: 'he invites the whole squad to a restaurant', fx: (c, x) => ({ cash: -x.dinner, vestiaire: 5, moral: 1 }) },
      { id: 'quiet', what: 'he celebrates quietly at home', fx: { moral: 1 }, passive: true },
    ],
  }),
  T('season_holidays', 'turning', {
    moment: true,
    cast: (c) => ({ cost: pct(c, 2, 4000) }),
    brief: (c, x) => `The ${x.league ? `${x.league} ` : 'league '}season is over for his club; his summer holidays begin.`,
    choices: [
      { id: 'family', what: 'he takes his family on holiday', fx: (c, x) => ({ cash: -x.cost, rel: [['family', 5]], moral: 4 }) },
      { id: 'friends', what: 'he parties abroad with his friends', fx: (c, x) => ({ cash: -x.cost, moral: 6, discipline: -4, rel: [['friend', 4]] }), follow: { pick: [['party_photos', 0.25]], days: [3, 10] } },
      { id: 'rest', what: 'he stays at home and rests', fx: { moral: 2 }, passive: true },
    ],
  }),
  T('farewell_fans', 'daily', {
    moment: true,
    brief: (c, x) => `His move to ${x.to} is agreed${x.when ? ` (it takes effect on ${x.when})` : ''}; the ${x.club} supporters wonder whether he will say goodbye.`,
    choices: [
      { id: 'letter', what: 'he publishes a heartfelt goodbye letter to the supporters', fx: { image: 2, moral: 1 }, pub: true },
      { id: 'silent', what: 'he leaves without a word', fx: { image: -1 }, passive: true },
    ],
  }),
  // L'histoire d'amour (ses choix du 2026-12-15, src/world/lifestyleLove.js) : chaque étape arrive quand c'est le moment,
  // comme un moment de carrière, jamais tirée au sort. Les deux personnes de la rencontre sont inventées.
  T('love_meet', 'turning', {
    love: true,
    brief: (c, x) => `${x.place ? `${x.place[0].toUpperCase()}${x.place.slice(1)}` : 'One evening'}, he meets two people who catch his eye: ${x.a.name}, ${x.a.age}, a woman who works as ${JOBS[x.a.job] || 'a professional'}, and ${x.b.name}, ${x.b.age}, a man who works as ${JOBS[x.b.job] || 'a professional'}. Both are invented private people, never celebrities. He can get to know one of them, or let it pass.`,
    choices: [
      { id: 'a', what: (x) => `he gets to know ${x.a.name}`, fx: (c, x) => ({ love: { partner: x.a, stage: 'met' }, moral: 2 }) },
      { id: 'b', what: (x) => `he gets to know ${x.b.name}`, fx: (c, x) => ({ love: { partner: x.b, stage: 'met' }, moral: 2 }) },
      { id: 'pass', what: 'he lets it pass and stays focused on football', fx: { love: { pass: true } }, passive: true },
    ],
  }),
  T('love_first_date', 'turning', {
    love: true,
    cast: (c) => ({ cost: pct(c, 0.2, 200) }),
    brief: (c, x) => `${x.name}, whom he met recently, agrees to a first date with him.`,
    choices: [
      { id: 'dinner', what: 'he invites them to a nice restaurant', fx: (c, x) => ({ cash: -x.cost, rel: [['partner', 8]], moral: 2, love: { stage: 'dating' } }) },
      { id: 'walk', what: 'he suggests a walk and the cinema', fx: { rel: [['partner', 5]], moral: 1, love: { stage: 'dating' } } },
      { id: 'cancel', what: 'he cancels to rest before training', fx: { discipline: 1, love: { end: true } }, passive: true },
    ],
  }),
  T('love_official', 'turning', {
    love: true,
    brief: (c, x) => `He and ${x.name} have been dating for a while; it is time to decide whether they become an official couple.`,
    choices: [
      { id: 'public', what: 'they become a couple and appear together in public', fx: { rel: [['partner', 6]], moral: 2, image: 1, love: { stage: 'couple', public: true } }, pub: true },
      { id: 'private', what: 'they become a couple but keep it private', fx: { rel: [['partner', 3]], moral: 1, love: { stage: 'couple', public: false } } },
      { id: 'slow', what: 'he says he is not ready yet', fx: { rel: [['partner', -6]], love: { wait: true } }, passive: true },
    ],
  }),
  T('love_proposal', 'turning', {
    love: true,
    cast: (c) => ({ ring: pct(c, 2, 2500) }),
    brief: (c, x) => `He has been living with ${x.name} for months, and he is thinking about proposing.`,
    choices: [
      { id: 'propose', what: 'he proposes with a beautiful ring, a memorable moment', fx: (c, x) => ({ cash: -x.ring, rel: [['partner', 12]], moral: 5, love: { stage: 'engaged' } }), pub: true },
      { id: 'simple', what: 'he proposes simply, at home', fx: { rel: [['partner', 8]], moral: 4, love: { stage: 'engaged' } }, pub: true },
      { id: 'wait', what: 'he decides it is too early', fx: { rel: [['partner', -3]], love: { wait: true } }, passive: true },
    ],
  }),
  T('love_wedding', 'turning', {
    love: true,
    cast: (c) => ({ big: pct(c, 8, 15000), small: pct(c, 1.5, 3000) }),
    brief: (c, x) => `He and ${x.name}, his fiancé(e), are planning their wedding.`,
    choices: [
      { id: 'big', what: 'a big wedding with family, friends and teammates', fx: (c, x) => ({ cash: -x.big, rel: [['partner', 10], ['family', 5]], moral: 6, image: 2, vestiaire: 2, love: { stage: 'married' } }), pub: true },
      { id: 'small', what: 'a small ceremony with their closest family', fx: (c, x) => ({ cash: -x.small, rel: [['partner', 8], ['family', 3]], moral: 4, love: { stage: 'married' } }) },
      { id: 'later', what: 'he asks to postpone the wedding', fx: { rel: [['partner', -4]], love: { wait: true } }, passive: true },
    ],
  }),
  T('love_crisis', 'turning', {
    love: true,
    brief: (c, x) => `Things are going badly with ${x.name}, his partner: they argue often and feel distant.`,
    choices: [
      { id: 'talk', what: 'he takes time to talk things through honestly', fx: { rel: [['partner', 10]], moral: -1 } },
      { id: 'end', what: 'he ends the relationship', fx: { moral: -6, partnerLeaves: true } },
      { id: 'avoid', what: 'he buries himself in football and avoids the subject', fx: { rel: [['partner', -8]], discipline: 1 }, passive: true },
    ],
  }),
  T('love_breakup', 'outcome', { follow: true, love: true, brief: (c, x) => `${x.name || 'His partner'} has decided to end their relationship after months of distance.`, choices: [{ id: 'ok', what: 'he takes note', fx: {}, passive: true }] }),
  // Une affaire d'un proche arrivée à son terme (src/world/lifestyleInvest.js) : l'argent est déjà versé.
  T('venture_result', 'outcome', { follow: true, brief: (c, x) => ventureBrief(x), choices: [{ id: 'ok', what: 'he takes note', fx: {}, passive: true }] }),
];
const TYPE = new Map(TYPES.map((t) => [t.id, t]));

// ---------- Le contexte d'un moment ----------
function contextOf(state, snapshot, seed) {
  const ls = state.lifestyle, s = snapshot;
  const rel = (id) => (ls.relatives || []).find((r) => r.id === id) || null;
  const played = (s.fixtures || []).filter((f) => f.played && f.me);
  const last = played.at(-1);
  const mine = last ? (last.venue === 'domicile' ? 0 : 1) : 0;
  const won = Boolean(last?.score) && last.score[mine] > last.score[1 - mine];
  const lost = Boolean(last?.score) && last.score[mine] < last.score[1 - mine];
  let k = 0;
  const rand = () => rnd(`${seed}|${k++}`);
  return {
    s, ls, rel, today: s.gameDate, salary: salaryOf(s), cash: ls.cash, nextIn: nextMatchIn(s), club: s.club?.name,
    parents: ['mother', 'father', 'grandmother', 'grandfather'].map(rel).filter(Boolean), sibling: rel('brother') || rel('sister'), friend: rel('friend'), partner: rel('partner'),
    agent: state.agent?.name || null, firstClub: s.player?.history?.firstClub || null,
    mates: (s.squad || []).filter((p) => p.name && !p.me).map((p) => p.name),
    wonLast: won, badLast: lost || (Number.isFinite(last?.me?.rating) && last.me.rating <= 5.8),
    rand, pick: (list) => list[Math.floor(rand() * list.length)],
  };
}
const fxOf = (ch, c, x) => (typeof ch.fx === 'function' ? ch.fx(c, x) : { ...(ch.fx || {}) });

function ensureEvents(ls) {
  ls.events ||= [];
  ls.followUps ||= [];
  return ls;
}

// Un événement de ce type, avec ses personnes, ses montants et ses effets fixés dès maintenant.
function makeEvent(state, snapshot, type, { cast = null, from = null, seed }) {
  const c = contextOf(state, snapshot, seed);
  // Un moment de carrière garde ce que la synchro a vu (club, jours d'absence…) et ajoute ses montants du jour.
  const x = type.moment || type.love ? { ...type.cast(c), ...(cast || {}) } : cast || type.cast(c);
  return {
    id: newId(), type: type.id, kind: type.kind, on: snapshot.gameDate, status: 'queued', cast: x, ...(from ? { from } : {}), ...(type.moment ? { moment: true } : {}),
    brief: type.brief(c, x),
    ...(type.love ? { love: true } : {}),
    choices: type.choices.map((ch) => ({ id: ch.id, what: typeof ch.what === 'function' ? ch.what(x) : ch.what, fx: fxOf(ch, c, x), ...(ch.follow ? { follow: { pick: ch.follow.pick, days: ch.follow.days, data: ch.follow.data ? ch.follow.data(x) : x } } : {}), ...(ch.passive ? { passive: true } : {}), ...(ch.pub ? { pub: true } : {}) })),
  };
}

// ---------- À chaque synchro ----------
// Sans réponse depuis la synchro où elle est arrivée : la réponse passive s'applique. Les suites dont la date est
// passée attendent leur texte. Un événement jamais écrit par l'IA en trois semaines est abandonné.
function eventsTick(state, snapshot, { enabled = true, changes = null } = {}) {
  const ls = state.lifestyle, today = snapshot?.gameDate;
  if (!ls || ls.paused || !enabled || !today) return { expired: [], moments: [] };
  ensureEvents(ls);
  const moments = noteMoments(state, snapshot, changes);
  // Son histoire d'amour (src/world/lifestyleLove.js) : l'étape suivante attend avec les moments de carrière.
  const love = loveTick(state, snapshot, { applyLifeEffects });
  ls.moments = ls.moments.filter((m) => daysBetween(m.due, today) <= MOMENT_DAYS);
  const expired = [];
  for (const e of ls.events) {
    if (e.status === 'open' && e.openedOn && e.openedOn < today) { resolve(state, e, e.choices.find((ch) => ch.passive) || e.choices.at(-1), { auto: true, on: today }); expired.push(e); }
    else if (e.status === 'queued' && daysBetween(e.on, today) > QUEUE_DAYS) e.status = 'dropped';
  }
  const due = ls.followUps.filter((f) => f.due <= today);
  ls.followUps = ls.followUps.filter((f) => f.due > today);
  for (const f of due) {
    const type = TYPE.get(f.type);
    if (type) ls.events.push(makeEvent(state, snapshot, type, { cast: f.data, from: f.from, seed: `${state.careerId}|${f.from?.id}|${f.type}` }));
  }
  ls.events = ls.events.filter((e) => e.status !== 'dropped').slice(-KEEP_DONE);
  return { expired, moments, love: love.added, ...(love.breakup ? { breakup: love.breakup } : {}) };
}

// Le pays d'un championnat, pour savoir si un transfert l'emmène à l'étranger : la langue de Kop (tribunePlan.langOf),
// en séparant les États-Unis et l'Écosse ; un championnat que langOf ne connaît pas compte comme un pays à part.
function countryOf(league) {
  const n = String(league || '');
  if (/MLS|Major League Soccer/i.test(n)) return 'us';
  if (/Scottish|Scotland/i.test(n)) return 'sco';
  const l = langOf(n);
  return l === 'fr' && !/Ligue|France|Coupe/i.test(n) ? `?${n}` : l;
}

// Ce que la synchro a vu de sa carrière et qui demande une décision : retenu dans ls.moments, écrit à l'édition.
// Un transfert se voit à son club (ls.place), le reste aux changements de la synchro (src/world/snapshot.js).
function noteMoments(state, snapshot, changes) {
  const ls = state.lifestyle, today = snapshot.gameDate;
  ls.moments ||= [];
  const here = { ref: snapshot.club?.ref ?? null, club: snapshot.club?.name || null, league: snapshot.league?.name || null };
  const before = ls.place;
  if (here.ref !== null) ls.place = here;
  const added = [];
  const add = (type, data = {}, wait = 0) => {
    if (ls.moments.some((m) => m.type === type)) return;
    const cool = MOMENT_COOLDOWN[type];
    if (cool && ls.events.some((e) => e.type === type && daysBetween(e.on, today) < cool)) return;
    const m = { type, on: today, due: addDays(today, wait), data };
    ls.moments.push(m);
    added.push(m);
  };
  if (!before) return added; // la première fois, LifeStyle retient seulement où il joue
  if (here.ref !== null && before.ref !== here.ref) {
    // Son départ annoncé est passé : les supporters n'attendent plus son adieu.
    ls.moments = ls.moments.filter((m) => m.type !== 'farewell_fans');
    const abroad = countryOf(before.league) !== countryOf(here.league);
    const move = { from: before.club, to: here.club, abroad };
    const home = residence(ls), item = home && itemById(home.item);
    if (item) add(abroad ? 'move_home_abroad' : 'move_home', { ...move, ownedId: home.id, home: itemEn(item) });
    else add('move_flat', move);
    add('new_club_song', { club: here.club }, 7);
    if (abroad) add('language_lessons', { club: here.club }, 14);
  }
  if (!changes || changes.firstSync) return added;
  if (changes.injury?.days >= REHAB_DAYS) add('injury_rehab', { days: changes.injury.days });
  if (changes.callUp?.first) add('first_callup', { team: changes.callUp.team, next: changes.callUp.next || null });
  if (changes.droppedFromSquad) add('nt_dropped', { team: changes.droppedFromSquad.team });
  if (changes.contractSigned) add('contract_party', { club: changes.contractSigned.club, until: changes.contractSigned.until || null });
  if (changes.seasonComplete) add('season_holidays', { league: snapshot.league?.name || null });
  if (changes.plannedMove?.club) add('farewell_fans', { to: changes.plannedMove.club, club: here.club, when: changes.plannedMove.immediate ? null : changes.plannedMove.effective || null });
  return added;
}

// À l'édition : les moments à écrire maintenant (déjà en attente d'un texte, puis de nouveaux selon le rythme choisi).
function eventsForEdition(state, snapshot, { pace = 'normal', enabled = true } = {}) {
  const ls = state.lifestyle, today = snapshot?.gameDate;
  if (!ls || ls.paused || !enabled || !today) return [];
  ensureEvents(ls);
  const interval = INTERVAL[pace] || INTERVAL.normal, turningGap = TURNING_GAP[pace] || TURNING_GAP.normal;
  const open = ls.events.filter((e) => e.status === 'open').length;
  const queued = ls.events.filter((e) => e.status === 'queued');
  let room = MAX_PENDING - open - queued.length;
  const seed = `${state.careerId}|${today}|${ls.events.length}`;
  // Les moments de sa carrière passent d'abord, sans attendre l'intervalle ; les autres décisions attendent ensuite.
  for (const m of (ls.moments || []).filter((x) => x.due <= today).sort((a, b) => (a.due < b.due ? -1 : 1))) {
    if (room <= 0) break;
    ls.moments = ls.moments.filter((x) => x !== m);
    const type = TYPE.get(m.type);
    if (!type) continue;
    ls.events.push(makeEvent(state, snapshot, type, { cast: m.data, seed: `${seed}|${m.type}` }));
    ls.lastEventOn = today;
    room--;
  }
  const gap = daysBetween(ls.lastEventOn || ls.since || today, today);
  let wanted = gap >= interval ? 1 : 0;
  if (pace === 'intense' && gap >= 2 * interval) wanted = 2;
  for (let i = 0; i < wanted && room > 0; i++) {
    const c = contextOf(state, snapshot, `${seed}|${i}`);
    const recent = new Set(ls.events.filter((e) => daysBetween(e.on, today) < TYPE_COOLDOWN || e.status === 'open' || e.status === 'queued').map((e) => e.type));
    const lastTurning = ls.events.filter((e) => e.kind === 'turning' && !e.from).map((e) => e.on).sort().at(-1);
    const turningOk = !lastTurning || daysBetween(lastTurning, today) >= turningGap;
    const pool = TYPES.filter((t) => !t.follow && !t.moment && !t.love && !recent.has(t.id) && (t.kind !== 'turning' || turningOk) && t.when(c));
    if (!pool.length) break;
    const traits = lifeKeysOf(state), weight = (t) => t.weight * traitWeight(traits, t.id);
    const total = pool.reduce((n, t) => n + weight(t), 0);
    let r = c.rand() * total, type = pool[0];
    for (const t of pool) { r -= weight(t); if (r <= 0) { type = t; break; } }
    ls.events.push(makeEvent(state, snapshot, type, { seed: `${seed}|${i}|make` }));
    ls.lastEventOn = today;
    room--;
  }
  return ls.events.filter((e) => e.status === 'queued').slice(0, MAX_PENDING);
}

// Ce que l'édition reçoit pour écrire ces moments (MEMORY.lifestyle_events).
function eventsBrief(state, events) {
  const ls = state.lifestyle;
  return events.map((e) => {
    const people = [];
    for (const id of ['who']) if (e.cast?.[id]) { const r = (ls.relatives || []).find((x) => x.id === e.cast[id]); if (r) people.push({ name: r.name, is: ROLE_EN[r.role] }); }
    if (e.type === 'love_meet') for (const k of ['a', 'b']) if (e.cast?.[k]) people.push({ name: e.cast[k].name, is: `${e.cast[k].gender === 'm' ? 'a man' : 'a woman'} he has just met (${JOBS[e.cast[k].job] || 'a private person'}, ${e.cast[k].age}), an invented private person` });
    for (const r of ls.relatives || []) if (e.brief.includes(r.name) && !people.some((p) => p.name === r.name)) people.push({ name: r.name, is: ROLE_EN[r.role] });
    if (e.cast?.mate) people.push({ name: e.cast.mate, is: 'a teammate' });
    return {
      id: e.id, kind: e.love ? 'love life (a step of his love story; warm and tasteful, never intimate details)' : e.moment ? 'career moment (it follows what just happened in his career)' : e.kind === 'daily' ? 'everyday life' : e.kind === 'turning' ? 'turning point' : 'follow-up news',
      situation: e.brief, ...(people.length ? { people } : {}),
      ...(e.kind === 'outcome' ? {} : { choices: e.choices.map((ch) => ({ id: ch.id, what: ch.what })) }),
      ...(e.from ? { earlier: { title: e.from.title, his_choice: e.from.choice } } : {}),
    };
  });
}

// Les textes écrits par l'IA : titre, scène, libellé de chaque réponse (dans l'ordre). Ce qui manque attend.
function attachEventTexts(state, list, { on }) {
  const ls = state.lifestyle;
  if (!ls?.events || !Array.isArray(list)) return 0;
  const clean = (v, max) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, max);
  let n = 0;
  for (const w of list) {
    const e = ls.events.find((x) => x.id === w?.id && x.status === 'queued');
    if (!e) continue;
    const title = clean(w.title, 90), text = String(w.text || '').trim().slice(0, 900);
    const labels = e.kind === 'outcome' ? [] : (Array.isArray(w.choices) ? w.choices : []).map((l) => clean(typeof l === 'string' ? l : l?.label, 90));
    if (!title || text.length < 20 || (e.kind !== 'outcome' && (labels.length !== e.choices.length || labels.some((l) => !l)))) continue;
    Object.assign(e, { title, text, status: 'open', openedOn: on });
    e.choices.forEach((ch, i) => { ch.label = labels[i] || null; });
    n++;
  }
  return n;
}

// ---------- Sa réponse ----------
function resolve(state, e, ch, { auto = false, on }) {
  const ls = state.lifestyle;
  e.applied = applyLifeEffects(state, ch.fx, { on, label: e.title || '' });
  Object.assign(e, { status: 'done', choice: ch.id, decidedOn: on, ...(auto ? { auto: true } : {}) });
  // Étape 3 : ce qui s'est vu part dans l'édition suivante ; un écart qui s'est vu, ou une discipline au plus bas,
  // compte pour le club (src/world/conduct.js : rappel à l'ordre, puis mise à l'écart).
  const pub = Boolean(ch.pub || TYPE.get(e.type)?.pub);
  const d = ch.fx.discipline || 0, gauge = ls.gauges.discipline;
  let level = d < 0 && gauge < 20 ? 3 : d < 0 && gauge < 35 ? 2 : 0;
  if (pub && d <= -4) level = Math.max(level, d <= -12 ? 2 : 1);
  if (level) { recordLifeIncident(state, { level, quote: `${e.title || ''} : ${ch.label || ch.what}`, public: pub, gameDate: on }); e.incident = level; }
  if (pub) { e.pub = true; ls.newsQueue = [...(ls.newsQueue || []), { id: e.id, on, kind: 'decision', what: `${e.brief} He chose: ${ch.what}.` }].slice(-10); }
  if (ch.follow) {
    const roll = rnd(`${e.id}|suite`);
    let acc = 0, next = null;
    for (const [type, chance] of ch.follow.pick) { acc += chance; if (roll < acc) { next = type; break; } }
    if (next) {
      const [a, b] = ch.follow.days, d = a + Math.floor(rnd(`${e.id}|jours`) * (b - a + 1));
      ls.followUps.push({ type: next, due: addDays(on, d), from: { id: e.id, title: e.title || '', choice: ch.label || ch.what }, data: ch.follow.data });
    }
  }
  return e;
}

function answerEvent(state, eventId, choiceId) {
  const ls = state.lifestyle;
  if (!ls) throw new Error('LifeStyle démarre à ta prochaine synchro.');
  const e = (ls.events || []).find((x) => x.id === eventId && x.status === 'open');
  if (!e) throw new Error('Cette décision n’attend plus de réponse.');
  const ch = e.choices.find((x) => x.id === choiceId);
  if (!ch) throw new Error('Réponse inconnue.');
  return resolve(state, e, ch, { on: state.snapshot?.gameDate || ls.paidUpTo });
}

// ---------- Ce que l'interface affiche ----------
// Les indices sous chaque réponse, sans chiffres (son plan : « coûteux », « risqué pour ta discipline »…), tirés des effets.
function hintsOf(fx, salary, follow) {
  const out = [];
  const relSum = (fx.rel || []).reduce((n, [, d]) => n + d, 0);
  const costly = Math.max(500, salary * 0.005);
  if (fx.partnerLeaves || fx.love?.end) out.push('breakup');
  if (fx.love?.partner) out.push('love_start');
  else if (fx.love?.stage) out.push('love_step');
  if (Array.isArray(fx.home)) out.push({ sell: 'home_sell', let: 'home_let', family: 'home_family' }[fx.home[0]] || 'nothing');
  if ((fx.discipline || 0) <= -4) out.push('discipline_bad');
  if (follow) out.push('risky');
  if ((fx.cash || 0) <= -costly) out.push('cost');
  if ((fx.cash || 0) > 0) out.push('money');
  if (relSum <= -3) out.push('people_bad');
  if (relSum >= 3) out.push('people_good');
  if ((fx.vestiaire || 0) <= -2) out.push('locker_bad');
  if ((fx.vestiaire || 0) >= 2) out.push('locker_good');
  if ((fx.image || 0) <= -2) out.push('image_bad');
  if ((fx.image || 0) >= 2) out.push('image_good');
  if ((fx.moral || 0) <= -2) out.push('moral_bad');
  if ((fx.moral || 0) >= 2) out.push('moral_good');
  if ((fx.discipline || 0) >= 2) out.push('discipline_good');
  return out.length ? out.slice(0, 3) : ['nothing'];
}

function eventsView(state) {
  const ls = state?.lifestyle;
  if (!ls?.events) return { open: [], history: [], upcoming: [] };
  const salary = salaryOf(state.snapshot);
  const people = (e) => {
    const out = [];
    if (e.cast?.who) { const r = ls.relatives.find((x) => x.id === e.cast.who); if (r) out.push({ name: r.name, role: r.role, gender: r.gender }); }
    if (e.cast?.mate) out.push({ name: e.cast.mate, role: 'teammate' });
    return out;
  };
  const open = ls.events.filter((e) => e.status === 'open').map((e) => ({
    id: e.id, kind: e.kind, moment: Boolean(e.moment), love: Boolean(e.love), title: e.title, text: e.text, on: e.openedOn, people: people(e), from: e.from || null,
    choices: e.choices.map((ch) => ({ id: ch.id, label: ch.label, passive: Boolean(ch.passive), hints: e.kind === 'outcome' ? [] : hintsOf(ch.fx, salary, ch.follow) })),
  }));
  const history = ls.events.filter((e) => e.status === 'done').slice(-20).reverse().map((e) => {
    const ch = e.choices.find((x) => x.id === e.choice);
    return { id: e.id, kind: e.kind, moment: Boolean(e.moment), love: Boolean(e.love), title: e.title, text: e.text, on: e.openedOn || e.on, decidedOn: e.decidedOn, choice: ch?.label || null, auto: Boolean(e.auto), applied: e.applied || {}, from: e.from || null, pub: Boolean(e.pub), incident: e.incident || 0 };
  });
  // Les suites attendues (la décision d'origine et la date prévue, sans dire ce qui arrivera) : la colonne « À suivre ».
  const upcoming = (ls.followUps || []).map((f) => ({ from: f.from?.title || '', choice: f.from?.choice || null, due: f.due })).sort((a, b) => String(a.due).localeCompare(String(b.due)));
  return { open, history, upcoming };
}

// ---------- Étape 3 : ce que le monde en voit ----------
// Pour l'édition : ce qui s'est vu de sa vie depuis la dernière (CHANGES.lifestyle_news : la presse et Kop peuvent en
// parler), et ce que le vestiaire sait (une soirée chez un coéquipier, un dîner, ce qui s'est vu : GROUP.links).
// Un achat voyant pendant une mauvaise série peut agacer des supporters.
function lifestyleNews(state, snapshot) {
  const ls = state.lifestyle, today = snapshot?.gameDate;
  if (!ls || ls.paused || !today) return { news: [], moments: [] };
  const played = (snapshot.fixtures || []).filter((f) => f.played && Array.isArray(f.score)).slice(-3);
  const losses = played.filter((f) => { const m = f.venue === 'domicile' ? 0 : 1; return f.score[m] < f.score[1 - m]; }).length;
  const news = (ls.newsQueue || []).filter((n) => daysBetween(n.on, today) <= 21).slice(-4)
    .map((n) => ({ ...(n.kind === 'purchase' && n.flashy && losses >= 2 ? { fans: 'bad run: some fans may find the timing poor' } : {}), what: n.what, date: n.on, id: n.id }));
  const moments = (ls.events || []).filter((e) => e.status === 'done' && !e.squadSeen && (e.pub || e.cast?.mate) && daysBetween(e.decidedOn || e.on, today) <= 14)
    .slice(-2).map((e) => { const ch = e.choices.find((x) => x.id === e.choice); return { id: e.id, what: `${e.brief} He chose: ${ch?.what || ''}.` }; });
  return { news, moments };
}
// Après une édition publiée : ce qui a été raconté ne revient plus.
function lifestyleNewsSent(state, sent, { huddled = false } = {}) {
  const ls = state.lifestyle;
  if (!ls) return;
  const ids = new Set((sent.news || []).map((n) => n.id));
  ls.newsQueue = (ls.newsQueue || []).filter((n) => !ids.has(n.id));
  if (huddled) for (const m of sent.moments || []) { const e = ls.events.find((x) => x.id === m.id); if (e) e.squadSeen = true; }
}

module.exports = {
  TRAIT_WEIGHTS, traitWeight, lifestyleNews, lifestyleNewsSent, TYPES, eventsTick, eventsForEdition, eventsBrief, attachEventTexts, answerEvent, eventsView, hintsOf, noteMoments, countryOf, INTERVAL, MAX_PENDING };
