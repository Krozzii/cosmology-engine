import type {Point,World} from './data'

export type Mask={width:number,height:number,data:Uint8ClampedArray,anchors:Map<number,Point>}

// The code and continent together identify an area. Pick an interior cell close
// to its spherical centre, including areas that straddle the date line.
export function readMask(image:HTMLImageElement):Mask{
 const canvas=document.createElement('canvas')
 const width=canvas.width=image.width,height=canvas.height=image.height
 const ctx=canvas.getContext('2d')!
 ctx.drawImage(image,0,0)
 const data=ctx.getImageData(0,0,width,height).data,anchors=new Map<number,Point>()
 const sums=new Map<number,{x:number,y:number,z:number}>()
 const rad=Math.PI/180,step=Math.max(1,Math.floor(width/768))
 function key(i:number){return (data[i]*256+data[i+1]-32768)*256+data[i+2]}
 for(let y=0;y<height;y+=step){
  const lat=(90-(y+.5)*180/height)*rad,cy=Math.cos(lat),sy=Math.sin(lat)
  for(let x=0;x<width;x+=step){
   const i=4*(y*width+x),code=data[i+2]
   if(!code||data[i]<128)continue
   const id=key(i),lng=((x+.5)*360/width-180)*rad,s=sums.get(id)??{x:0,y:0,z:0}
   s.x+=cy*Math.cos(lng);s.y+=sy;s.z+=cy*Math.sin(lng);sums.set(id,s)
  }
 }
 const best=new Map<number,number>()
 for(let y=0;y<height;y+=step){
  const lat=(90-(y+.5)*180/height)*rad,cy=Math.cos(lat),sy=Math.sin(lat)
  for(let x=0;x<width;x+=step){
   const i=4*(y*width+x),code=data[i+2]
   if(!code||data[i]<128)continue
   const id=key(i),s=sums.get(id)!,lng=((x+.5)*360/width-180)*rad
   let score=(s.x*cy*Math.cos(lng)+s.y*sy+s.z*cy*Math.sin(lng))/Math.max(1,Math.hypot(s.x,s.y,s.z))
   let interior=true
   for(const [dx,dy] of [[-3,0],[3,0],[0,-3],[0,3]]){
    const nx=(x+dx*step+width)%width,ny=Math.max(0,Math.min(height-1,y+dy*step))
    if(key(4*(ny*width+nx))!==id){interior=false;break}
   }
   if(interior)score+=.15
   if(score>(best.get(id)??-Infinity)){
    best.set(id,score);anchors.set(id,{lat:lat/rad,lng:lng/rad})
   }
  }
 }
 return {width,height,data,anchors}
}

export function areaAnchor(mask:Mask|undefined,continent:number,code:number):Point|undefined{
 return mask?.anchors.get(continent*256+code)
}

export type Label={point:Point,id:string,layer:'settlements'|'continents'|'places'|'political'|'administrative'|'nature'|'water',priority:number,minZoom:number}
export function makeLabels(world:World,mask?:Mask):Label[]{
 return [
  ...world.cities.map(c=>({point:c,id:c.id,layer:'settlements' as const,priority:c.capital?80:c.tier==='village'?30:50,minZoom:c.capital?1:c.tier==='village'?2.7:1.45})),
  ...world.continents.map(c=>({point:c,id:'continent-'+c.id,layer:'continents' as const,priority:100,minZoom:.7})),
  ...(world.pois??[]).map(p=>{
   const water=['ocean','sea','lake','river'].includes(p.kind??'')
   const nature=['range','peak','crater','glacier','basin','island','archipelago','natural'].includes(p.kind??'')
   return {point:p,id:p.id,layer:water?'water' as const:nature?'nature' as const:'places' as const,
    priority:water?45:40,minZoom:['ocean','sea','island','archipelago'].includes(p.kind??'')?.7:['river','range'].includes(p.kind??'')?1.35:1.85}
  }),
  ...(world.regions??[]).map(a=>({point:areaAnchor(mask,a.continent,a.code)??world.continents[a.continent],id:a.id,
   layer:!a.kind||a.kind==='admin'?'administrative' as const:a.kind==='natural'?'nature' as const:'political' as const,
   priority:!a.kind||a.kind==='admin'?65:85,minZoom:!a.kind||a.kind==='admin'?1.55:1.2})).filter((a):a is typeof a & {point:Point}=>!!a.point)
 ]
}

export type Candidate={node:HTMLElement,x:number,y:number,priority:number,id:string,selected:boolean}
type Box={left:number,right:number,top:number,bottom:number}
// Stable priority and a small collision margin keep labels readable while moving.
export function placeLabels(candidates:Candidate[],width:number,height:number){
 const boxes:Box[]=[]
 const sizes=candidates.map(({node})=>{const span=node.querySelector('span');return [span?.offsetWidth??0,span?.offsetHeight??0]})
 const measured=new Map(candidates.map((c,i)=>[c.node,sizes[i]]))
 candidates.sort((a,b)=>Number(b.selected)-Number(a.selected)||b.priority-a.priority||a.id.localeCompare(b.id))
 for(const {node,x,y} of candidates){
  const label=node.classList.contains('label')
  const [sw,sh]=measured.get(node)!
  const box=label?{left:x-sw/2-4,right:x+sw/2+4,top:y-24-sh-4,bottom:y+3}:
   {left:x-7,right:x+12+sw+4,top:y-Math.max(8,sh/2)-3,bottom:y+Math.max(8,sh/2)+3}
  const overlap=boxes.some(b=>box.left<b.right&&box.right>b.left&&box.top<b.bottom&&box.bottom>b.top)
  if(overlap||box.left<4||box.right>width-4||box.top<56||box.bottom>height-28){node.style.visibility='hidden';continue}
  boxes.push(box);node.style.visibility='visible'
  node.style.transform=`translate3d(${x}px,${y}px,0)`
 }
}
