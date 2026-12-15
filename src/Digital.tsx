import {useEffect,useLayoutEffect,useMemo,useRef} from 'react'
import {useFrame,useThree} from '@react-three/fiber'
import {CanvasTexture,Group,InstancedMesh,Matrix4,MathUtils} from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {Environment,randomSource} from './CosmicArt'
import {initial} from './data'

function alphabet(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=256
 const ctx=canvas.getContext('2d')!
 ctx.fillStyle='#fff'
 ctx.font='bold 53px monospace'
 ctx.textAlign='center'
 ctx.textBaseline='middle'
 for(let i=0;i<16;i++)ctx.fillText(i.toString(16).toUpperCase(),32+64*(i%4),32+64*Math.floor(i/4))
 return new CanvasTexture(canvas)
}

const vertex=`
 uniform float phase;
 varying vec2 st;
 varying vec3 axis;
 varying float seed;
 void main(){
  vec3 center=instanceMatrix[3].xyz;
  seed=dot(center,vec3(1.,3.,9.))+13.;
  st=uv;
  axis=normalMatrix*normal;
  float spread=smoothstep(.08,.98,phase);
  vec3 offset=sin(seed*vec3(3.1,5.7,9.2)+.4);
  float a=spread*(offset.x+offset.z);
  vec3 p=position*(1.-spread*.68);
  p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;
  p+=center*(1.+spread*.61)+offset*spread*1.42;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`
const surface=`
 uniform sampler2D glyphs;
 uniform float time,phase;
 varying vec2 st;
 varying vec3 axis;
 varying float seed;
 float hash(vec2 v){return fract(sin(dot(v,vec2(19.31,47.81)))*7351.43);}
 void main(){
  vec2 a=abs(st-.5);
  float edge=.5-max(a.x,a.y);
  vec2 cells=vec2(8.,7.);
  vec2 grid=st*cells;
  float stream=hash(vec2(floor(grid.x),seed));
  grid.y+=time*(.22+stream*.46)+stream*17.;
  vec2 id=floor(grid);
  float r=hash(id+seed);
  float broken=hash(floor(st*vec2(24.,33.))+seed);
  if(phase>.06 && broken<smoothstep(.06,1.,phase)*.99)discard;
  float character=floor(hash(id+floor(time*.33+stream)+seed)*16.);
  vec2 tile=vec2(mod(character,4.),floor(character/4.));
  float ink=smoothstep(.08,.64,texture2D(glyphs,(tile+fract(grid))/4.).a);
  float wave=pow(.5+.5*sin(st.y*4.+time+stream*6.28),5.);
  vec3 n=normalize(axis);
  float key=.5+.5*dot(n,normalize(vec3(-.35,.85,.42)));
  float bevel=pow(1.-abs(n.z),3.);
  vec3 base=mix(vec3(.002,.008,.012),vec3(.009,.032,.031),key*key);
  vec3 glow=vec3(.04,1.,.48);
  float trace=exp(-abs(edge-.041)*480.)*.42+exp(-abs(edge-.071)*560.)*.12;
  float notch=step(.42,min(a.x,a.y))*(1.-smoothstep(.035,.05,edge));
  float border=.74*exp(-edge*81.)+.43*notch+trace+bevel*.17;
  float terminal=ink*smoothstep(.055,.09,edge)*(.035+.49*r*r+wave*.88)*(.24+.76*key);
  float scan=.009*pow(.5+.5*sin(st.y*40.-time*.72),8.);
  vec3 color=base+glow*(border+terminal+scan)+vec3(.55,1.,.83)*pow(terminal,4.);
  gl_FragColor=vec4(color*(1.-phase*.88),1.);
  #include <colorspace_fragment>
 }`
const sparks=`
 uniform float phase,time,pixel;
 varying float light;
 void main(){
  float t=fract(position.x*78.+position.y*95.);
  float d=smoothstep(.0,.95,phase);
  vec3 p=position*(1.+d*(1.1+2.*t));
  p.y+=.11*sin(time*.58+t*31.)+d*(t-.25);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  gl_PointSize=pixel*(1.+t*1.6+d*4.);
  light=(.1+.6*t)*(.23+sin(phase*3.14159))*(1.-phase);
 }`
const dust=`
 varying float light;
 void main(){
  if(abs(gl_PointCoord.x-.5)>.32)discard;
  gl_FragColor=vec4(.24,1.,.65,light);
 }`

export function Digital({progress,reduced}:{progress:number,reduced:boolean}){
 const {size,viewport,invalidate}=useThree()
 const mesh=useRef<InstancedMesh>(null)
 const body=useRef<Group>(null)
 const geometry=useMemo(()=>new RoundedBoxGeometry(.938,.938,.938,2,.032),[])
 const uniforms=useMemo(()=>({time:{value:0},phase:{value:0},glyphs:{value:alphabet()},pixel:{value:1}}),[])
 const particles=useMemo(()=>{
  const rand=randomSource(9067)
  return Float32Array.from({length:3*1600},(_,i)=>(rand()-.5)*(i%3===1?4.9:4.5))
 },[])
 useLayoutEffect(()=>{
  const matrix=new Matrix4()
  for(let i=0;i<27;i++)mesh.current!.setMatrixAt(i,matrix.makeTranslation(i%3-1,Math.floor(i/3)%3-1,Math.floor(i/9)-1))
  mesh.current!.instanceMatrix.needsUpdate=true
 },[])
 useEffect(()=>()=>{geometry.dispose();uniforms.glyphs.value.dispose()},[geometry,uniforms])
 useFrame((_,dt)=>{
  if(!reduced){uniforms.time.value+=Math.min(.075,dt);invalidate()}
  const u=uniforms.time.value
  uniforms.phase.value=progress
  uniforms.pixel.value=viewport.dpr
  const g=body.current!
  g.rotation.set(.45+.07*Math.sin(u*.21),.62+u*.075,.035*Math.sin(u*.16))
  g.scale.setScalar(Math.min(size.width,size.height)*.132*(1-.65*MathUtils.smoothstep(progress,0,1)))
 })
 return <>
  <Environment kind="digital" nav={initial} system={false}/>
  <group ref={body}>
   <instancedMesh ref={mesh} args={[geometry,undefined,27]} frustumCulled={false}>
    <shaderMaterial uniforms={uniforms} vertexShader={vertex} fragmentShader={surface}/>
   </instancedMesh>
   <points frustumCulled={false}>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[particles,3]}/></bufferGeometry>
    <shaderMaterial uniforms={uniforms} transparent depthWrite={false} vertexShader={sparks} fragmentShader={dust}/>
   </points>
  </group>
 </>
}
