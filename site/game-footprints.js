import {gameFootprintEstimates} from './data/game-footprint-estimates.js'

const byId=new Map(gameFootprintEstimates.map(r=>[r.id,r]))
export function gameFootprintFor(f){
 const r=byId.get(f?.id)
 return r&&f.osmId===r.id&&!f.holes?.length&&Array.isArray(f.pts)&&f.pts.length===r.original.length&&f.pts.every((p,i)=>Array.isArray(p)&&p.length===2&&p[0]===r.original[i][0]&&p[1]===r.original[i][1])?r:null
}
export const gameFacadePins=gameFootprintEstimates.filter(r=>r.wall).map(r=>[r.id,r.wall.edge,r.wall.t,0,r.result.flat().join(',')])
