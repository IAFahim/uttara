export const SURFACES = Object.freeze(['asphalt','mud','concrete'])
export function readOverrides(input, world) {
  if (!input || input.version !== 1 || !input.surfaces || Array.isArray(input.surfaces) || typeof input.surfaces !== 'object') {
    throw new Error('Choose an Uttara surface-overrides JSON file.')
  }
  if (world.origin && (!input.origin || ['lat','lon'].some(k=>!Number.isFinite(input.origin[k])||Math.abs(input.origin[k]-world.origin[k])>1e-8))) {
    throw new Error('The edits use a different map origin.')
  }
  const ids = new Set(world.roads.map(x=>String(x.id??x.osmId??'')))
  const output = Object.create(null)
  let ignored = 0
  for(const [id,value] of Object.entries(input.surfaces)) {
    if(ids.has(id)&&SURFACES.includes(value))output[id]=value
    else ignored++
  }
  return {surfaces:output,ignored}
}
