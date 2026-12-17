'use strict';
// Ce que LifeStyle permet d'acheter (src/world/lifestyle.js). Prix indicatifs en euros, ceux du commerce en 2026 ; les
// voitures et les montres portent leur vraie marque (son choix du 2026-11-25), le reste est décrit en français et
// traduit par les dictionnaires de l'interface. Rien de tout ça n'existe dans le jeu : c'est l'argent de LifeStyle.
// La photo d'un article : lifelegend/media/shop/<id>.webp, avec sa source dans src/data/shopImages.json (sans photo,
// l'interface montre l'icône de la catégorie).
//
// tier : la gamme, ouverte selon son salaire (TIERS). upkeep : ce que ça coûte par an (entretien, assurance, loyer).
// resale : la part du prix qu'une revente rend (0 = ne se revend pas). Effets :
//   boost   → Moral tout de suite, qui s'estompe ensuite (le plaisir d'un achat passe) ;
//   comfort → Moral durable tant qu'il le possède (son logement : seul le meilleur compte) ;
//   rel     → relation avec le proche qui reçoit le cadeau (rel du voyage : ses proches qui en profitent) ;
//   image   → image dans la presse, qui s'efface en deux mois ; imageKeep → tant qu'il le possède.
// window : seulement quand son prochain match est loin (trêve, intersaison). unique : une seule fois à la fois.

// Salaire annuel à partir duquel une gamme s'ouvre.
const TIERS = { starter: 0, rising: 600000, star: 2500000 };
const TIER_ORDER = ['starter', 'rising', 'star'];
const CATEGORIES = ['home', 'car', 'watch', 'trip', 'gift', 'charity'];

const home = (id, label, price, upkeep, comfort, tier) => ({ id, cat: 'home', label, price, upkeep, comfort, tier, resale: 0.95 });
const car = (id, brand, model, price, boost, tier) => ({ id, cat: 'car', brand, model, price, upkeep: Math.round((price * 0.04) / 100) * 100, boost, tier, resale: 0.6 });
const watch = (id, brand, model, price, boost, tier) => ({ id, cat: 'watch', brand, model, price, upkeep: 0, boost, tier, resale: 0.8 });
const trip = (id, label, price, boost, tier, extra = {}) => ({ id, cat: 'trip', label, price, upkeep: 0, boost, tier, resale: 0, window: true, ...extra });
const gift = (id, label, price, rel, boost, tier) => ({ id, cat: 'gift', label, price, upkeep: 0, rel, boost, tier, resale: 0, forRelative: true });

const CATALOG = [
  home('h-apt', 'Appartement en centre-ville', 320000, 5000, 3, 'starter'),
  home('h-house', 'Maison avec jardin', 550000, 8000, 5, 'starter'),
  home('h-loft', 'Loft avec terrasse', 1100000, 15000, 7, 'rising'),
  home('h-archi', 'Maison d’architecte', 1900000, 25000, 8, 'rising'),
  home('h-villa', 'Villa avec piscine', 4500000, 70000, 10, 'star'),
  home('h-penthouse', 'Penthouse avec vue', 6500000, 90000, 10, 'star'),

  car('c-golf', 'Volkswagen', 'Golf GTI', 49000, 3, 'starter'),
  car('c-rs3', 'Audi', 'RS 3 Sportback', 70000, 4, 'starter'),
  car('c-a45', 'Mercedes-AMG', 'A 45 S', 75000, 4, 'starter'),
  car('c-m2', 'BMW', 'M2', 78000, 4, 'starter'),
  car('c-rrs', 'Range Rover', 'Sport', 115000, 5, 'rising'),
  car('c-911', 'Porsche', '911 Carrera', 135000, 6, 'rising'),
  car('c-m5', 'BMW', 'M5', 145000, 6, 'rising'),
  car('c-g63', 'Mercedes-AMG', 'G 63', 210000, 7, 'rising'),
  car('c-urus', 'Lamborghini', 'Urus', 260000, 8, 'star'),
  car('c-720s', 'McLaren', '720S', 280000, 8, 'star'),
  car('c-ghost', 'Rolls-Royce', 'Ghost', 350000, 9, 'star'),
  car('c-812', 'Ferrari', '812 Superfast', 380000, 9, 'star'),

  watch('w-seastar', 'Tissot', 'Seastar 1000', 650, 1, 'starter'),
  watch('w-f1', 'TAG Heuer', 'Formula 1', 3000, 1, 'starter'),
  watch('w-tudor', 'Tudor', 'Black Bay', 4500, 2, 'starter'),
  watch('w-iwc', 'IWC', 'Pilot’s Watch Mark XVIII', 5200, 2, 'starter'),
  watch('w-tag', 'TAG Heuer', 'Carrera', 6500, 2, 'starter'),
  watch('w-seamaster', 'Omega', 'Seamaster Diver 300M', 6800, 2, 'starter'),
  watch('w-santos', 'Cartier', 'Santos', 8900, 3, 'rising'),
  watch('w-submariner', 'Rolex', 'Submariner', 11500, 3, 'rising'),
  watch('w-datejust', 'Rolex', 'Datejust', 14500, 3, 'rising'),
  watch('w-daytona', 'Rolex', 'Daytona', 16000, 4, 'rising'),
  watch('w-royaloak', 'Audemars Piguet', 'Royal Oak', 42000, 5, 'star'),
  watch('w-daydate', 'Rolex', 'Day-Date', 45000, 5, 'star'),
  watch('w-yachtmaster', 'Rolex', 'Yacht-Master II', 55000, 5, 'star'),
  watch('w-nautilus', 'Patek Philippe', 'Nautilus', 75000, 6, 'star'),
  watch('w-rm', 'Richard Mille', 'RM 11-03', 250000, 7, 'star'),

  trip('t-family', 'Quelques jours dans ta famille', 1500, 6, 'starter', { relFamily: 6 }),
  trip('t-marrakech', 'Un séjour à Marrakech', 5000, 7, 'starter'),
  trip('t-ibiza', 'Une semaine à Ibiza', 7000, 8, 'starter'),
  trip('t-dubai', 'Dix jours à Dubaï', 30000, 10, 'rising'),
  trip('t-mykonos', 'Une villa à Mykonos', 45000, 11, 'rising'),
  trip('t-maldives', 'Les Maldives en villa sur pilotis', 90000, 13, 'star'),
  trip('t-yacht', 'Un yacht en Méditerranée', 180000, 14, 'star'),

  gift('g-dinner', 'Un dîner au restaurant', 300, 4, 1, 'starter'),
  gift('g-weekend', 'Un week-end à l’étranger', 2500, 8, 2, 'starter'),
  gift('g-car', 'Une voiture neuve', 50000, 14, 3, 'starter'),
  gift('g-flat', 'Un appartement', 300000, 22, 4, 'rising'),
  gift('g-house', 'Une maison', 900000, 28, 5, 'star'),

  { id: 'd-club', cat: 'charity', label: 'Un don à ton club formateur', price: 10000, upkeep: 0, boost: 3, image: 2, tier: 'starter', resale: 0 },
  { id: 'd-assoc', cat: 'charity', label: 'Un don à une association de ta ville', price: 25000, upkeep: 0, boost: 3, image: 3, tier: 'starter', resale: 0 },
  { id: 'd-foundation', cat: 'charity', label: 'Ta fondation', price: 250000, upkeep: 40000, boost: 4, comfort: 2, imageKeep: 4, tier: 'rising', resale: 0, unique: true },
];

const BY_ID = new Map(CATALOG.map((x) => [x.id, x]));
const itemById = (id) => BY_ID.get(id) || null;
// Ce qui reste à lui : un logement, une voiture, une montre, sa fondation. Le reste se consomme.
const KEPT = new Set(['home', 'car', 'watch']);
const isKept = (item) => Boolean(item && (KEPT.has(item.cat) || item.unique));
// Le nom affiché : la marque et le modèle, ou le libellé (traduit par l'interface).
const itemName = (item) => (item.brand ? `${item.brand} ${item.model}` : item.label);
// Ses logements en anglais, pour l'IA (un déménagement, son adieu) : le libellé français reste celui de l'interface.
const HOME_EN = {
  'h-apt': 'a city-centre flat', 'h-house': 'a house with a garden', 'h-loft': 'a loft with a terrace',
  'h-archi': 'an architect-designed house', 'h-villa': 'a villa with a pool', 'h-penthouse': 'a penthouse with a view',
};
// Ce qu'il possède, pour l'IA : la marque et le modèle, ou le logement en anglais.
const itemEn = (item) => (item.brand ? `${item.brand} ${item.model}` : HOME_EN[item.id] || null);

module.exports = { CATALOG, CATEGORIES, TIERS, TIER_ORDER, itemById, isKept, itemName, itemEn, HOME_EN };
