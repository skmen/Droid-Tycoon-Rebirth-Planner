import test from 'node:test';
import assert from 'node:assert/strict';
import { changeCopy, collectionRows, emptyFilters, highestCopies, importCollection } from '../src/collection.js';
import { BUDGETS, cyclePlan, fusionScenario } from '../src/plannerLogic.js';
import { shoppingRows } from '../src/shoppingLogic.js';

const copy = (name, tier = 'DEFAULT') => ({ name, tier });
function rows(items, scope = 'Owned', filters = {}, query = '') {
  const uses = fusionScenario(1, highestCopies(items)).uses.filter(d => d.step > 25);
  return collectionRows(items, uses, scope, query, { ...emptyFilters, ...filters }, {});
}

test('shopping marks and saved fusions migrate without losing duplicates or Kyber colors', () => {
  const items = importCollection(['R9', 'R9:BI-BIT:47:0', 'R9:BI-BIT:47:0', 'bogus'], { 'LOW-MO': 'KYBER BLUE' });
  assert.deepEqual(items, [copy('LOW-MO','KYBER BLUE'), copy('R9'), copy('R9')]);
  const scenario = fusionScenario(1, highestCopies(items));
  assert.equal(scenario.outline[25].targets[1].via, 'LOW-MO');
  const list = shoppingRows(cyclePlan(1, 25, null, scenario).droids, items);
  assert.equal(list.find(d => d.name === 'R9').count, 2);
});

test('catalog presets apply to every match without editing inventory, Owned filters actual variants', () => {
  const items = [copy('RIC-1200','DIAMOND')];
  const filters = { type:'Worker', rarity:'MYTHIC', variant:'GALACTIC' };
  const matches = rows(items,'All droids',filters);
  assert.equal(matches.length, 5);
  assert.ok(matches.every(d => !d.count && d.tier === 'GALACTIC'));
  assert.equal(rows(items,'Owned',filters).length, 0);
  const updated = changeCopy(items, 'RIC-1200', null, 'GALACTIC');
  assert.equal(rows(updated,'Owned',filters).length, 1);
  assert.equal(rows(updated,'Owned',{},'ric-1200').find(d => d.tier === 'DIAMOND').action, 'Save for fusion');
  assert.equal(rows([],'All droids').length,96);
  assert.equal(rows([],'Fusions').length,22);
});

test('upgrading one copy preserves others and lowers the remaining budget', () => {
  const items = [copy('RIC-1200'),copy('RIC-1200')];
  const upgraded = changeCopy(items,'RIC-1200','DEFAULT','RAINBOW');
  assert.deepEqual(upgraded,[copy('RIC-1200','RAINBOW'),copy('RIC-1200')]);
  const scenario = fusionScenario(1,highestCopies(upgraded));
  assert.ok(scenario.budget.steps[25] < BUDGETS[0].steps[25]);
  assert.equal(cyclePlan(1,25,null,scenario).targets[2].ownedTier,'RAINBOW');
  assert.deepEqual(changeCopy(upgraded,'RIC-1200','DEFAULT',null),[copy('RIC-1200','RAINBOW')]);
});

test('reserve keepers, show recipe readiness, then release spare parts when output is owned', () => {
  const items = [copy('B-U4D'),copy('B-U4D'),copy('R7')];
  const action = () => rows(items).find(d => d.name === 'B-U4D').action;
  assert.equal(action(),'Save for fusion');
  items.push(copy('R7'));
  assert.equal(action(),'Fuse now');
  items.push(copy('FUS-3'));
  assert.equal(action(),'Sell ×2');
  assert.equal(rows(items).find(d => d.name === 'R7').action,'Sell ×1');
});

test('Kyber filter includes all colors and protects the highest copy', () => {
  const items = [copy('LOW-MO','KYBER GREEN'),copy('LOW-MO','KYBER YELLOW')];
  const matches = rows(items,'Owned',{ variant:'KYBER' });
  assert.equal(matches.length,2);
  assert.equal(matches.find(d => d.tier === 'KYBER GREEN').action,'Sell');
  assert.match(matches.find(d => d.tier === 'KYBER YELLOW').detail,/Covers LOADLIFTER/);
});

test('R7 catalog selection is independent of held variants and Owned groups exact tiers', () => {
  const items = [copy('R7','GALACTIC')];
  const catalog = list => collectionRows(list, [], 'All droids', 'R7', emptyFilters, { R7: 'STELLAR' });
  const [draft] = catalog(items);
  assert.equal(draft.tier, 'STELLAR');
  assert.equal(draft.count, 0);
  assert.equal(draft.breakdown, 'GALACTIC ×1');
  const both = changeCopy(items, draft.name, null, draft.tier);
  assert.equal(catalog(both)[0].breakdown, 'STELLAR ×1 · GALACTIC ×1');
  assert.equal(catalog(both)[0].total, 2);
  assert.deepEqual(rows(both,'Owned',{},'R7').map(d => [d.tier,d.count]).sort(),
    [['GALACTIC',1],['STELLAR',1]]);
  const upgraded = changeCopy(both,'R7','GALACTIC','STELLAR');
  assert.equal(catalog(upgraded)[0].breakdown, 'STELLAR ×2');
  assert.equal(rows(upgraded,'Owned',{},'R7').length, 1);
});

test('BB9 finds every fusion once, including recipes outside the cycle', () => {
  const recipes = ['HV-EE', 'QIK-BIT', 'RO-TOR'];
  const names = (scope, filters = {}) => rows([], scope, filters, ' bb9 ').map(d => d.name);
  assert.deepEqual(names('Fusions'), recipes);
  assert.deepEqual(names('All droids'), ['BB9', ...recipes, 'BB9000']);
  assert.deepEqual(names('All droids', { type: 'Fusion' }), recipes);
  assert.deepEqual(rows([copy('HV-EE'), copy('LOW-MO')], 'Owned', {}, 'bb9').map(d => d.name), ['HV-EE']);
  assert.ok(rows([], 'Fusions', {}, 'loadlift').some(d => d.name === 'LOW-MO'));
});
