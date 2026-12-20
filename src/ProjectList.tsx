import {useState} from 'react'
import {Archive,ArchiveRestore,Check,FolderOpen,Pencil} from 'lucide-react'
import {bi} from './preferences'
import {tr} from './i18n'
import type {Catalog} from './data'

const legacy=new Set(['demo','local-starter-1','local-starter-51','public-starter-1'])
const key=(id:string)=>'archive/'+id
export function ProjectList({catalog,current,busy,open,edit}:{catalog:Catalog,current:string,busy:boolean,open:(id:string)=>void,edit:()=>void}){
 const [archived,setArchived]=useState(()=>new Set([...legacy].filter(id=>{
  const value=localStorage.getItem(key(id))
  return value==='yes'||(value===null&&id==='demo'&&!catalog.demo)
 })))
 const all={...catalog,demo:catalog.demo??bi('Atlas de ejemplo','Sample atlas')}
 function toggle(id:string){
  const next=new Set(archived)
  if(next.has(id))next.delete(id);else next.add(id)
  localStorage.setItem(key(id),next.has(id)?'yes':'no')
  setArchived(next)
 }
 const rows=(hidden:boolean)=>Object.entries(all).filter(([id])=>archived.has(id)===hidden).map(([id,name])=><div className="row" key={id}>
  <button disabled={busy} className={id===current?'on':''} onClick={()=>{if(hidden)localStorage.setItem(key(id),'yes');open(id)}}><FolderOpen/>{name}{id===current&&<Check/>}</button>
  {id===current&&<button aria-label={tr('Editar proyecto')} onClick={edit}><Pencil/></button>}
  {legacy.has(id)&&<button aria-label={(hidden?bi('Restaurar ','Restore '):bi('Archivar ','Archive '))+name} onClick={()=>toggle(id)}>{hidden?<ArchiveRestore/>:<Archive/>}</button>}
 </div>)
 const history=rows(true)
 return <div className="projects">{rows(false)}
 {history.length>0&&<details><summary>{bi('Archivo','Archive')}</summary>{history}</details>}
 </div>
}
