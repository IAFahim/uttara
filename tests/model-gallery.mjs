import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
const url=path=>new URL('../site/'+path,import.meta.url)
const html=await readFile(url('models/index.html'),'utf8'),home=await readFile(url('index.html'),'utf8')
assert.match(home,/<a\b[^>]*href="\.\/models\/"[^>]*>Models<\/a>/)
assert.doesNotMatch(html,/<(?:script|canvas|iframe|video|object|embed)\b|\b(?:src|srcset)="(?:\/\/|https?:)/i)
const cards=[...html.matchAll(/<article>([\s\S]*?)<\/article>/g)].map(m=>m[1])
const identities=['Grand Zam Zam Tower','Uttara University permanent campus','Tropical Alauddin Tower','Bait Ur Rouf Mosque','Sector 18 Block A community hall','IUBAT academic building','Shanto-Mariam University of Creative Technology','Utility silhouette study']
const routes=['../landmark-study/','../uu-study/','../tropical-study/','../bait-study/','../sector18-study/','../#search','../#search','../utility-study.html']
assert.equal(cards.length,identities.length)
let firstBytes=0,allBytes=0
const hashes=new Set()
for(const [i,card] of cards.entries()){
  const n=String(i+1).padStart(2,'0'),details=card.match(/<details><summary>Reveal identity<\/summary>([\s\S]*?)<\/details>/)
  assert.ok(details&&details[1].includes(identities[i])&&details[1].includes('href="'+routes[i]+'"'))
  const visible=card.replace(details[0],'')
  for(const identity of identities)assert.ok(!visible.includes(identity),'identity leaks before reveal')
  assert.match(visible,/<img[^>]+alt="[^"]+"/)
  for(const [suffix,width,height] of [['',400,260],['-b',640,416]]){
    const file=n+suffix+'.webp'
    assert.ok(visible.includes((suffix?'href':'src')+'="./'+file+'"'))
    if(suffix)assert.ok(!html.includes('src="./'+file+'"'),'second angle must load only on request')
    const b=await readFile(url('models/'+file))
    assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.readUInt32LE(4)+8,b.length)
    assert.equal(b.toString('ascii',8,16),'WEBPVP8 ');assert.equal(b.readUInt16LE(26)&0x3fff,width);assert.equal(b.readUInt16LE(28)&0x3fff,height)
    assert.ok(b.length>1024)
    hashes.add(createHash('sha256').update(b).digest('hex'))
    allBytes+=b.length
    if(!suffix)firstBytes+=b.length
  }
}
assert.equal(hashes.size,16)
assert.ok(firstBytes<=96*1024&&allBytes<=300*1024,'gallery image budget exceeded')
console.log('8 static models, 16 distinct views; identity concealed; '+firstBytes+' initial image bytes, '+(allBytes-firstBytes)+' on demand')
