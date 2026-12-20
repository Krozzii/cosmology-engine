import {useState} from 'react'
import {bi} from './preferences'
import {types,habitations,biospheres,societies,preset,giant,type PlanetProfile,type PlanetType} from './profiles'
import './profiles.css'
export const filters={
 type:types,habitability:habitations,life:biospheres,civilization:societies
}
export type Trait=keyof typeof filters
const lexicon:Record<string,[string,string]>={
 type:['Tipo planetario','Planet type'],habitability:['Habitabilidad','Habitability'],life:['Vida','Life'],civilization:['Civilización','Civilization'],
 terrestrial:['Terrestre','Terrestrial'],ocean:['Oceánico','Ocean'],desert:['Desértico','Desert'],volcanic:['Volcánico','Volcanic'],
 frozen:['Helado','Frozen'],rocky:['Rocoso','Rocky'],metallic:['Metálico','Metallic'],crystal:['Cristalino','Crystalline'],
 exotic:['Exótico','Exotic'],reactive:['Químicamente reactivo','Chemically reactive'],gas:['Gigante gaseoso','Gas giant'],ice:['Gigante helado','Ice giant'],
 custom:['Personalizado','Custom'],unknown:['Desconocido','Unknown'],habitable:['Habitable','Habitable'],hostile:['Inhabitable','Uninhabitable'],none:['Sin presencia conocida','None known'],present:['Presente','Present'],lost:['Desaparecida','Extinct'],
 color:['Color principal','Primary color'],liquidColor:['Color de líquidos','Liquid color'],composition:['Composición','Composition'],materials:['Materiales','Materials'],
 liquid:['Líquido superficial','Surface liquid'],atmosphere:['Atmósfera','Atmosphere'],temperature:['Temperatura','Temperature'],
 clouds:['Nubosidad','Cloud cover'],relief:['Relieve','Relief'],activity:['Actividad geológica','Geological activity'],density:['Densidad geográfica','Feature density'],
 notes:['Estado personalizado y notas','Custom state and notes'],rings:['Anillos','Rings'],cartography:['Superficie cartografiable','Mappable surface']
}
export const term=(id:string)=>lexicon[id]?bi(...lexicon[id]):id
export function ProfileFields({initial,onChange,editing=false}:{initial:PlanetProfile,onChange?:(p:PlanetProfile)=>void,editing?:boolean}){
 const [p,set]=useState(initial)
 function update(next:PlanetProfile){set(next);onChange?.(next)}
 const field=(k:Trait)=><label key={k}>{term(k)}<select aria-label={term(k)} value={p[k]} disabled={editing&&k==='type'} onChange={e=>update(k==='type'?preset(e.target.value as PlanetType):{...p,[k]:e.target.value})}>
 {filters[k].map(v=><option key={v} value={v}>{term(v)}</option>)}</select></label>
 return <div className="planetFields">
 <input type="hidden" name="profile" value={JSON.stringify(p)}/>
 {field('type')}
 <details><summary>{bi('Superficie, vida y civilización','Surface, life and civilization')}</summary>
 {editing&&<p>{bi('Se conserva el mapa. Para cambiar de tipo o reconstruir el relieve, usa Regenerar geografía.','The map is preserved. Use Regenerate geography to change type or rebuild terrain.')}</p>}
 <div className="traitGrid">
 {field('habitability')}{field('life')}{field('civilization')}
 {!editing&&p.cartography&&p.civilization==='present'&&<label>{bi('División territorial','Territorial division')}<select value={p.division??'country'} onChange={e=>update({...p,division:e.target.value as PlanetProfile['division']})}><option value="country">{bi('Países','Countries')}</option><option value="admin">{bi('Administrativa','Administrative')}</option><option value="natural">{bi('Natural','Natural')}</option></select></label>}
 {(['notes','composition','materials','temperature','atmosphere','liquid'] as const).filter(k=>k!=='liquid'||p.cartography).map(k=><label key={k}>{term(k)}<input maxLength={500} value={p[k]} placeholder={bi('Sin especificar','Unspecified')} onChange={e=>update({...p,[k]:e.target.value})}/></label>)}
 {(['color','liquidColor'] as const).filter(k=>k==='color'||(p.cartography&&p.liquid)).map(k=><label key={k}>{term(k)}<input type="color" value={p[k]} onChange={e=>update({...p,[k]:e.target.value})}/></label>)}
 {(['rings','cartography'] as const).map(k=><label key={k} className="check"><input type="checkbox" checked={p[k]} disabled={k==='cartography'&&(editing||giant(p.type))} onChange={e=>update({...p,[k]:e.target.checked})}/>{term(k)}</label>)}
 </div>
 {!editing&&<p>{bi('Deja el líquido en blanco para un mundo seco. Solo se generan asentamientos con civilización presente y superficie cartografiable.','Leave liquid blank for a dry world. Settlements require a present civilization and a mappable surface.')}</p>}
 <div className="traitGrid">{(['clouds','relief','activity','density'] as const).filter(k=>p.cartography||k==='clouds'||k==='activity').map(k=><label key={k}>{term(k)} · {p[k]}<input type="range" value={p[k]} disabled={editing} onChange={e=>update({...p,[k]:Number(e.target.value)})}/></label>)}</div>
 </details></div>
}
