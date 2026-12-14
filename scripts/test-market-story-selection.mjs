import monthlyCopy from '../src/pages/market-facts/monthly-copy.json' with { type: 'json' };
import assert from 'node:assert/strict';
import { FACTS, FAMILIES } from '../src/pages/market-facts/data.js';
import { EDITORIAL, NEWTON_STORY } from '../src/pages/market-facts/editorial.js';
import { HISTORY_FACTS } from '../src/data/history-statistics.js';
import { selectMonthlyMarketStories } from '../src/data/market-story-selection.js';
import { monthlyReference, buildTweetText } from '../src/pages/market-facts/lib.js';

assert.equal(FACTS[0].id, 'records-1987-pire-seance');
assert.equal(FACTS[0].context, EDITORIAL[FACTS[0].id].context);
assert.equal(FACTS[1].id, NEWTON_STORY.id);
// Les deux instructions de vente documentées par Odlyzko ancrent le récit.
assert(FACTS[1].text.includes('19 et 23 avril'));
assert(!FACTS.some(fact => fact.id.startsWith('monthly-dca-')));
assert(!FACTS.some(fact => fact.id === 'monthly-drawdown-cac40' || fact.id === 'crash-1987'));
assert(FACTS.every(fact => FAMILIES.some(family => family.id === fact.family)));

const stories = selectMonthlyMarketStories(HISTORY_FACTS);
// Six hand-written angles come first with distinct twists; every other measured decline on a
// total-return series gets a templated angle whose twist follows the recovery state.
const written = stories.filter(story => !story.derived), derived = stories.filter(story => story.derived);
assert.equal(written.length, 6);
assert.equal(new Set(written.map(story => story.twist)).size, written.length);
assert.deepEqual(stories.slice(0, 6).map(story => story.derived), [undefined, undefined, undefined, undefined, undefined, undefined]);
assert.equal(stories.length, HISTORY_FACTS.filter(fact => fact.id.startsWith('monthly-drawdown-') && fact.hook.includes(' a perdu ') && /réinvestis/.test(fact.methodNote) && !/non réinvestis/.test(fact.methodNote)).length);
assert(derived.length >= 30, 'les baisses mesurées sans angle écrit reçoivent un angle gabarit');
for (const story of derived) {
  const recovered = /pour retrouver le niveau/.test(HISTORY_FACTS.find(fact => fact.id === story.id).context);
  assert.equal(/pas encore/.test(story.twist), !recovered, `${story.id} : la chute doit correspondre à l’état de récupération`);
  assert(story.category && story.hook.length > 40 && !/undefined/.test(story.hook + story.twist + story.category), story.id);
}
for (const story of stories) {
  const original = HISTORY_FACTS.find(fact => fact.id === story.id);
  assert(story.context.includes(original.context), 'Dates et récupération doivent suivre les calculs');
  assert.equal(story.methodNote, original.methodNote);
  assert.equal(story.source, original.source);
  const shown = FACTS.find(fact => fact.id === original.id);
  assert.equal(shown.kind, 'measured-reference');
  assert.equal(shown.context, original.context);
  assert.equal(shown.methodNote, original.methodNote);
  assert.equal(shown.source, original.source);
  assert(buildTweetText(shown).includes(original.methodNote));
  assert(!buildTweetText(shown).includes('mon attention'));
}
// Les introductions et commentaires sont propres à chaque série, sans figer les mesures.
for (const field of ['intro', 'comment']) {
  const values = Object.values(monthlyCopy).map(row => row[field]);
  assert(values.every(value => value.trim().length > 0));
  assert.equal(new Set(values).size, values.length);
}
for (const [id, copy] of Object.entries(monthlyCopy)) {
  const fact = FACTS.find(row => row.id === id);
  if (!fact) continue; // Le filtre exclut notamment les séries sans baisse.
  const text = buildTweetText(fact);
  assert(text.startsWith(copy.intro + '\n\n' + fact.hook), id);
  assert(text.includes(copy.comment + '\n\n' + fact.methodNote), id);
}
// La présentation locale suit une actualisation, sans fabriquer de récit ni de date de contrôle.
const changedReference = monthlyReference({ ...HISTORY_FACTS.find(fact => fact.id === stories[0].id), context: 'Nouvelle mesure documentée.' }, undefined);
assert.equal(changedReference.context, 'Nouvelle mesure documentée.');
assert.equal(changedReference.sources[0].checkedAt, null);
assert.equal(changedReference.twist, null);
assert(buildTweetText(changedReference).includes(changedReference.context));
// Actualisation : un récit perd son fondement si la série ne montre plus de baisse.
const changed = HISTORY_FACTS.map(fact => fact.id === 'monthly-drawdown-meta'
  ? { ...fact, hook: 'L’historique mensuel ne montre aucune baisse depuis un sommet.' }
  : fact);
assert(!selectMonthlyMarketStories(changed).some(story => story.id === 'monthly-drawdown-meta'));
assert.deepEqual(selectMonthlyMarketStories([]), []);
console.log('Sélection éditoriale : références, exclusions, calculs conservés et actualisation OK.');
