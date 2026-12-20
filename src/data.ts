import landforms from './sample-landforms.json'
import {profileOf} from './profiles'
import type {PlanetProfile} from './profiles'
import {template,defaultId,makeStarter} from './localTemplate'
import type {Structure} from './structure'
import oria from './oria.json'
import lyra from './lyra.json'

export type Named={procedural?:boolean,favorite?:boolean,images?:string[],composition?:string,fact?:string,name:string,description:string}
export type Point={lat:number,lng:number}
export type City=Named & Point & {tier?:'town'|'village'|'city',areaId?:string,id:string,region:number,capital:boolean}
export type Continent=Named & Point & {id:number,areaKm2:number,extreme:number}
export type Area=Named & {kind?:'admin'|'country'|'natural'|'custom',id:string,continent:number,code:number}
export type POI=Named & Point & {kind?:string,id:string,region:number,areaId?:string,cityId?:string}
export type World=Named & {atlasVersion?:number,profile?:PlanetProfile,bakedColor?:string,bakedLiquid?:string,regions?:Area[],pois?:POI[],surface?:string,id:string,deferred?:boolean,seed:number,radius:number,texture:string,mask:string,continents:Continent[],cities:City[],territories?:boolean,template?:string,landFraction?:number}
export type System=Named & {sun?:Named,id:string,light?:"gold"|"red"|"blue",galaxy?:string,worlds:World[]}
export type Project=Named & {id:string,symbolic?:boolean,illustrative?:boolean,nodes?:Structure[],focus?:string,systems:System[]}
export type Selection=number|string|null
export type Location=Point & {region:number,code?:number}
export const uid=()=>crypto.randomUUID()
export const initial={lat:-23,lng:-18,zoom:1,angle:0,pitch:.55,panX:0,panY:0,focus:"",systemZoom:1}
export const coordinates=(lat:number,lng:number)=>Math.abs(lat).toFixed(2)+'° '+(lat<0?'S':'N')+'   '+Math.abs(lng).toFixed(2)+'° '+(lng<0?'O':'E')
export function example(names=['Continente austral','Continente boreal','Continente oriental']):Project {
 return {id:'demo',name:'Atlas de ejemplo',description:'',systems:[{id:'helia',name:'Helia',description:'',worlds:[
  {id:'oria',name:'Oria',description:'',seed:741203,radius:6371,texture:'./oria.png',mask:'./mask.png',
   continents:oria.continents.map(c=>({...c,description:'',name:names[c.id]})),
   cities:oria.cities.map(c=>({...c,id:uid(),description:''}))},
  {id:'lyra',name:'Lyra',description:'',seed:880043,radius:4800,texture:'./lyra.png',mask:'./lyra-mask.png',
   continents:lyra.map(c=>({...c,description:'',name:'Continente '+(c.id+1)})),cities:[]}
 ]}]}
}

// El almacén original conserva oria-741203 para migrar los nombres de la fase 1.
export type Catalog=Record<string,string>
export type Library={project:Project,catalog:Catalog}
const db=new Promise<IDBDatabase>((resolve,reject)=>{
 const req=indexedDB.open('cosmology-engine',1)
 req.onupgradeneeded=()=>req.result.createObjectStore('names')
 req.onerror=()=>reject(req.error)
 req.onsuccess=()=>resolve(req.result)
})
async function read<T>(key:string):Promise<T|undefined>{
 const store=(await db).transaction('names').objectStore('names')
 return new Promise((resolve,reject)=>{
  const request=store.get(key)
  request.onsuccess=()=>resolve(request.result)
  request.onerror=()=>reject(request.error)
 })
}
// Cache the untouched starter separately. Edits only touch project/<id>.
export async function starter(){
 const key='starter/'+defaultId
 const cached=await read<Project>(key)
 if(cached)return hydrate(cached)
 const fresh=hydrate(await makeStarter())
 const database=await db
 const tx=database.transaction('names','readwrite')
 const store=tx.objectStore('names')
 const request=store.get(key)
 return new Promise<Project>((resolve,reject)=>{
  request.onsuccess=()=>{if(!request.result)store.add(fresh,key)}
  tx.oncomplete=()=>resolve(request.result??fresh)
  tx.onabort=()=>reject(tx.error)
 })
}
function hydrate(project:Project){
 for(const s of project.systems)for(const w of s.worlds){
  w.profile??=profileOf(w)
  if(!w.atlasVersion&&w.seed===161247&&w.mask==='./mirintia/mask.png'&&w.texture==='./mirintia/terrain.png'){
   w.pois=[...(w.pois??[]),...landforms.map(p=>({...p,id:uid(),description:'Referencia física procedural. Sin ratificar.',procedural:true,areaId:w.regions?.find(a=>a.id===p.areaId)?.id}))]
   w.atlasVersion=1
  }
 }
 return project
}
const activeKey=defaultId==='local-starter-110'?'active/local-starter-1':'active'
export async function load(id?:string):Promise<Library>{
 const catalog=await read<Catalog>('catalog')??{}
 if(!catalog.demo&&(await read('oria-741203')||await read('project/demo')))catalog.demo='Atlas de ejemplo'
 if(template){
  if(catalog['local-starter-1']===template.name)catalog['local-starter-1']+=' · 4.1'
  for(const legacy of ['local-starter-51','public-starter-1'])if(catalog[legacy]===template.name)catalog[legacy]+=' · 1.0'
  catalog[defaultId]??=template.name
 }
 const current=id??await read<string>(activeKey)??(template?defaultId:'demo')
 const project=await read<Project>('project/'+current)??(current!==defaultId&&/^(local|public)-starter-/.test(current)?await read<Project>('starter/'+current):undefined)??(current===defaultId&&template?await starter():example(await read<string[]>('oria-741203')))
 for(const s of project.systems)for(const w of s.worlds){
  for(const key of ['texture','mask'] as const)
   if(/^\/(oria|mask|lyra|lyra-mask)\.png$/.test(w[key]))w[key]='.'+w[key]
 }
 project.nodes??=[]
 return {project:hydrate(project),catalog}
}
export async function persist({project,catalog}:Library){
 const tx=(await db).transaction('names','readwrite')
 const store=tx.objectStore('names')
 store.put(project,'project/'+project.id)
 const existing=store.get('catalog')
 existing.onsuccess=()=>store.put({...catalog,...existing.result,[project.id]:project.name},'catalog')
 store.put(project.id,activeKey)
 return new Promise<void>((resolve,reject)=>{
  tx.oncomplete=()=>resolve()
  tx.onabort=()=>reject(tx.error)
 })
}
