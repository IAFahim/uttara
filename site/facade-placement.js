export function stableFacadeEdges(edges,hasShops=false,maxEdges=2){
  const sorted=[...edges].sort((a,b)=>b.rank-a.rank||a.j-b.j)
  const street=hasShops?sorted.find(e=>e.roadClass&&e.faceDistance<=30&&e.clear>=.18):null
  const first=street??sorted[0]
  return first?[first,...sorted.filter(e=>e!==first)].slice(0,maxEdges):[]
}
