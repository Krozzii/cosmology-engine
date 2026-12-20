import {motionPreference,usePrefs} from './preferences'
import {useFrame,useThree} from '@react-three/fiber'
import {useEffect,useLayoutEffect,useMemo,useRef} from 'react'
import * as T from 'three'
import {PointCloud,randomSource} from './CosmicArt'
import {initial,type System} from './data'
import {wheelDelta,type Motion} from './motion'

const {clamp,lerp}=T.MathUtils
const tones={gold:'#ffbc63',red:'#ff7951',blue:'#90caff'}
type Props={star:System,current:string,nav:typeof initial,selected?:string,motion:Motion,lock:{current:number},rings:boolean,
 inspect:(id:string)=>void,open:(id:string)=>void,ascend?:()=>void,groups:Map<string,T.Group>}

function layout(star:System){
 const count=star.worlds.length
 const bodies=star.worlds.map((w,i)=>{
  const distance=count===7?42+13*i:count===1?81:52+53*i/(count-1)
  const phase=count===7?[.84,2.14,3.68,5.41,.14,2.74,4.55][i]:i===0?Math.PI+.47:i===1?.32:i*2.4
  const tilt=i===0?0:.13*Math.sin(i*1.9)
  const pos=new T.Vector3(Math.cos(phase),0,Math.sin(phase)).multiplyScalar(distance).applyAxisAngle(new T.Vector3(1,0,0),tilt)
  const radius=w.surface?clamp(8*Math.sqrt(w.radius/6371),5,15):clamp(11*Math.sqrt(w.radius/6371),6,13)*Math.min(1,Math.sqrt(4/count))
  return {id:w.id,pos,radius,distance,tilt}
 })
 return [...bodies,{id:star.id,pos:new T.Vector3(),radius:18,distance:0,tilt:0}]
}

export function Stellar({star,current,nav,selected,motion,lock,rings,inspect,open,ascend,groups}:Props){
 const {size,gl,set,get,invalidate}=useThree()
 const camera=useMemo(()=>new T.PerspectiveCamera(46,1,.3,6500),[])
 const bodies=useMemo(()=>layout(star),[star])
 const labels=useRef<HTMLElement[]>([])
 const tracks=useRef(new Map<string,T.LineLoop>()).current
 const aim=useRef(current)
 const pose=useRef({...nav})
 const center=useMemo(()=>new T.Vector3(),[])
 const tmp=useMemo(()=>new T.Vector3(),[])
 const wanted=useMemo(()=>new T.Vector3(),[])
 const ray=useMemo(()=>new T.Raycaster(),[])
 const sphere=useMemo(()=>new T.Sphere(),[])
 const cursor=useMemo(()=>new T.Vector2(),[])
 const reduced=motionPreference
 const dom=gl.domElement.closest('main')!
 useLayoutEffect(()=>{
  const original=get().camera
  set({camera})
  return ()=>set({camera:original})
 },[camera,get,set])
 useLayoutEffect(()=>{
  camera.aspect=size.width/size.height
  camera.updateProjectionMatrix()
  labels.current=Array.from(dom.querySelectorAll<HTMLElement>('.worldlabels button'))
  aim.current=selected??current
  invalidate()
 },[camera,size,dom,bodies,groups,current,selected,invalidate])
 useEffect(()=>{
  for(const b of bodies){
   const g=groups.get(b.id)
   if(g){g.position.copy(b.pos);g.scale.setScalar(b.radius/100);g.visible=true}
  }
  invalidate()
 },[camera,size,dom,bodies,groups,current,selected,invalidate])
 useEffect(()=>{
  const canvas=gl.domElement
  const pointers=new Map<number,{x:number,y:number,drag:boolean,pan:boolean}>()
  function hit(x:number,y:number){
   cursor.set(x/size.width*2-1,1-y/size.height*2)
   ray.setFromCamera(cursor,camera)
   let best=-1,depth=Infinity
   bodies.forEach((b,i)=>{
    if(ray.ray.intersectSphere(sphere.set(b.pos,b.radius),tmp)){
     const d=tmp.distanceToSquared(camera.position)
     if(d<depth){best=i;depth=d}
    }
   })
   return best
  }
  let over=-1
  function hover(i=-1){
   if(i===over)return
   labels.current[over]?.classList.remove('over')
   labels.current[i]?.classList.add('over')
   canvas.style.cursor=i<0?'':'pointer'
   over=i;invalidate()
  }
  function wheel(e:WheelEvent){
   if(document.querySelector('dialog[open]'))return
   if((e.target as HTMLElement).closest('aside,.tree,dialog,header,.tools'))return
   e.preventDefault()
   const delta=wheelDelta(e,lock)
   if(!delta)return
   const target=bodies[hit(e.clientX,e.clientY)]
   if(delta<0&&target&&!nav.focus)aim.current=target.id
   if(aim.current===star.id&&!nav.focus&&delta<0)nav.focus=star.id
   const inspecting=!!nav.focus||!!nav.panX||!!nav.panY
   nav.systemZoom=clamp(nav.systemZoom*Math.exp(-delta*motion.speed),motion.far,inspecting?5.5:motion.near)
   if(delta>0&&nav.systemZoom<=motion.far&&ascend&&!inspecting)ascend()
   else if(!inspecting&&delta<0&&nav.systemZoom>=motion.near){
    lock.current=performance.now()+motion.duration
    open(aim.current)
   }
   invalidate()
  }
  function down(e:PointerEvent){
   canvas.setPointerCapture(e.pointerId)
   pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,drag:e.button!==0||e.shiftKey,pan:e.button!==0||e.shiftKey})
   if(pointers.size>1)pointers.forEach(p=>p.drag=true)
  }
  function move(e:PointerEvent){
   const p=pointers.get(e.pointerId)
   if(!p){hover(hit(e.clientX,e.clientY));return}
   const dx=e.clientX-p.x,dy=e.clientY-p.y
   if(!p.drag&&Math.hypot(dx,dy)<4)return
   p.drag=true;hover()
   const other=[...pointers.values()].find(q=>q!==p)
   if(other){
    const ratio=Math.hypot(e.clientX-other.x,e.clientY-other.y)/Math.max(1,Math.hypot(p.x-other.x,p.y-other.y))
    nav.systemZoom=clamp(nav.systemZoom*ratio,motion.far,5.5)
   }else if(p.pan){
    const scale=280/(Math.min(size.width,size.height)*nav.systemZoom)
    nav.panX=clamp(nav.panX-dx*scale,-120,120);nav.panY=clamp(nav.panY+dy*scale,-120,120)
   }else{
    nav.angle-=dx*.006
    nav.pitch=clamp(nav.pitch+dy*.006,-Math.PI/2,Math.PI/2)
   }
   p.x=e.clientX;p.y=e.clientY;invalidate()
  }
  function up(e:PointerEvent){
   const p=pointers.get(e.pointerId);pointers.delete(e.pointerId)
   if(p&&!p.drag&&e.type==='pointerup')inspect(bodies[hit(e.clientX,e.clientY)]?.id??'')
  }
  const leave=()=>hover()
  const context=(e:Event)=>e.preventDefault()
  document.documentElement.addEventListener('wheel',wheel,{passive:false})
  canvas.addEventListener('contextmenu',context)
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move)
  canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('pointerleave',leave)
  return ()=>{
   leave();document.documentElement.removeEventListener('wheel',wheel);canvas.removeEventListener('contextmenu',context)
   canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move)
   canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up);canvas.removeEventListener('pointerleave',leave)
  }
 },[size,camera,gl,dom,ray,cursor,tmp,sphere,bodies,star,open,inspect,ascend,nav,lock,motion,invalidate])
 useFrame((_,dt)=>{
  const p=pose.current,k=reduced.matches?1:1-Math.exp(-motion.damping*Math.min(dt,.06))
  for(const key of ['pitch','angle','systemZoom','panX','panY'] as const){
   p[key]=lerp(p[key],nav[key],k)
   if(Math.abs(p[key]-nav[key])>.0001)invalidate()
  }
  camera.rotation.set(-p.pitch,p.angle,0,'YXZ')
  const target=bodies.find(b=>b.id===(nav.focus||aim.current))
  wanted.set(p.panX,p.panY,0).applyQuaternion(camera.quaternion)
  if(target)wanted.addScaledVector(target.pos,nav.focus?1:clamp((p.systemZoom-1)*1.5,0,1))
  center.lerp(wanted,k)
  if(center.distanceToSquared(wanted)>.00001)invalidate()
  camera.position.set(0,0,Math.max(305,315/camera.aspect)/p.systemZoom).applyQuaternion(camera.quaternion).add(center)
  camera.updateMatrixWorld()
  const focal=size.height*.5*camera.projectionMatrix.elements[5]
  const occupied:number[][]=[]
  bodies.forEach((b,i)=>{
   const line=tracks.get(b.id)
   if(line)(line.material as T.LineBasicMaterial).opacity=(selected===b.id?.46:.18)*Math.min(1,1.6/p.systemZoom)
   const el=labels.current[i]
   if(!el)return
   tmp.copy(b.pos).applyMatrix4(camera.matrixWorldInverse)
   const depth=-tmp.z,radius=focal*b.radius/depth
   tmp.applyMatrix4(camera.projectionMatrix)
   const x=tmp.x*size.width*.5,y=-tmp.y*size.height*.5
   const top=y+radius+6
   const important=selected===b.id||el.classList.contains('over')
   let visible=(important||occupied.length<32)&&depth>0&&Math.abs(x)<size.width*.5-15&&Math.abs(top)<size.height*.5-65
   if(visible&&!important&&occupied.some(([a,c])=>Math.abs(x-a)<105&&Math.abs(top-c)<30))visible=false
   if(visible){
    ray.ray.origin.copy(camera.position);ray.ray.direction.subVectors(b.pos,camera.position).normalize()
    const d=camera.position.distanceTo(b.pos)-b.radius
    visible=!bodies.some(o=>o!==b&&ray.ray.intersectSphere(sphere.set(o.pos,o.radius),tmp)&&tmp.distanceTo(camera.position)<d)
   }
   if(visible)occupied.push([x,top])
   el.style.left=size.width/2+x+'px';el.style.top=size.height/2+top+'px'
   el.style.setProperty('--gap',radius+6+'px')
   el.style.visibility=visible?'visible':'hidden'
  })
 })
 const color=tones[star.light??'gold']
 const ring=useMemo(()=>new T.BufferGeometry().setFromPoints(Array.from({length:192},(_,i)=>new T.Vector3(Math.cos(i*Math.PI/96),0,Math.sin(i*Math.PI/96)))),[])
 useEffect(()=>()=>ring.dispose(),[ring])
 return <>
  <Sun color={color}/>
  <ambientLight color="#b9d5ff" intensity={.46}/>
  <pointLight intensity={4.5} decay={0} color={new T.Color(color).lerp(new T.Color('white'),.78)}/>
  {rings&&bodies.slice(0,-1).map(b=><lineLoop key={b.id} ref={line=>{if(line)tracks.set(b.id,line);else tracks.delete(b.id)}} geometry={ring} scale={b.distance} rotation-x={b.tilt}>
   <lineBasicMaterial transparent depthWrite={false} color="#bfddff"/>
  </lineLoop>)}
 </>}

function Sun({color}:{color:string}){
 const {density}=usePrefs()
 const sky=useMemo<[number[],number[]]>(()=>{
  const rand=randomSource(397),points:number[]=[],appearance:number[]=[]
  for(let i=0;i<58*density;i++){
   const p=new T.Vector3().setFromSphericalCoords(1850+rand()*2400,Math.acos(rand()*2-1),rand()*Math.PI*2)
   points.push(p.x,p.y,p.z)
   appearance.push(3+rand()**5*14,.25+rand()*.68,rand(),1)
  }
  return [points,appearance]
 },[density])
 const uniforms=useMemo(()=>({hue:{value:new T.Color(color)}}),[color])
 return <>
 <PointCloud data={sky} color="#b5d6ff"/>
 <mesh>
  <sphereGeometry args={[18,64,48]}/>
  <shaderMaterial uniforms={uniforms} vertexShader={`
   varying vec3 n,p,view;
   void main(){
    p=position;
    n=normalMatrix*normal;
    vec4 v=modelViewMatrix*vec4(position,1.);
    view=-v.xyz;
    gl_Position=projectionMatrix*v;
   }`} fragmentShader={`
   uniform vec3 hue;
   varying vec3 n,p,view;
   float hash(vec3 a){
    a=fract(a*.1031);a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
   }
   float grain(vec3 a){
    vec3 i=floor(a),f=fract(a);f=f*f*(3.-2.*f);
    vec3 x=vec3(1,0,0),y=x.yxz,z=x.yzx;
    return mix(mix(mix(hash(i),hash(i+x),f.x),mix(hash(i+y),hash(i+x+y),f.x),f.y),
      mix(mix(hash(i+z),hash(i+x+z),f.x),mix(hash(i+y+z),hash(i+x+y+z),f.x),f.y),f.z);
   }
   void main(){
    float mu=max(0.,dot(normalize(n),normalize(view)));
    float cells=grain(p*.38)*.42+grain(p*1.45)*.34+grain(p*4.2)*.24;
    vec3 tint=mix(hue*hue,hue*1.3,smoothstep(.18,.75,cells));
    tint+=vec3(.68,.58,.39)*smoothstep(.46,.86,cells);
    gl_FragColor=vec4(tint*(.45+.65*sqrt(mu)),1.);
    #include <colorspace_fragment>
   }`}/>
 </mesh>
 <sprite scale={[116,116,1]}>
  <shaderMaterial transparent blending={T.AdditiveBlending} depthWrite={false} uniforms={uniforms}
   vertexShader={`varying vec2 st;
    void main(){st=uv;vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.);v.xy+=position.xy*116.;gl_Position=projectionMatrix*v;}`}
   fragmentShader={`uniform vec3 hue;varying vec2 st;
    void main(){float r=length(st-.5)*2.;float d=max(0.,r-.307);
    gl_FragColor=vec4(hue,(.65*exp(-d*38.)+.33*exp(-d*6.))*(1.-smoothstep(.73,1.,r)));}`}/>
 </sprite>
 </>
}
