import {uid,type World,type Named,type Location,type Point,type Area} from './data'
import {bi} from './preferences'

export type Operation='continent'|'area'|'paint'|'erase'|'dropArea'|'dropLand'
export async function territory(world:World,op:Operation,p:Location,radius:number,name?:Named,area?:Area){
 const image=new Image()
 image.src=world.mask
 await image.decode()
 const canvas=document.createElement('canvas')
 const W=canvas.width=image.naturalWidth,H=canvas.height=image.naturalHeight
 const ctx=canvas.getContext('2d')!
 ctx.drawImage(image,0,0)
 const bitmap=ctx.getImageData(0,0,W,H),d=bitmap.data
 const cell=({lat,lng}:Point)=>4*(Math.min(H-1,Math.floor((90-lat)*H/180))*W+Math.floor((180+lng)*W/360)%W)
 const land=(i:number)=>d[i]*256+d[i+1]-32768
 let continents=world.continents.slice(),regions=(world.regions??[]).slice()
 const original=continents.length
 const x=cell(p)/4%W,y=Math.floor(cell(p)/4/W)
 const codeAt=cell(p)+2
 let id:number|string|null=area?.id??null
 if(op==='area'){
  if(!continents[p.region])throw Error(bi('Selecciona un continente.','Choose a continent.'))
  const used=new Set(regions.map(r=>r.code))
  for(let i=2;i<d.length;i+=4)if(d[i])used.add(d[i])
  const code=Array.from({length:255},(_,i)=>i+1).find(n=>!used.has(n))
  if(!code)throw Error(bi('Límite de regiones alcanzado.','Region limit reached.'))
  area={...name!,code,continent:p.region,id:uid()}
  regions.push(area);id=area.id
 }
 if(op==='continent'){
  id=original
  continents.push({...name!,id,extreme:0,areaKm2:0,lat:p.lat,lng:p.lng})
 }
 if(op==='dropLand'){
  continents=continents.filter(c=>c.id!==p.region).map((c,id)=>({...c,id}))
  regions=regions.filter(r=>r.continent!==p.region).map(r=>({...r,continent:r.continent>p.region?r.continent-1:r.continent}))
 }
 if(op==='dropArea'){regions=regions.filter(r=>r!==area);id=null}
 if((op==='paint'||op==='erase')&&area?.continent!==land(codeAt-2))
  throw Error(bi('El pincel debe permanecer en su continente.','Stay on the region’s continent.'))
 const sizes=continents.map(()=>0),anchors=continents.map(()=>-1)
 const counts=new Map<number,number>()
 const rad=radius*W/1024
 for(let row=0;row<H;row++){
  const weight=2*Math.PI*world.radius**2/W*(Math.cos(row*Math.PI/H)-Math.cos((row+1)*Math.PI/H))
  for(let col=0;col<W;col++){
   const i=4*(row*W+col)
   let c=land(i)
   if(c<0)continue
   const dx=Math.abs(col-x)
   const inside=Math.min(dx,W-dx)**2+(row-y)**2<=rad**2
   if(op==='dropLand'){
    if(c===p.region){c=32767;d[i+2]=0}
    else if(c>p.region&&c<original)c--
   }else if(op==='continent'){
    if(inside&&c===p.region){c=original;d[i+2]=0}
    else if(c===original)c=32767
   }else if(op==='dropArea'){
    if(c===area!.continent&&d[i+2]===area!.code)d[i+2]=0
   }else if(inside&&c===area!.continent){
    if(op!=='erase')d[i+2]=area!.code
    else if(d[i+2]===area!.code)d[i+2]=0
   }
   d[i]=(c+32768)>>8;d[i+1]=c&255
   if(c<continents.length){sizes[c]+=weight;if(anchors[c]===-1)anchors[c]=i/4}
   const code=d[i+2]
   if(code)counts.set(code,(counts.get(code)??0)+1)
  }
 }
 if(regions.some(r=>!counts.has(r.code))||sizes.some(s=>!s))
  throw Error(bi('Quedaría un territorio vacío. Reduce el pincel o elimina la entidad primero.','A territory would become empty. Reduce brush size or delete it first.'))
 if(op==='continent'||op==='dropLand')continents=continents.map((c,i)=>{
  const a=anchors[i]
  return {...c,areaKm2:sizes[i],...land(cell(c))===i?{}:{lng:360*(a%W+.5)/W-180,lat:90-180*(Math.floor(a/W)+.5)/H}}
 })
 function locate<T extends Point>(item:T){
  const k=cell(item),region=land(k)
  return {...item,region,areaId:regions.find(r=>r.continent===region&&r.code===d[k+2])?.id}
 }
 ctx.putImageData(bitmap,0,0)
 const cities=world.cities.map(locate)
 const pois=world.pois?.map(locate).map(o=>({...o,cityId:cities.some(c=>c.id===o.cityId&&c.region===o.region&&c.areaId===o.areaId)?o.cityId:undefined}))
 return {id,world:{...world,mask:canvas.toDataURL(),continents,regions,cities,pois,territories:true}}
}
