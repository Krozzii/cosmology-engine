import {gaseous} from './planets'
import {profileOf} from './profiles'
import {areaAnchor,makeLabels,placeLabels,readMask,type Candidate,type Mask} from './labelLayout'
import './atlas.css'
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

// r3f-globe 1.6 stores the destructor as an unbound effect cleanup.
// Bind only this instance before the child's passive effect is registered.
function prepareGlobe(group:T.Group|null){
 const globe=group?.children[0]
 if(globe instanceof ThreeGlobe)globe._destructor=globe._destructor.bind(globe)
}
type Layers=ReturnType<typeof usePrefs>['layers']
function Surface({preview,political,world,active,flat,selection,layers,atlas}:{preview?:T.SphereGeometry,political:boolean,world:World,active:boolean,flat:boolean,selection:Selection,layers:Layers,atlas:Map<string,Mask>}){
 const [terrain,mask]=useLoader(T.TextureLoader,[world.texture,world.mask])
 const invalidate=useThree(s=>s.invalidate)
 const profile=profileOf(world)
 const categories=useMemo(()=>{
  const data=new Uint8Array(256*4)
  for(const a of world.regions??[]){
   const k=a.code*4
   data[k]=!a.kind||a.kind==='admin'?2:a.kind==='natural'?3:1
   data[k+1]=Math.floor(a.continent/256);data[k+2]=a.continent%256;data[k+3]=255
  }
  const tex=new T.DataTexture(data,256,1,T.RGBAFormat)
  tex.minFilter=tex.magFilter=T.NearestFilter;tex.needsUpdate=true
  return tex
 },[world.regions])
 const materials=useMemo(()=>{
  terrain.wrapS=mask.wrapS=T.RepeatWrapping
  terrain.colorSpace=T.SRGBColorSpace
  mask.minFilter=mask.magFilter=T.NearestFilter
  mask.generateMipmaps=false
  const uniforms={
   atlas:{value:mask},category:{value:categories},texel:{value:new T.Vector2(1/mask.image.width,1/mask.image.height)},
   flags:{value:new T.Vector4()},more:{value:new T.Vector4()},
   coastOpacity:{value:1},tone:{value:new T.Color()},liquidTone:{value:new T.Color()},landRatio:{value:new T.Color()},waterRatio:{value:new T.Color()},
   mode:{value:new T.Vector4()},selectedArea:{value:0},selectedContinent:{value:-1},atmo:{value:new T.Color()}
  }
  const globe=new T.MeshPhongMaterial({map:terrain,specular:0x19283a,shininess:24})
  const plane=new T.MeshBasicMaterial({map:terrain})
  const declarations=`
   uniform sampler2D atlas,category;
   uniform vec2 texel;
   uniform vec4 flags,more,mode;
   uniform float coastOpacity;
   uniform vec3 tone,liquidTone,landRatio,waterRatio,atmo;
   uniform float selectedArea,selectedContinent;
   vec3 zoneAt(vec2 uv){
    return floor(texture2D(atlas,vec2(fract(uv.x),clamp(uv.y,0.,1.))).rgb*255.+.5);
   }
   float continent(vec3 z){return z.r*256.+z.g-32768.;}
   float kindAt(vec3 z){
    if(z.b<.5 || continent(z)<0.)return 0.;
    vec3 c=floor(texture2D(category,vec2((z.b+.5)/256.,.5)).rgb*255.+.5);
    if(c.r>.5 && c.g*256.+c.b==continent(z))return c.r;
    return 1.;
   }
   float ink(float d,float pixel){
    float aa=clamp(pixel,.001,1.);
    float w=min(.46,aa*.85);
    return 1.-smoothstep(max(0.,w-aa*.5),w+aa*.5,d);
   }
   float gridLine(float v,float scale){
    float d=abs(fract(v*scale+.5)-.5);
    float aa=max(fwidth(v*scale),.00001);
    return 1.-smoothstep(aa*.25,aa*1.05,d);
   }
   vec4 edgeType(vec3 a,vec3 b){
    float ca=continent(a),cb=continent(b);
    bool la=ca>=0.,lb=cb>=0.;
    float shore=la!=lb?1.:0.;
    float landEdge=la&&lb&&ca!=cb?1.:0.;
    float ka=kindAt(a),kb=kindAt(b);
    float political=0.,admin=0.,natural=0.;
    if(la&&lb&&(a.b!=b.b||ca!=cb)){
     if(ka==1.||kb==1.)political=1.;
     if(ka==2.||kb==2.)admin=1.;
     if(ka==3.||kb==3.)natural=1.;
    }
    return vec4(shore,landEdge,natural,max(political,admin*2.));
   }`
  const mapFragment=`
   vec3 z=zoneAt(vMapUv);
   float region=continent(z),kind=kindAt(z);
   bool land=region>=0.;
   vec3 raw=texture2D(map,vMapUv).rgb;
   float lum=dot(raw,vec3(.27,.59,.14));
   vec3 surface=raw;
   if(mode.x<.5){
    if(mode.y>.5){
     surface=raw*(land?landRatio:waterRatio);
    }else if(mode.z>.5){
     surface=land?tone*(.34+lum*1.65):liquidTone*(.40+lum*1.5);
    }else{
     surface=land?pow(raw,vec3(1.10,1.03,1.12)):liquidTone*(.45+lum*1.8);
    }
    if(flags.x<.5&&land)surface=vec3(.19,.24,.25);
    if(!land&&mode.w<.5)surface=flags.x>.5?tone*(.25+lum*1.3):vec3(.19,.24,.25);
    if(!land&&more.x<.5&&mode.w>.5)surface=vec3(.075,.12,.15);
   }else{
    surface=mode.y>.5?raw*landRatio:raw;
    if(flags.x<.5)surface=vec3(lum*.5);
   }
   if(more.y>.5&&land&&z.b>.5&&kind==1.){
    vec3 hue=.46+.27*cos(vec3(0.,2.1,4.2)+z.b*2.4);
    surface=mix(surface,hue,.34);
   }
   if(land && selectedArea>.5 && z.b==selectedArea && region==selectedContinent)
    surface=mix(surface,vec3(.15,.85,.66),.52);
   else if(land&&selectedArea<.5&&region==selectedContinent)
    surface=mix(surface,vec3(.15,.85,.66),.32);
   if(mode.x<.5){
    vec2 f=fract(vMapUv/texel);
    vec4 l=edgeType(z,zoneAt(vMapUv-vec2(texel.x,0.)));
    vec4 r=edgeType(z,zoneAt(vMapUv+vec2(texel.x,0.)));
    vec4 d=edgeType(z,zoneAt(vMapUv-vec2(0.,texel.y)));
    vec4 u=edgeType(z,zoneAt(vMapUv+vec2(0.,texel.y)));
    float px=fwidth(vMapUv.x)/texel.x,py=fwidth(vMapUv.y)/texel.y;
    vec4 edges=max(max(l*ink(f.x,px),r*ink(1.-f.x,px)),max(d*ink(f.y,py),u*ink(1.-f.y,py)));
    if(more.x>.5&&mode.w>.5)surface=mix(surface,vec3(.37,.61,.67),edges.x*coastOpacity);
    if(flags.y>.5)surface=mix(surface,vec3(.49,.60,.47),edges.y*coastOpacity*.65);
    if(flags.w>.5)surface=mix(surface,vec3(.57,.69,.41),edges.z*.78);
    float politicalEdge=0.,adminEdge=0.;
    if(l.w==1.)politicalEdge=max(politicalEdge,ink(f.x,px));if(l.w==2.)adminEdge=max(adminEdge,ink(f.x,px));
    if(r.w==1.)politicalEdge=max(politicalEdge,ink(1.-f.x,px));if(r.w==2.)adminEdge=max(adminEdge,ink(1.-f.x,px));
    if(d.w==1.)politicalEdge=max(politicalEdge,ink(f.y,py));if(d.w==2.)adminEdge=max(adminEdge,ink(f.y,py));
    if(u.w==1.)politicalEdge=max(politicalEdge,ink(1.-f.y,py));if(u.w==2.)adminEdge=max(adminEdge,ink(1.-f.y,py));
    if(flags.z>.5)surface=mix(surface,vec3(.88,.73,.49),politicalEdge*.86);
    if(more.z>.5)surface=mix(surface,vec3(.62,.71,.78),adminEdge*.75);
   }
   if(more.w>.5){
    float grid=max(gridLine(vMapUv.x,12.),gridLine(vMapUv.y,6.));
    surface=mix(surface,vec3(.55,.68,.76),grid*.43);
   }
   diffuseColor.rgb=surface;`
  function compile(shader:T.WebGLProgramParametersWithUniforms,lit:boolean){
   Object.assign(shader.uniforms,uniforms)
   shader.fragmentShader=declarations+'\n'+shader.fragmentShader.replace('#include <map_fragment>',mapFragment)
   if(lit)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    float limb=pow(1.-max(0.,normal.z),3.3);
    float daylight=smoothstep(-.45,.68,dot(normal,normalize(vec3(-.65,.58,.62))));
    outgoingLight+=atmo*limb*(.15+.65*daylight);
    #include <opaque_fragment>`)
  }
  globe.onBeforeCompile=s=>compile(s,true)
  plane.onBeforeCompile=s=>compile(s,false)
  return {uniforms,globe,plane}
 },[terrain,mask,categories])
 const u=materials.uniforms
 u.flags.value.set(+(!active||layers.surface),+(active&&layers.continents),+(active&&layers.political),+(active&&layers.nature))
 u.more.value.set(+(!active||layers.water),+(active&&political&&layers.political),+(active&&layers.administrative),+(active&&layers.grid))
 u.mode.value.set(+gaseous(world),+!!world.bakedColor,+(!!world.surface&&world.surface!=='temperate'),+!!profile.liquid)
 u.coastOpacity.value=profile.type==='volcanic'?.09:profile.type==='exotic'?.25:.64
 u.tone.value.set(profile.color);u.liquidTone.value.set(profile.liquidColor)
 function ratio(target:T.Color,desired:string,original:string){
  const a=new T.Color(desired),b=new T.Color(original)
  target.setRGB(a.r/Math.max(.001,b.r),a.g/Math.max(.001,b.g),a.b/Math.max(.001,b.b))
 }
 ratio(u.landRatio.value,profile.color,world.bakedColor??profile.color)
 ratio(u.waterRatio.value,profile.liquidColor,world.bakedLiquid||profile.liquidColor)
 u.atmo.value.set(profile.color).lerp(new T.Color('#75b9ed'),.24).multiplyScalar(profile.atmosphere? .30:0)
 const area=active&&typeof selection==='string'?world.regions?.find(a=>a.id===selection):undefined
 u.selectedArea.value=area?.code??0
 u.selectedContinent.value=area?.continent??(active&&typeof selection==='number'?selection:-1)
 useEffect(()=>{
  if(active)atlas.set(world.id,readMask(mask.image as HTMLImageElement))
  invalidate()
  // The globe layer commits its mesh after initialization. A stationary camera
  // otherwise has no subsequent frame when two worlds share a starting pose.
  const frame=requestAnimationFrame(()=>invalidate())
  return ()=>{cancelAnimationFrame(frame);atlas.delete(world.id)}
 },[active,atlas,world.id,mask,invalidate])
 useEffect(()=>()=>{categories.dispose()},[categories])
 useEffect(()=>()=>{materials.globe.dispose();materials.plane.dispose()},[materials])
 useEffect(()=>()=>{useLoader.clear(T.TextureLoader,[world.texture,world.mask]);terrain.dispose();mask.dispose()},[terrain,mask,world.texture,world.mask])
 if(preview)return <mesh geometry={preview} material={materials.globe} rotation-y={-Math.PI/2}/>
 return <><group ref={prepareGlobe} visible={!flat}>
  <Globe onGlobeReady={invalidate} animateIn={false} waitForGlobeReady={false} globeMaterial={materials.globe} globeCurvatureResolution={1} showAtmosphere={!!profile.atmosphere} atmosphereColor={profile.color} atmosphereAltitude={.045}/>
 </group>
 {flat&&active&&<mesh material={materials.plane}><planeGeometry args={[200,100]}/></mesh>}</>
}

export function Planets({star,rings,inspect,selected,motion,ascend,lock,political,worlds,current,selection,system,flat,pick,open,nav}:Props){
 const {size,gl,invalidate}=useThree()
 const {layers,labels:showLabels}=usePrefs()
 const groups=useRef(new Map<string,T.Group>()).current
 const atlas=useRef(new Map<string,Mask>()).current
 const preview=useMemo(()=>new T.SphereGeometry(100,40,24),[])
 useEffect(()=>()=>preview.dispose(),[preview])
 const pose=useRef({...nav})
 const dom=useMemo(()=>gl.domElement.closest('main')!,[gl])
 const reduced=motionPreference
 const labelCache=useRef<{world:World,mask?:Mask,labels:ReturnType<typeof makeLabels>}|null>(null)
 const elements=useRef<HTMLElement[]>([])
 const cooldown=lock
 useEffect(()=>{
  elements.current=Array.from(dom.querySelectorAll<HTMLElement>('.pin'))
  invalidate()
 },[selected,selection,layers,showLabels,political,current,dom,worlds,system,current.id,invalidate])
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
    const hit=locate(e),region=hit?.region
    const area=current.regions?.find(r=>r.code===hit?.code&&r.continent===region&&
     (r.kind==='natural'?layers.nature:!r.kind||r.kind==='admin'?layers.administrative:layers.political))
    const c=region===undefined?undefined:current.continents[region]
    const el=c?elements.current.find(n=>n.dataset.id==='continent-'+c.id)??elements.current[current.cities.length+c.id]:undefined
    if(el!==over){
     clear();over=el
     if(el){el.classList.add('over');canvas.style.cursor='pointer'}
    }
    if(c&&!dom.classList.contains('placing')){
     const title=area?area.name:c.name
     if(geoTip.textContent!==title)geoTip.textContent=title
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
   return {region,lat,lng,code:geo.data[k+2]}
  }
  canvas.addEventListener('pointerleave',clear)
  document.documentElement.addEventListener('wheel',wheel,{passive:false})
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move)
  canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up)
  return ()=>{clear();canvas.removeEventListener('pointerleave',clear);document.documentElement.removeEventListener('wheel',wheel);canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up)}
 },[political,layers,current,inspect,motion,ascend,gl,dom,atlas,system,flat,nav,size,pick,open,worlds,groups,current.id])
 const vec=useMemo(()=>new T.Vector3(),[])
 useFrame((_,dt)=>{
  if(system)return
  // Use an actual interior pixel even when the territory crosses the date line.
  if(nav.focus&&atlas.has(current.id)){
   const district=current.regions?.find(r=>r.id===nav.focus)
   nav.focus=''
   if(district){
    const point=areaAnchor(atlas.get(current.id),district.continent,district.code)
    if(point){nav.lat=point.lat;nav.lng=point.lng}
   }
  }
  const p=pose.current,w=size.width,h=size.height
  const k=reduced.matches?1:1-Math.exp(-Math.min(dt,.06)*motion.damping)
  // Continue drawing only while easing into the requested pose.
  const difference=flat?nav.lng-p.lng:mod(nav.lng-p.lng+180,360)-180
  if(Math.abs(difference)+Math.abs(nav.lat-p.lat)+Math.abs(p.zoom-nav.zoom)>.0001)invalidate()
  p.lat+=(nav.lat-p.lat)*k
  p.lng+=difference*k
  p.zoom=lerp(p.zoom,nav.zoom,k)
  const r=(flat?Math.min(w*.46,h*.75):Math.min(w*(w<760?.44:.32),h*.394))*p.zoom*(profileOf(current).rings&&!flat?.77:1)
  const g=groups.get(current.id)
  if(!g)return
  g.position.set(flat?-p.lng*r/180:0,flat?-p.lat*r/180:0,0)
  g.scale.setScalar(r/100)
  g.rotation.set(flat?0:p.lat*rad,flat?0:-p.lng*rad,0,'XYZ')
  const mask=atlas.get(current.id)
  if(labelCache.current?.world!==current||labelCache.current.mask!==mask)
   labelCache.current={world:current,mask,labels:makeLabels(current,mask)}
  const labels=labelCache.current.labels
  const candidates:Candidate[]=[]
  elements.current.forEach((node,i)=>{
   const label=labels[i]
   if(!label){node.style.visibility='hidden';return}
   const isSelected=selection===label.id||(label.layer==='continents'&&selection===Number(label.id.slice(10)))
   const enabled=layers[label.layer]&&(showLabels||label.layer!=='continents'&&label.layer!=='political'&&label.layer!=='administrative')
   if(!enabled||(!isSelected&&p.zoom<label.minZoom)){node.style.visibility='hidden';return}
   const {lat,lng}=label.point
   if(flat)vec.set(lng/180,lat/180,1)
   else vec.setFromSphericalCoords(1,(90-lat)*rad,lng*rad).applyQuaternion(g.quaternion)
   const x=w/2+g.position.x+vec.x*r,y=h/2-g.position.y-vec.y*r
   if((!flat&&vec.z<.18)||x<10||x>w-10||y<60||y>h-32){node.style.visibility='hidden';return}
   candidates.push({node,x,y,priority:label.priority,id:label.id,selected:isSelected})
  })
  placeLabels(candidates,w,h)
  const scale=dom.querySelector<HTMLElement>('#scale')
  if(!scale)return
  const km=current.radius*100/r*(flat?Math.PI*Math.max(.001,Math.cos(p.lat*rad)):1)
  const val=[1,2,5,10,20,50,100,200,500,1000,2000,5000,10000].filter(n=>n<=km).pop()??km
  const width=Math.round(val*100/km)+'px', text=gaseous(current)?'':val.toLocaleString('es-PE',{maximumFractionDigits:1})+' km'
  if(scale.style.width!==width)scale.style.width=width
  if(scale.textContent!==text)scale.textContent=text
 })
 return <>{system?<Stellar {...{star,rings,inspect,open,nav,selected,motion,lock,ascend,groups}} current={current.id}/>:<><ambientLight intensity={1.02} color="#deebff"/><directionalLight position={[-580,470,610]} intensity={3.25} color="#fff2dc"/><directionalLight position={[370,-120,-500]} color="#729ede" intensity={.64}/></>}
 {(system?worlds:[current]).map(world=><group key={world.id} ref={g=>{if(g)groups.set(world.id,g);else groups.delete(world.id)}}>
  {profileOf(world).rings&&!flat&&<group rotation-x={1.19}>{[118,138,154].map((r,i)=><mesh key={r}>
   <ringGeometry args={[r,r+([16,12,23][i]),96]}/><meshBasicMaterial transparent opacity={i===1?.28:.64} side={T.DoubleSide} color="#eed4aa"/>
  </mesh>)}</group>}
  {world.deferred?<mesh geometry={preview}><meshPhongMaterial color={profileOf(world).color}/></mesh>:<Suspense fallback={null}><Surface preview={system&&worlds.length>4&&world.id!==current.id&&world.id!==selected?preview:undefined} political={political} world={world} active={!system&&world.id===current.id} flat={flat} selection={selection} layers={layers} atlas={atlas}/></Suspense>}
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
