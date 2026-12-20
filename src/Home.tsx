import {product} from './identity'
import {pixelRatio} from './preferences'
import {memo,useEffect,useRef} from 'react'
import {ArrowRight,ArrowUpRight,BookOpen,FolderOpen,Orbit,Plus,Settings2,Upload,Undo2} from 'lucide-react'
import {Modal} from './Dialogs'
import {template} from './localTemplate'
import {defaults,profiles,setPrefs,usePrefs,bi as t} from './preferences'
import {randomSource} from './CosmicArt'
import './home.css'

// Engraved celestial chart. All drawing is local and static between resizes.
const Chart=memo(function Chart(){
 const ref=useRef<HTMLCanvasElement>(null)
 const {density,resolution}=usePrefs()
 useEffect(()=>{
  const canvas=ref.current!,g=canvas.getContext('2d')!
  function draw(){
   const rand=randomSource(1515),dpr=pixelRatio(resolution)
   const w=canvas.clientWidth,h=canvas.clientHeight
   canvas.width=w*dpr;canvas.height=h*dpr
   g.scale(dpr,dpr)
   const gold='#edc98b'
   const circle=(x:number,y:number,r:number,c:string,fill=false)=>{
    g.beginPath();g.arc(x,y,r,0,Math.PI*2)
    if(fill){g.fillStyle=c;g.fill()}else{g.strokeStyle=c;g.stroke()}
   }
   function flare(x:number,y:number,r:number){
    g.save();g.translate(x,y)
    const glow=g.createRadialGradient(0,0,0,0,0,r*2)
    glow.addColorStop(0,'#fff5bf');glow.addColorStop(.09,'#f2c78699');glow.addColorStop(1,'#b8884c00')
    g.fillStyle=glow;g.fillRect(-r*2,-r*2,r*4,r*4)
    g.fillStyle='#ffe9b4'
    for(let j=0;j<4;j++){
     g.beginPath();g.moveTo(-r*.08,0);g.lineTo(0,-r);g.lineTo(r*.08,0);g.fill();g.rotate(Math.PI/2)
    }
    g.restore()
   }
   for(let i=0;i<w*h*density/70000;i++){
    const x=rand()*w,y=rand()*h
    g.globalAlpha=.22+.75*rand()
    if(i%107===0)flare(x,y,2+6*rand())
    else circle(x,y,.15+rand()**4*1.18,rand()>.5?'#c0def1':gold,true)
   }
   g.globalAlpha=1
   g.translate(w*(w<740?.8:.73),h*(w<740?.33:.46))
   const scale=Math.min(w*(w<740?1.25:.56),h*.84)/700
   g.scale(scale,scale);g.lineWidth=.85
   for(const r of [213,225,271,304,312,336,420]){
    g.setLineDash(r===271?[1,5]:[])
    circle(0,0,r,r===312?'#caa778ae':'#c8ae814c')
   }
   g.setLineDash([])
   for(let i=0;i<240;i++){
    g.rotate(Math.PI/120)
    g.fillStyle=i%10?'#d2b58380':gold
    g.fillRect(-.48,312,1,i%10?4:14)
   }
   for(let j=0;j<3;j++){
    g.beginPath();g.ellipse(0,0,410+j*18,93+j*54,-.47+j*1.08,0,Math.PI*2)
    g.strokeStyle=j?'#cfb98665':'#f7d899b3';g.stroke()
   }
   function globe(x:number,y:number,r:number){
    g.save();g.translate(x,y);g.scale(r/186,r/186)
    const halo=g.createRadialGradient(-82,-85,40,0,0,239)
    halo.addColorStop(0,'#ffe3a7');halo.addColorStop(.65,'#efb76246');halo.addColorStop(1,'#6adbed00')
    g.fillStyle=halo;g.fillRect(-260,-260,520,520)
    const surface=g.createRadialGradient(45,34,20,30,30,232)
    ;['#040a13','#071322','#0d2334','#234055','#967952','#ffe4a2'].forEach((c,i)=>surface.addColorStop([0,.48,.69,.83,.93,1][i],c))
    g.beginPath();g.arc(0,0,186,0,Math.PI*2);g.fillStyle=surface;g.fill();g.clip()
    g.rotate(-.32)
    for(let i=0;i<188;i++){
     const v=-186+372*i/188,q=Math.sqrt(186*186-v*v)
     g.beginPath()
     for(let j=0;j<=72;j++){
      const a=Math.PI*j/72
      g.lineTo(q*Math.cos(a),v*.984+q*Math.sin(a)*.18+Math.sin(a*7+i*.16)*1.7)
     }
     g.lineWidth=i%9?.52:1;g.strokeStyle=i%9?'#d7be881f':'#f9d8a04c';g.stroke()
    }
    g.lineWidth=.75
    for(let i=-8;i<9;i++){
     g.beginPath();g.ellipse(0,0,Math.max(.01,186*Math.abs(Math.sin(i*.18))),186,0,0,Math.PI*2)
     g.strokeStyle='#c8c1a025';g.stroke()
    }
    for(let i=0;i<10500;i++){
     const x=rand()*372-186,y=rand()*372-186
     g.fillStyle=x+y<-100?'#ffe4ac67':'#9dbfdf24';g.fillRect(x,y,rand()*1.3,1)
    }
    g.restore();circle(x,y,r,'#f6d489af')
   }
   globe(0,0,186)
   g.strokeStyle='#f7d899b3';g.beginPath();g.ellipse(0,0,410,93,-.47,0,Math.PI);g.stroke()
   globe(227,-154,32);globe(-237,187,15)
   for(const [x,y,r] of [[-132,-132,33],[273,151,13],[0,-312,14],[-304,-70,10],[106,248,7]])flare(x,y,r)
   for(const angle of [.4,1.8,2.9,4.13,5.62]){
    const x=312*Math.cos(angle),y=312*Math.sin(angle)
    circle(x,y,5,gold,true);circle(x,y,10,'#ffdd9780')
   }
  }
  const observer=new ResizeObserver(draw);observer.observe(canvas)
  return ()=>observer.disconnect()
 },[density,resolution])
 return <canvas ref={ref} aria-hidden="true"/>
})
export type StartAction='explore'|'create'|'projects'|'continue'|'import'|'settings'|'about'
export function Home({action,last,busy}:{action:(id:StartAction)=>void,last:string,busy:boolean}){
 const name=template?.name??t('Atlas de ejemplo','Sample atlas')
 const split=name.lastIndexOf(' ')
 return <div className="lobby">
  <Chart/>
  <div className="mast"><div><Orbit/><span>{product.name}<em>{product.motto}</em></span></div>
   <button onClick={()=>action('about')}><BookOpen/>{t('Acerca del proyecto','About the project')}</button>
   <button onClick={()=>action('settings')}><Settings2/>{t('Configuración','Settings')}</button>
  </div>
  <div className="cover">
   <div className="folio">✦　{t('Atlas interactivo','Interactive atlas')}</div>
   <h1>{name.slice(0,split)} <em>{name.slice(split+1)}</em></h1>
   <button disabled={busy} className="launch" onClick={()=>action('explore')}>{t('Explorar','Explore')} {name}<ArrowRight/></button>
   <button disabled={busy} className="resume" onClick={()=>action('continue')}><Undo2/>{t('Continuar último proyecto','Continue last project')}<span>{last}</span></button>
  </div>
  <div className="libraryLinks">
   <button onClick={()=>action('create')}><Plus/>{t('Crear mi cosmología','Create my cosmology')}<ArrowUpRight/></button>
   <button onClick={()=>action('projects')}><FolderOpen/>{t('Mis proyectos','My projects')}<ArrowUpRight/></button>
   <button onClick={()=>action('import')}><Upload/>{t('Importar cosmología','Import cosmology')}<ArrowUpRight/></button>
  </div>
 </div>
}
export function Settings({close}:{close:()=>void}){
 const p=usePrefs()
 const profile=Object.entries(profiles).find(([,v])=>v.density===p.density&&v.resolution===p.resolution&&v.fps===p.fps)?.[0]??''
 return <Modal title={t('Configuración','Settings')} close={close}>
 <label>{t('Idioma','Language')}<select value={p.lang} onChange={e=>setPrefs({lang:e.target.value as typeof p.lang})}><option value="es">Español</option><option value="en">English</option></select></label>
 <label>{t('Perfil gráfico','Graphics profile')}<select value={profile} onChange={e=>setPrefs(profiles[e.target.value as keyof typeof profiles])}>
 <option value="" disabled>{t('Personalizado','Custom')}</option>
 <option value="performance">{t('Rendimiento','Performance')}</option><option value="balanced">{t('Equilibrado','Balanced')}</option><option value="quality">{t('Calidad','Quality')}</option></select></label>
 <label>{t('Densidad de partículas','Particle density')} · {p.density}%<input type="range" min={30} max={150} step={5} value={p.density} onChange={e=>setPrefs({density:Number(e.target.value)})}/></label>
 <label>{t('Resolución de renderizado','Render resolution')} · {p.resolution}%<input type="range" min={60} max={200} step={10} value={p.resolution} onChange={e=>setPrefs({resolution:Number(e.target.value)})}/></label>
 <label>{t('Límite de FPS','FPS cap')}<select value={p.fps} onChange={e=>setPrefs({fps:Number(e.target.value)})}><option value="0">{t('Sin límite','Uncapped')}</option>{[30,60,90,120].map(v=><option key={v}>{v}</option>)}</select></label>
 <label>{t('Modo de exploración','Exploration mode')}<select value={p.mode} onChange={e=>setPrefs({mode:e.target.value as typeof p.mode})}><option value="fast">{t('Rápido','Fast')}</option><option value="normal">Normal</option><option value="cinema">{t('Cinemático','Cinematic')}</option></select></label>
 {(['orbits','labels','cards','reduce'] as const).map((key,i)=><label key={key} className="check pref"><input type="checkbox" checked={p[key]} onChange={e=>setPrefs({[key]:e.target.checked})}/>{[t('Mostrar órbitas','Show orbits'),t('Mostrar etiquetas','Show labels'),t('Fichas de descubrimiento','Discovery cards'),t('Reducir movimiento','Reduce motion')][i]}</label>)}
 <div className="actions"><button onClick={()=>setPrefs(defaults)}>{t('Restablecer','Reset defaults')}</button><button className="save" onClick={close}>{t('Listo','Done')}</button></div>
 </Modal>
}
export function About({close}:{close:()=>void}){
 return <Modal title={t('Acerca del proyecto','About the project')} close={close}>
 <div className="credits">
 <h2>{product.name} · v{product.version} — {product.update}</h2><p>{product.motto}</p>
 <h3>{t('Autoría y dirección','Authorship and direction')}</h3>
 <strong>{product.creator}</strong><p>{t('Concepto original, autoría literaria, dirección creativa, diseño del producto y validación.','Original concept, literary authorship, creative direction, product design and validation.')}</p>
 <h3>{t('Asistencia tecnológica','Technology assistance')}</h3>
 <strong>ChatGPT</strong><p>{t('Asistencia conceptual, planificación y propuestas técnicas.','Conceptual assistance, planning and technical proposals.')}</p>
 <strong>OpenAI Codex</strong><p>{t('Implementación técnica asistida por IA y pruebas.','AI-assisted implementation and testing.')}</p>
 <h3>{t('Código abierto','Open source')}</h3>
 <p>React · TypeScript · Vite · Three.js · React Three Fiber · three-globe · r3f-globe · Lucide · Loremapper</p>
 <a href="./licenses/Loremapper.txt" target="_blank" rel="noreferrer">Loremapper</a> · <a href="./licenses/Fiber.txt" target="_blank" rel="noreferrer">React Three Fiber</a> · <a href="./licenses/dependencies.txt" target="_blank" rel="noreferrer">{t('Licencias','Licenses')}</a> · <a href="./licenses/h3-NOTICE.txt" target="_blank" rel="noreferrer">H3</a>
 </div></Modal>
}
