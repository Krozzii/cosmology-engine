import type {Named,Project,Point,System,World} from './data'
import type {Kind} from './structure'
import {bi} from './preferences'

export const categories=()=>({
 country:bi('Países','Countries'),natural:bi('Regiones naturales','Natural regions'),water:bi('Hidrografía','Hydrography'),island:bi('Islas y archipiélagos','Islands and archipelagos'),terrain:bi('Relieve','Landforms'),town:bi('Pueblos','Towns'),village:bi('Localidades','Villages'),
 outer:'Outerversal',higher:bi('Cosmologías superiores','Higher cosmologies'),lower:bi('Cosmologías inferiores','Lower cosmologies'),
 universe:bi('Universos','Universes'),galaxy:bi('Galaxias','Galaxies'),system:bi('Sistemas estelares','Star systems'),
 sun:bi('Estrellas','Stars'),world:bi('Planetas','Planets'),continent:bi('Continentes','Continents'),
 area:bi('Regiones','Regions'),city:bi('Ciudades','Cities'),poi:bi('Lugares de interés','Points of interest'),
 realm:bi('Reinos','Realms'),dimension:bi('Dimensiones','Dimensions'),abstract:bi('Entidades abstractas','Abstract entities')
})
export type Category=Kind|'country'|'natural'|'water'|'island'|'terrain'|'town'|'village'|'system'|'sun'|'world'|'continent'|'area'|'city'|'poi'
export type Entry={
 key:string,kind:Category,item:Named,parent?:string,system?:System,world?:World,
 id:string|number,point?:Point,color?:string,path:Entry[],search:string
}
export const normalize=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim()

// Only structural parents define scope. Association and transcendence are not containment.
export function indexProject(project:Project){
 const rows=new Map<string,Entry>()
 function add(kind:Category,item:Named,id:string|number,parent?:string,system?:System,world?:World,point?:Point,color?:string){
  const key=kind==='continent'?JSON.stringify([world!.id,id]):kind==='sun'?'sun:'+id:'id:'+id
  rows.set(key,{key,item,id,kind,parent,system,world,point,color,path:[],search:normalize(item.name)})
  return key
 }
 const ref=(id?:string)=>id?'id:'+id:undefined
 for(const n of project.nodes??[])add(n.kind,n,n.id,ref(n.parent),undefined,undefined,undefined,n.color)
 for(const s of project.systems){
  const system=add('system',s,s.id,ref(s.galaxy),s)
  if(s.sun||s.worlds.length)add('sun',s.sun??{name:s.name,description:''},s.id,system,s)
  for(const w of s.worlds){
   const world=add('world',w,w.id,system,s,w)
   const continents=w.continents.map(c=>add('continent',c,c.id,world,s,w,c))
   for(const a of w.regions??[])add(a.kind==='country'||a.kind==='natural'?a.kind:'area',a,a.id,continents[a.continent],s,w,w.continents[a.continent])
   for(const c of w.cities)add(c.tier??'city',c,c.id,ref(c.areaId)??continents[c.region]??world,s,w,c)
   for(const p of w.pois??[])add(!p.kind||p.kind==='infrastructure'?'poi':['ocean','lake','sea','river'].includes(p.kind)?'water':['island','archipelago'].includes(p.kind)?'island':'terrain',p,p.id,ref(p.cityId)??ref(p.areaId)??continents[p.region]??world,s,w,p)
  }
 }
 const scopes=new Set<string>()
 for(const row of rows.values()){
  let parent=row.parent&&rows.get(row.parent)
  while(parent&&!row.path.includes(parent)){
   scopes.add(parent.key)
   row.path.unshift(parent)
   parent=parent.parent&&rows.get(parent.parent)
  }
 }
 return {entries:[...rows.values()],scopes}
}
