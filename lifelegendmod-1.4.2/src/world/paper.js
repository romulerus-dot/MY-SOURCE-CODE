'use strict';
// Le nom du quotidien national (2026-12-12, demande d'un joueur russe, son choix « nom libre + nom par langue ») :
// un journal inventé par langue de LifeLegend (« La Transversale » en français), ou le nom que le joueur tape dans
// Réglages › Le monde (son choix, sur son ordinateur : LifeLegend ne contient aucun vrai média). Le code et les
// consignes gardent « La Transversale » ; le nom choisi le remplace dans ce qui part vers l'IA (providers.js) et dans
// ce qu'affiche l'interface (lifelegend/app.js, même table et même remplacement).
const DEFAULT = 'La Transversale';
const BY_LANG = { fr: 'La Transversale', en: 'The Crossbar', es: 'El Travesaño', it: 'La Traversa', pt: 'O Travessão', de: 'Der Querpass', ru: 'Перекладина', vi: 'Xà Ngang' };

const cleanPaper = (s) => String(s || '').replace(/[\u0000-\u001f<>{}]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
const paperName = (settings = {}) => cleanPaper(settings?.paperName) || BY_LANG[settings?.language] || DEFAULT;
// Son adresse (le brief du matin vient de brief@latransversale.foot) : les lettres latines du nom, sinon l'ancienne.
function paperDomain(name) {
  const slug = String(name).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return slug.length >= 3 ? `${slug}.foot` : 'latransversale.foot';
}
// « La Transversale » → le nom choisi ; en français, « de Le Courrier » devient « du Courrier » (« des », « au », « aux »).
function withPaper(text, nameOrSettings) {
  const name = typeof nameOrSettings === 'string' ? nameOrSettings : paperName(nameOrSettings);
  if (text == null || name === DEFAULT || /transversale/i.test(name)) return text;
  const s = String(text);
  if (!s.includes('ransversale')) return s;
  const art = /^(Les?) /.exec(name);
  const rest = art ? name.slice(art[0].length) : name;
  return s
    .replace(/\b([Dd])e La Transversale/g, (m, d) => (art ? `${d}${art[1] === 'Les' ? 'es' : 'u'} ${rest}` : `${d}e ${name}`))
    .replace(/(^|[\s(«"“])([àÀ]) La Transversale/g, (m, before, a) => (art ? `${before}${a === 'À' ? 'A' : 'a'}${art[1] === 'Les' ? 'ux' : 'u'} ${rest}` : `${before}${a} ${name}`))
    .replace(/La Transversale/g, name)
    .replace(/latransversale\.foot/g, paperDomain(name));
}

module.exports = { DEFAULT, BY_LANG, cleanPaper, paperName, paperDomain, withPaper };
