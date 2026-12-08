const idPattern=/^[wnr]\d+(?::[\w.-]+)*$/
const attached=new Set(['unique-cover','same-source-footprint'])
const kindOk=x=>typeof x==='string'&&x.length>0&&x.length<=80
const pointOk=(p,b)=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=b[0]-.2&&p[0]<=b[2]+.2&&p[1]>=b[1]-.2&&p[1]<=b[3]+.2
const lineOk=(p,b)=>Array.isArray(p)&&p.length>=2&&p.every(q=>pointOk(q,b))
export function indexStreetEvidence(data,world){
  const {bounds:b}=world
  const validHash=/^[0-9a-f]{64}$/
  if(data?.schema!=='uttara-street-evidence-v1'||!validHash.test(data.regionalInputSha256??'')||
    data.regionalInputSha256!==world.metadata?.regionalInputSha256||!Array.isArray(b)||b.length!==4||!b.every(Number.isFinite))return null
  if(!['shops','poles','lines','junctions'].every(k=>Array.isArray(data[k])))return null
  const ids=new Set(),byBuilding=new Map(),buildings=new Set((world.buildings??[]).map(f=>f.id))
  const shops=[]
  for(const s of data.shops){
    if(!s||typeof s.id!=='string'||!idPattern.test(s.id)||ids.has(s.id)||!kindOk(s.kind)||!pointOk(s.center,b)||
      (s.name!=null&&(typeof s.name!=='string'||s.name.length>180)))return null
    const mapsToBuilding=attached.has(s.attachment)
    if(mapsToBuilding?typeof s.buildingId!=='string'||!buildings.has(s.buildingId):!['ambiguous-cover','no-cover','non-ground-or-unknown-level'].includes(s.attachment)||s.buildingId!=null)return null
    if(mapsToBuilding){
      if(!byBuilding.has(s.buildingId))byBuilding.set(s.buildingId,[])
      byBuilding.get(s.buildingId).push(s)
    }
    ids.add(s.id)
    shops.push(s)
  }
  for(const rows of byBuilding.values())rows.sort((a,b)=>a.id.localeCompare(b.id,'en'))
  const layer=(rows,geom)=>{
    if(rows.length>250000)return false
    const seen=new Set()
    for(const x of rows){
      if(!x||typeof x.id!=='string'||!idPattern.test(x.id)||seen.has(x.id)||!kindOk(x.type)||!geom(x))return false
      seen.add(x.id)
    }
    return true
  }
  if(!layer(data.poles,x=>pointOk(x.pt,b))||!layer(data.lines,x=>lineOk(x.pts,b))||
    !layer(data.junctions,x=>x.pts?lineOk(x.pts,b):pointOk(x.center,b)))return null
  return {shops,byBuilding,poles:data.poles,lines:data.lines,junctions:data.junctions}
}
export function describeMappedHeight(f){
  if(!Number.isFinite(f.height)||f.height<=0)return null
  const metres=Math.round(f.height*10)/10+' m'
  if(f.heightReview)return 'Height estimate '+metres+' · conflicting map tags'
  if(f.heightSource==='height')return 'OSM-tagged height '+metres+' (not surveyed here)'
  if(f.heightSource==='levels-estimate')return 'Height estimate '+metres+' from tagged storeys'
  return 'Height estimate '+metres+' · no measured height'
}
