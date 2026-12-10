export const VOXEL_HEIGHT = 3.2
export const VOXEL_MAX_LEVEL = 9
export const VOXEL_SWATCHES = Object.freeze(['residence', 'shop', 'apartment', 'mall', 'green', 'open'])
export const isGroundPlace = s => s === 'green' || s === 'open'

const LEVELS = VOXEL_MAX_LEVEL + 1
const STORE = 'uttara.painter.voxels.v1'
const validText = (v, limit) => typeof v === 'string' && v.length > 0 && v.length <= limit
const validLevel = n => Number.isInteger(n) && n >= 0 && n < LEVELS
const validEdge = n => Number.isInteger(n) && n >= 0 && n < 4
const order = (a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0

function hash(s) {
 let h = 2166136261
 for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
 return h >>> 0
}

function same(a, b) {
 if (a.size !== b.size) return false
 for (const [key, value] of a) if (b.get(key) !== value) return false
 return true
}

function makeSeed(cells, places) {
 const seed = new Map(), blocks = new Map()
 for (const c of cells) {
  const b = blocks.get(c.blockId) ?? {x:0, count:0, min:Infinity, max:-Infinity}
  b.x += c.centroid?.[0] ?? c.corners?.[0]?.[0] ?? 0
  b.count++
  b.min = Math.min(b.min, c.col)
  b.max = Math.max(b.max, c.col)
  blocks.set(c.blockId, b)
 }
 const pair = [...blocks.values()].sort((a,b) => a.x/a.count - b.x/b.count)
 for (const c of cells) {
  const {row,col} = c, b = blocks.get(c.blockId), h = hash(c.id)
  if (row >= 2 && row <= 3 && col >= 2 && col <= 3) continue
  const fronts = pair.length === 2 && row >= 1 && row <= 4 && row !== 3 && col === (b === pair[0] ? b.max : b.min)
  const shop = fronts || row === 0 && col % 3 !== 2
  const tall = !shop && (row < 2 && col % 3 === 2 || row === 3 && col < 2)
  if (!shop && !tall && (row + col) % 5 === 1) continue
  const floors = shop ? 1 + h % 2 : tall ? 6 + h % 2 : 3 + h % 2
  for (let n = 0; n < floors; n++)
   seed.set(places.get(c.id) * LEVELS + n, shop ? n === 0 ? 'shop' : 'residence' : tall ? 'apartment' : 'residence')
 }
 return seed
}

export function createVoxelPainter(cells, options = {}) {
 const grid = [...cells].sort(order), places = new Map(), neighbors = [], edges = new Map()
 for (let i = 0; i < grid.length; i++) {
  const {id,blockId,cornerIds} = grid[i]
  if (!validText(id, 240) || places.has(id) || !validText(blockId, 240) ||
      !Array.isArray(cornerIds) || cornerIds.length !== 4 || new Set(cornerIds).size !== 4 ||
      !cornerIds.every(v => validText(v, 240))) throw new TypeError('Invalid voxel cell topology')
  places.set(id, i)
  neighbors.push([null,null,null,null])
  for (let e = 0; e < 4; e++) {
   const a = cornerIds[e], b = cornerIds[(e+1)%4]
   const key = JSON.stringify(a < b ? [blockId,a,b] : [blockId,b,a])
   if (!edges.has(key)) { edges.set(key, [i,e]); continue }
   const other = edges.get(key)
   if (!other) throw new TypeError('A voxel edge has more than two cells')
   neighbors[i][e] = grid[other[0]]
   neighbors[other[0]][other[1]] = grid[i]
   edges.set(key, null)
  }
 }

 const signature = JSON.stringify(grid.map(c => [c.id,c.blockId,c.row,c.col,c.cornerIds,c.corners]))
 const revision = options.revision ?? 'sector3-voxels-v1-' + hash(signature).toString(16).padStart(8,'0')
 if (!validText(revision, 120)) throw new TypeError('Invalid voxel revision')
 const maxHistory = Number.isInteger(options.historyLimit) ? Math.max(1,Math.min(64,options.historyLimit)) : 48
 const {storage,legacyStorageKey}=options, storageKey=options.storageKey??STORE
 const onChange = typeof options.onChange === 'function' ? options.onChange : () => {}
 const baseline = options.seed === false || Array.isArray(options.seed) ? new Map() : makeSeed(grid, places)
 if(Array.isArray(options.seed)){
  if(options.seed.length>grid.length*LEVELS)throw new TypeError('Invalid map seed')
  for(const row of options.seed){
   const k=key(row?.cellId,row?.level)
   if(k<0||!VOXEL_SWATCHES.includes(row.swatch)||baseline.has(k))throw new TypeError('Invalid map seed')
   baseline.set(k,row.swatch)
  }
 }
 if (!validGround(baseline)) throw new TypeError('Invalid map seed')
 const past = [], future = []
 let current = baseline, draft = null, status = storage ? 'empty' : 'disabled'
 const textLimit = 128 + JSON.stringify(revision).length + grid.reduce((n,c) => n + LEVELS * (JSON.stringify(c.id).length + 60), 0)

 function key(cellId, level) {
  return places.has(cellId) && validLevel(level) ? places.get(cellId) * LEVELS + level : -1
 }
 function hasUpper(state,base) {
  for (let i=1;i<LEVELS;i++) if (state.has(base+i)) return true
  return false
 }
 function validGround(state) {
  for (const [k,v] of state) if (isGroundPlace(v) && (k%LEVELS || hasUpper(state,k))) return false
  return true
 }
 function fits(state,k,brush) {
  if (k < 0) return false
  const old=state.get(k),level=k%LEVELS
  if (isGroundPlace(brush)) return level===0 && (!old || isGroundPlace(old)) && !hasUpper(state,k)
  return level===0 || !isGroundPlace(state.get(k-level))
 }
 function entries(state = draft ?? current) {
  return [...state].sort((a,b) => a[0]-b[0]).map(([k,swatch]) =>
   ({cellId:grid[Math.floor(k/LEVELS)].id, level:k%LEVELS, swatch}))
 }
 const exportState = () => JSON.stringify({version:1, revision, voxels:entries(current)})
 function decode(input) {
  const state = typeof input === 'string' ? input.length <= textLimit ? JSON.parse(input) : null : input
  if (!state || typeof state !== 'object' || Object.keys(state).length !== 3 ||
      state.version !== 1 || state.revision !== revision || !Array.isArray(state.voxels) ||
      state.voxels.length > grid.length * LEVELS) return null
  const decoded = new Map()
  for (const row of state.voxels) {
   if (!row || typeof row !== 'object' || Object.keys(row).length !== 3 || !VOXEL_SWATCHES.includes(row.swatch)) return null
   const k = key(row.cellId,row.level)
   if (k < 0 || decoded.has(k)) return null
   decoded.set(k,row.swatch)
  }
  return validGround(decoded) ? decoded : null
 }
 function load(input) {
  try { return decode(input) } catch { return null }
 }
 if (storage) {
  try {
   const saved = storage.getItem(storageKey)??(legacyStorageKey?storage.getItem(legacyStorageKey):null)
   if (saved != null) {
    const parsed = load(saved)
    if (parsed) { current = parsed; status = 'restored' } else status = 'invalid'
   }
  } catch { status = 'unavailable' }
 }
 function save() {
  if (!storage) return
  try { storage.setItem(storageKey,exportState()); status = 'saved' }
  catch { status = 'unavailable' }
 }
 function push(stack,state) {
  stack.push(state)
  if (stack.length > maxHistory) stack.shift()
 }
 function replace(state, notify = true) {
  if (same(current,state)) return false
  push(past,current)
  current = state
  future.length = 0
  save()
  if (notify) onChange()
  return true
 }
 function travel(from,to) {
  if (draft || !from.length) return false
  push(to,current)
  current = from.pop()
  save()
  onChange()
  return true
 }
 function removalStatus(k,state) {
  const old=state.get(k),level=k%LEVELS
  if(!old)return 'empty'
  const upper=level<LEVELS-1&&state.has(k+1)
  if(isGroundPlace(old)||level===0&&!upper)return 'safe'
  const building=i=>{const kind=state.get(i);return kind&&!isGroundPlace(kind)}
  function around(i,visit){
   const l=i%LEVELS
   if(l>0&&building(i-1))visit(i-1)
   for(const c of neighbors[(i-l)/LEVELS]){
    if(!c)continue
    const n=places.get(c.id)*LEVELS+l
    if(building(n))visit(n)
   }
   if(l<LEVELS-1&&building(i+1))visit(i+1)
  }
  const starts=[],queue=[],seen=new Set([k])
  const enqueue=i=>{if(!seen.has(i)){seen.add(i);queue.push(i)}}
  around(k,i=>starts.push(i))
  if(starts.length<2&&!upper)return 'safe'
  let anchored=level===0,detached=false
  for(const start of starts){
   if(seen.has(start))continue
   queue.length=0
   enqueue(start)
   let grade=false
   for(let i=0;i<queue.length;i++){
    const slot=queue[i]
    if(slot%LEVELS===0)grade=true
    around(slot,enqueue)
   }
   anchored||=grade
   detached||=!grade
   if(anchored&&detached)return 'unsupported-span'
  }
  return upper&&anchored?'supported-span':'safe'
 }
 const get = (cell,level) => (draft ?? current).get(key(cell,level)) ?? null
 const neighbor = (cell,edge) => validEdge(edge) ? neighbors[places.get(cell)]?.[edge] ?? null : null

 return {
  revision,
  get,
  entries: () => entries(),
  isBaseVoxel: (cellId,level,kind) => baseline.get(key(cellId,level))===kind,
  neighbor,
  target(hit,remove = false,brush) {
   if (!hit || !places.has(hit.cellId)) return null
   const {cellId,level,face,edge} = hit, state=draft??current
   const place=(cellId,level)=>{
    const k=key(cellId,level),old=state.get(k)
    return fits(state,k,brush) && (!old || isGroundPlace(old) && brush && old!==brush) ? {cellId,level} : null
   }
   if (face === 'ground') return remove ? null : place(cellId,0)
   const old=get(cellId,level)
   if (!(face === 'top' || face === 'side' && validEdge(edge)) || !old) return null
   if (remove) return {cellId,level}
   if (face==='top') return place(cellId,isGroundPlace(old)?0:level+1)
   const cell=neighbor(cellId,edge)
   return cell ? place(cell.id,level) : null
  },
  removalStatus: target=>removalStatus(target?key(target.cellId,target.level):-1,draft??current),
  apply(target,swatch) {
   if (!target || !(swatch === null || swatch === 'clear' || VOXEL_SWATCHES.includes(swatch))) return false
   const k = key(target.cellId,target.level), state = draft ?? current
   const value = swatch === 'clear' ? null : swatch
   if (k < 0 || value!==null && !fits(state,k,value) || (state.get(k) ?? null) === value) return false
   if (value===null && removalStatus(k,state)==='unsupported-span') return false
   const next = draft ?? new Map(current)
   if (value === null) next.delete(k); else next.set(k,value)
   if (!draft) return replace(next)
   onChange()
   return true
  },
  begin() {
   if (draft) return false
   draft = new Map(current)
   return true
  },
  commit() {
   if (!draft) return false
   const next = draft
   draft = null
   return replace(next,false)
  },
  cancel() {
   if (!draft) return false
   const changed = !same(current,draft)
   draft = null
   if (changed) onChange()
   return true
  },
  canUndo: () => !draft && past.length > 0,
  canRedo: () => !draft && future.length > 0,
  undo: () => travel(past,future),
  redo: () => travel(future,past),
  reset: () => draft ? false : replace(baseline),
  exportState,
  importState(input) {
   if (draft) return false
   const state = load(input)
   if (!state) return false
   replace(state)
   return true
  },
  storageStatus: () => status,
 }
}
