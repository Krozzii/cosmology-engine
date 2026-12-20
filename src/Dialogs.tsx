import {ProfileFields} from './ProfileFields'
import {profileOf,preset} from './profiles'
import {Notes,readNotes} from './Discovery'
import {useEffect,useRef,useState,type ReactNode} from 'react'
import {Dice5,X} from 'lucide-react'
import {uid,type World,type Named,type System} from './data'
import {materialize} from './localTemplate'
import {bi} from './preferences'
import {tr} from './i18n'

function validation(field:EventTarget){
 if(!(field instanceof HTMLInputElement||field instanceof HTMLSelectElement||field instanceof HTMLTextAreaElement))return
 field.setCustomValidity('')
 const v=field.validity
 if(v.valid)return
 field.setCustomValidity(v.valueMissing||v.patternMismatch?tr('Completa este campo.'):
  v.rangeOverflow||v.rangeUnderflow?bi('El valor está fuera del intervalo permitido.','The value is outside the allowed range.'):
  bi('Introduce un valor válido.','Enter a valid value.'))
}

export function Modal({title,children,close}:{title:string,children:ReactNode,close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
  const dialog=ref.current!
  dialog.showModal()
  dialog.querySelector('input')?.select()
  return ()=>dialog.close()
 },[])
 return <dialog className="glass" onInvalidCapture={e=>validation(e.target)}
  onInputCapture={e=>{if('setCustomValidity' in e.target)(e.target as HTMLInputElement).setCustomValidity('')}} aria-label={tr(title)} ref={ref} onCancel={e=>{e.preventDefault();close()}}>
  <div className="row"><h2>{tr(title)}</h2><button aria-label={tr('Cerrar')} onClick={close}><X/></button></div>
  {children}
 </dialog>
}
export function IdentityFields({entity,limit=60,hideName=false,setName,setDescription}:{
 entity?:Named,limit?:number,hideName?:boolean,setName?:(value:string)=>void,setDescription?:(value:string)=>void
}){
 return <>
  {!hideName&&<label>{tr('Nombre')}<input name="name" maxLength={limit} defaultValue={entity?.name}
   onChange={e=>setName?.(e.target.value)} required pattern=".*\S.*"/></label>}
  <label>{tr('Descripción')}<textarea name="description" rows={3} maxLength={4000}
   defaultValue={entity?.description} onChange={e=>setDescription?.(e.target.value)}/></label>
 </>
}
export function Details({title,entity,submit,action='Guardar',close,systems,systemId,capital,extra}:{
 title:string,entity?:Named,submit:(value:Named,destination:string,capital:boolean,options:FormData)=>void,action?:string,close:()=>void,systems?:System[],systemId?:string,capital?:boolean,extra?:ReactNode
}){
 return <Modal title={title} close={close}>
  <form onSubmit={event=>{
   event.preventDefault()
   const form=new FormData(event.currentTarget)
   const name=String(form.get('name')).trim()
   if(name)submit({...readNotes(form),name,description:String(form.get('description')).trim()},String(form.get('destination')??systemId),form.has('capital'),form)
  }}>
   <IdentityFields entity={entity}/>
   {systems&&<label>{tr('Sistema estelar')}<select aria-label={tr('Sistema estelar')} name="destination" defaultValue={systemId}>
    {systems.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
   </select></label>}
   {capital!==undefined&&<label className="check"><input type="checkbox" name="capital" defaultChecked={capital}/>{tr('Marcar como capital')}</label>}
   {(systems||title===tr('Editar sistema')||title===tr('Nuevo sistema estelar'))&&<Notes value={entity}/>}
   {extra}
   <div className="actions"><button type="button" onClick={close}>{tr('Cancelar')}</button><button className="save">{tr(action)}</button></div>
  </form>
 </Modal>
}
const randomSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0]
export function Generator({system,done,close,source}:{system:System,done:(w:World)=>void,close:()=>void,source?:World}){
 const [seed,setSeed]=useState(()=>String(source?.seed??randomSeed()))
 const [profile,setProfile]=useState(()=>source?profileOf(source):preset('terrestrial'))
 const [land,setLand]=useState(()=>Math.min(65,Math.max(15,Math.round((source?.landFraction??.34)*100))))
 const [progress,setProgress]=useState<{progress:number,message:string}>()
 const [error,setError]=useState('')
 const request=useRef<AbortController|null>(null)
 useEffect(()=>()=>request.current?.abort(),[])
 async function generate(form:FormData){
  const name=String(form.get('name')).trim()
  if(!name||progress)return
  const world:World={id:uid(),description:'',radius:6371, ...source,profile,surface:undefined,bakedColor:undefined,bakedLiquid:undefined,regions:undefined,pois:undefined,name,seed:Number(seed),landFraction:profile.type==='ocean'?.12:land/100,
   template:String(form.get('template')??source?.template??'continents'),cities:[],continents:[],mask:'',texture:''}
  setError('')
  setProgress({progress:0,message:'Preparando terreno'})
  const controller=request.current=new AbortController()
  try{
   const result=await materialize(world,controller.signal,(progress,message)=>setProgress({progress,message}))
   if(!controller.signal.aborted)done(result)
  }catch{
   if(!controller.signal.aborted){
    setProgress(undefined);setError('No se pudo completar la generación. Prueba otra semilla.')
   }
  }
 }
 return <Modal title={source?bi('Regenerar geografía','Regenerate geography'):tr('Nuevo mundo')} close={close}>
  <p>{tr('Sistema')} {system.name}</p>
  <form onSubmit={e=>{e.preventDefault();generate(new FormData(e.currentTarget))}}>
   <fieldset disabled={!!progress}>
    <label>{tr('Nombre del planeta')}<input name="name" defaultValue={source?.name} maxLength={60} required pattern=".*\S.*"/></label>
    <ProfileFields initial={profile} onChange={setProfile}/>
    {profile.cartography&&profile.liquid&&<label>{tr('Plantilla')}<select name="template" defaultValue={source?.template}><option value="continents">{tr('Continentes')}</option><option value="pangaea">{tr('Supercontinente')}</option><option value="archipelago">{tr('Archipiélago')}</option></select></label>}
    <label htmlFor="seed">{tr('Semilla')}</label>
    <div className="row"><input id="seed" type="number" required min="0" max="4294967295" value={seed} onChange={e=>setSeed(e.target.value)}/><button type="button" aria-label={tr('Semilla aleatoria')} onClick={()=>setSeed(String(randomSeed()))}><Dice5/></button></div>
    {profile.cartography&&profile.liquid&&profile.type!=='ocean'&&<label>{tr('Tierra')} {land} % · {tr('Océano')} {100-land} %<input type="range" min="15" max="65" step="1" value={land} onChange={e=>setLand(Number(e.target.value))}/></label>}
    {source&&<label className="check"><input type="checkbox" required/>{bi('Reemplazar el mapa, sus ciudades y los cambios geográficos de este planeta. Esta acción no se puede deshacer.','Replace this planet’s map, cities and geographic edits. This cannot be undone.')}</label>}
   </fieldset>
   {progress&&<div role="status">{tr(progress.message)} · {progress.progress} %<progress max={100} value={progress.progress}/></div>}
   {error&&<p role="alert">{tr(error)}</p>}
   <div className="actions"><button type="button" onClick={close}>{tr('Cancelar')}</button><button className="save" disabled={!!progress}>{tr('Generar mundo')}</button></div>
  </form>
 </Modal>
}
