import {useEffect,useState} from 'react'
import {Info,X} from 'lucide-react'
import type {Named} from './data'
import {tr} from './i18n'
import {usePrefs} from './preferences'

const guide={
 flat:['I','Terrenal','Cartografía','Una proyección plana permite editar la superficie. La escala varía con la latitud.'],
 planet:['II-A','Planetario','Cartografía','El globo y el mapa comparten continentes y asentamientos.'],
 system:['II-B','Estelar','Astronomía','La gravedad mantiene en órbita a los cuerpos de un sistema estelar. Las órbitas de esta vista son esquemáticas.'],
 galaxy:['II-C','Galáctico','Astronomía','Una galaxia reúne estrellas, gas y polvo ligados por la gravedad. Solo los sistemas registrados tienen ficha.'],
 universe:['III','Plano Universal','Astronomía','Las galaxias se agrupan en filamentos separados por grandes vacíos. La vista muestra una distribución ilustrativa.'],
 lower:['IV','Cosmología Inferior','Cosmología ficticia','Esta organización agrupa universos. Cada esfera representa un universo registrado.'],
 higher:['V','Cosmología Superior','Cosmología ficticia','Aquí se exploran organizaciones anidadas. La estructura de sus relaciones determina la jerarquía.'],
 outer:['VI','Outerversal','Cosmología ficticia','Las figuras representan relaciones cualitativas de trascendencia. Su separación visual carece de escala física.']
}
type Scale=keyof typeof guide
type Entry=[string,string,string,string]
type Props={project:string,active:Named}&({scale:Scale,entry?:never}|{scale:'symbol'|'dark'|'isolated',entry:Entry})
export function Discovery({scale,active,project,entry}:Props){
 const {cards}=usePrefs()
 const key='discovery/'+project+'/'+scale
 const [open,setOpen]=useState<'preview'|'manual'|null>(()=>entry&&scale!=='symbol'||sessionStorage.getItem(key)||!cards?null:'preview')
 const [rank,name,domain,text]=entry??guide[scale as Scale]
 const display=(value:string)=>entry?value:tr(value)
 useEffect(()=>{
  if(open!=='preview'||!cards)return
  sessionStorage.setItem(key,'1')
  const timer=setTimeout(()=>setOpen(null),8500)
  return ()=>clearTimeout(timer)
 },[key,open])
 return <>
  <button className="info" aria-label={tr('Información de escala')} aria-expanded={!!open} onClick={()=>setOpen(open?null:"manual")}><Info/><span>{rank&&rank+' · '}{display(name)}</span></button>
  {open&&<section aria-label={tr('Ficha de descubrimiento')} className={"discovery glass "+open}>
   <div className="row">{display(domain)}{rank&&' · '+rank}<button aria-label={tr('Cerrar ficha')} onClick={()=>setOpen(null)}><X/></button></div>
   <strong>{display(name)}</strong>
   <p>{display(text)}</p>
   {active.description&&<p>{open==='preview'&&active.description.length>120?active.description.slice(0,117)+'…':active.description}</p>}
   {active.composition&&<p><b>{tr('Composición')}</b> · {active.composition}</p>}
   {active.fact&&<p><b>{tr('Curiosidad')}</b> · {active.fact}</p>}
  </section>}
 </>
}
export function Notes({value}:{value?:Named}){
 return <details className="notes"><summary>{tr('Ficha de descubrimiento')}</summary>
  <label>{tr('Composición')}<textarea name="composition" rows={2} maxLength={500} defaultValue={value?.composition}/></label>
  <label>{tr('Curiosidad')}<textarea name="fact" rows={2} maxLength={500} defaultValue={value?.fact}/></label>
 </details>
}
export function readNotes(data:FormData){
 return {composition:String(data.get('composition')??'').trim()||undefined,fact:String(data.get('fact')??'').trim()||undefined}
}
