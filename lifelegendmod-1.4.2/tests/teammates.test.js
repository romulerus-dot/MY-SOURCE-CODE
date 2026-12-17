'use strict';
// Ses coéquipiers dans les médias (retour d'un joueur, 2026-12-15) : un caractère public pour chacun, et un coéquipier
// dont on parle à chaque édition.

const test = require('node:test');
const assert = require('node:assert');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const { teammatesToProfile, applyTeammateTraits, characterOf, charactersOf, teammateAngle } = require(path.join(ROOT, 'src/world/teammates.js'));
const prompts = require(path.join(ROOT, 'src/ai/prompts.js'));

const roster = ['Tom Dutitre', 'Anthony Mfa Mezui', 'Seydou Sanogo', 'Hamidou Traoré', 'Romain Marbeuhan', 'Julien Masson'];
const snap = (gameDate, extra = {}) => ({
  gameDate, club: { ref: 7, name: 'CS Sedan Ardennes' }, player: { name: 'Tom Dutitre' }, rosters: { mine: roster },
  squad: [{ name: 'Seydou Sanogo', apps: 5, goals: 1, minutes: 450 }, { name: 'Julien Masson', apps: 2, goals: 0, minutes: 100 }], ...extra,
});

test('l’effectif passé en revue : les plus utilisés d’abord, puis seulement les nouveaux, au plus tous les 45 jours', () => {
  const state = {};
  const asked = teammatesToProfile(state, snap('2026-09-01'));
  assert.deepStrictEqual(asked.slice(0, 2), [{ name: 'Seydou Sanogo', appearances: 5, goals: 1 }, { name: 'Julien Masson', appearances: 2, goals: 0 }]);
  assert.strictEqual(asked.length, 5, 'sans lui');
  const n = applyTeammateTraits(state, snap('2026-09-01'), [
    { name: 'seydou sanogo', character: 'Leader', public_image: 'The voice of the back line.' },
    { name: 'Julien Masson', character: 'joker' },
    { name: 'Hamidou Traoré', character: 'villain' },
    { name: 'Kylian Mbappé', character: 'showman' },
  ], asked);
  assert.strictEqual(n, 2, 'un caractère hors liste ou un nom hors effectif est écarté');
  assert.deepStrictEqual(characterOf(state, snap('2026-09-01'), 'Seydou Sanogo'), { character: 'leader', public_image: 'The voice of the back line.' });
  assert.strictEqual(teammatesToProfile(state, snap('2026-09-20')), null, 'moins de 45 jours');
  assert.deepStrictEqual(teammatesToProfile(state, snap('2026-10-20')).map((x) => x.name), ['Anthony Mfa Mezui', 'Hamidou Traoré', 'Romain Marbeuhan'], 'ceux qui n’en ont pas encore');
  // Un autre club : un nouveau carnet.
  assert.strictEqual(characterOf(state, { ...snap('2026-10-20'), club: { ref: 8 } }, 'Seydou Sanogo'), undefined);
  assert.deepStrictEqual(charactersOf(state, snap('2026-10-20'), ['Julien Masson', 'Romain Marbeuhan']), { 'Julien Masson': 'the joker of the dressing room: banter, teasing, always laughing' });
});

test('le coéquipier dont on parle : son concurrent, son partenaire d’un but, une recrue, ou les mots d’un bavard', () => {
  const state = { teammates: { club: 7, scanned: '2026-09-01', traits: { 'Julien Masson': { trait: 'joker', on: '2026-09-01' }, 'Romain Marbeuhan': { trait: 'competitor', on: '2026-09-01' } } },
    transfers: [{ player: 'Hamidou Traoré', from: 'FC Metz', direction: 'arrivée', gameDate: '2026-09-10' }] };
  const s = snap('2026-10-01', { positionBattle: { rival: { name: 'Romain Marbeuhan' } } });
  const changes = { newResults: [{ home: 'CS Sedan Ardennes', away: 'FC Rouen', me: { minutes: 90 }, goalTimeline: [{ team: 'CS Sedan Ardennes', scorer: 'Tom Dutitre', assist: 'Seydou Sanogo' }] }] };
  const all = [0, 1, 2, 3].map((n) => teammateAngle(state, s, changes, n));
  assert.deepStrictEqual(all.map((a) => a.name), ['Romain Marbeuhan', 'Seydou Sanogo', 'Hamidou Traoré', 'Julien Masson']);
  assert.match(all[0].angle, /starting place/);
  assert.strictEqual(all[0].character, 'competitor');
  assert.match(all[2].angle, /from FC Metz/);
  assert.strictEqual(teammateAngle({}, snap('2026-10-01'), { newResults: [] }, 0), null, 'rien à raconter');
});

test('l’IA reçoit les consignes : décrire les coéquipiers, parler d’eux avec leur caractère', () => {
  assert.match(prompts.editionSystem({ language: 'fr' }, { profiling: true }), /"teammate_characters"[\s\S]*TEAMMATES: for each name in MEMORY\.teammates_to_profile/);
  assert.doesNotMatch(prompts.editionSystem({ language: 'fr' }, {}), /teammate_characters/);
  assert.match(prompts.editionSystem({ language: 'fr' }, {}), /46\. Teammates' characters/);
  assert.match(prompts.pressQuestionsSystem({ language: 'fr' }, {}), /CONFERENCE\.teammate_angle/);
  assert.doesNotMatch(prompts.pressQuestionsSystem({ language: 'fr' }, { companion: 'teammate' }), /CONFERENCE\.teammate_angle/, 'un coéquipier assis à côté : pas de question en plus');
});
