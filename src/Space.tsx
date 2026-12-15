import {motionPreference} from './preferences'
import {wheelDelta,type Motion} from './motion'
import {useFrame,useThree} from '@react-three/fiber'
import {useEffect,useLayoutEffect,useMemo,useRef} from 'react'
import {Group,MathUtils,Vector3,InstancedMesh,Matrix4} from 'three'
import {CosmicArt,Symbol3D} from './CosmicArt'
import type {Structure} from './structure'

export type Marker={id:string,name:string,kind:string,color:string}
export const viewpoint=()=>({yaw:0,pitch:0,zoom:1})
type Props={inspect:(id:string)=>void,motion:Motion,node:Structure,items:Marker[],aim?:string,pose:ReturnType<typeof viewpoint>,up?:()=>void,
 enter:(id:string)=>void,lock:{current:number}}
const {clamp,lerp}=MathUtils
function position(i:number,count:number,kind:string){
 const angle=i*2.39996+.55
 const r=count===1?42:30+56*Math.sqrt(i/count)
 return new Vector3(Math.cos(angle)*r,Math.sin(angle)*r*(kind==='galaxy'?.65:1),Math.sin(i*7)*24)
}
function Stars({positions,radius}:{positions:Vector3[],radius:number}){
 const mesh=useRef<InstancedMesh>(null)
 useLayoutEffect(()=>{
  const m=mesh.current!,matrix=new Matrix4()
  positions.forEach((p,i)=>m.setMatrixAt(i,matrix.makeTranslation(p.x,p.y,p.z)))
  m.instanceMatrix.needsUpdate=true
  m.computeBoundingSphere()
 },[positions])
 return <instancedMesh ref={mesh} args={[undefined,undefined,positions.length]}>
  <sphereGeometry args={[radius*.7,12,10]}/><meshBasicMaterial color="#fff3c5"/>
 </instancedMesh>
}
export function Space({inspect,motion,node,items,aim,pose,up,enter,lock}:Props){
 const {gl,size,invalidate}=useThree()
 const root=useRef<Group>(null)
 const visible=useRef({...pose})
 const drag=useRef<{x:number,y:number,travel:number}|undefined>(undefined)
 const positions=useMemo(()=>Array.from({length:items.length},(_,i)=>position(i,items.length,node.kind)),[items.length,node.kind])
 const spokes=useMemo(()=>new Float32Array(positions.flatMap(v=>[0,0,0,...v.toArray()])),[positions])
 const reduced=motionPreference
 const screen=useMemo(()=>positions.map(()=>({x:0,y:0,r:0})),[positions])
 const labels=useRef<HTMLElement[]>([])
 const main=gl.domElement.closest('main')!
 const focus=useRef(aim)
 const local=useMemo(()=>new Vector3(),[])
 useEffect(()=>{
  labels.current=Array.from(main.querySelectorAll<HTMLElement>('.marker'))
  focus.current=aim
  invalidate()
 },[items,aim,main,invalidate])
 useEffect(()=>{
  const canvas=gl.domElement
  let hovered=-1
  function hit(e:MouseEvent,pad=0){
   return screen.findIndex(p=>Math.hypot(p.x-e.clientX,p.y-e.clientY)<p.r+pad)
  }
  function hover(i=-1){
   if(i===hovered)return
   labels.current[hovered]?.classList.remove('over')
   labels.current[i]?.classList.add('over')
   canvas.style.cursor=i<0?'':'pointer'
   hovered=i
  }
  function leave(){hover()}
  function click(e:PointerEvent){
   if(!drag.current||drag.current.travel>5)return
   inspect(items[hit(e)]?.id??'')
  }
  function wheel(e:WheelEvent){
   if(document.querySelector('dialog[open]'))return
   if((e.target as Element).closest('aside,.tree,dialog,header,.tools'))return
   e.preventDefault()
   const delta=wheelDelta(e,lock)
   if(!delta)return
   if(delta<0){
    const i=hit(e,18)
    if(i>=0)focus.current=items[i].id
   }
   pose.zoom=clamp(pose.zoom*Math.exp(-delta*motion.speed),motion.far,motion.near)
   if(delta>0&&pose.zoom<=motion.far&&up)up()
   else if(delta<0&&pose.zoom>=motion.near&&focus.current)enter(focus.current)
   invalidate()
  }
  function down(e:PointerEvent){
   if(e.button!==0)return
   canvas.setPointerCapture(e.pointerId)
   drag.current={x:e.clientX,y:e.clientY,travel:0}
  }
  function move(e:PointerEvent){
   const d=drag.current
   if(!d){hover(hit(e));return}
   hover()
   d.travel+=Math.hypot(e.clientX-d.x,e.clientY-d.y)
   pose.yaw+=(e.clientX-d.x)*.006
   pose.pitch=clamp(pose.pitch+(e.clientY-d.y)*.006,-1.45,1.45)
   d.x=e.clientX;d.y=e.clientY
   invalidate()
  }
  function end(){drag.current=undefined}
  document.documentElement.addEventListener('wheel',wheel,{passive:false})
  canvas.addEventListener('pointerleave',leave)
  canvas.addEventListener('pointerup',click)
  canvas.addEventListener('pointerdown',down)
  canvas.addEventListener('pointermove',move)
  canvas.addEventListener('lostpointercapture',end)
  return ()=>{
   document.documentElement.removeEventListener('wheel',wheel)
   leave()
   canvas.removeEventListener('pointerleave',leave)
   canvas.removeEventListener('pointerup',click)
   canvas.removeEventListener('pointerdown',down)
   canvas.removeEventListener('pointermove',move)
   canvas.removeEventListener('lostpointercapture',end)
  }
 },[screen,inspect,motion,main,items,up,enter,pose,invalidate,gl,lock])
 useFrame((_,dt)=>{
  const g=root.current!,p=visible.current
  const k=reduced.matches?1:1-Math.exp(-motion.damping*Math.min(dt,.06))
  for(const key of ['yaw','pitch','zoom'] as const){
   p[key]=lerp(p[key],pose[key],k)
   if(Math.abs(p[key]-pose[key])>.0001)invalidate()
  }
  const scale=Math.min(size.width,size.height)*.004*p.zoom
  g.rotation.set(p.pitch,p.yaw,0)
  g.scale.setScalar(scale)
  const at=items.findIndex(i=>i.id===focus.current)
  g.position.set(0,0,0)
  if(at>=0)g.position.copy(positions[at]).applyQuaternion(g.quaternion).multiplyScalar(-scale*clamp((p.zoom-1)*1.25,0,1))
  labels.current.forEach((el,i)=>{
   if(!positions[i])return
   local.copy(positions[i]).applyQuaternion(g.quaternion).multiplyScalar(scale).add(g.position)
   screen[i].x=size.width/2+local.x
   screen[i].y=size.height/2-local.y
   screen[i].r=Math.max(12,scale*radius)
   el.style.left=size.width/2+local.x+'px'
   el.style.top=size.height/2-local.y+'px'
   el.style.setProperty('--gap',(scale*radius+6)+'px')
  })
 })
 const radius=(node.kind==='galaxy'?2:node.kind==='universe'?6:10)*Math.min(1,Math.sqrt(12/items.length))
 return <group ref={root}>
  <CosmicArt kind={node.kind} seed={node.seed} shape={node.shape} density={node.density} color={node.color}/>
  {['higher','outer'].includes(node.kind)&&items.length>0&&<lineSegments>
   <bufferGeometry><bufferAttribute attach="attributes-position" args={[spokes,3]}/></bufferGeometry>
   <lineBasicMaterial transparent opacity={.42} color={node.color}/>
  </lineSegments>}
  {node.kind==='galaxy'&&items.length>0?<Stars positions={positions} radius={radius}/>:items.map((t,i)=><group key={t.id} position={positions[i]} scale={radius}>
   <Symbol3D kind={t.kind} color={t.color}/></group>)}
 </group>
}
