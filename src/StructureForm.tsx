import {Notes,readNotes} from './Discovery'
import {useState} from 'react'
import {Dice5,Plus,Trash2,X} from 'lucide-react'
import {Modal} from './Dialogs'
import {uid,type Project} from './data'
import {allows,kinds,colors,links,parents,sceneKind,targets,type Structure,type Kind,type Link} from './structure'
import {tr} from './i18n'

const random=()=>crypto.getRandomValues(new Uint32Array(1))[0]
export function StructureForm({error,project,current,existing,close,save,remove}:{
 error:string,project:Project,current?:string,existing?:Structure,close:()=>void,save:(n:Structure,attach:boolean)=>void,remove:()=>void
}){
 const nodes=project.nodes??[]
 const here=nodes.find(n=>n.id===current)
 const [kind,setKind]=useState<Kind>(existing?.kind??(here?({universe:'galaxy',lower:'universe',higher:'lower',outer:'abstract'} as Partial<Record<Kind,Kind>>)[here.kind]:undefined)??'galaxy')
 const [container,setContainer]=useState<string>()
 const [id]=useState(()=>existing?.id??uid())
 const [seed,setSeed]=useState(()=>String(existing?.seed??random()))
 const [quantity,setQuantity]=useState(existing?.quantity??'unknown')
 const [edges,setEdges]=useState<Link[]>(existing?.links??[])
 const [confirm,setConfirm]=useState(false)
 const options=targets(project).filter(t=>t.id!==id)
 const eligible=nodes.filter(n=>allows(nodes,kind,id,n))
 const attach=!existing&&(here?parents[here.kind].includes(kind)&&!here.parent:kind==='galaxy'&&project.systems.some(s=>s.id===current&&!s.galaxy))
 const target=here??project.systems.find(s=>s.id===current)
 const transcend=!existing&&kind==='outer'&&here?.kind==='higher'
 function patch(i:number,v:Partial<Link>){setEdges(edges.map((l,j)=>j===i?{...l,...v}:l))}
 if(confirm)return <Modal title={tr('Eliminar')+' '+existing!.name} close={()=>setConfirm(false)}>
  <p>{tr('Se eliminarán sus vínculos. Los elementos asociados se conservarán en la raíz del proyecto.')}</p>
  <div className="actions"><button onClick={()=>setConfirm(false)}>{tr('Cancelar')}</button><button className="danger" onClick={remove}>{tr('Eliminar')}</button></div>
 </Modal>
 return <Modal title={tr(existing?'Editar estructura':'Nueva estructura')} close={close}>
 <form onSubmit={e=>{
  e.preventDefault()
  const data=new FormData(e.currentTarget),get=(key:string)=>String(data.get(key)??'').trim()
  const relations=edges.slice()
  if(transcend&&data.has('attach'))relations.push({type:'transcendence',target:here.id})
  save({favorite:existing?.favorite,images:existing?.images,...readNotes(data),id,kind,name:get('name'),description:get('description'),source:get('source'),parent:get('parent'),
   seed:Number(seed),color:get('color'),shape:(get('shape')||'spiral') as Structure['shape'],density:Number(get('density')||2),
   links:relations.filter((l,i)=>relations.findIndex(t=>t.type===l.type&&t.target===l.target)===i),
   quantity,count:quantity==='finite'?get('count'):undefined},!!attach&&data.has('attach'))
 }}>
 <label>{tr('Nombre')}<input name="name" required pattern=".*\S.*" maxLength={80} defaultValue={existing?.name}/></label>
 <label>{tr('Tipo')}<select disabled={!!existing} value={kind} onChange={e=>{setKind(e.target.value as Kind);setContainer(undefined)}}>
 {Object.entries(kinds).map(([k,title])=><option key={k} value={k}>{tr(title)}</option>)}</select></label>
 {parents[kind].length>0&&<label>{tr(sceneKind(kind)?'Contenida en':'Estructura asociada')}<select key={kind} name="parent" value={container??existing?.parent??(!attach&&eligible.some(n=>n===here)?current:'')} onChange={e=>setContainer(e.target.value)}>
 <option value="">{tr('Sin asignar')}</option>{eligible.map(n=><option key={n.id} value={n.id}>{n.name}</option>)}</select></label>}
 {((attach&&!container)||transcend)&&<label className="check"><input type="checkbox" name="attach" defaultChecked/>{tr(transcend?'Registrar trascendencia sobre ':'Incluir ')}{target?.name}</label>}
 {kind==='outer'&&<p>{tr('Vincula una Cosmología Superior con «Trasciende a» para habilitar el cambio de representación.')}</p>}
 {kind==='higher'&&<p>{tr('Agrupa organizaciones anidadas. Los universos se registran en la organización inferior.')}</p>}
 <label>{tr('Descripción')}<textarea name="description" rows={2} maxLength={4000} defaultValue={existing?.description}/></label>
 {sceneKind(kind)&&<Notes value={existing}/>}
 {kind==='galaxy'&&<label>{tr('Forma galáctica')}<select name="shape" defaultValue={existing?.shape}>
 <option value="spiral">{tr('Espiral')}</option><option value="elliptical">{tr('Elíptica')}</option><option value="irregular">{tr('Irregular')}</option></select></label>}
 <div className="row appearance"><label>{tr('Color')}<input key={kind} name="color" type="color" defaultValue={existing?.color??colors[kind]}/></label>
 {sceneKind(kind)&&<><label>{tr('Semilla')}<input type="number" min="0" max="4294967295" required value={seed} onChange={e=>setSeed(e.target.value)}/></label>
 <button type="button" aria-label={tr('Semilla aleatoria')} onClick={()=>setSeed(String(random()))}><Dice5/></button></>}</div>
 {['galaxy','universe'].includes(kind)&&<label>{tr('Densidad visual')}<select name="density" defaultValue={existing?.density??2}><option value="1">{tr('Baja')}</option><option value="2">{tr('Media')}</option><option value="3">{tr('Alta')}</option></select></label>}
 <label>{tr('Cardinalidad declarada')}<select value={quantity} onChange={e=>setQuantity(e.target.value as Structure['quantity'])}>
 <option value="unknown">{tr('Indeterminada')}</option><option value="finite">{tr('Finita')}</option><option value="infinite">{tr('Infinita')}</option></select></label>
 {quantity==='finite'&&<label>{tr('Cantidad declarada')}<input name="count" required inputMode="numeric" pattern="[0-9]+" maxLength={80} defaultValue={existing?.count}/></label>}
 <label>{tr('Procedencia o referencia')}<input name="source" maxLength={200} defaultValue={existing?.source??tr('Creación propia')}/></label>
 {edges.map((l,i)=><div key={i} className="row relation">
 <select aria-label={tr('Relación')} value={l.type} onChange={e=>patch(i,{type:e.target.value as Link['type']})}>{Object.entries(links).map(([key,label])=><option key={key} value={key}>{tr(label)}</option>)}</select>
 <select aria-label={tr('Destino')} value={l.target} onChange={e=>patch(i,{target:e.target.value})}>{options.map(t=><option key={t.id} value={t.id}>{t.name} · {tr(kinds[t.kind as Kind]??(t.kind==='system'?'Sistema':'Planeta'))}</option>)}</select>
 <button type="button" aria-label={tr('Quitar relación')} onClick={()=>setEdges(edges.filter((_,j)=>i!==j))}><X/></button></div>)}
 {options.length>0&&<button type="button" onClick={()=>setEdges([...edges,{type:kind==='outer'?'transcendence':'association',target:options[0].id}])}><Plus/>{tr('Añadir relación')}</button>}
 {existing&&<button type="button" className="danger" onClick={()=>setConfirm(true)}><Trash2/>{tr('Eliminar estructura')}</button>}
 {error&&<p role="alert">{tr(error)}</p>}
 <div className="actions"><button type="button" onClick={close}>{tr('Cancelar')}</button><button className="save">{tr(existing?'Guardar':'Crear estructura')}</button></div>
 </form></Modal>
}
