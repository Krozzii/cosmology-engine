import {bi,setPrefs,usePrefs} from './preferences'
import {Modal} from './Dialogs'

export function MapLayers({close}:{close:()=>void}){
 const {layers,labels}=usePrefs()
 const names={
  surface:bi('Relieve y superficie','Terrain and surface'),continents:bi('Continentes e islas','Continents and islands'),
  water:bi('Hidrografía','Hydrography'),nature:bi('Regiones naturales','Natural regions'),political:bi('Fronteras políticas','Political borders'),
  administrative:bi('Divisiones administrativas','Administrative divisions'),settlements:bi('Asentamientos','Settlements'),
  places:bi('Lugares de interés','Points of interest'),grid:bi('Cuadrícula geográfica','Graticule')
 }
 return <Modal title={bi('Capas cartográficas','Map layers')} close={close}>
 <div className="actions">{[false,true].map(on=><button key={String(on)} onClick={()=>setPrefs({layers:{...layers,surface:!on,water:true,political:on,administrative:on}})}>{on?bi('Político','Political'):bi('Físico','Physical')}</button>)}</div>
 {(Object.keys(names) as (keyof typeof names)[]).map(k=><label className="check pref" key={k}><input type="checkbox" checked={layers[k]} onChange={()=>setPrefs({layers:{...layers,[k]:!layers[k]}})}/>{names[k]}</label>)}
 <label className="check pref"><input type="checkbox" checked={labels} onChange={()=>setPrefs({labels:!labels})}/>{bi('Etiquetas','Labels')}</label>
 <div className="actions"><button className="save" onClick={close}>{bi('Listo','Done')}</button></div></Modal>
}
export const areaNames=()=>({admin:bi('Región administrativa','Administrative region'),country:bi('País','Country'),natural:bi('Región natural','Natural region'),custom:bi('Otra división','Other division')})
export const featureNames=()=>({ocean:bi('Océano','Ocean'),sea:bi('Mar','Sea'),lake:bi('Lago','Lake'),river:bi('Río','River'),range:bi('Cordillera','Mountain range'),peak:bi('Montaña','Mountain'),crater:bi('Cráter','Crater'),glacier:bi('Glaciar','Glacier'),basin:bi('Cuenca','Basin'),natural:bi('Accidente natural','Landform'),island:bi('Isla','Island'),archipelago:bi('Archipiélago','Archipelago'),infrastructure:bi('Infraestructura','Infrastructure')})
