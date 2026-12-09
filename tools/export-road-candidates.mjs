import { readFileSync } from 'node:fs'
import { once } from 'node:events'
import { makeFeatures, geometry,roadY } from '../site/render-geometry.js'
import { gameFootprintFor } from '../site/game-footprints.js'

const world=JSON.parse(readFileSync(new URL('../site/data/world.json',import.meta.url)))
const emit=async a=>{if(!process.stdout.write(JSON.stringify(a)+'\n'))await once(process.stdout,'drain')}
const corners=process.argv.includes('--fillets'),uncapped=process.argv.includes('--reserve-only'),actual=process.argv.includes('--rendered'),selection=actual?new Set(JSON.parse(readFileSync(0))):null
const src=actual||corners?null:makeFeatures(world,null,gameFootprintFor,'nominal'),fit=makeFeatures(world,null,gameFootprintFor,corners||uncapped?'reserve-only':actual?'display':'preferred')
function triangles(o,round=Math.fround){
 const m=geometry({features:[{...o,flyover:undefined}]},null,new Map()).main,t=[]
 for(let i=0;i<m.i.length;i+=3)t.push(m.i.slice(i,i+3).flatMap(k=>[round(m.v[k*11]),round(-m.v[k*11+2])]))
 return t
}
for(const g of fit.groups)if(g.layer==='roads')for(const o of g.features){
 if(o.f.tunnel&&o.f.tunnel!=='no'||o.f.layer<0)continue
 if(corners){if(!o.f.bridge&&!o.f.tunnel&&!o.f.layer)await emit([o.id,o.streetCorners??[],triangles({...o,streetCorners:undefined},x=>x)]);continue}
 if(actual){if(selection.has(o.id))await emit([o.id,triangles(o)]);continue}
 await emit([o.id,triangles(src.registry.get('roads:'+o.id)),triangles(o),[o.profile?.y?.at(0)??roadY(o.f),o.profile?.y?.at(-1)??roadY(o.f)].map(Math.fround)])
}
