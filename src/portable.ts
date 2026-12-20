import {profileOf,validProfile} from './profiles'
import {validImages} from './Gallery'
import {validGraph} from './structure'
import {uid,type Project,type Named,type Point} from './data'
const prefix='data:image/png;base64,'
async function embedded(url:string){
 if(url.startsWith(prefix))return url
 const response=await fetch(url)
 if(!response.ok)throw Error('Falta una textura local.')
 const blob=await response.blob()
 return new Promise<string>((resolve,reject)=>{
  const reader=new FileReader()
  reader.onload=()=>resolve(String(reader.result))
  reader.onerror=()=>reject(reader.error)
  reader.readAsDataURL(blob)
 })
}
export async function downloadProject(project:Project){
 const copy=structuredClone(project)
 for(const s of copy.systems)for(const w of s.worlds){
  w.profile??=profileOf(w)
  if(w.deferred)continue
  w.texture=await embedded(w.texture)
  w.mask=await embedded(w.mask)
 }
 const file=new Blob([JSON.stringify({format:'cosmology-engine',version:2,project:copy})],{type:'application/json'})
 const a=document.createElement('a')
 a.download=project.name.replace(/[^\p{L}\p{N} -]/gu,'_')+'.cosmos.json'
 a.href=URL.createObjectURL(file)
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function check(ok:unknown):asserts ok {
 if(!ok)throw Error('El proyecto contiene datos incompletos o incompatibles.')
}
function named(o:Named){
 check(o.favorite===undefined||typeof o.favorite==='boolean')
 check(validImages(o.images))
 for(const v of [o.composition,o.fact])check(v===undefined||typeof v==="string"&&v.length<=500)
 check(typeof o.name==='string'&&o.name.trim()&&o.name.length<=80&&typeof o.description==='string'&&o.description.length<=4000)
}
function point(o:Point){
 check(Number.isFinite(o.lat)&&Math.abs(o.lat)<=90&&Number.isFinite(o.lng)&&Math.abs(o.lng)<=180)
}
async function dimensions(url:string){
 check(typeof url==='string'&&url.startsWith(prefix+'iVBORw0KGgo'))
 const header=atob(url.slice(prefix.length,prefix.length+32))
 const view=new DataView(Uint8Array.from(header,c=>c.charCodeAt(0)).buffer)
 const width=view.getUint32(16)
 check([1024,2048,4096].includes(width)&&view.getUint32(20)===width/2)
 const img=new Image()
 img.src=url
 await img.decode()
 check(img.naturalWidth===width&&img.naturalHeight===width/2)
 return width
}
export async function importProject(file:File){
 const {format,version,project}=JSON.parse(await file.text()) as {format:string,version:number,project:Project}
 if(format!=='cosmology-engine'||![1,2].includes(version))throw Error('Se requiere un proyecto .cosmos.json de versión 1 o 2.')
 named(project)
 check(project.symbolic===undefined||typeof project.symbolic==='boolean')
 check(Array.isArray(project.systems))
 const ids=new Set<string>()
 function unique(id:string){check(typeof id==='string'&&id.length>0&&id.length<100&&!ids.has(id));ids.add(id)}
 for(const s of project.systems){
  if(s.sun)named(s.sun)
  check(s.light===undefined||['gold','red','blue'].includes(s.light));named(s);unique(s.id);check(Array.isArray(s.worlds))
  for(const w of s.worlds){
   named(w);unique(w.id)
   check(w.profile===undefined||validProfile(w.profile))
   for(const hex of [w.bakedColor,w.bakedLiquid])check(hex===undefined||typeof hex==='string'&&/^#[0-9a-f]{6}$/i.test(hex))
   check(Number.isFinite(w.radius)&&w.radius>0&&Number.isSafeInteger(w.seed))
   check(Array.isArray(w.continents)&&Array.isArray(w.cities))
   check(w.surface===undefined||['mineral','volcanic','temperate','desert','giant','rings','ice'].includes(w.surface))
   const regions=w.regions??[],pois=w.pois??[]
   check(Array.isArray(regions)&&Array.isArray(pois))
   const codes=new Set<number>()
   for(const r of regions){
    check(r.kind===undefined||['admin','natural','country','custom'].includes(r.kind))
    named(r);unique(r.id)
    check(Number.isInteger(r.continent)&&!!w.continents[r.continent]&&Number.isInteger(r.code)&&r.code>0&&r.code<256&&!codes.has(r.code))
    codes.add(r.code)
   }
   for(const p of pois){
    named(p);unique(p.id);point(p);check(p.kind===undefined||typeof p.kind==='string'&&p.kind.length<=40)
    check(Number.isInteger(p.region)&&(p.region>=0||p.region<0&&['ocean','sea','lake'].includes(p.kind??''))&&(!p.cityId||w.cities.some(c=>c.id===p.cityId&&c.region===p.region)))
   }
   for(const p of [...pois,...w.cities])check(!p.areaId||regions.some(a=>a.id===p.areaId&&a.continent===p.region))
   if(w.deferred!==undefined){
    check(w.deferred===true&&w.texture===''&&w.mask===''&&!w.cities.length&&!w.continents.length)
    check(['continents','archipelago','pangaea'].includes(w.template!)&&Number.isFinite(w.landFraction)&&w.landFraction!>0&&w.landFraction!<1)
    continue
   }
   w.continents.forEach((c,i)=>{named(c);point(c);check(c.id===i&&Number.isFinite(c.areaKm2)&&Number.isFinite(c.extreme))})
   for(const c of w.cities){named(c);point(c);unique(c.id);check(typeof c.capital==='boolean'&&Number.isInteger(c.region)&&c.region>=0)}
   check(await dimensions(w.texture)===await dimensions(w.mask))
  }
 }
 if(version===1){project.nodes=[];delete project.focus}
 check(Array.isArray(project.nodes))
 for(const n of project.nodes){named(n);unique(n.id)}
 check(validGraph(project))
 project.id=uid()
 return project
}
