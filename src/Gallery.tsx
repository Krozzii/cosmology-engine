import {useEffect,useRef,useState} from 'react'
import {ImagePlus, Images, Maximize2, Trash2, ArrowUp, RefreshCw} from 'lucide-react'
import type {Named} from './data'
import {Modal} from './Dialogs'
import {bi} from './preferences'
import './gallery.css'

const limit=8
const maxLength=950_000

// Only embedded raster images are accepted in portable projects.
export function validImages(value:unknown):boolean {
 return value===undefined||Array.isArray(value)&&value.length<=limit&&value.every(image=>
  typeof image==='string'&&image.length<=maxLength&&image.split(',')[1]?.length%4===0&&
  /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image))
}

async function readImage(file:File):Promise<string>{
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>20_000_000)
  throw Error('format')
 const bitmap=await createImageBitmap(file)
 try{
  const scale=Math.min(1,1200/Math.max(bitmap.width,bitmap.height))
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(bitmap.width*scale))
  canvas.height=Math.max(1,Math.round(bitmap.height*scale))
  const ctx=canvas.getContext('2d')
  if(!ctx)throw Error('canvas')
  ctx.fillStyle='#fff'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
  let image=canvas.toDataURL('image/jpeg',.82)
  if(image.length>maxLength)image=canvas.toDataURL('image/jpeg',.62)
  if(!validImages([image]))throw Error('size')
  return image
 }finally{bitmap.close()}
}

export function Gallery({entity,save}:{entity:Named & {images?:string[]},save:(images:string[])=>void}){
 const [mode,setMode]=useState<'manage'|'preview'|null>(null)
 const [index,setIndex]=useState(0)
 const [remove,setRemove]=useState<number|null>(null)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const add=useRef<HTMLInputElement>(null)
 const replace=useRef<HTMLInputElement>(null)
 const replacement=useRef(0)
 const revision=useRef(0)
 useEffect(()=>()=>{revision.current++},[])
 const images=entity.images??[]
 const close=()=>{revision.current++;setBusy(false);setMode(null);setRemove(null);setError('')}
 const preview=(i:number)=>{setIndex(i);setMode('preview')}
 async function upload(files:FileList|null,at?:number){
  if(!files?.length)return
  const selected=Array.from(files)
  setError('')
  if(at===undefined&&selected.length+images.length>limit){
   setError(bi('Se permiten hasta ocho imágenes.','Up to eight images are allowed.'));return
  }
  setBusy(true)
  const request=++revision.current
  try{
   const loaded=await Promise.all(selected.map(readImage))
   if(request!==revision.current)return
   const next=images.slice()
   if(at===undefined)next.push(...loaded)
   else next[at]=loaded[0]
   save(next)
  }catch{
   if(request===revision.current)setError(bi('No se pudo abrir la imagen. Usa PNG, JPEG o WebP de hasta 20 MB.','Could not open the image. Use PNG, JPEG or WebP up to 20 MB.'))
  }finally{if(request===revision.current)setBusy(false)}
 }
 return <section className="entity-gallery" aria-label={bi('Galería','Gallery')}>
  {images[0]&&<button type="button" className="gallery-cover" onClick={()=>preview(0)} aria-label={bi('Ampliar imagen principal','Expand main image')}>
   <img src={images[0]} alt="" loading="lazy"/><Maximize2/>
  </button>}
  <button type="button" onClick={()=>{setError('');setMode('manage')}}><Images/>{bi('Gestionar galería','Manage gallery')}</button>
  {mode==='manage'&&<Modal title={bi('Galería','Gallery')} close={close}>
   <p>{entity.name} · {images.length}/{limit}</p>
   <div className="gallery-grid">{images.map((src,i)=><div key={i} className="gallery-item">
    <button type="button" className="gallery-thumb" onClick={()=>preview(i)} aria-label={bi('Ampliar imagen ','Expand image ')+(i+1)}><img src={src} alt="" loading="lazy"/></button>
    <span>{i===0?bi('Principal','Main'):bi('Imagen ','Image ')+(i+1)}</span>
    <div className="gallery-actions">
     {i!==0&&<button type="button" title={bi('Hacer principal','Make primary')} aria-label={bi('Hacer principal ','Make primary ')+(i+1)} onClick={()=>save([src,...images.filter((_,j)=>j!==i)])}><ArrowUp/></button>}
     <button type="button" title={bi('Reemplazar','Replace')} aria-label={bi('Reemplazar imagen ','Replace image ')+(i+1)} disabled={busy} onClick={()=>{replacement.current=i;replace.current?.click()}}><RefreshCw/></button>
     <button type="button" title={bi('Eliminar','Delete')} aria-label={bi('Eliminar imagen ','Delete image ')+(i+1)} onClick={()=>setRemove(i)}><Trash2/></button>
    </div>
   </div>)}</div>
   {remove!==null&&<div className="gallery-confirm" role="alert">
    <p>{bi('¿Eliminar esta imagen?','Delete this image?')}</p>
    <button type="button" onClick={()=>setRemove(null)}>{bi('Cancelar','Cancel')}</button>
    <button type="button" className="danger" onClick={()=>{save(images.filter((_,i)=>i!==remove));setRemove(null)}}>{bi('Confirmar eliminación','Confirm deletion')}</button>
   </div>}
   <input ref={add} type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={e=>{void upload(e.target.files);e.target.value=''}}/>
   <input ref={replace} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e=>{void upload(e.target.files,replacement.current);e.target.value=''}}/>
   <button type="button" disabled={busy||images.length>=limit} onClick={()=>add.current?.click()}><ImagePlus/>{bi('Añadir imágenes','Add images')}</button>
   {busy&&<p role="status">{bi('Procesando imágenes…','Processing images…')}</p>}
   {error&&<p role="alert">{error}</p>}
  </Modal>}
  {mode==='preview'&&images[index]&&<Modal title={bi('Imagen ampliada','Expanded image')} close={close}>
   <img className="gallery-expanded" src={images[index]} alt={entity.name}/>
   <button type="button" onClick={()=>setMode('manage')}><Images/>{bi('Volver a la galería','Back to gallery')}</button>
  </Modal>}
 </section>
}
