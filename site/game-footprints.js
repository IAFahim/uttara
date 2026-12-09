import {gameFootprintEstimates} from './data/game-footprint-estimates.js'

const byId=new Map(gameFootprintEstimates.map(r=>[r.id,r]))
export function gameFootprintFor(f){
 const r=byId.get(f?.id)
 return r&&f.osmId===r.id&&!f.holes?.length&&Array.isArray(f.pts)&&f.pts.length===r.original.length&&f.pts.every((p,i)=>Array.isArray(p)&&p.length===2&&p[0]===r.original[i][0]&&p[1]===r.original[i][1])?r:null
}
export const gameFacadePins=gameFootprintEstimates.filter(r=>r.wall).map(r=>[r.id,r.wall.edge,r.wall.t,0,r.result.flat().join(',')])
export function gameCutWall(o){
 const r=gameFootprintFor(o?.source)
 if(!r||r.wall?.localStrip!==true||r!==o.gameFootprintEstimate||r.id!==o.id||!Array.isArray(o.rr)||o.rr.length!==1)return null
 const p=o.rr[0]
 return o.f?.id===o.id&&o.f.osmId===o.id&&o.f.pts===r.result&&Array.isArray(p)&&p.length===r.result.length&&
  p.every((v,i)=>Array.isArray(v)&&v.length===2&&v[0]===r.result[i][0]&&v[1]===r.result[i][1])?r.wall:null
}
