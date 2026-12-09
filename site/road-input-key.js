export function roadInputKey(w){
 let a=2166136261,b=5381
 for(const rows of [w.roads,w.buildings,w.water,w.waterways])for(const row of rows||[]){
  const s=JSON.stringify(row);for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b,33)^c}
 }
 return (a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0')
}
