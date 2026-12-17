'use strict';
// Le nom du quotidien national réglable (src/world/paper.js) : demande d'un joueur russe, son choix du 2026-12-12.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { BY_LANG, paperName, withPaper, paperDomain } = require(path.join(__dirname, '..', 'src/world/paper.js'));

test('nom : celui tapé dans les réglages, sinon celui de la langue', () => {
  assert.strictEqual(paperName({ language: 'fr' }), 'La Transversale');
  assert.strictEqual(paperName({ language: 'ru' }), 'Перекладина');
  assert.strictEqual(paperName({ language: 'en' }), 'The Crossbar');
  assert.strictEqual(paperName({ language: 'xx' }), 'La Transversale');
  assert.strictEqual(paperName({ language: 'ru', paperName: '  Спорт   Ежедневно <b> ' }), 'Спорт Ежедневно b');
  assert.strictEqual(paperName({ language: 'fr', paperName: '   ' }), 'La Transversale');
});

test('remplacement : partout, accordé en français, rien à faire avec le nom par défaut', () => {
  const fr = 'La rédaction de La Transversale. Envoyé à La Transversale. brief@latransversale.foot';
  assert.strictEqual(withPaper(fr, 'La Transversale'), fr);
  assert.strictEqual(withPaper(fr, 'Le Courrier du Foot'), 'La rédaction du Courrier du Foot. Envoyé au Courrier du Foot. brief@lecourrierdufoot.foot');
  assert.strictEqual(withPaper(fr, 'Les Échos du Stade'), 'La rédaction des Échos du Stade. Envoyé aux Échos du Stade. brief@lesechosdustade.foot');
  assert.strictEqual(withPaper('Главное от La Transversale', { language: 'ru' }), 'Главное от Перекладина');
  assert.strictEqual(withPaper('De La Transversale', 'Le Kop'), 'Du Kop');
  assert.strictEqual(withPaper('x La Transversale x', 'La Transversale Moscou'), 'x La Transversale x', 'un nom qui contient « Transversale » : pas de remplacement en boucle');
  assert.strictEqual(paperDomain('Перекладина'), 'latransversale.foot');
  assert.strictEqual(withPaper(null, 'X'), null);
});

test('interface : la même table de noms que le moteur', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'lifelegend/app.js'), 'utf8');
  const m = /const PAPER_BY_LANG = (\{[^\n]*\});/.exec(app);
  assert.ok(m, 'PAPER_BY_LANG dans app.js');
  assert.deepStrictEqual(Function(`return ${m[1]}`)(), BY_LANG);
  assert.match(app, /paperName: cleanPaper\(\$\('#papername'\)\.value\)/);
});

test('IA : le nom choisi remplace « La Transversale » dans ce qui part vers elle', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src/ai/providers.js'), 'utf8');
  assert.match(src, /system = withPaper\(system, settings\);/);
  assert.match(src, /user = withPaper\(user, settings\);/);
});
