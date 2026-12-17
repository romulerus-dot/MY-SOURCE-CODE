'use strict';
// Photos de la boutique de LifeStyle : une source connue et créditée pour chacune, aucun fichier en trop.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const SOURCES = require('../src/data/shopImages.json');
const { CATALOG, itemById } = require('../src/world/lifestyleCatalog');

const ROOT = path.join(__dirname, '..');
const DIR = path.join(ROOT, 'lifelegend', 'media', 'shop');

test('chaque photo a un article, un fichier WebP et une source ; aucun fichier sans source', () => {
  for (const [id, source] of Object.entries(SOURCES)) {
    assert.ok(itemById(id), `${id} n’est pas au catalogue`);
    assert.match(source, /^https:\/\//, id);
    const b = fs.readFileSync(path.join(DIR, `${id}.webp`));
    assert.strictEqual(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 12), 'RIFFWEBP', id);
    assert.ok(b.length < 80 * 1024, `${id} : ${b.length} octets`);
  }
  assert.deepStrictEqual(fs.readdirSync(DIR).map((f) => path.basename(f, '.webp')).sort(), Object.keys(SOURCES).sort());
});

test('les sites d’où viennent les photos sont crédités', () => {
  const notices = fs.readFileSync(path.join(ROOT, 'THIRD-PARTY-NOTICES.txt'), 'utf8');
  for (const host of new Set(Object.values(SOURCES).map((u) => new URL(u).hostname))) assert.ok(notices.includes(host), `${host} absent de THIRD-PARTY-NOTICES.txt`);
  assert.match(notices, /CC BY-NC 4\.0/);
});

test('la vue dit quels articles ont une photo', () => {
  const withPhoto = CATALOG.filter((x) => SOURCES[x.id]).length;
  assert.ok(withPhoto >= 48, `${withPhoto} articles avec une photo`);
  for (const cat of ['home', 'car', 'trip', 'gift', 'charity']) assert.ok(CATALOG.some((x) => x.cat === cat && SOURCES[x.id]), cat);
});
