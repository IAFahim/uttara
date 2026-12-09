const routes = Object.freeze({
  road: ['road', 'road'],
  home: ['lot', 'home'],
  shop: ['lot', 'shop'],
  mall: ['lot', 'mall'],
  park: ['lot', 'park'],
  clear: [null, 'clear'],
});

export const BUILD_BRUSHES = Object.freeze(Object.keys(routes));

const version = 1;
const maxEdits = 4096;
const maxSaveLength = 2_000_000;
const lotKinds = new Set(['home', 'shop', 'mall', 'park']);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const token = (x) => typeof x === 'string' && x.length > 0 && x.length <= 160
  && x.trim() === x && !/[\u0000-\u001f\u007f]/.test(x);
const shape = (x, keys) => x !== null && typeof x === 'object' && !Array.isArray(x)
  && Object.keys(x).length === keys.length && keys.every((k) => own(x, k));
const keyFor = (target, id) => target + '\0' + id;
const status = (ok, code) => Object.freeze({ ok, code });

function catalog(lots, roads) {
  const entries = new Map();
  for (const [target, items] of [['lot', lots], ['road', roads]]) {
    for (const item of items) {
      if (!item || !token(item.id)) throw new TypeError('Invalid admitted target ID');
      const key = keyFor(target, item.id);
      if (entries.has(key)) throw new TypeError('Duplicate admitted target ID');
      const allowed = target === 'road' ? ['road'] : item.allowed ?? [];
      if (!Array.isArray(allowed) || ![...allowed].every((kind) => target === 'road' ? kind === 'road' : lotKinds.has(kind))) {
        throw new TypeError('Invalid admitted footprint');
      }
      entries.set(key, {
        available: item.available === true && item.touching === false,
        touching: item.touching === true,
        occupied: target === 'lot' && item.occupied === true,
        allowed: new Set(allowed),
      });
    }
  }
  return entries;
}

export function createBuildDraft({
  sourceFingerprint, lotFingerprint, lots = [], roads = [], historyLimit = 64,
}) {
  if (!token(sourceFingerprint) || !token(lotFingerprint)) throw new TypeError('Expected source and lot fingerprints');
  if (!Number.isInteger(historyLimit) || historyLimit < 1 || historyLimit > 256) throw new RangeError('Invalid history limit');
  const entries = catalog(lots, roads);
  let selected = null;
  let edits = new Map();
  let past = [];
  let future = [];

  const editFor = (edit) => Object.freeze({ ...edit, provenance: 'draft' });
  const orderedEdits = () => [...edits.keys()].sort().map((key) => editFor(edits.get(key)));
  const existing = (map, key) => map.get(key)?.kind ?? null;
  const set = (map, { target, id }, kind) => {
    const key = keyFor(target, id);
    if (kind === null) map.delete(key);
    else map.set(key, { target, id, kind });
  };
  const validTarget = (target, id) => (target === 'lot' || target === 'road') && token(id);
  const canPaint = (admitted, kind) => admitted?.available === true && (admitted.allowed.has(kind) || kind === 'clear');
  const canClear = (admitted, before) => before !== null || admitted.occupied;
  const validKind = (target, id, kind) => validTarget(target, id) && canPaint(entries.get(keyFor(target, id)), kind);

  function select(brush) {
    if (typeof brush !== 'string' || !own(routes, brush)) return status(false, 'unknown-brush');
    if (selected === brush) return status(false, 'no-op');
    selected = brush;
    return status(true, 'selected');
  }

  function apply(command) {
    if (selected === null) return status(false, 'no-brush');
    if (!command || !validTarget(command.target, command.id)) return status(false, 'invalid-target');
    const { target, id } = command;
    const [domain, kind] = routes[selected];
    if (domain !== null && domain !== target) return status(false, 'wrong-target-type');
    const key = keyFor(target, id);
    const admitted = entries.get(key);
    if (!admitted) return status(false, 'unknown-target');
    if (admitted.touching) return status(false, 'touching');
    if (!admitted.available) return status(false, 'unavailable');
    if (!canPaint(admitted, kind)) return status(false, 'footprint-does-not-fit');
    const before = existing(edits, key);
    if (before === kind || (kind === 'clear' && !canClear(admitted, before))) return status(false, 'no-op');
    if (before === null && edits.size >= maxEdits) return status(false, 'draft-full');
    const op = { target, id, before, after: kind };
    set(edits, op, op.after);
    past.push(op);
    if (past.length > historyLimit) past.shift();
    future = [];
    return status(true, 'applied');
  }

  function undo() {
    const op = past.pop();
    if (!op) return status(false, 'no-op');
    set(edits, op, op.before);
    future.push(op);
    return status(true, 'undone');
  }

  function redo() {
    const op = future.pop();
    if (!op) return status(false, 'no-op');
    set(edits, op, op.after);
    past.push(op);
    return status(true, 'redone');
  }

  function reset() {
    if (!edits.size && !past.length && !future.length) return status(false, 'no-op');
    edits.clear();
    past = [];
    future = [];
    return status(true, 'reset');
  }

  function snapshot() {
    return Object.freeze({
      selected, canUndo: past.length > 0, canRedo: future.length > 0, edits: Object.freeze(orderedEdits()),
    });
  }

  function save() {
    const clean = orderedEdits().map(({ target, id, kind }) => ({ target, id, kind }));
    return JSON.stringify({ version, sourceFingerprint, lotFingerprint, selected, edits: clean, past, future });
  }

  function load(serialized) {
    if (typeof serialized !== 'string' || serialized.length > maxSaveLength) return status(false, 'invalid-draft');
    let parsed;
    try { parsed = JSON.parse(serialized); }
    catch { return status(false, 'invalid-draft'); }
    if (!shape(parsed, ['version', 'sourceFingerprint', 'lotFingerprint', 'selected', 'edits', 'past', 'future'])
      || parsed.version !== version) return status(false, 'invalid-draft');
    if (parsed.sourceFingerprint !== sourceFingerprint || parsed.lotFingerprint !== lotFingerprint) return status(false, 'different-map');
    if ((parsed.selected !== null && (typeof parsed.selected !== 'string' || !own(routes, parsed.selected)))
      || ![parsed.edits, parsed.past, parsed.future].every(Array.isArray)
      || parsed.edits.length > maxEdits || parsed.past.length + parsed.future.length > historyLimit) return status(false, 'invalid-draft');

    const next = new Map();
    for (const row of parsed.edits) {
      if (!shape(row, ['target', 'id', 'kind']) || !validKind(row.target, row.id, row.kind)) return status(false, 'invalid-draft');
      const key = keyFor(row.target, row.id);
      if (next.has(key)) return status(false, 'invalid-draft');
      set(next, row, row.kind);
    }

    const validOp = (op) => shape(op, ['target', 'id', 'before', 'after'])
      && op.before !== op.after && validKind(op.target, op.id, op.after)
      && (op.before === null || validKind(op.target, op.id, op.before))
      && (op.after !== 'clear' || canClear(entries.get(keyFor(op.target, op.id)), op.before));
    const consistent = (ops, backwards) => {
      const check = new Map(next);
      for (let i = ops.length - 1; i >= 0; i--) {
        const op = ops[i];
        if (!validOp(op) || existing(check, keyFor(op.target, op.id)) !== (backwards ? op.after : op.before)) return false;
        set(check, op, backwards ? op.before : op.after);
        if (check.size > maxEdits) return false;
      }
      return true;
    };
    if (!consistent(parsed.past, true) || !consistent(parsed.future, false)) return status(false, 'invalid-draft');

    selected = parsed.selected;
    edits = next;
    past = parsed.past;
    future = parsed.future;
    return status(true, 'loaded');
  }

  return Object.freeze({ select, apply, undo, redo, reset, snapshot, save, load });
}
