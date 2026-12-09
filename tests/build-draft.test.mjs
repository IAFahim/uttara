import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const source = await readFile(new URL('../site/build-draft.js', import.meta.url), 'utf8');
const loadModule = (code) => import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
const { createBuildDraft, BUILD_BRUSHES } = await loadModule(source);
const lot = (id) => ({ target: 'lot', id });
const road = (id) => ({ target: 'road', id });
const makeOptions = () => ({
  sourceFingerprint: 'source-v1',
  lotFingerprint: 'plots-v1',
  lots: [
    { id: 'L-09', available: true, touching: false, occupied: true, allowed: ['home', 'shop', 'park'] },
    { id: 'L-12', available: true, touching: false, allowed: ['home', 'shop', 'mall', 'park'] },
    { id: 'L-touch', available: true, touching: true, allowed: ['home', 'shop', 'mall'] },
    { id: 'L-away', available: false, touching: false, allowed: ['home', 'shop'] },
    { id: 'L-unknown-boundary', available: true, allowed: ['home'] },
    { id: 'cross-domain', available: true, touching: false, allowed: ['home'] },
  ],
  roads: [
    { id: 'R-08', available: true, touching: false, occupied: true },
    { id: 'R-overlap', available: true, touching: true },
    { id: 'cross-domain', available: true, touching: false },
  ],
});
const make = (overrides) => createBuildDraft({ ...makeOptions(), ...overrides });
const op = (draft, brush, target) => { draft.select(brush); return draft.apply(target); };
const kinds = (draft) => draft.snapshot().edits.map((row) => row.kind);

function expectShop(create) {
  const draft = create(makeOptions());
  assert.equal(op(draft, 'shop', lot('L-09')).code, 'applied');
  assert.deepEqual(draft.snapshot().edits, [{ target: 'lot', id: 'L-09', kind: 'shop', provenance: 'draft' }]);
}

test('explicit brushes give distinguishable edits and action target types', () => {
  assert.deepEqual([...BUILD_BRUSHES], ['road', 'home', 'shop', 'mall', 'park', 'clear']);
  expectShop(createBuildDraft);
  const draft = make();
  assert.equal(draft.apply(lot('L-12')).code, 'no-brush');
  for (const kind of ['home', 'shop', 'mall', 'park', 'clear']) {
    assert.equal(op(draft, kind, lot('L-12')).code, 'applied');
    assert.deepEqual(kinds(draft), [kind]);
  }
  assert.equal(draft.apply(lot('L-12')).code, 'no-op');
  assert.equal(op(draft, 'road', lot('L-12')).code, 'wrong-target-type');
  assert.equal(draft.apply(road('R-08')).code, 'applied');
  assert.equal(op(draft, 'home', road('R-08')).code, 'wrong-target-type');
  assert.equal(op(draft, 'clear', road('R-08')).code, 'applied');
  assert.deepEqual(kinds(draft), ['clear', 'clear']);
});

test('wrong shop mapping is caught by identical production shop assertions', async () => {
  const planted = source.replace("  shop: ['lot', 'shop'],", "  shop: ['lot', 'home'],");
  assert.notEqual(planted, source, 'the targeted mutation must actually be planted');
  const mutant = await loadModule(planted);
  assert.throws(() => expectShop(mutant.createBuildDraft), { code: 'ERR_ASSERTION' });
});

test('unknown brush/target, unverified geometry, touching, unavailable, invalid mall and no-op fail without edits', () => {
  const draft = make();
  assert.equal(draft.select('mall').code, 'selected');
  assert.equal(draft.select('__proto__').code, 'unknown-brush');
  assert.equal(draft.snapshot().selected, 'mall');
  assert.equal(draft.apply(lot('L-09')).code, 'footprint-does-not-fit');
  assert.equal(draft.apply(lot('L-touch')).code, 'touching');
  assert.equal(draft.apply(lot('L-away')).code, 'unavailable');
  assert.equal(draft.apply(lot('L-unknown-boundary')).code, 'unavailable');
  assert.equal(draft.apply(lot('L-missing')).code, 'unknown-target');
  assert.equal(draft.apply({ target: 'building', id: 'L-12' }).code, 'invalid-target');
  assert.equal(draft.apply({ target: 'lot', id: 'L-12\0x' }).code, 'invalid-target');
  assert.equal(op(draft, 'road', road('R-overlap')).code, 'touching');
  assert.equal(op(draft, 'clear', lot('L-12')).code, 'no-op');
  assert.equal(op(draft, 'clear', road('R-08')).code, 'no-op');
  assert.deepEqual(draft.snapshot().edits, []);
  assert.equal(draft.snapshot().canUndo, false);
  assert.equal(op(draft, 'clear', lot('L-09')).code, 'applied');
});

test('draft actions and serialized rows cannot overwrite source facts, road IDs stay in their own domain', () => {
  const options = makeOptions();
  for (const item of [...options.lots, ...options.roads]) {
    if (item.allowed) Object.freeze(item.allowed);
    Object.freeze(item);
  }
  Object.freeze(options.lots);
  Object.freeze(options.roads);
  Object.freeze(options);
  const original = JSON.stringify(options);
  const draft = createBuildDraft(options);
  assert.equal(op(draft, 'home', { ...lot('cross-domain'), label: 'not real', position: [0, 0], source: 'invented' }).ok, true);
  assert.equal(op(draft, 'road', { ...road('cross-domain'), source: 'invented', sourceFingerprint: 'wrong' }).ok, true);
  assert.deepEqual(draft.snapshot().edits, [
    { target: 'lot', id: 'cross-domain', kind: 'home', provenance: 'draft' },
    { target: 'road', id: 'cross-domain', kind: 'road', provenance: 'draft' },
  ]);
  assert.throws(() => { draft.snapshot().edits[0].kind = 'road'; }, TypeError);
  assert.ok(!/invented|label|position/.test(draft.save()));
  assert.equal(JSON.stringify(options), original);
});

test('admission is copied before caller can mutate it and rejects duplicate stable IDs', () => {
  const options = makeOptions();
  const draft = createBuildDraft(options);
  options.lots[0].allowed.push('mall');
  options.lots[2].touching = false;
  assert.equal(op(draft, 'mall', lot('L-09')).code, 'footprint-does-not-fit');
  assert.equal(draft.apply(lot('L-touch')).code, 'touching');
  options.lots.push(options.lots[0]);
  assert.throws(() => createBuildDraft(options), /Duplicate/);
});

test('persistence preserves operation history, clear, undo/redo and branches transactionally', () => {
  const first = make({ historyLimit: 3 });
  assert.equal(op(first, 'home', lot('L-09')).ok, true);
  assert.equal(op(first, 'shop', lot('L-09')).ok, true);
  assert.equal(op(first, 'road', road('R-08')).ok, true);
  assert.equal(op(first, 'clear', lot('L-09')).ok, true);
  assert.equal(first.undo().code, 'undone');
  assert.deepEqual(kinds(first), ['shop', 'road']);
  const saved = first.save();
  const second = make({ historyLimit: 3 });
  assert.equal(second.load(saved).code, 'loaded');
  assert.equal(second.save(), saved);
  assert.equal(second.redo().code, 'redone');
  assert.deepEqual(kinds(second), ['clear', 'road']);
  assert.equal(second.undo().code, 'undone');
  assert.equal(second.undo().code, 'undone');
  assert.equal(second.undo().code, 'undone');
  assert.equal(second.undo().code, 'no-op');
  assert.deepEqual(kinds(second), ['home'], 'history eviction must not drop the live edit');
  assert.equal(op(second, 'park', lot('L-09')).code, 'applied');
  assert.equal(second.redo().code, 'no-op');
  assert.equal(second.reset().code, 'reset');
  assert.equal(second.reset().code, 'no-op');
  assert.deepEqual(kinds(second), []);
});

test('wrong fingerprints, malformed rows and disconnected history cannot partially replace the draft', () => {
  const draft = make();
  assert.equal(op(draft, 'shop', lot('L-09')).ok, true);
  const saved = draft.save();
  for (const key of ['sourceFingerprint', 'lotFingerprint']) {
    const wrong = JSON.parse(saved);
    wrong[key] = 'stale';
    assert.equal(draft.load(JSON.stringify(wrong)).code, 'different-map');
    assert.equal(draft.save(), saved);
  }
  const invalid = [
    (x) => { x.edits[0].kind = 'mall'; },
    (x) => { x.edits[0].kind = 'road'; },
    (x) => { x.edits[0].id = 'L-touch'; },
    (x) => { x.edits[0].id = 'L-missing'; },
    (x) => { x.edits.push({ ...x.edits[0] }); },
    (x) => { x.edits[0].source = 'fabricated'; },
    (x) => { x.past[0].after = 'home'; },
    (x) => { x.past[0].before = 'shop'; },
    (x) => { x.future.push({ target: 'lot', id: 'L-09', before: 'home', after: 'park' }); },
    (x) => { x.selected = '__proto__'; },
    (x) => { x.version++; },
  ];
  for (const mutate of invalid) {
    const data = JSON.parse(saved);
    mutate(data);
    assert.equal(draft.load(JSON.stringify(data)).code, 'invalid-draft', mutate.toString());
    assert.equal(draft.save(), saved);
  }
  assert.equal(draft.load('{').code, 'invalid-draft');
  assert.equal(draft.load(null).code, 'invalid-draft');
  assert.equal(draft.save(), saved);
});

test('same admitted set and commands produce deterministic scenario regardless of catalog input ordering', () => {
  const a = make();
  const options = makeOptions();
  options.lots.reverse();
  options.roads.reverse();
  const b = createBuildDraft(options);
  for (const draft of [a, b]) {
    op(draft, 'park', lot('L-12'));
    op(draft, 'shop', lot('L-09'));
    op(draft, 'road', road('R-08'));
  }
  assert.deepEqual(a.snapshot(), b.snapshot());
  assert.equal(a.save(), b.save());
});
