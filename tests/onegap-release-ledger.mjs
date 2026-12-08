import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const read=p=>JSON.parse(readFileSync(p))
const base=read(new URL('./onegap-release-baseline.json',import.meta.url))
const next=read((process.argv[2]==='-'?0:process.argv[2])??new URL('../site/data/city-building-coverage.json',import.meta.url))
for(const k of ['worldSha256','blockAuditSha256','streetEvidenceSha256'])assert.equal(next[k],base[k])
const before=new Map(base.cells.map(c=>[c.tile.join(','),c]))
const ready=new Map([
 ['-18,1',['w587809878',0]],['-18,3',['w587809867',1]],['-17,-14',['w1044403369',1]],
 ['-17,-12',['w610766388',0]],['-17,0',['w592300034',1]],['-17,3',['w587809866',1]],
 ['-16,-14',['w1044403369',0]],['-16,-9',['w1443465043',1]],['-16,-8',['w502042984',1]],
 ['-13,1',['w587803032',1]],['-13,3',['w587803034',1]],['-12,-1',['w502028506',1]],
 ['-9,12',['w502049453',1]],['-9,13',['w502049453',0]],['-7,-2',['w1127330929',1,'plainMass']],
 ['-7,-1',['w1127330929',0,'plainMass']],['-6,8',['w1127348349',6]]
])
const indirect=new Map([
 ['-17,1',[1]],['-17,2',[0,{modeledParapetOnly:'w587809879'}]],['-16,-12',[1]],
 ['-15,-9',[0,{modeledFacade:'w1443465043'}]],['-6,-2',[0,undefined,'plainMass']]
])
assert.equal(before.size,ready.size+indirect.size)
for(const [k,old] of before){
 const expected=structuredClone(old),done=ready.get(k),spill=indirect.get(k)
 assert.ok(done||spill,k)
 const [id,owned,kind='modeledParapetOnly']=done??[null,spill[0],spill[2]]
 const n=k==='-6,8'?6:1
 expected.intersects.modeledFacade+=n;expected.intersects[kind]-=n
 expected.anchored.modeledFacade+=owned;expected.anchored[kind]-=owned
 if(done){expected.style='READY';expected.examples={modeledFacade:id}}
 else if(spill[1])Object.assign(expected.examples,spill[1])
 assert.deepEqual(next.cells.find(c=>c.tile.join(',')===k),expected,k)
}
const restored=next.cells.map(c=>before.get(c.tile.join(','))??c)
assert.equal(restored.length,1008)
assert.equal(createHash('sha256').update(JSON.stringify(restored)).digest('hex'),base.cellsSha256)
const s=structuredClone(base.summary)
for(const [k,n] of [['styleReadyCells',17],['anyFacadeCells',15],['withFacade',19],['withEstimatedFacade',19],['insetBuildings',19],['insetPanels',38],['mainTriangles',608]])s[k]+=n
s.classes.modeledFacade+=19;s.classes.modeledParapetOnly-=18;s.classes.plainMass--
assert.deepEqual(next.summary,s)
console.log('Exactly 22 rows changed, including 17 newly completed modeled-style cells.')
