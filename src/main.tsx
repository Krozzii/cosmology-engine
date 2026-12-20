import {MapLayers,areaNames,featureNames} from './MapLayers'
import {ProfileFields,term} from './ProfileFields'
import {profileOf, type PlanetProfile} from './profiles'
import type {Area} from './data'
import {product} from './identity'
import {Catalog} from './Catalog'
import {ProjectList} from './ProjectList'
import type {Entry} from './entityIndex'
import {LayoutGrid,PanelRight} from 'lucide-react'
import {Gallery} from './Gallery'
import {territory,type Operation} from './territory'
import {gaseous} from './planets'
import {Home,Settings,About,type StartAction} from './Home'
import {Wizard} from './Wizard'
import {setPrefs,usePrefs,motionPreference,bi} from './preferences'
import {tr} from './i18n'
import {template,defaultId,materialize,note} from './localTemplate'
import {modes,wheelDelta,type Mode} from './motion'
import {SymbolicView} from './SymbolicView'
import {Discovery} from './Discovery'
import {Environment} from './CosmicArt'
import {starter} from './data'
import {flushSync} from 'react-dom'
import {Space,viewpoint,type Marker} from './Space'
import {StructureForm} from './StructureForm'
import {kinds,levels,links,sceneKind,targets,validGraph,unlink,type Structure} from './structure'
import {invalidate} from '@react-three/fiber'
import {useCallback,useEffect,useRef,useState,memo} from 'react'
import {createRoot} from 'react-dom/client'
import {BookImage,Orbit,ChevronRight,ChevronDown,PanelLeft,Globe2,Mountain,MapPin,Plus,Minus,LocateFixed,CloudOff,Check,Pencil,X,Sun,Building2,ArrowUpRight,Layers,FolderOpen,Download,Upload,Trash2,MapPinPlus,Map as MapIcon,ArrowUp,Move,Settings2} from 'lucide-react'
import {coordinates,initial,uid,load,persist,type Library,type Location,type Named,type Selection,type World,type Project,type System} from './data'
import {downloadProject,importProject} from './portable'
import {Scene,Planets} from './Scene'
import {Details,Generator,Modal} from './Dialogs'
import './style.css'
import './editor.css'

type Dialog='layers'|'catalog'|'card'|'sun'|'newPOI'|'editPOI'|'newArea'|'editArea'|'newLand'|'deleteGeo'|'regenerate'|'settings'|'about'|'guide'|'wizard'|'structure'|'projects'|'newProject'|'project'|'newSystem'|'system'|'newWorld'|'planet'|'newCity'|'entity'|'deleteCity'|'deleteWorld'|'deleteSystem'
const first=(project:Project,focus?:string)=>{
 const last=focus??localStorage.getItem('last/'+project.id)??project.focus
 const selected=project.nodes?.find(n=>n.id===last)??(!project.systems.length?project.nodes?.[0]:undefined)
 if(selected)return {sid:selected.id,wid:'',system:true}
 const s=project.systems.find(o=>o.worlds.some(w=>w.id===last)||o.id===last)??project.systems[0]
 return {sid:s?.id,wid:s?.worlds.find(w=>w.id===last)?.id??s?.worlds[0]?.id,system:s?.id===last||!s?.worlds.length}
}
function collapsedBranches(project:Project,id:string){
 const nodes=project.nodes??[]
 if(nodes.length<16)return []
 const path=new Set<string>()
 let current=project.systems.find(s=>s.id===id)?.galaxy||id
 while(current&&!path.has(current)){
  path.add(current)
  current=nodes.find(n=>n.id===current)?.parent||''
 }
 return nodes.filter(n=>!path.has(n.id)).map(n=>n.id)
}
function Editor({library}:{library:Library}){
 const [{catalog,project},setLibrary]=useState(library)
 const [{sid,wid,system},setView]=useState(()=>first(library.project))
 const {mode,orbits:rings,lang,layers}=usePrefs()
 const [home,setHome]=useState(location.hash!=='#editor')
 const [progress,setProgress]=useState(0)
 const [retry,setRetry]=useState(0)
 const [generationError,failGeneration]=useState(false)
 useEffect(()=>{window.history.replaceState(null,'',location.pathname+location.search+(home?'':'#editor'))},[home])
 const [layer,setLayer]=useState('')
 const [flat,setFlat]=useState(false)
 const [selection,choose]=useState<Selection>(null)
 const [placing,place]=useState<'new'|'move'|'movePOI'|'area'|'continent'|'poi'|'paint'|'erase'|null>(null)
 const [point,setPoint]=useState<Location>()
 const [dialog,show]=useState<Dialog|null>(null)
 const [explore,setExplore]=useState(innerWidth>=900)
 const [hiddenInspector,hideInspector]=useState('')
 const [list,setList]=useState(false)
 const [land,setLand]=useState(true)
 const [status,setStatus]=useState('Guardado local')
 const [error,setError]=useState('')
 const [working,setWorking]=useState(false)
 const nav=useRef({...initial}).current
 const revision=useRef(0)
 const file=useRef<HTMLInputElement>(null)
 const systems=project.systems
 const star=systems.find(s=>s.id===sid)
 const world=star?.worlds.find(w=>w.id===wid)
 const cities=world?.cities??[],continents=world?.continents??[]
 const [brush,setBrush]=useState(12)
 const painting=useRef(false),currentProject=useRef(project)
 currentProject.current=project
 const areas=world?.regions??[],pois=world?.pois??[]
 const area=areas.find(a=>a.id===selection),poi=pois.find(o=>o.id===selection)
 const city=cities.find(c=>c.id===selection)
 const region=typeof selection==='number'?continents[selection]:undefined
 const entity=system?undefined:region??city
 const political=!!world?.territories&&!system&&layer===wid
 useEffect(()=>{
  if(!home&&sid)localStorage.setItem('last/'+project.id,system?sid:wid)
 },[sid,wid,system,project.id,home])
 const nodes=project.nodes??[]
 const node=nodes.find(n=>n.id===sid)

 const motion=modes[mode]
 const lock=useRef(0)
 const [special,setSpecial]=useState<'symbol'|'isolated'|null>(null)
 const views=template&&(project.symbolic??project.illustrative===true)
  ?(lang==='en'&&template.viewsEn?template.viewsEn:template.views):null
 const scroll=useRef(0)
 const selections=useRef(new Map<string,Selection>()).current
 const history=useRef(new Map<string,string>()).current
 const poses=useRef(new Map<string,ReturnType<typeof viewpoint>>()).current
 const [editing,setEditing]=useState<string>()
 const [galaxy,setGalaxy]=useState('')
 const [folded,setFolded]=useState<string[]>(()=>collapsedBranches(project,sid))
 useEffect(()=>{
  const outside=collapsedBranches(project,sid)
  setFolded(prev=>prev.filter(id=>outside.includes(id)))
 },[project.id,sid])
 const here=system?sid:wid
 const parentId=node?.parent||star?.galaxy
 const above=nodes.find(n=>n.id===parentId)??(node?.kind==='higher'?nodes.find(n=>n.kind==='outer'&&n.links.some(l=>l.type==='transcendence'&&l.target===sid)):undefined)
 const inSpace=node&&sceneKind(node.kind)
 const references:Marker[]=!inSpace?[]:node.kind==='galaxy'?systems.filter(s=>s.galaxy===sid).map(s=>({id:s.id,name:s.name,kind:'system',color:'#ffe5af'})):
 nodes.filter(n=>n.parent===sid&&(sceneKind(n.kind)||n.kind==='abstract')||
  node.kind==='outer'&&n.kind==='higher'&&node.links.some(l=>l.type==='transcendence'&&l.target===n.id))
 const selected=system&&typeof selection==="string"?selection:undefined
 const aim=references.find(i=>i.id===selected)??references.find(i=>i.id===history.get(sid))??references.find(i=>i.kind!=='abstract')??references[0]
 // Limit detailed symbols, retaining the return destination even in a large catalog.
 const items=references.slice(0,32)
 if(aim&&!items.includes(aim))items[31]=aim
 function camera(id:string){
  if(!poses.has(id))poses.set(id,viewpoint())
  return poses.get(id)!
 }
 function configure(id?:string){setEditing(id);show('structure')}
 function systemDialog(s?:System){setGalaxy(s?.galaxy??(node?.kind==='galaxy'?sid:''));show(s?'system':'newSystem')}
 const lightField=<label>{tr('Aspecto estelar')}<select name="light" defaultValue={dialog==='system'?star?.light:'gold'}>
 <option value="gold">{tr('Dorada')}</option><option value="red">{tr('Rojiza')}</option><option value="blue">{tr('Blanco azulada')}</option></select></label>
 function focusBody(id:string){
  Object.assign(nav,{focus:id,panX:0,panY:0,systemZoom:2.55})
  invalidate()
 }
 const galaxyField=nodes.some(n=>n.kind==='galaxy')&&<label>{tr('Galaxia')}<select value={galaxy} onChange={e=>setGalaxy(e.target.value)}>
  <option value="">{tr('Sin asignar')}</option>{nodes.filter(n=>n.kind==='galaxy').map(n=><option key={n.id} value={n.id}>{n.name}</option>)}</select></label>
 function see(id:string){
  const next=nodes.find(n=>n.id===id)
  if(next){
   if(next.parent===sid||items.some(t=>t.id===id))history.set(sid,id)
   if(above?.id===id)history.set(id,sid)
   if(system&&star&&wid)history.set(sid,wid)
   camera(id).zoom=1
   setView({sid:id,wid:'',system:true})
   setFlat(false);select(null)
   if(innerWidth<900)setExplore(false)
  }else{
   const s=systems.find(t=>t.id===id||t.worlds.some(w=>w.id===id))
   if(!s)return
   if(s.galaxy)history.set(s.galaxy,s.id)
   if(id===s.id){
    const last=s.worlds.find(w=>w.id===history.get(id))??s.worlds.find(w=>w.surface==='temperate')??s.worlds[0]
    setView({sid:id,wid:last?.id??'',system:true})
    Object.assign(nav,{systemZoom:1,panX:0,panY:0,focus:""})
    setFlat(false);select(null)
    if(innerWidth<900)setExplore(false)
   }else open(id,s.id)
  }
 }
 const lastTap=useRef({id:'',at:0})
 const inspected=selected?(star?.worlds.find(w=>w.id===selected)??systems.find(s=>s.id===selected)??nodes.find(n=>n.id===selected)):undefined
 function enterItem(id:string){
  if(star&&id===star.id)focusBody(id)
  else if(star)open(id)
  else if(items.find(i=>i.id===id)?.kind!=='abstract')travel(id)
 }
 function inspect(id:string){
  const now=performance.now()
  if(id&&lastTap.current.id===id&&now-lastTap.current.at<420&&selected===id){
   lastTap.current.id=''
   enterItem(id)
  }else{
   lastTap.current={id,at:now}
   select(id||null)
  }
 }
 function switchView(action:()=>void,outward:boolean,jump:string){
  lock.current=performance.now()+motion.duration
  const root=document.documentElement
  root.style.setProperty('--trip',motion.duration+'ms')
  root.dataset.jump=jump
  if(!document.startViewTransition||motionPreference.matches){action();return}
  root.classList.toggle('outward',outward)
  document.startViewTransition(()=>flushSync(action))
 }
 function showSpecial(next:typeof special){
  if(next)scroll.current=document.querySelector('.nodes')?.scrollTop??0
  if(next==='symbol'&&camera(sid).zoom<=motion.far)camera(sid).zoom=1
  switchView(()=>{
   setSpecial(next)
   if(!next)requestAnimationFrame(()=>document.querySelector('.nodes')?.scrollTo(0,scroll.current))
  },!!next,'symbolic')
 }
 function travel(id:string){
  if(id===here)return
  const jump=[node?.kind??'system',nodes.find(t=>t.id===id)?.kind??'system'].includes('outer')?'abstract':node?.kind==='universe'||above?.kind==='universe'?'wide':'orbit'
  switchView(()=>see(id),id===above?.id,jump)
 }
 function saveNode(n:Structure,attach:boolean){
  const result=nodes.filter(t=>t.id!==n.id)
  result.splice(editing?nodes.findIndex(t=>t.id===editing):result.length,0,n)
  const next={...project,nodes:result.map(t=>attach&&t.id===sid?{...t,parent:n.id}:t),
   systems:systems.map(s=>attach&&s.id===sid?{...s,galaxy:n.id}:s)}
  if(!validGraph({...next,focus:undefined})){setError('Revisa las referencias y evita ciclos de contención.');return}
  if(attach||n.links.some(l=>l.target===sid))history.set(n.id,sid)
  change(next);setView({sid:n.id,wid:'',system:true});select(null);setFlat(false);setFolded(collapsedBranches(next,n.id))
 }
 function deleteNode(){
  if(!editing)return
  const next=unlink(project,editing)
  change(next)
  if(editing===sid){setView(first(next));select(null)}
 }
 function branch(parent='',depth=0):React.ReactNode{
  return <>
   {nodes.filter(n=>n.parent===parent).map(n=>{
    const collapsed=folded.includes(n.id)
    const children=nodes.some(c=>c.parent===n.id)||systems.some(s=>s.galaxy===n.id)
    return <div key={n.id}>
     <div className="treeRow structure">
      {children&&<button aria-label={(collapsed?tr('Expandir '):tr('Contraer '))+n.name} aria-expanded={!collapsed} onClick={()=>setFolded(collapsed?folded.filter(i=>i!==n.id):[...folded,n.id])}>{collapsed?<ChevronRight/>:<ChevronDown/>}</button>}
      <button title={tr(kinds[n.kind])} className={n===node?'on':''} onClick={()=>see(n.id)}><Orbit style={{color:n.color}}/>{n.name}</button>
      {n===node&&<button aria-label={tr('Editar estructura')} onClick={()=>configure(n.id)}><Settings2/></button>}
     </div>
     {children&&!collapsed&&<div className={depth<4?'branch compact':''}>{branch(n.id,depth+1)}</div>}
    </div>
   })}
   {systems.filter(s=>(s.galaxy??'')===parent).map(systemRow)}
  </>
 }
 function systemRow(s:System){return <div key={s.id}>
    <div className="treeRow"><button className={system&&star===s?'on':''} onClick={()=>see(s.id)}><Sun/>{label(s)}</button>
    {star===s&&<button aria-label={tr('Editar sistema')} onClick={()=>systemDialog(s)}><Settings2/></button>}</div>
    <div className="branch">{s.worlds.map(w=><div key={w.id}>
     <div className="treeRow"><button className={!system&&world===w?'on':''} onClick={()=>open(w.id,s.id)}><Globe2/>{w.name}</button>
     {world===w&&!system&&<button aria-label={tr('Editar planeta')} onClick={()=>show('planet')}><Settings2/></button>}</div>
     {world===w&&!system&&<div className="branch">
      <button aria-expanded={land} onClick={()=>setLand(!land)}><Mountain/>{tr('Continentes')}{land?<ChevronDown/>:<ChevronRight/>}</button>
      {land&&continents.map(c=><button key={c.id} className={'child '+(region===c?'on':'')} onClick={()=>focus(c.id)}>{c.name}</button>)}
      {land&&!continents.length&&<p>{tr('Solo islas')}</p>}
      <button aria-expanded={list} onClick={()=>setList(!list)}><Building2/>{tr('Ciudades')}{list?<ChevronDown/>:<ChevronRight/>}</button>
      {list&&cities.map(c=><button key={c.id} className={'child '+(city===c?'on':'')} onClick={()=>focus(c.id)}>{c.name}</button>)}
      {!gaseous(w)&&<>
      <details className="geoList" open={!!(areas.length||pois.length)}>
       <summary>{bi('Regiones y lugares','Regions and places')}</summary>
       {areas.map(a=><button key={a.id} className={area===a?'child on':'child'} onClick={()=>{select(a.id);setLayer(wid)}}><Layers/>{a.name}</button>)}
       {pois.map(o=><button key={o.id} className={poi===o?'child on':'child'} onClick={()=>focus(o.id)}><MapPin/>{o.name}</button>)}
       <button onClick={()=>place('area')}><Plus/>{bi('Nueva región','New region')}</button>
       <button onClick={()=>place('poi')}><Plus/>{bi('Nuevo punto de interés','New point of interest')}</button>
       <button onClick={()=>place('continent')}><Plus/>{bi('Nuevo continente','New continent')}</button>
      </details></>}
      {list&&!gaseous(w)&&<button className="child" onClick={()=>{select(null);place('new')}}><Plus/>{tr('Añadir ciudad')}</button>}
     </div>}
    </div>)}</div></div>}
 function close(){show(null);setError('')}
 function change(next:Project){
  if(next.focus&&next.id===project.id)next={...next,focus:undefined}
  const updated={project:next,catalog:{...catalog,[next.id]:next.name}}
  setLibrary(updated);if(dialog!=='card'&&dialog!=='catalog')close()
  const token=++revision.current
  setStatus('Guardando')
  persist(updated).then(()=>{if(revision.current===token)setStatus('Guardado local')}).catch(()=>{
   if(revision.current===token){setStatus('Sin guardar');setError('No se pudo guardar en este navegador. Exporta el proyecto para conservar tus cambios.')}
  })
 }
 function activate(next:Project,focus?:string){
  setHome(false)
  const view=first(next,focus)
  history.clear();selections.clear();poses.clear();setFolded(collapsedBranches(next,view.sid))
  change(next);setView(view);choose(null);place(null);setFlat(false);setExplore(true)
  const w=next.systems.flatMap(s=>s.worlds).find(w=>w.id===view.wid)
  const c=w?.surface==='temperate'&&w.continents[0]
  Object.assign(nav,initial,c?{lat:c.lat,lng:c.lng}:{})
 }
 function start(action:StartAction){
  if(action==='explore')void task(async()=>{
   const next=(await load(template?defaultId:'demo')).project
   const entry=next.systems.flatMap(s=>s.worlds)
   activate(next,entry.find(w=>w.surface==='temperate')?.id??entry[0]?.id)
  })
  else if(action==='continue')activate(project)
  else if(action==='import')file.current?.click()
  else show(action==='create'?'wizard':action)
 }
 const pendingCard=useRef('')
 const pending=!home&&!system&&world?.deferred===true
 useEffect(()=>{
  if(!pending||!world)return
  const controller=new AbortController()
  setProgress(0);failGeneration(false)
  materialize(world,controller.signal,value=>setProgress(value)).then(w=>{
   if(!controller.signal.aborted){updateWorld(w);if(pendingCard.current===w.id)show('card');pendingCard.current=''}
  }).catch(()=>{if(!controller.signal.aborted)failGeneration(true)})
  return ()=>controller.abort()
 },[pending,world,retry])
 function updateStar(s:System){change({...project,systems:systems.map(o=>o.id===s.id?s:o)})}
 function updateWorld(w:World){
  if(star)updateStar({...star,worlds:star.worlds.map(o=>o.id===w.id?w:o)})
 }
 const select=useCallback((s:Selection)=>{
  choose(s);place(null);setError('')
  if(s!==null&&innerWidth<900)setExplore(false)
 },[])
 const open=useCallback((id?:string,target=sid)=>{
  const dest=systems.find(s=>s.id===target)
  if(!dest)return
  const active=id??(target===sid?wid:dest.worlds[0]?.id)
  if(target!==sid||active!==wid||flat)Object.assign(nav,initial)
  if(!id&&wid){history.set(sid,wid);selections.set(wid,selection)}
  if(id&&nav.zoom<.72)nav.zoom=1
  Object.assign(nav,{systemZoom:1,panX:0,panY:0,focus:""})
  const commit=()=>setView({sid:target,wid:active,system:!id})
  if(target===sid&&system===!!id&&world)switchView(commit,!id,'orbit')
  else commit()
  setFlat(false);select(id&&system&&id===wid?selections.get(id)??null:null)
  if(innerWidth<900)setExplore(false)
 },[systems,sid,wid,nav,select,flat,system,selection,selections,history])
 function focus(id:number|string){
  const p=typeof id==='number'?continents[id]:cities.find(c=>c.id===id)??pois.find(o=>o.id===id)
  if(!p)return
  invalidate();select(id);Object.assign(nav,{lat:p.lat,lng:p.lng,zoom:flat?2:typeof id==='number'?1.12:1.65})
 }
 function patchEntity(target:Named,values:Partial<Named>,sunHost?:System){
  if(sunHost){updateStar({...sunHost,sun:{...target,...values}});return}
  function patch<T extends Named>(o:T):T{return target===o?{...o,...values}:o}
  function apply(w:World){
   if(w===target)return patch(w)
   if(![w.continents,w.cities,w.regions,w.pois].some(arr=>arr?.some(v=>v===target)))return w
   return {...w,continents:w.continents.map(patch),cities:w.cities.map(patch),regions:w.regions?.map(patch),pois:w.pois?.map(patch)}
  }
  change({...project,nodes:nodes.map(patch),systems:systems.map(s=>({...patch(s),worlds:s.worlds.map(apply)}))})
 }
 function gallery(target:Named,sunHost?:System){
  return <Gallery entity={target} save={images=>{
   if(currentProject.current===project)patchEntity(target,{images},sunHost)
  }}/>
 }
 function locateEntry(row:Entry,card:boolean){
  const {world:w,system:s,kind,id,point}=row
  close();select(null);hideInspector('');setFlat(false);setLayer('')
  setFolded(collapsedBranches(project,s?.id??String(id)))
  if(!w){
   see(s?.id??String(id))
   if(kind==='sun'){select(s!.id);focusBody(s!.id)}
   else if(card)show('card')
  }else{
   setView({sid:s!.id,wid:w.id,system:false})
   history.set(s!.id,w.id)
   if(s!.galaxy)history.set(s!.galaxy,s!.id)
   const center=point??w.continents[0]
   Object.assign(nav,initial,center?{lat:center.lat,lng:center.lng}:{})
   if(kind==='world'){if(card&&w.deferred)pendingCard.current=w.id;else if(card)show('card')}
   else{
    select(id)
    if(kind==='city'||kind==='town'||kind==='village')setList(true)
    if(kind==='continent')setLand(true)
    if(kind==='area'||kind==='country'||kind==='natural'){setLayer(w.id);nav.focus=String(id)}
    nav.zoom=kind==='city'||kind==='poi'?1.65:1.12
   }
   invalidate()
  }
  requestAnimationFrame(()=>Array.from(document.querySelectorAll('.tree .nodes .on')).at(-1)?.scrollIntoView({block:'nearest'}))
 }
 const brushField=<label>{bi('Radio del pincel','Brush radius')} · {brush} px<input type="range" min="2" max="48" value={brush} onChange={e=>setBrush(Number(e.target.value))}/></label>
 async function mark(op:Operation,p:Location,value?:Named){
  if(!world||painting.current)return
  painting.current=true
  try{
   const result=await territory(world,op,p,brush,value,area)
   if(currentProject.current!==project)return
   updateWorld(result.world);select(result.id);setLayer(wid)
   if(op==='paint'||op==='erase')place(op)
  }catch(e){close();setError(e instanceof Error?e.message:String(e))}
  finally{painting.current=false}
 }
 function pick(p:Location|null){
  if(!world)return
  const district=areas.find(r=>r.code===p?.code&&r.continent===p?.region)
  if(!placing){
   const shown=district&&(district.kind==='natural'?layers.nature:district.kind==='country'||district.kind==='custom'?layers.political:layers.administrative)
   select(shown&&(political||nav.zoom>=1.55)?district.id:p&&continents[p.region]?p.region:null)
   return
  }
  if(!p||p.region<0&&placing!=='poi'&&!(placing==='movePOI'&&['lake','ocean','sea'].includes(poi?.kind??''))){setError('Elige un punto sobre tierra firme.');return}
  if(placing==='paint'||placing==='erase'){void mark(placing,p);return}
  if(placing==='movePOI'&&p.region>=0&&['lake','ocean','sea'].includes(poi?.kind??'')){setError(bi('Elige una ubicación sobre el líquido.','Choose a location on liquid.'));return}
  const pos={region:p.region,lat:p.lat,lng:p.lng,areaId:district?.id}
  setError('')
  if(placing==='move'&&city){
   updateWorld({...world,cities:cities.map(c=>c===city?{...c,...pos}:c),
    pois:pois.map(o=>o.cityId===city.id&&(o.region!==pos.region||o.areaId!==pos.areaId)?{...o,cityId:undefined}:o)})
  }else if(placing==='movePOI'&&poi){
   updateWorld({...world,pois:pois.map(o=>o===poi?{...o,...pos,cityId:cities.some(c=>c.id===o.cityId&&c.region===pos.region&&c.areaId===pos.areaId)?o.cityId:undefined}:o)})
  }else{
   setPoint(p)
   show(placing==='poi'?'newPOI':placing==='area'?'newArea':placing==='continent'?'newLand':'newCity')
  }
  place(null)
 }
 const anchor=dialog==='newPOI'?point:poi
 const assigned=dialog==='newPOI'?areas.find(r=>r.code===point?.code&&r.continent===point?.region):areas.find(r=>r.id===poi?.areaId)
 const areaField=<label>{bi('Clasificación','Classification')}<select name="kind" defaultValue={dialog==='editArea'?area?.kind??'admin':'admin'}>{Object.entries(areaNames()).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 const cityField=<><label>{bi('Clasificación','Classification')}<select name="kind" defaultValue={dialog==='editPOI'?poi?.kind??'':''}>{anchor&&anchor.region>=0&&<option value="">{bi('Lugar de interés','Point of interest')}</option>}{Object.entries(featureNames()).filter(([k])=>!['ocean','sea','lake'].includes(k)===(anchor?.region!==undefined&&anchor.region>=0)).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><p>{assigned?.name??continents[anchor?.region??-1]?.name}</p>
 <label>{bi('Ciudad asociada','Associated city')}<select name="cityId" defaultValue={dialog==='newPOI'?'':poi?.cityId}>
 <option value="">{bi('Sin ciudad','No city')}</option>
 {cities.filter(c=>c.region===anchor?.region&&c.areaId===assigned?.id).map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label></>
 function savePlace(v:Named,_to:string,_capital:boolean,form:FormData){
  if(!world)return
  const kind=String(form.get('kind')||'') as Area['kind']
  if(dialog==='newArea')v=Object.assign({},v,{kind})
  if(dialog==='newArea'||dialog==='newLand'){if(point)void mark(dialog==='newArea'?'area':'continent',point,v);return}
  if(dialog==='editArea')updateWorld({...world,regions:areas.map(a=>a===area?{...a,...v,kind}:a)})
  else if(anchor){
   const item={...(dialog==='newPOI'?{}:poi),...v,kind:String(form.get('kind')||'')||undefined,id:dialog==='newPOI'?uid():poi!.id,region:anchor.region,lat:anchor.lat,lng:anchor.lng,areaId:assigned?.id,cityId:String(form.get('cityId')||'')||undefined}
   updateWorld({...world,pois:dialog==='newPOI'?[...pois,item]:pois.map(o=>o===poi?item:o)})
   select(item.id)
  }
 }
 function newSystem(value:Named,_to:string,_capital:boolean,form:FormData){
  const s={...value,light:form.get("light") as System["light"],galaxy,id:uid(),worlds:[]}
  change({...project,systems:[...systems,s]})
  setView({sid:s.id,wid:'',system:true});select(null);setFlat(false);setExplore(true)
  Object.assign(nav,initial)
 }
 function addWorld(w:World){
  if(!star)return
  updateStar({...star,worlds:[...star.worlds,w]})
  setView({sid,wid:w.id,system:false});select(null);setFlat(false)
  if(innerWidth<900)setExplore(false)
  Object.assign(nav,initial,w.continents[0]?{lat:w.continents[0].lat,lng:w.continents[0].lng}:{})
 }
 function editPlanet(v:Named,to:string,_capital:boolean,form:FormData){
  if(!world)return
  const radius=Number(form.get('radius')??world.radius)
  const profile=JSON.parse(String(form.get('profile'))) as PlanetProfile
  const before=profileOf(world)
  const recolor=!world.bakedColor&&before.type==='terrestrial'&&(before.color!==profile.color||before.liquidColor!==profile.liquidColor)
  const next={...world,...v,profile,...recolor?{bakedColor:before.color,bakedLiquid:before.liquidColor}:{},radius,continents:radius===world.radius?world.continents:
   world.continents.map(c=>({...c,areaKm2:c.areaKm2*(radius/world.radius)**2}))}
  if(to===sid)updateWorld(next)
  else{
   change({...project,systems:systems.map(s=>s.id===sid?{...s,worlds:s.worlds.filter(w=>w.id!==wid)}:s.id===to?{...s,worlds:[...s.worlds,next]}:s)})
   setView({sid:to,wid,system:false})
  }
 }
 function saveEntity(v:Named,_to:string,capital:boolean){
  if(!world)return
  if(dialog==='newCity'&&point){
   const c={...v,...point,areaId:areas.find(a=>a.continent===point.region&&a.code===point.code)?.id,capital,id:uid()}
   updateWorld({...world,cities:[...cities,c]});select(c.id)
  }else if(city)updateWorld({...world,cities:cities.map(c=>c.id===selection?{...c,...v,capital}:c)})
  else if(region)updateWorld({...world,continents:continents.map(c=>c.id===selection?{...c,...v}:c)})
 }
 function remove(){
  if(!star)return
  if(dialog==='deleteGeo'&&world){
   if(poi)updateWorld({...world,pois:pois.filter(o=>o!==poi)})
   else if(region||area){void mark(area?'dropArea':'dropLand',{region:region?.id??area!.continent,lat:0,lng:0});return}
  }
  if(dialog==='deleteCity'&&world)updateWorld({...world,cities:cities.filter(c=>c.id!==selection),pois:pois.map(o=>o.cityId===selection?{...o,cityId:undefined}:o)})
  if(dialog==='deleteWorld'){
   const rest=star.worlds.filter(w=>w.id!==wid)
   change(unlink({...project,systems:systems.map(s=>s===star?{...star,worlds:rest}:s)},wid));setView({sid,wid:rest[0]?.id??'',system:true});setFlat(false)
  }
  if(dialog==='deleteSystem'&&!star.worlds.length){
   const rest=systems.filter(s=>s.id!==sid)
   const next=unlink({...project,systems:rest},sid);change(next);setView(first(next))
  }
  select(null)
 }
 function zoom(f:number){
  invalidate()
  if(node)camera(sid).zoom=Math.min(2.4,Math.max(.55,camera(sid).zoom*f))
  else if(system)nav.systemZoom=Math.min(5.5,Math.max(motion.far,nav.systemZoom*f))
  else nav.zoom=Math.min(6,Math.max(flat?1:.72,nav.zoom*f))
 }
 function reset(){invalidate();if(node)Object.assign(camera(sid),viewpoint());Object.assign(nav,initial,flat?{lat:0,lng:0}:{})}
 function toggleMap(){
  if(!world)return
  const pt=city??poi??region
  Object.assign(nav,initial,pt?{lat:pt.lat,lng:pt.lng,zoom:flat?1.25:2}:flat?{}:{lat:0,lng:0})
  setFlat(!flat)
 }
 useEffect(()=>{
  function key(e:KeyboardEvent){
   if(home||pending||special||dialog||document.querySelector('dialog[open]')||e.target instanceof HTMLInputElement)return
   if(e.key==='Escape'){if(placing||selection!==null)select(null);else if(world)open(system?wid:undefined);return}
   invalidate()
   if(node){
    if(e.key==="ArrowRight")camera(sid).yaw+=.18
    if(e.key==="ArrowLeft")camera(sid).yaw-=.18
   }else if(system){
    if(e.key==='ArrowUp')nav.pitch=Math.min(Math.PI/2,nav.pitch+.18)
    if(e.key==='ArrowDown')nav.pitch=Math.max(-Math.PI/2,nav.pitch-.18)
    if(e.key==='ArrowRight')nav.angle+=.18
    if(e.key==='ArrowLeft')nav.angle-=.18
   }else{
    if(e.key==='ArrowRight')nav.lng+=10
    if(e.key==='ArrowLeft')nav.lng-=10
    if(flat)nav.lng=Math.min(180,Math.max(-180,nav.lng))
    if(e.key==='ArrowUp')nav.lat=Math.min(90,nav.lat+10)
    if(e.key==='ArrowDown')nav.lat=Math.max(-90,nav.lat-10)
   }
   if(e.key==='+')zoom(1.3)
   if(e.key==='-')zoom(1/1.3)
  }
  window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key)
 })
 async function task(fn:()=>Promise<void>){
  setWorking(true);setError('')
  try{await fn()}catch(e){setError(e instanceof Error&&!(e instanceof SyntaxError||e instanceof TypeError)?e.message:tr('No se pudo leer el archivo. Comprueba el formato.'))}
  finally{setWorking(false)}
 }
 function label(s:System){return tr('Sistema ')+s.name}
 useEffect(()=>{
  if(home||special||!star||world||!above)return
  function zoomEmpty(e:WheelEvent){
   if((e.target as HTMLElement).closest('dialog,.tree,header')||performance.now()<lock.current)return
   nav.systemZoom=Math.min(1,nav.systemZoom*Math.exp(-motion.speed*wheelDelta(e,lock)))
   if(nav.systemZoom<motion.far&&above)travel(above.id)
  }
  window.addEventListener('wheel',zoomEmpty)
  return ()=>window.removeEventListener('wheel',zoomEmpty)
 })
 const scale=node&&sceneKind(node.kind)?node.kind:star?system?'system':flat?'flat':'planet':undefined
 const active=node??(system?star:world)
 const description=(value:string)=>project.illustrative&&value===note?tr(value):value
 if(special&&views)return <SymbolicView views={views} isolated={special==='isolated'} mode={mode} lock={lock} project={project.id} back={()=>showSpecial(null)}/>
 const nextSymbol=views&&node?.kind==='outer'?()=>showSpecial('symbol'):undefined
 const confirmName=dialog==='deleteGeo'?(area??poi??region)?.name:dialog==='deleteCity'?city?.name:dialog==='deleteWorld'?world?.name:star?.name
 return <main className={[system?'system':'',placing?'placing':'',flat?'flat':''].join(' ')}>

 {home?<Home action={start} last={project.name} busy={working||status==='Guardando'}/>:pending?<div className="empty">
 <h2>{world.name}</h2>
 {generationError?<><p role="alert">{bi('No se pudo generar la geografía.','Unable to generate geography.')}</p><button onClick={()=>setRetry(retry+1)}>{bi('Reintentar','Retry')}</button></>:<>
 <p role="status">{bi('Generando geografía','Generating geography')} · {progress}%</p><progress max="100" value={progress}/></>}
 <button onClick={()=>{pendingCard.current='';setView({sid,wid,system:true});failGeneration(false)}}>{bi('Volver al sistema','Back to system')}</button>
 </div>:<>
 {(world||inSpace)&&<div className="viewport"><Scene>
 {(!system||node)&&<Environment kind={node&&sceneKind(node.kind)?node.kind:system?"system":"planet"} nav={nav} system={system} pose={node?camera(sid):undefined}/>}
 {world&&star?<Planets star={star} rings={rings} inspect={inspect} selected={selected} motion={motion} political={political} key={project.id+sid} ascend={above?()=>travel(above.id):undefined} {...{lock,worlds:star.worlds,current:world,system,flat,selection,pick,open,nav}}/>:
 node&&<Space inspect={inspect} motion={motion} key={project.id+sid} node={node} items={items} aim={aim?.id} pose={camera(sid)} lock={lock} up={above?()=>travel(above.id):nextSymbol} enter={enterItem}/>}
 </Scene>
 {items.map(i=><button className="marker" key={i.id} aria-pressed={selected===i.id} onClick={()=>inspect(i.id)}><span>{i.name}</span></button>)}
 </div>}
 <span className="geoTip glass" hidden/>
 {star&&system&&selected===star.id&&<aside className="glass summary" aria-label={tr('Inspector')}>
 <div className="row"><Sun/>{tr('Estrella')}<button aria-label={tr('Cerrar inspector')} onClick={()=>select(null)}><X/></button></div>
 <h2>{star.sun?.name??star.name}</h2>
 <p>{star.sun?.description}</p>{gallery(star.sun??{name:star.name,description:''},star)}
 <button onClick={()=>show('sun')}><Pencil/>{bi('Editar estrella','Edit star')}</button><p>{star.worlds.length===1?tr("1 planeta"):star.worlds.length+tr(" planetas")}{tr(' · Sistema esquemático')}</p>
 <button onClick={()=>focusBody(star.id)}><LocateFixed/>{tr('Enfocar estrella')}</button>
 <button onClick={()=>systemDialog(star)}><Settings2/>{tr('Aspecto estelar')}</button></aside>}

 {inspected&&star?.id!==inspected.id&&<aside className="glass summary" aria-label={tr('Inspector')}>
 <div className="row"><Orbit/>{'kind' in inspected?tr(kinds[inspected.kind]):'worlds' in inspected?tr('Sistema estelar'):tr('Planeta')}<button aria-label={tr('Cerrar inspector')} onClick={()=>select(null)}><X/></button></div>
 <h2>{inspected.name}</h2>{gallery(inspected)}
 {star&&system&&<button onClick={()=>focusBody(inspected.id)}><LocateFixed/>{tr('Enfocar planeta')}</button>}
 {inspected.description&&<p className="description">{description(inspected.description)}</p>}
 {'continents' in inspected?inspected.deferred?<p>{tr('Geografía pendiente de generar')}</p>:<p>{inspected.continents.length}{tr(' continentes · ')}{inspected.cities.length===1?bi('1 ciudad','1 city'):inspected.cities.length+tr(' ciudades')}</p>:
 'worlds' in inspected?<p>{inspected.worlds.length}{tr(' planetas')}</p>:<p>{nodes.filter(n=>n.parent===selected).length+systems.filter(s=>s.galaxy===selected).length}{tr(' componentes · ')}{inspected.links.length}{tr(' relaciones')}</p>}
 {'kind' in inspected&&inspected.kind==='abstract'?<button onClick={()=>configure(inspected.id)}><Pencil/>{tr('Editar ficha')}</button>:<button onClick={()=>enterItem(inspected.id)}><ArrowUpRight/>{tr('Explorar ')}{inspected.name}</button>}
 </aside>}
 {node&&!inspected&&<>
 {hiddenInspector!==node.id&&<aside className="glass summary" aria-label={tr('Inspector')}>
 <div className="row"><Orbit style={{color:node.color}}/>{tr(kinds[node.kind])}<button aria-label={tr('Modificar estructura')} onClick={()=>configure(sid)}><Pencil/></button></div>
 <h2>{node.name}</h2>{gallery(node)}
 {node.description&&<p className="description">{description(node.description)}</p>}
 <p>{tr('Cardinalidad · ')}{node.quantity==='finite'?node.count:node.quantity==='infinite'?tr('Infinita'):tr('Indeterminada')}</p>
 {node.parent&&<button onClick={()=>travel(node.parent)}>{sceneKind(node.kind)?tr('Dentro de'):tr('Asociada a')} {above?.name}<ChevronRight/></button>}
 {node.links.map(l=><button key={l.type+l.target} onClick={()=>travel(l.target)}>{tr(links[l.type])} {targets(project).find(t=>t.id===l.target)?.name}<ChevronRight/></button>)}
 {nodes.filter(t=>t.parent===sid&&!sceneKind(t.kind)).map(t=><button key={t.id} onClick={()=>see(t.id)}>{tr(kinds[t.kind])} · {t.name}<ChevronRight/></button>)}
 {inSpace&&<button onClick={()=>node.kind==='galaxy'?systemDialog():configure()}><Plus/>{node.kind==='galaxy'?tr('Añadir sistema'):tr('Añadir estructura')}</button>}
 </aside>}
 {!inSpace&&<div className="empty"><Orbit style={{color:node.color}}/><h2>{node.name}</h2><p>{tr(kinds[node.kind])}</p></div>}
 </>}
 {system&&(above||node)&&<footer className="cosmicFooter">
 <div>{node?(sceneKind(node.kind)?levels[node.kind]+' · ':'')+(node.kind==='outer'?tr('Distancia no aplicable'):node.kind==='lower'||node.kind==='higher'?tr('Escala estructural'):inSpace?tr('Vista esquemática'):tr('Ficha asociada')):tr('Vista esquemática')}</div>
 <section>{nextSymbol&&views&&<button className="glass" onClick={nextSymbol}><ArrowUp/>{views.symbol[1]}</button>}{above&&<button className="glass" onClick={()=>travel(above.id)}><ArrowUp/>{tr('Ver ')}{above.name}</button>}
 {node&&aim&&aim.kind!=="abstract"&&<button className="glass" onClick={()=>travel(aim.id)}><ChevronDown/>{tr('Abrir ')}{aim.name}</button>}
 {world&&<button className="glass" onClick={()=>open(selected===star?.id?wid:selected||wid)}><Layers/>{tr('Volver a ')}{selected===star?.id?world.name:inspected?.name??world.name}</button>}</section>
 <div>{node?(references.length>items.length?items.length+tr(' de ')+references.length+tr(' referencias'):items.length===1?tr('1 referencia visible'):items.length+tr(' referencias visibles')):star?.worlds.length===1?tr('1 planeta'):star?.worlds.length+tr(' planetas')}</div></footer>}
 {world&&!system&&<>
 {cities.map(c=><button key={c.id} data-id={c.id} className={'pin city '+(c.capital?'capital ':'')+(city===c?'selected':'')} onClick={()=>select(c.id)}><i/><span>{c.name}</span></button>)}
 {continents.map(c=><button key={c.id} data-id={'continent-'+c.id} className={region===c?"pin label selected":"pin label"} onClick={()=>select(c.id)}><span>{c.name}</span></button>)}
 {pois.map(o=><button key={o.id} data-id={o.id} className={(o.kind&&o.kind!=='infrastructure'?'pin label feature '+o.kind+' ':'pin city landmark ')+(poi===o?'selected':'')} onClick={()=>select(o.id)}><i/><span>{o.name}</span></button>)}
 {areas.map(a=><button key={a.id} data-id={a.id} className={'pin label area '+(a.kind??'admin')+(area===a?' selected':'')} onClick={()=>{select(a.id);setLayer(wid)}}><span>{a.name}</span></button>)}
 </>}
 {world&&system&&star&&<div className="worldlabels">{star.worlds.map(w=><button key={w.id} aria-pressed={selected===w.id} onClick={()=>inspect(w.id)}>{w.name}<ArrowUpRight/></button>)}<button aria-label={tr('Estrella ')+(star.sun?.name??star.name)} aria-pressed={selected===star.id} onClick={()=>inspect(star.id)}>{star.sun?.name??star.name}</button></div>}
 <header>
  <button className="brand" onClick={()=>show('projects')} aria-label={tr('Proyectos')}><Orbit/><span>{product.name}</span><ChevronDown/></button>
  <nav>
  {node&&!inspected&&<button aria-label={bi('Alternar inspector','Toggle inspector')} aria-expanded={hiddenInspector!==node.id} onClick={()=>hideInspector(hiddenInspector===node.id?'':node.id)}><PanelRight/></button>}
  {active&&<button aria-label={bi('Ficha ilustrada','Illustrated card')} title={bi('Ficha ilustrada','Illustrated card')} onClick={()=>show('card')}><BookImage/></button>}
  {scale&&active&&<Discovery key={project.id+scale} project={project.id} scale={scale} active={{...active,description:description(active.description)}}/>}
  {system&&above&&<><button aria-label={tr('Subir a ')+above.name} className="ancestor" onClick={()=>travel(above.id)}>{above.name}</button><ChevronRight className="ancestor"/></>}
  {node&&<button onClick={()=>configure(sid)}><Orbit/>{node.name}</button>}{star&&<button onClick={()=>open()}><Sun/>{label(star)}</button>}{!system&&world&&<><ChevronRight/><button onClick={()=>show('planet')}><Globe2/>{world.name}</button></>}</nav>
  <div className="workspaceActions"><button aria-label={bi('Catálogo','Catalog')} onClick={()=>show('catalog')}><LayoutGrid/><span>{bi('Catálogo','Catalog')}</span></button>
  <small role="status" title={tr(status)}>{status==='Sin guardar'?<CloudOff/>:status==='Guardado local'&&<Check/>}{tr(status)}</small></div>
 </header>
 <section className="tree glass" aria-label={tr('Explorador')}>
  <button className="toggle" aria-label={tr('Explorador')} aria-expanded={explore} onClick={()=>setExplore(!explore)}><PanelLeft/>{explore&&tr('Explorador')}</button>
  {explore&&<>
   <div className="nodes">
   <button className="project" onClick={()=>show('projects')}><FolderOpen/>{project.name}<ChevronDown/></button>
   {project.illustrative===true&&<p style={{color:"var(--mint)",fontSize:12}}>{tr('Muestra provisional · No canónica')}</p>}
   <button className="guide" onClick={()=>show('guide')}><Plus/>{bi('Creación guiada','Guided creation')}</button>
   {branch()}
   {views?.isolated&&<div className="specialLink"><p>{tr('Ubicaciones especiales')}</p><button onClick={()=>showSpecial('isolated')}><Orbit/>{views.isolated[1]}</button></div>}
   </div>
   <div className="create">{star&&<button onClick={()=>show('newWorld')}><Plus/>{tr('Nuevo mundo')}</button>}<button onClick={()=>systemDialog()}><Plus/>{tr('Nuevo sistema')}</button><button onClick={()=>configure()}><Plus/>{tr('Nueva estructura')}</button></div>
  </>}
 </section>
 {!world&&!node&&<div className="empty"><h2>{star?star.name:project.name}</h2>
 <p>{star?tr('Genera el primer planeta de este sistema.'):tr('Crea un sistema o añade una estructura desde el explorador.')}</p>
 <button className="save" onClick={()=>star?show('newWorld'):systemDialog()}><Plus/>{star?tr('Generar primer mundo'):tr('Crear sistema estelar')}</button></div>}
 {world&&(area||poi)&&!system&&!placing&&<aside className="glass" aria-label="Inspector">
 <div className="row"><MapPin/>{area?areaNames()[area.kind??'admin']:featureNames()[poi?.kind as keyof ReturnType<typeof featureNames>]??bi('Punto de interés','Point of interest')}<button aria-label={tr('Cerrar inspector')} onClick={()=>select(null)}><X/></button></div>
 <h2>{(area??poi)!.name}<button aria-label={area?bi('Editar región','Edit region'):bi('Editar lugar','Edit place')} onClick={()=>show(area?'editArea':'editPOI')}><Pencil/></button></h2>
 <p className="description">{(area??poi)!.description}</p>
 {gallery((area??poi)!)}
 <p>{world.name}{(area??poi)?.procedural&&bi(' · Procedural, sin ratificar',' · Procedural, unratified')}</p>
 {area?<><button onClick={()=>focus(area.continent)}>{continents[area.continent]?.name}<ChevronRight/></button>
 {cities.filter(c=>c.areaId===area.id).map(c=><button key={c.id} onClick={()=>focus(c.id)}><Building2/>{c.name}</button>)}
 {pois.filter(o=>o.areaId===area.id).map(o=><button key={o.id} onClick={()=>focus(o.id)}><MapPin/>{o.name}</button>)}
 {brushField}
 <button onClick={()=>{place('paint');setLayer(wid)}}>{bi('Pintar territorio','Paint territory')}</button>
 <button onClick={()=>{place('erase');setLayer(wid)}}>{bi('Borrar territorio','Erase territory')}</button>
 </>:poi&&<>
 <p>{coordinates(poi.lat,poi.lng)}</p>
 {poi.region>=0&&<button onClick={()=>focus(poi.region)}>{continents[poi.region]?.name??tr('Isla')}</button>}
 {assigned&&<button onClick={()=>{select(assigned.id);setLayer(wid)}}>{assigned.name}</button>}
 {poi.cityId&&<button onClick={()=>focus(poi.cityId!)}>{cities.find(c=>c.id===poi.cityId)?.name}</button>}
 <button onClick={()=>place('movePOI')}><Move/>{bi('Mover lugar','Move place')}</button>
 </>}
 <button className="danger" onClick={()=>show('deleteGeo')}><Trash2/>{tr('Eliminar')}</button>
 </aside>}
 {entity&&!placing&&<aside className="glass" aria-label={tr('Inspector')}>
 <div className="row">{city?<MapPin/>:<Mountain/>}{city?(city.capital?'Capital':tr('Ciudad')):tr('Continente')}<button aria-label={tr('Cerrar inspector')} onClick={()=>select(null)}><X/></button></div>
 <h2>{entity.name}<button aria-label={city?tr('Editar ciudad'):tr('Renombrar continente')} onClick={()=>show('entity')}><Pencil/></button></h2>
 {entity.description&&<p className="description">{description(entity.description)}</p>}
 {gallery(entity)}
 {city&&areas.filter(a=>a.id===city.areaId).map(a=><button key={a.id} onClick={()=>{select(a.id);setLayer(wid)}}>{a.name}</button>)}
 {city&&pois.filter(o=>o.cityId===city.id).map(o=><button key={o.id} onClick={()=>focus(o.id)}>{o.name}</button>)}
 {city?<><p>{coordinates(city.lat,city.lng)}</p>
 {continents[city.region]?<button onClick={()=>focus(city.region)}><Mountain/>{continents[city.region].name}<ChevronRight/></button>:<p>{tr('Isla')}</p>}
 <button onClick={()=>place('move')}><Move/>{tr('Mover ciudad')}</button>
 <button className="danger" onClick={()=>show('deleteCity')}><Trash2/>{tr('Eliminar ciudad')}</button></>:region&&<>
 <p>{Math.round(region.areaKm2).toLocaleString(lang==='en'?'en-US':'es-PE')} km²</p>
 {areas.filter(a=>a.continent===region.id).map(a=><button key={a.id} onClick={()=>{setLayer(wid);select(a.id)}}><Layers/>{a.name}</button>)}
 <button className="danger" onClick={()=>show('deleteGeo')}>{bi('Eliminar continente','Delete continent')}</button>
 <h3>{tr('Ciudades')}</h3>{cities.filter(c=>c.region===region.id).map(c=><button key={c.id} onClick={()=>focus(c.id)}><MapPin/>{c.name}<ChevronRight/></button>)}
 <button onClick={()=>place('new')}><MapPinPlus/>{tr('Añadir ciudad')}</button></>}
 </aside>}
 {(world||inSpace)&&<>
 <div className="tools glass">
 <select aria-label={tr('Modo de exploración')} title={tr('Modo de exploración')} value={mode} onChange={e=>{setPrefs({mode:e.target.value as Mode})}}>
 {Object.entries(modes).map(([id,m])=><option key={id} value={id}>{tr(m.label)}</option>)}</select>
 {!system&&<>
  {world&&!gaseous(world)&&<button aria-label={bi('Capas cartográficas','Map layers')} title={bi('Capas cartográficas','Map layers')} onClick={()=>show('layers')}><MapIcon/></button>}
  {world&&!gaseous(world)&&<button aria-label={flat?tr('Globo 3D'):tr('Mapa 2D')} title={flat?tr('Globo 3D'):tr('Mapa 2D')} onClick={toggleMap}>{flat?<Globe2/>:<MapIcon/>}<span>{flat?'3D':'2D'}</span></button>}
  {world?.territories&&<button title={tr('Territorios aproximados')} aria-label={tr('Territorios aproximados')} aria-pressed={political} onClick={()=>setLayer(political?'':wid)}><Layers/></button>}
  {world&&!gaseous(world)&&<button aria-label={tr('Añadir ciudad al mapa')} title={tr('Añadir ciudad')} onClick={()=>{select(null);place('new')}}><MapPinPlus/></button>}
 </>}
 {system&&star&&<button aria-label={tr('Órbitas')} title={tr('Mostrar u ocultar órbitas')} aria-pressed={rings} onClick={()=>{setPrefs({orbits:!rings})}}><Orbit/></button>}
 <button aria-label={tr('Restablecer vista')} title={tr('Restablecer vista')} onClick={reset}><LocateFixed/></button>
 <button aria-label={tr('Acercar')} onClick={()=>zoom(1.28)}><Plus/></button><button aria-label={tr('Alejar')} onClick={()=>zoom(1/1.28)}><Minus/></button></div>
 {world&&!(system&&above)&&<footer><div>{system?tr('Vista esquemática'):<span id="scale" title={tr('Escala aproximada en el centro')}/>}</div>
 <button className="glass" onClick={()=>open(system&&selected!==star?.id?selected||wid:system?wid:undefined)}><Layers/>{system?tr('Volver a ')+(selected===star?.id?world.name:inspected?.name??world.name):tr('Ver sistema estelar')}</button>
 <div>{system?(star?.worlds.length===1?tr('1 planeta'):star?.worlds.length+tr(' planetas')):political?tr('Territorios aproximados'):world.name+' · '+(gaseous(world)?bi('Vista atmosférica','Atmospheric view'):cities.length===1?bi('1 ciudad','1 city'):cities.length?cities.length+tr(' ciudades'):tr('Solo terreno'))}</div></footer>}
 </>}
 {political&&!areas.length&&!placing&&!error&&<div className="notice glass"><span>{tr('Territorios aproximados · La división puede interrumpirse a 180°.')}</span><button onClick={()=>setLayer('')}>{tr('Ocultar')}</button></div>}
 {!dialog&&(error||placing)&&<div className="notice glass" role="status"><span>{tr(error)||(placing==='paint'||placing==='erase'?bi('Pulsa en el mapa para aplicar el pincel.','Click the map to apply the brush.'):placing==='poi'||placing==='movePOI'?bi('Selecciona una ubicación en el mapa.','Choose a location on the map.'):placing&&placing!=='new'&&placing!=='move'?bi('Selecciona una ubicación en tierra firme.','Choose a point on land.'):placing==='move'?tr('Elige la nueva ubicación en tierra'):tr('Selecciona en tierra dónde añadir la ciudad'))}</span><button onClick={()=>{place(null);setError('')}} >{placing==='paint'||placing==='erase'?bi('Terminar','Finish'):tr(placing?'Cancelar':'Cerrar')}</button></div>}
 </>}
 {dialog==='layers'&&<MapLayers close={close}/>}
 {dialog==='catalog'&&<Catalog project={project} close={close} go={locateEntry} toggle={r=>patchEntity(r.item,{favorite:!r.item.favorite},r.kind==='sun'?r.system:undefined)}/>}
 {dialog==='card'&&active&&<Modal title={active.name} close={close}>
 <p>{node?tr(kinds[node.kind]):tr(system?'Sistema estelar':'Planeta')} · {node?above?.name??project.name:system?above?.name??project.name:star?.name}</p>
 <p className="description">{description(active.description)}</p>
 {!node&&!system&&world&&<p>{term(profileOf(world).type)} · {term(profileOf(world).habitability)} · {term('civilization')}: {term(profileOf(world).civilization)}</p>}
 {gallery(active)}
 <button onClick={()=>node?configure(node.id):system?systemDialog(star):show('planet')}><Pencil/>{bi('Editar ficha','Edit card')}</button>
 </Modal>}
 {dialog==='sun'&&star&&<Details title={bi('Editar estrella','Edit star')} entity={star.sun??{name:star.name,description:''}} close={close} submit={v=>updateStar({...star,sun:{...star.sun,...v}})}/>}
 {(dialog==='newPOI'||dialog==='editPOI')&&<Details title={dialog==='newPOI'?bi('Nuevo punto de interés','New point of interest'):bi('Editar lugar','Edit place')} close={close} entity={dialog==='editPOI'?poi:undefined} extra={cityField} submit={savePlace}/>}
 {(dialog==='newArea'||dialog==='editArea'||dialog==='newLand')&&<Details title={dialog==='newLand'?bi('Nuevo continente','New continent'):dialog==='newArea'?bi('Nueva región','New region'):bi('Editar región','Edit region')} close={close} entity={dialog==='editArea'?area:undefined} extra={<>{dialog!=='newLand'&&areaField}{dialog!=='editArea'&&brushField}</>} submit={savePlace}/>}
 {dialog==='settings'&&<Settings close={close}/>}
 {dialog==='about'&&<About close={close}/>}
 {(dialog==='wizard'||dialog==='guide')&&<Wizard project={dialog==='guide'?project:undefined} current={dialog==='guide'?sid:undefined} close={close} done={activate}/>}
   <input hidden type="file" accept=".json" ref={file} onChange={e=>{
   const f=e.target.files?.[0];e.target.value=''
   if(f)void task(async()=>{
    const next=await importProject(f)
    if(Object.values(catalog).includes(next.name))next.name=next.name.slice(0,44)+tr(' (importado)')
    activate(next)
   })
  }}/>

 {home&&!dialog&&error&&<div className="notice glass" role="alert">{tr(error)}<button onClick={close}>{tr('Cerrar')}</button></div>}
 {dialog==='projects'&&<Modal title={tr('Proyectos')} close={close}>
  <ProjectList catalog={catalog} current={project.id} busy={working||status==='Guardando'} open={id=>task(async()=>activate((await load(id)).project))} edit={()=>show('project')}/>
  <div className="menu">
   {!home&&<button onClick={()=>{close();setHome(true)}}><Orbit/>{bi('Inicio','Home')}</button>}
   <button onClick={()=>show('settings')}><Settings2/>{bi('Configuración','Settings')}</button>
   <button onClick={()=>show('wizard')}><Plus/>{bi('Crear mi cosmología','Create my cosmology')}</button>
   <button onClick={()=>show('newProject')}><Plus/>{tr('Nueva cosmología')}</button>
   <button disabled={working} onClick={()=>task(()=>downloadProject({...project,focus:here||undefined}))}><Download/>{tr('Exportar proyecto')}</button>
   <button disabled={working} onClick={()=>file.current?.click()}><Upload/>{tr('Importar proyecto')}</button>
   {template&&<button disabled={working} onClick={()=>task(async()=>activate({...await starter(),id:uid(),name:template!.name+tr(' · Copia')}))}><Orbit/>{tr('Crear copia de ')}{template.name}</button>}
  </div>
  {working&&<p>{tr('Procesando archivo…')}</p>}
  {error&&<p role="alert">{tr(error)}</p>}
 </Modal>}
 {dialog==='newProject'&&<Details title={tr('Nueva cosmología')} action="Crear proyecto" close={close} submit={v=>activate({...v,id:uid(),systems:[]})}/>}
 {dialog==='project'&&<Details title={tr('Editar proyecto')} close={close} entity={project}
 extra={template&&<label className="check"><input type="checkbox" defaultChecked={!!views} name="symbolic"/>{template.views.isolated?tr('Habilitar vistas simbólicas y acceso especial local'):bi('Habilitar vistas simbólicas','Enable symbolic views')}</label>}
 submit={(v,_,__,form)=>change({...project,...v,...(template?{symbolic:form.has('symbolic')}:{})})}/>}
 {dialog==='structure'&&<StructureForm error={tr(error)} project={project} current={sid} existing={nodes.find(n=>n.id===editing)} close={close} save={saveNode} remove={deleteNode}/>}
 {dialog==='newSystem'&&<Details title={tr('Nuevo sistema estelar')} close={close} action="Crear sistema" submit={newSystem} extra={<>{galaxyField}{lightField}</>}/>}
 {dialog==='system'&&star&&<Details title={tr('Editar sistema')} entity={star} close={close} submit={(v,_to,_capital,form)=>updateStar({...star,...v,galaxy,light:form.get('light') as System['light']})}
 extra={<>{galaxyField}{lightField}{systems.indexOf(star)>0&&<button type="button" onClick={()=>{
   const sorted=systems.slice(),i=sorted.indexOf(star)
   sorted.splice(i,1);sorted.splice(i-1,0,star);change({...project,systems:sorted})
 }}><ArrowUp/>{tr('Subir en el explorador')}</button>}
 {!star.worlds.length&&<button type="button" className="danger" onClick={()=>show('deleteSystem')}><Trash2/>{tr('Eliminar sistema vacío')}</button>}</>}/>}
 {dialog==='newWorld'&&star&&<Generator system={star} done={addWorld} close={close}/>}
 {dialog==='regenerate'&&world&&star&&<Generator system={star} close={close} source={world} done={w=>{
  select(null);selections.delete(w.id);setLayer('');updateWorld(w)
 }}/>}
 {dialog==='planet'&&world&&<Details title={tr('Editar planeta')} entity={world} systems={systems} systemId={sid} close={close} submit={editPlanet} extra={<>
  <label>{bi('Radio (km)','Radius (km)')}<input name="radius" type="number" step="any" min="0.000001" required defaultValue={world.radius}/></label>
  <p>{tr('Semilla ')}{world.seed}</p>
  <ProfileFields key={world.id} initial={profileOf(world)} editing/>
  {world.template&&<button type="button" onClick={()=>show('regenerate')}><Globe2/>{bi('Regenerar geografía','Regenerate geography')}</button>}
  <button className="danger" type="button" onClick={()=>show('deleteWorld')}><Trash2/>{tr('Eliminar planeta')}</button></>}/>}
 {dialog==='entity'&&entity&&<Details title={city?tr('Editar ciudad'):tr('Editar continente')} close={close} entity={entity} capital={city?.capital} submit={saveEntity}/>}
 {dialog==='newCity'&&<Details title={tr('Añadir ciudad')} action="Crear ciudad" close={close} capital={false} submit={saveEntity}/>}
 {dialog?.startsWith('delete')&&<Modal title={tr('Eliminar ')+confirmName} close={close}>
  {dialog==='deleteGeo'&&region&&<p>{bi('Se quitarán la clasificación continental y sus regiones. La tierra y los marcadores se conservarán.','The continent and its regions will be unassigned. Land and markers will be retained.')}</p>}
 <p>{dialog==='deleteWorld'?tr('Se perderán el planeta, sus ciudades y sus cambios. '):''}{tr('Esta acción no se puede deshacer.')}</p>
  <div className="actions"><button onClick={close}>{tr('Cancelar')}</button><button className="danger" onClick={remove}>{tr('Eliminar')}</button></div>
 </Modal>}
 </main>
}
const root=createRoot(document.getElementById('root')!)
root.render(<p className="empty">{tr('Abriendo cosmología…')}</p>)
load().then(library=>root.render(<Editor library={library}/>)).catch(()=>root.render(<p role="alert" className="empty">{tr('No se pudo abrir el almacenamiento local. Comprueba que IndexedDB esté disponible y recarga la página.')}</p>))
