import {motionPreference,usePrefs,pixelRatio} from './preferences'
import {Stellar} from './Stellar'
import {wheelDelta,type Motion} from './motion'
import {Canvas,useFrame,useLoader,useThree} from '@react-three/fiber'
import {Suspense,useEffect,useMemo,useRef} from 'react'
import ThreeGlobe from 'three-globe'
import Globe from 'r3f-globe'
import * as T from 'three'
import {initial,type System,type World,type Selection,type Location} from './data'

type Props={star:System,rings:boolean,inspect:(id:string)=>void,selected?:string,motion:Motion,
 ascend?:()=>void,lock:{current:number},political:boolean,worlds:World[],current:World,system:boolean,flat:boolean,selection:Selection,
 pick:(p:Location|null)=>void,open:(id?:string)=>void,nav:typeof initial
}
const rad=Math.PI/180
const {clamp,euclideanModulo:mod,lerp}=T.MathUtils
type Mask={width:number,height:number,data:Uint8ClampedArray}
function readMask(image:HTMLImageElement):Mask{
 const c=document.createElement('canvas')
 c.width=image.width;c.height=image.height
 const ctx=c.getContext('2d')!
 ctx.drawImage(image,0,0)
 return ctx.getImageData(0,0,c.width,c.height)
}

// r3f-globe 1.6 stores the destructor as an unbound effect cleanup.
// Bind only this instance before the child's passive effect is registered.
function prepareGlobe(group:T.Group|null){
 const globe=group?.children[0]
 if(globe instanceof ThreeGlobe)globe._destructor=globe._destructor.bind(globe)
}
function Surface({preview,political,world,active,flat,region,atlas}:{preview?:T.SphereGeometry,political:boolean,world:World,active:boolean,flat:boolean,region:number,atlas:Map<string,Mask>}){
 const [terrain,mask]=useLoader(T.TextureLoader,[world.texture,world.mask])
 const invalidate=useThree(s=>s.invalidate)
 const materials=useMemo(()=>{
  terrain.wrapS=mask.wrapS=T.RepeatWrapping
  terrain.colorSpace=T.SRGBColorSpace
  mask.minFilter=mask.magFilter=T.NearestFilter
  mask.generateMipmaps=false
  const selectedRegion={value:-1}, tintRealms={value:false}
  const globe=new T.MeshPhongMaterial({map:terrain,specular:0x102840,shininess:21})
  const plane=new T.MeshBasicMaterial({map:terrain})
  globe.onBeforeCompile=plane.onBeforeCompile=shader=>{
   shader.uniforms.atlas={value:mask}
   shader.uniforms.tintRealms=tintRealms
   shader.uniforms.selectedRegion=selectedRegion
   shader.fragmentShader='uniform bool tintRealms; uniform sampler2D atlas; uniform float selectedRegion;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    vec3 surface=texture2D(map,vMapUv).rgb;
    vec3 zones=floor(texture2D(atlas,vMapUv).rgb*255.+.5);
    vec2 rg=zones.rg;
    float region=rg.x*256.+rg.y-32768.;
    if(region<0.) surface=vec3(.015,.084,.155)*(.4+1.8*surface.g);
    else {
      surface=pow(surface,vec3(1.16,1.02,1.25));
      if(tintRealms && zones.b>0.){
        vec3 color=.43+.37*cos(vec3(0.,2.1,4.2)+zones.b*2.4);
        surface=mix(surface,color,.48);
      }
      if(region==selectedRegion) surface=mix(surface,vec3(.15,.85,.68),.36);
    }
    diffuseColor.rgb=surface;`)
   if(shader.fragmentShader.includes('#define PHONG')){
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     float limb=pow(1.-max(0.,normal.z),3.3);
     float daylight=smoothstep(-.45,.68,dot(normal,normalize(vec3(-.65,.58,.62))));
     outgoingLight+=vec3(.05,.29,.56)*limb*(.18+.82*daylight);
     #include <opaque_fragment>`)
   }
  }
  return {selectedRegion,globe,plane,tintRealms}
 },[terrain,mask])
 useEffect(()=>{
  if(active)atlas.set(world.id,readMask(mask.image as HTMLImageElement))
  return ()=>{atlas.delete(world.id)}
 },[active,atlas,world.id,mask])
 useEffect(()=>()=>{
  useLoader.clear(T.TextureLoader,[world.texture,world.mask])
  materials.globe.dispose();materials.plane.dispose();terrain.dispose();mask.dispose()
 },[materials,terrain,mask,world.texture,world.mask])
 materials.tintRealms.value=active&&political
 materials.selectedRegion.value=active?region:-1
 if(preview)return <mesh geometry={preview} material={materials.globe} rotation-y={-Math.PI/2}/>
 return <><group ref={prepareGlobe} visible={!flat}>
  <Globe onGlobeReady={invalidate} animateIn={false} waitForGlobeReady={false} globeMaterial={materials.globe} globeCurvatureResolution={1} atmosphereColor="#64befc" atmosphereAltitude={.072}/>
 </group>
 {flat&&active&&<mesh material={materials.plane}><planeGeometry args={[200,100]}/></mesh>}</>
}

export function Planets({star,rings,inspect,selected,motion,ascend,lock,political,worlds,current,selection,system,flat,pick,open,nav}:Props){
 const {size,gl,invalidate}=useThree()
 const groups=useRef(new Map<string,T.Group>()).current
 const atlas=useRef(new Map<string,Mask>()).current
 const preview=useMemo(()=>new T.SphereGeometry(100,40,24),[])
 useEffect(()=>()=>preview.dispose(),[preview])
 const pose=useRef({...nav})
 const dom=useMemo(()=>gl.domElement.closest('main')!,[gl])
 const reduced=motionPreference
 const labels=useMemo(()=>[...current.cities,...current.continents],[current])
 const elements=useRef<HTMLElement[]>([])
 const cooldown=lock
 useEffect(()=>{
  elements.current=Array.from(dom.querySelectorAll<HTMLElement>('.pin'))
  invalidate()
 },[selected,labels,dom,worlds,system,current.id])
 useEffect(()=>{
  if(system)return
  const canvas=gl.domElement
  const touches=new Map<number,number[]>()
  const distance=()=>{const [a,b]=[...touches.values()];return Math.hypot(a[0]-b[0],a[1]-b[1])}
  function wheel(e:WheelEvent){
   if(document.querySelector('dialog[open]'))return
   if((e.target as HTMLElement).closest("aside,.tree,dialog,header,.tools"))return
   e.preventDefault()
   invalidate()
   const delta=wheelDelta(e,lock)
   if(!delta)return
   const factor=Math.exp(-delta*motion.speed)
   {
    nav.zoom=clamp(nav.zoom*factor,flat?1:motion.far,6)
    if(!flat&&nav.zoom<=motion.far&&delta>0){
     cooldown.current=performance.now()+motion.duration
     open()
    }
   }
  }
  function down(e:PointerEvent){
   if(e.button!==0)return
   canvas.setPointerCapture(e.pointerId)
   touches.set(e.pointerId,[e.clientX,e.clientY,e.clientX,e.clientY,0])
   if(touches.size>1)touches.forEach(v=>v[4]=1)
  }
  let over:HTMLElement|undefined
  function clear(){
   over?.classList.remove('over');over=undefined;canvas.style.cursor=''
   geoTip.hidden=true
  }
  const geoTip=dom.querySelector<HTMLElement>('.geoTip')!
  function move(e:PointerEvent){
   const v=touches.get(e.pointerId)
   if(!v){
    if(dom.classList.contains('placing')){clear();return}
    const region=locate(e)?.region
    const c=region===undefined?undefined:current.continents[region]
    const el=c?elements.current[current.cities.length+c.id]:undefined
    if(el!==over){
     clear();over=el
     if(el){el.classList.add('over');canvas.style.cursor='pointer'}
    }
    if(c&&!dom.classList.contains('placing')){
     if(geoTip.textContent!==c.name)geoTip.textContent=c.name
     geoTip.hidden=false
     geoTip.style.transform='translate('+(e.clientX+14)+'px,'+(e.clientY+16)+'px)'
    }
    return
   }
   clear()
   invalidate()
   const old=touches.size===2?distance():0
   const dx=e.clientX-v[0],dy=e.clientY-v[1]
   v[0]=e.clientX;v[1]=e.clientY
   if(Math.hypot(v[0]-v[2],v[1]-v[3])>4)v[4]=1
   if(old){
    nav.zoom=clamp(nav.zoom*distance()/old,flat?1:.72,6)
    return
   }
   const speed=flat?180/(groups.get(current.id)!.scale.x*100):145/(Math.min(size.width,size.height)*nav.zoom)
   nav.lng=flat?clamp(nav.lng-dx*speed,-180,180):nav.lng-dx*speed
   nav.lat=clamp(nav.lat+dy*speed,-90,90)
  }
  function up(e:PointerEvent){
   const v=touches.get(e.pointerId);touches.delete(e.pointerId)
   if(!v||v[4]||e.type==='pointercancel')return
   pick(locate(e)??null)
  }
  const local=new T.Vector3(),inverse=new T.Quaternion()
  function locate(e:PointerEvent){
   const g=groups.get(current.id),geo=atlas.get(current.id)
   if(!g||!geo||!g.visible)return
   const a=(e.clientX-size.width/2-g.position.x)/g.scale.x/100,b=(size.height/2-e.clientY-g.position.y)/g.scale.x/100
   if(flat?Math.abs(a)>1||Math.abs(b)>.5:a*a+b*b>1)return null
   local.set(a,b,Math.sqrt(Math.max(0,1-a*a-b*b))).applyQuaternion(inverse.copy(g.quaternion).invert())
   const lng=flat?a*180:Math.atan2(local.x,local.z)/rad
   const lat=flat?b*180:Math.asin(clamp(local.y,-1,1))/rad
   const col=Math.floor((.5+lng/360)*geo.width)%geo.width
   const row=clamp(Math.floor((.5-lat/180)*geo.height),0,geo.height-1)
   const k=4*(row*geo.width+col),region=geo.data[k]*256+geo.data[k+1]-32768
   return {region,lat,lng}
  }
  canvas.addEventListener('pointerleave',clear)
  document.documentElement.addEventListener('wheel',wheel,{passive:false})
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move)
  canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up)
  return ()=>{clear();canvas.removeEventListener('pointerleave',clear);document.documentElement.removeEventListener('wheel',wheel);canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up)}
 },[inspect,motion,ascend,gl,dom,atlas,system,flat,nav,size,pick,open,worlds,groups,current.id])
 const vec=useMemo(()=>new T.Vector3(),[])
 useFrame((_,dt)=>{
  if(system)return
  const p=pose.current,w=size.width,h=size.height
  const k=reduced.matches?1:1-Math.exp(-Math.min(dt,.06)*motion.damping)
  // Continue drawing only while easing into the requested pose.
  const difference=flat?nav.lng-p.lng:mod(nav.lng-p.lng+180,360)-180
  if(Math.abs(difference)+Math.abs(nav.lat-p.lat)+Math.abs(p.zoom-nav.zoom)>.0001)invalidate()
  p.lat+=(nav.lat-p.lat)*k
  p.lng+=difference*k
  p.zoom=lerp(p.zoom,nav.zoom,k)
  const r=(flat?Math.min(w*.46,h*.75):Math.min(w*(w<760?.44:.32),h*.394))*p.zoom
  const g=groups.get(current.id)
  if(!g)return
  g.position.set(flat?-p.lng*r/180:0,flat?-p.lat*r/180:0,0)
  g.scale.setScalar(r/100)
  g.rotation.set(flat?0:p.lat*rad,flat?0:-p.lng*rad,0,'XYZ')
  elements.current.forEach((node,i)=>{
   if(!labels[i]){node.style.visibility='hidden';return}
   const {lat,lng}=labels[i]
   if(flat)vec.set(lng/180,lat/180,1)
   else vec.setFromSphericalCoords(1,(90-lat)*rad,lng*rad).applyQuaternion(g.quaternion)
   const x=w/2+g.position.x+vec.x*r,y=h/2-g.position.y-vec.y*r
   node.style.visibility=vec.z>.18&&x>10&&x<w-10&&y>60&&y<h-32?'visible':'hidden'
   node.style.transform='translate3d('+x+'px,'+y+'px,0)'
  })
  const scale=dom.querySelector<HTMLElement>('#scale')
  if(!scale)return
  const km=current.radius*100/r*(flat?Math.PI*Math.max(.001,Math.cos(p.lat*rad)):1)
  const val=[1,2,5,10,20,50,100,200,500,1000,2000,5000,10000].filter(n=>n<=km).pop()??km
  const width=Math.round(val*100/km)+'px', text=val.toLocaleString('es-PE',{maximumFractionDigits:1})+' km'
  if(scale.style.width!==width)scale.style.width=width
  if(scale.textContent!==text)scale.textContent=text
 })
 return <>{system?<Stellar {...{star,rings,inspect,open,nav,selected,motion,lock,ascend,groups}} current={current.id}/>:<><ambientLight intensity={1.02} color="#deebff"/><directionalLight position={[-580,470,610]} intensity={3.25} color="#fff2dc"/><directionalLight position={[370,-120,-500]} color="#729ede" intensity={.64}/></>}
 {(system?worlds:[current]).map(world=><group key={world.id} ref={g=>{if(g)groups.set(world.id,g);else groups.delete(world.id)}}>
  {world.deferred?<mesh geometry={preview}><meshPhongMaterial color={new T.Color().setHSL((world.seed*.618)%1,.34,.54)}/></mesh>:<Suspense fallback={null}><Surface preview={system&&worlds.length>4&&world.id!==current.id&&world.id!==selected?preview:undefined} political={political} world={world} active={!system&&world.id===current.id} flat={flat} region={!system&&typeof selection==='number'?selection:-1} atlas={atlas}/></Suspense>}
 </group>)}</>
}
function FrameLimit({fps}:{fps:number}){
 const last=useRef(0)
 useFrame(({gl,scene,camera,invalidate})=>{
  const now=performance.now()
  if(now-last.current<1000/fps-.6){invalidate();return}
  last.current=now
  gl.render(scene,camera)
 },1)
 return null
}
export function Scene({children}:{children:React.ReactNode}){
 const {resolution,fps}=usePrefs()
 return <Canvas frameloop="demand" orthographic camera={{position:[0,0,4000],near:1,far:9000,zoom:1}} dpr={pixelRatio(resolution)} gl={{antialias:true}}>{fps>0&&<FrameLimit fps={fps}/>}{children}</Canvas>
}
