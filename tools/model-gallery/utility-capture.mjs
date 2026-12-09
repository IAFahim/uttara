export async function createUttaraRenderer(canvas){
  const elements={},started=Promise.withResolvers(),doc=globalThis.document,uniforms=new Map(),camera={},stats={}
  const source=canvas.getContext('webgl')
  canvas.getContext=()=>new Proxy(source,{get(gl,key){
    if(key==='getUniformLocation')return (p,n)=>{const loc=gl[key](p,n);uniforms.set(loc,n);return loc}
    if(key==='uniform3fv')return (loc,v)=>{camera[uniforms.get(loc)]=v;gl[key](loc,v)}
    if(key==='drawElements')return (...args)=>{stats.triangles=args[1]/3;stats.drawCalls=1;gl[key](...args)}
    return gl[key]
  }})
  const button=id=>({click(){this.onclick();if(id==='#street')started.resolve()}})
  Object.assign(elements,{canvas,'#wires':{checked:true},'#street':button('#street'),'#overview':button('#overview'),'#failure':{set textContent(message){started.reject(Error(message))}}})
  doc.querySelector=selector=>elements[selector]
  for(const event of ['pointerdown','pointermove','pointercancel'])canvas.addEventListener(event,()=>{})
  await import('../../site/utility-study-view.js')
  await started.promise
  return {focus(x,z,{street}){elements[street?'#street':'#overview'].click()},setMode(){},getPose(){const [x,y,z]=camera.uEye,f=camera.uForward;return {x,y,z:-z,heading:Math.atan2(f[0],-f[2])*180/Math.PI}},stats}
}
