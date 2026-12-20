import {useMemo,useState} from 'react'
import {BookImage,Building2,Globe2,Layers,LayoutGrid,List,MapPin,Mountain,Orbit,Star,Sun,Waypoints,Search,Compass,ChevronLeft,ChevronRight} from 'lucide-react'
import {Modal} from './Dialogs'
import {bi,setPrefs,usePrefs} from './preferences'
import {categories,indexProject,normalize,type Category,type Entry} from './entityIndex'
import type {Project} from './data'
import {profileOf,giant} from './profiles'
import {term as traitName,filters,type Trait} from './ProfileFields'
import './catalog.css'

const icons={country:Layers,natural:Mountain,water:Globe2,island:Globe2,terrain:Mountain,town:Building2,village:MapPin,outer:Waypoints,higher:Layers,lower:Layers,universe:Orbit,galaxy:Orbit,system:Orbit,sun:Sun,world:Globe2,continent:Mountain,area:Layers,city:Building2,poi:MapPin,realm:Compass,dimension:Layers,abstract:Waypoints}
const batch=48
function Thumbnail({row}:{row:Entry}){
 const Icon=icons[row.kind]
 const world=row.kind==='world'?row.world:undefined
 const src=row.item.images?.[0]||(world&&(!world.bakedColor||world.bakedColor===profileOf(world).color)?world.texture:'')
 const profile=world&&profileOf(world)
 const color=row.color??profile?.color
 return <span className={'thumb '+row.kind} style={{color:color||undefined}}>
 {src?<img loading="lazy" decoding="async" className={row.item.images?.[0]?'':'orb'} alt="" src={src}/>:profile?<span className={giant(profile.type)?'previewPlanet bands':'previewPlanet'}/>:<Icon/>}
 </span>
}
export function Catalog({project,close,go,toggle}:{project:Project,close:()=>void,go:(row:Entry,card:boolean)=>void,toggle:(row:Entry)=>void}){
 const {catalogList:list,catalogType:type,lang}=usePrefs()
 const {entries,scopes}=useMemo(()=>indexProject(project),[project])
 const names=categories()
 const [query,search]=useState(''),[kind,filter]=useState(''),[scope,within]=useState('')
 const [only,star]=useState(false),[page,turn]=useState(0)
 const [traits,setTraits]=useState<Partial<Record<Trait,string>>>({})
 const chosen=(Object.keys(traits) as Trait[]).filter(k=>traits[k])
 const collator=useMemo(()=>new Intl.Collator(lang,{numeric:true,sensitivity:'base'}),[lang])
 const byName=(a:Entry,b:Entry)=>collator.compare(a.item.name,b.item.name)
 const parents=entries.filter(e=>scopes.has(e.key)).sort(byName)
 const term=normalize(query)
 const counts=new Map<Category,number>()
 const types=new Set<Category>()
 let favorites=0
 const results=entries.filter(e=>{
  types.add(e.kind)
  if(scope&&!e.path.some(p=>p.key===scope)||!e.search.includes(term))return false
  if(chosen.length&&(!e.world||chosen.some(k=>profileOf(e.world!)[k]!==traits[k])))return false
  if(e.item.favorite)favorites++
  if(only&&!e.item.favorite)return false
  counts.set(e.kind,(counts.get(e.kind)??0)+1)
  return !kind||kind===e.kind
 }).sort((a,b)=>(type?collator.compare(names[a.kind],names[b.kind]):0)||byName(a,b))
 const pages=Math.ceil(results.length/batch)
 const current=Math.max(0,Math.min(page,pages-1))
 const path=(e:Entry)=>[project.name,...e.path.map(a=>a.item.name)].join(' › ')
 const reset=()=>{setTraits({});filter('');within('');search('');star(false);turn(0)}
 return <Modal title={bi('Catálogo','Catalog')} close={close}>
 <div className="inventory">
  <div className="filters">
   <label><Search/><input type="search" placeholder={bi('Buscar por nombre','Search by name')} aria-label={bi('Buscar por nombre','Search by name')} value={query} onChange={e=>{search(e.target.value);turn(0)}}/></label>
   <select aria-label={bi('Categoría','Category')} value={kind} onChange={e=>{filter(e.target.value);turn(0)}}>
    <option value="">{bi('Todas las categorías','All categories')}</option>
    {(Object.keys(names) as Category[]).filter(k=>types.has(k)).map(k=><option key={k} value={k}>{names[k]} ({counts.get(k)??0})</option>)}
   </select>
   <select aria-label={bi('Ámbito','Scope')} value={scope} onChange={e=>{within(e.target.value);turn(0)}}>
    <option value="">{bi('Todo el proyecto','Entire project')}</option>
    {parents.map(p=><option key={p.key} value={p.key}>{p.item.name} · {p.path.at(-1)?.item.name??project.name}</option>)}
   </select>
   <select aria-label={bi('Orden','Sort')} value={type?'type':'name'} onChange={e=>{setPrefs({catalogType:e.target.value==='type'});turn(0)}}>
    <option value="name">{bi('Nombre','Name')} A–Z</option><option value="type">{bi('Tipo','Type')} A–Z</option>
   </select>
  </div>
  {types.has('world')&&<details className="filterProfiles"><summary>{bi('Perfiles planetarios','Planet profiles')}{chosen.length?' · '+chosen.length:''}</summary>
   <div className="filters">{(Object.keys(filters) as Trait[]).map(k=><select aria-label={traitName(k)} key={k} value={traits[k]??''} onChange={e=>{turn(0);filter('world');setTraits({...traits,[k]:e.target.value})}}>
    <option value="">{traitName(k)}</option>{filters[k].map(v=><option value={v} key={v}>{traitName(v)}</option>)}
   </select>)}</div></details>}
  <div className="inventoryBar">
   <strong role="status">{results.length} / {entries.length}</strong>
   <button aria-pressed={only} onClick={()=>{star(!only);turn(0)}}><Star/>{bi('Favoritos','Favorites')} · {favorites}</button>
   {(term||kind||scope||only||chosen.length>0)&&<button onClick={reset}>{bi('Limpiar','Clear')}</button>}
   <button className="viewGrid" aria-label={bi('Cuadrícula','Grid')} aria-pressed={!list} onClick={()=>setPrefs({catalogList:false})}><LayoutGrid/></button>
   <button aria-label={bi('Lista','List')} aria-pressed={list} onClick={()=>setPrefs({catalogList:true})}><List/></button>
  </div>
  <div key={[term,kind,scope,only,current,list,type].join('|')} className={'entries '+(list?'compactRows':'tiles')}>
   {results.slice(current*batch,(current+1)*batch).map(e=><article key={e.key}>
    <button className="openEntry" aria-label={e.kind==='sun'&&!e.system?.sun?bi('Estrella de ','Star of ')+e.item.name:e.item.name} onClick={()=>go(e,false)}>
     <Thumbnail row={e}/><span className="entryText"><span>{names[e.kind]}{e.kind==='world'&&e.world?' · '+traitName(profileOf(e.world).type):''}</span><b>{e.item.name}</b>
     <span className="entryPath">{path(e)}</span></span>
    </button>
    <div className="entryTools">
     <button aria-label={bi('Ficha de ','Profile of ')+e.item.name} title={bi('Ficha ilustrada','Illustrated card')} onClick={()=>go(e,true)}><BookImage/></button>
     <button className="starEntry" aria-pressed={!!e.item.favorite} aria-label={bi('Favorito · ','Favorite · ')+e.item.name} onClick={()=>toggle(e)}><Star/></button>
    </div>
   </article>)}
   {!results.length&&<p>{entries.length?bi('Sin coincidencias. Prueba otro ámbito o categoría.','No matches. Try another scope or category.'):bi('Crea una entidad desde Exploración para verla aquí.','Create an entity in Explore to see it here.')}</p>}
  </div>
  <div className="inventoryBar"><button onClick={close}><Compass/>{bi('Exploración','Explore')}</button>
  {pages>1&&<><button disabled={!current} aria-label={bi('Anterior','Previous')} onClick={()=>turn(current-1)}><ChevronLeft/></button>{current+1} / {pages}<button aria-label={bi('Siguiente','Next')} disabled={current+1>=pages} onClick={()=>turn(current+1)}><ChevronRight/></button></>}</div>
 </div>
 </Modal>
}
