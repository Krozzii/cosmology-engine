import {motionPreference,usePrefs} from './preferences'
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { AdditiveBlending, Color, Group, Vector3 } from 'three'

type ArtProps = { kind: string; seed: number; color: string; shape: string; density: number }
type Position = [number, number, number]
type Random = () => number
type PointData = [positions: number[], appearance: number[]]

const tau = Math.PI * 2
const ignoreRaycast = () => {}

export function randomSource(seed: number): Random {
  let state = seed | 0
  return () => {
    state = (state + 0x6D2B79F5) | 0
    let word = Math.imul(state ^ (state >>> 15), state | 1)
    word ^= word + Math.imul(word ^ (word >>> 7), word | 61)
    return ((word ^ (word >>> 14)) >>> 0) / 4294967296
  }
}

function normal(random: Random) {
  return (random() + random() + random() + random() - 2) * 1.73
}

function ball(random: Random, radius: number): Position {
  const z = random() * 2 - 1
  const phase = random() * tau
  const length = radius * Math.cbrt(random())
  const equator = length * Math.sqrt(1 - z * z)
  return [equator * Math.cos(phase), equator * Math.sin(phase), length * z]
}

function addPoint(data: PointData, position: Position, size: number, opacity: number, tint: number, star: number) {
  const [x, y, z] = position
  if (x * x + y * y + z * z > 10000) return
  data[0].push(...position)
  data[1].push(size, opacity, tint, star)
}

function galaxy(random: Random, shape: string, density: number) {
  const data: PointData = [[], []]
  const pitch = 0.46 + random() * 0.24
  const phase = random() * tau
  const direction = random() < 0.5 ? 1 : -1
  const clumps = Array.from({ length: 5 }, () => ball(random, 69))
  const total = Math.round(3900 * density)
  for (let index = 0; index < total; index++) {
    const diffuse = index % 5 < 2
    const core = random() < (shape === 'elliptical' ? 0.37 : 0.23)
    const radius = 89 * random() ** (core ? 3.8 : 0.83)
    let angle = random() * tau
    let height = normal(random) * (1.2 + 5.4 * (1 - radius / 89) ** 2)
    let width = 0.78
    if (shape === 'elliptical') {
      width = 0.58
      height = normal(random) * (7 + 9 * (1 - radius / 89))
    } else if (shape !== 'irregular' && !core && random() < 0.88) {
      const arm = Math.floor(random() * 2) * Math.PI
      const spur = random() < 0.19 ? 0.57 + radius * 0.009 : 0
      angle = arm + direction * (2.42 * Math.log1p(radius / 14) + spur)
        + normal(random) * (0.085 + 0.24 * (1 - radius / 89))
    }
    let x = Math.cos(angle) * radius
    let y = Math.sin(angle) * radius * width
    if (shape === 'irregular') {
      const clump = clumps[index % clumps.length]
      const influence = 0.62 + 0.31 * random()
      x = x * (1 - influence) + clump[0] * influence
      y = y * (1 - influence) + clump[1] * influence
      height = clump[2] * 0.58 + normal(random) * 7
    }
    const tilted = y * Math.cos(pitch) - height * Math.sin(pitch)
    const point: Position = [x * Math.cos(phase) - tilted * Math.sin(phase), x * Math.sin(phase) + tilted * Math.cos(phase), y * Math.sin(pitch) + height * Math.cos(pitch)]
    const bright = random() ** 8
    const tint = Math.min(1, (1 - radius / 100) ** 4 + random() * 0.38)
    const size = diffuse ? 6 + random() * 12 : 0.18 + bright * 1.5 + random() * 0.32
    const opacity = diffuse ? (0.0044 + bright * 0.015) * (2 / density) : 0.14 + bright * 0.64
    addPoint(data, point, size, opacity, tint, diffuse ? 0 : 1)
  }
  const cores:Position[]=shape==='irregular'?clumps:[[0,0,0]]
  for(const [x,y,z] of cores){
    const center:Position=[x*.72*Math.cos(phase)-y*.6*Math.sin(phase),x*.72*Math.sin(phase)+y*.6*Math.cos(phase),z*.55]
    for(let k=0;k<6;k++)addPoint(data,center,8+5*k,(shape==='irregular'?.08:.22)/(1+k*.45),.92,0)
  }
  for (let index = 0; index < 430; index++) {
    addPoint(data, ball(random, 99), 0.19 + random() ** 4 * 0.8, 0.08 + random() * 0.27, random() * 0.7, 1)
  }
  return data
}

function universe(random: Random, density: number) {
  const data: PointData = [[], []]
  const hubs = Array.from({ length: Math.round(24 + density * 4) }, () => new Vector3(...ball(random, 92)))
  const linked = new Set<string>()
  for (const [index, hub] of hubs.entries()) {
    const neighbors = hubs.map((target, id) => ({ id, target, distance: target.distanceToSquared(hub) }))
      .filter(({ id }) => id !== index).sort((a, b) => a.distance - b.distance).slice(0, 3)
    for (const { id, target, distance } of neighbors) {
      const edge = `${Math.min(index, id)}:${Math.max(index, id)}`
      if (linked.has(edge)) continue
      linked.add(edge)
      const curve = ball(random, 10 + Math.sqrt(distance) * 0.14)
      const count = Math.round(Math.sqrt(distance) * (1.4 + density))
      for (let pointIndex = 0; pointIndex < count; pointIndex++) {
        const t = random()
        const bow = Math.sin(t * Math.PI)
        const scatter = (0.7 + 1.55 * bow) * (pointIndex%3===0?2.2:0.66+random())
        const point: Position = [
          hub.x * (1 - t) + target.x * t + curve[0] * bow + normal(random) * scatter,
          hub.y * (1 - t) + target.y * t + curve[1] * bow + normal(random) * scatter,
          hub.z * (1 - t) + target.z * t + curve[2] * bow + normal(random) * scatter,
        ]
        const mist = pointIndex % 4 === 0
        addPoint(data, point, mist ? 8 + random() * 8 : 0.22 + random() ** 5 * 1.35,
          mist ? 0.015 / density : 0.08 + random() ** 3 * 0.54, 0.12 + random() * 0.66, mist ? 0 : 1)
      }
    }
    const phase = random() * tau
    const cos = Math.cos(phase)
    const sin = Math.sin(phase)
    for (let index = 0; index < 110; index++) {
      const radius = random() ** 1.8 * 5.8
      const angle = (index % 2) * Math.PI + radius * 0.62 + normal(random) * 0.55
      const x = Math.cos(angle) * radius
      const y = Math.sin(angle) * radius * 0.52
      addPoint(data, [hub.x + x * cos - y * sin, hub.y + x * sin + y * cos, hub.z + normal(random) * 0.8],
        0.24 + (1 - radius / 5.8) * 0.42, 0.14 + (1 - radius / 5.8) * 0.42, 0.45 + random() * 0.55, 1)
    }
    addPoint(data, hub.toArray(), 16 + random() * 12, 0.23, 0.74, 0)
  }
  for (let index = 0; index < 540; index++) {
    addPoint(data, ball(random, 99), 0.2 + random() ** 4 * 0.78, 0.07 + random() * 0.22, random() * 0.55, 1)
  }
  return data
}

function architecture(random: Random, kind: string) {
  const data: PointData = [[], []]
  for (let index = 0; index < 870; index++) {
    addPoint(data, ball(random, 99), 0.25 + random() ** 5 * 1.17, 0.12 + random() ** 3 * 0.38, random(), 1)
  }
  if(kind==='outer'||kind==='higher'){
    // Related curves at different depths share a single position buffer.
    for(let k=0;k<6;k++)for(let j=0;j<470;j++){
      const a=tau*j/470,b=tau*k/6
      const r=kind==='outer'?49+24*Math.cos(3*a+b):66/(Math.abs(Math.cos(a))+Math.abs(Math.sin(a)))
      const x=r*Math.cos(a),y=r*Math.sin(a)
      const p:Position=kind==='outer'?
       [x,y,29*Math.sin(3*a+b)]:
       [x*Math.cos(b)+y*.27*Math.sin(b),y*.77,x*Math.sin(b)-y*.27*Math.cos(b)]
      const fog=j%12===0
      addPoint(data,p,fog?9:.42+random()*.51,fog?.035:.29+random()*.36,.22+.36*Math.sin(a+b)**2,0)
    }
    return data
  }
  const layers = 5
  for (let layer = 0; layer < layers; layer++) {
    const center = ball(random, 27)
    const phase = random() * tau
    const width = .48
    const major = 30 + layer * 10
    for (let index = 0; index < 280; index++) {
      const t = random() * tau
      const offset = normal(random) * 1.7
      const x = (major + offset) * Math.cos(t)
      const y = (major * width + offset) * Math.sin(t)
      const position: Position = [center[0] + x * Math.cos(phase) - y * Math.sin(phase), center[1] + x * Math.sin(phase) + y * Math.cos(phase), center[2] + normal(random) * 3 + y * 0.52]
      if (Math.hypot(...position) > 98) continue
      const mist = index % 7 === 0
      addPoint(data, position, mist ? 12 : 0.30 + random() ** 4 * 0.92, mist ? 0.008 : 0.09 + random() ** 3 * 0.33, layer / layers, mist ? 0 : 1)
    }
  }
  return data
}

const vertexShader = `
  uniform float resolution;
  attribute vec4 appearance;
  varying vec4 vAppearance;

  void main() {
    vAppearance = appearance;
    vec4 projected = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = projected;
    float px = appearance.x * length(modelViewMatrix[0].xyz) * 1.45 * resolution * projectionMatrix[1][1] / projected.w;
    gl_PointSize = clamp(px, 1.5, 96.0);
    vAppearance.y *= min(1.0, px / 1.5);
  }
`

const fragmentShader = `
  uniform float strength;
  uniform vec3 hue;
  uniform vec3 highlight;
  varying vec4 vAppearance;

  void main() {
    vec2 uv = gl_PointCoord * 2.0 - 1.0;
    float r = dot(uv, uv);
    if (r > 1.0) discard;
    float halo = exp(-4.3 * r) * (1.0 - smoothstep(0.7, 1.0, r));
    float core = exp(-11.0 * r);
    float rays = exp(-38.0 * min(abs(uv.x), abs(uv.y))) * exp(-3.8 * r);
    float star = (0.57 * core + 0.3 * halo + 0.13 * rays) * (1.0 - smoothstep(0.7, 1.0, r));
    float alpha = mix(halo, star, vAppearance.w) * vAppearance.y * strength;
    gl_FragColor = vec4(mix(hue, highlight, vAppearance.z), alpha);
    #include <colorspace_fragment>
  }
`

export function PointCloud({ data, color, strength=1 }: { data: PointData; color: string; strength?: number }) {
  const resolution = useThree(state => state.size.height * state.viewport.dpr * 0.5)
  const [positions, appearance] = useMemo(() => data.map(values => new Float32Array(values)), [data])
  const uniforms = useMemo(() => {
    const hue = new Color(color)
    return { strength:{value:strength}, resolution: { value: resolution }, hue: { value: hue }, highlight: { value: hue.clone().lerp(new Color('#fff1dc'), 0.86) } }
  }, [color, resolution,strength])
  return (
    <points raycast={ignoreRaycast} renderOrder={-5}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-appearance" args={[appearance, 4]} />
      </bufferGeometry>
      <shaderMaterial uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader}
        transparent depthWrite={false} blending={AdditiveBlending} />
    </points>
  )
}

function Wire({ color, opacity, children, rotation, decorative = false }: {
  color: string; opacity: number; children: ReactNode; rotation?: Position; decorative?: boolean
}) {
  return (
    <mesh rotation={rotation} raycast={decorative ? ignoreRaycast : undefined}>
      {children}
      <meshBasicMaterial color={color} wireframe transparent opacity={opacity} depthWrite={false} blending={AdditiveBlending} />
    </mesh>
  )
}

export function CosmicArt({ kind, seed, color, shape, density }: ArtProps) {
  const factor=usePrefs().density/100
  const data = useMemo(() => {
    const random = randomSource(seed)
    const level = factor*Math.max(1, Math.min(3, Number.isFinite(density) ? density : 2))
    if (kind === 'galaxy') return galaxy(random, shape, level)
    if (kind === 'universe') return universe(random, level)
    return architecture(random, kind)
  }, [kind, seed, shape, density,factor])
  const rotation: Position = useMemo(() => {
    const random = randomSource(seed)
    return [0.34 + random() * 0.83, 0.2 + random() * 0.8, random() * tau]
  }, [seed])

  return (
    <group>
      <PointCloud data={data} color={color} />
      {kind === 'outer' && (
        <group rotation={rotation}>
          <Wire color={color} opacity={0.12} decorative><icosahedronGeometry args={[78, 1]} /></Wire>
          <Wire color={color} opacity={0.27} decorative rotation={[0.3, 0.7, 0.4]}><dodecahedronGeometry args={[47]} /></Wire>
          <Wire color={color} opacity={0.24} decorative rotation={[0.75, 0.12, 0.4]}><torusKnotGeometry args={[21, 0.56, 144, 4, 3, 5]} /></Wire>
        </group>
      )}
      {kind === 'higher' && (
        <group rotation={rotation}>
          <Wire color={color} opacity={0.13} decorative><icosahedronGeometry args={[83, 0]} /></Wire>
          <Wire color={color} opacity={0.16} decorative rotation={[0.14, 0.42, 0]}><icosahedronGeometry args={[41, 0]} /></Wire>
        </group>
      )}
    </group>
  )
}

function Orb({ color, radius, position }: { color: string; radius: number; position?: Position }) {
  return (
    <mesh position={position}>
      <sphereGeometry args={[radius, 14, 10]} />
      <meshBasicMaterial color={color} />
    </mesh>
  )
}

function Halo({color}:{color:string}){
 const uniforms=useMemo(()=>({tint:{value:new Color(color)}}),[color])
 return <mesh>
  <sphereGeometry args={[1,32,24]}/>
  <shaderMaterial uniforms={uniforms} transparent depthWrite={false} blending={AdditiveBlending}
   vertexShader={`varying vec3 n;
    void main(){ n=normalMatrix*normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`}
   fragmentShader={`varying vec3 n; uniform vec3 tint;
    void main(){
     vec3 v=normalize(n);
     float rim=pow(1.-abs(v.z),2.);
     float core=pow(abs(v.z),9.);
     float arc=pow(max(0.,dot(v,normalize(vec3(-.6,.52,.55)))),18.);
     gl_FragColor=vec4(mix(tint,vec3(1.),core*.8),.14+.84*rim+.8*core+.37*arc);
     #include <colorspace_fragment>
    }`}/>
 </mesh>
}

export function Symbol3D({ kind, color }: { kind: string; color: string }) {
  const light = useMemo(() => new Color(color).lerp(new Color('#fff7e6'), 0.67).getStyle(), [color])
  if (kind === 'system' || kind === 'star') {
    return <group><Orb color={light} radius={0.48} /><Wire color={color} opacity={0.48} rotation={[0.2, 0.4, 0]}><icosahedronGeometry args={[0.89, 0]} /></Wire></group>
  }
  if (kind === 'galaxy') {
    return (
      <group rotation={[0.78, 0.18, 0.55]}>
        <Orb color={light} radius={0.33} />
        <Wire color={color} opacity={0.57}><torusKnotGeometry args={[0.57, 0.045, 64, 4, 2, 1]} /></Wire>
      </group>
    )
  }
  if (kind === 'universe') {
    return <group><Halo color={color}/><Orb color={light} radius={.12}/></group>
  }
  if (kind === 'lower' || kind === 'higher') {
    return (
      <group rotation={[0.3, 0.35, 0.18]}>
        <Orb color={light} radius={0.28} />
        <Orb color={color} radius={0.19} position={[0.61, 0.13, -0.14]} />
        <Orb color={color} radius={0.16} position={[-0.43, 0.48, 0.16]} />
        <Orb color={color} radius={0.14} position={[-0.41, -0.42, 0.13]} />
        <Wire color={color} opacity={.44}><octahedronGeometry args={[.92,0]}/></Wire>
        {kind === 'higher' && <Wire color={color} opacity={0.59}><dodecahedronGeometry args={[0.98]} /></Wire>}
      </group>
    )
  }
  return (
    <group rotation={[0.3, 0.65, 0.2]}>
      <Wire color={color} opacity={0.94}><octahedronGeometry args={[0.99]} /></Wire>
      <mesh><octahedronGeometry args={[0.53]} /><meshBasicMaterial color={light} /></mesh>
    </group>
  )
}

const profiles = {
 digital:  {count:1500,color:'#37ffad',size:.27,opacity:.58,depth:24,drift:.16,glow:.19,pattern:4},
 planet:   {count:1700,color:'#98b9ff',size:.22,opacity:.72,depth:18,drift:.10,glow:.05,pattern:0},
 system:   {count:1150,color:'#ffdca6',size:.24,opacity:.58,depth:25,drift:.16,glow:.08,pattern:0},
 galaxy:   {count:3400,color:'#85a5ff',size:.25,opacity:.78,depth:28,drift:.21,glow:.26,pattern:1},
 universe: {count:2100,color:'#afaaff',size:.22,opacity:.61,depth:24,drift:.15,glow:.14,pattern:1},
 lower:    {count:1300,color:'#75ddff',size:.31,opacity:.6,depth:20,drift:.12,glow:.16,pattern:2},
 higher:   {count:1700,color:'#c69cff',size:.32,opacity:.7,depth:28,drift:.16,glow:.19,pattern:3},
 outer:    {count:2000,color:'#98ffdb',size:.36,opacity:.79,depth:18,drift:.12,glow:.14,pattern:4}
}
export function Environment({kind,pose,nav,system}:{kind:keyof typeof profiles,pose?:{yaw:number,pitch:number,zoom:number},nav:typeof import('./data').initial,system:boolean}){
 const factor=usePrefs().density/100
 const profile=profiles[kind]
 const group=useRef<Group>(null)
 const {size,invalidate}=useThree()
 const data=useMemo(()=>{
  const random=randomSource(719)
  const points:PointData=[[],[]]
  const {count,size,depth,pattern,glow}=profile
  for(let i=0;i<count*factor;i++){
   const z=random()*2-1,angle=random()*tau
   const radius=18+random()*59
   let x=random()*152-76,y=random()*152-76
   if(pattern===1&&i%2)y=y*.24+Math.sin(x*.046)*26
   if(pattern>=2){
    const r=radius+6*Math.sin(angle*(pattern+1))
    x=r*Math.cos(angle)
    y=r*Math.sin(angle)*(pattern===2?.72:1)
    if(pattern>=3)y=Math.round(y/6)*6+random()*.32
    if(pattern===4)x=Math.round(x/6)*6+random()*.32
   }
   const haze=i%19===0
   addPoint(points,[x,y,z*depth],haze?8+random()*15:size*(.35+random()**4*2.4),
    haze?glow*.07:(.24+random()*.7)*(.75+.25*z),random()*.54,pattern>=2||haze?0:1)
  }
  return points
 },[profile,factor])
 const reduced=motionPreference
 useFrame((_,dt)=>{
  const g=group.current!,k=reduced.matches?1:1-Math.exp(-Math.min(.06,dt)*8)
  const yaw=pose?.yaw??(system?nav.angle:-nav.lng*.01745)
  const pitch=pose?.pitch??(system?0:nav.lat*.01745)
  const zoom=pose?.zoom??(system?nav.systemZoom:nav.zoom)
  const x=Math.sin(pitch)*profile.drift,y=Math.sin(yaw)*profile.drift
  const scale=Math.max(size.width,size.height)/114*(1+Math.log(zoom)*.088)
  g.rotation.x+=(x-g.rotation.x)*k
  g.rotation.y+=(y-g.rotation.y)*k
  g.scale.setScalar(g.scale.x+(scale-g.scale.x)*k)
  if(Math.abs(g.rotation.x-x)+Math.abs(g.rotation.y-y)+Math.abs(g.scale.x-scale)>.001)invalidate()
 })
 return <group ref={group} position={[0,0,-2200]} scale={Math.max(size.width,size.height)/114}>
  <PointCloud data={data} color={profile.color} strength={profile.opacity}/>
 </group>
}
