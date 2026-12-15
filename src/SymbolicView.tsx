import {useEffect,useRef,useState,type PointerEvent} from 'react'
import {ArrowLeft,ArrowRight,ChevronLeft} from 'lucide-react'
import {Scene} from './Scene'
import {Digital} from './Digital'
import {Discovery} from './Discovery'
import {modes,wheelDelta,type Mode} from './motion'
import type {template} from './localTemplate'
import {motionPreference} from './preferences'
import {tr} from './i18n'

type Props={
 views:NonNullable<typeof template>['views'],mode:Mode,project:string,isolated:boolean,
 lock:{current:number},back:()=>void
}
const clamp=(v:number)=>Math.max(0,Math.min(1,v))
const smooth=(v:number)=>clamp(v)**2*(3-2*clamp(v))

// Progress belongs to the view only. Stops at 0, 1 and 2 are reversible.
export function SymbolicView({views,mode,project,isolated,lock,back}:Props){
 const motion=modes[mode]
 const [position,setPosition]=useState(0)
 const current=useRef(0),goal=useRef(0),frame=useRef(0)
 const reduced=motionPreference
 const [awake,wake]=useState(!isolated)
 const timer=useRef(0),boundary=useRef(0)
 const stage=isolated?'isolated':position>=1?'dark':'symbol'
 const final=position>=2
 const entry=views[stage]
 const label=entry[1]

 function reveal(){
  if(final)return
  wake(true)
  window.clearTimeout(timer.current)
  timer.current=window.setTimeout(()=>wake(false),3200)
 }
 function go(to:number,shortcut=false){
  goal.current=Math.min(2,Math.max(0,to))
  cancelAnimationFrame(frame.current)
  const from=current.current,start=performance.now()
  const duration=reduced.matches?0:shortcut?motion.duration:Math.min(320,motion.duration*.26)
  function tick(now:number){
   const t=duration?smooth((now-start)/duration):1
   current.current=t===1?goal.current:from+(goal.current-from)*t
   setPosition(current.current)
   if(t<1)frame.current=requestAnimationFrame(tick)
  }
  tick(start)
 }
 function advance(pixels:number){
  if(isolated||!pixels||performance.now()<boundary.current)return
  const at=goal.current
  if(at===0&&pixels<0){back();return}
  const first=at<1||at===1&&pixels<0
  const step=pixels/(motion.fragmentTravel*(first?1:.52))
  const next=first?clamp(at+step):1+clamp(at-1+step)
  if(next===at)return
  if(next===1||next===0)boundary.current=performance.now()+Math.min(290,motion.duration*.42)
  go(next)
 }
 function previous(){
  if(isolated||goal.current<=0)back()
  else go(goal.current>1?1:0,true)
 }
 useEffect(()=>()=>{
  cancelAnimationFrame(frame.current)
  clearTimeout(timer.current)
 },[])
 useEffect(()=>{
  if(stage==='dark'){clearTimeout(timer.current);wake(false)}
 },[stage])
 useEffect(()=>{
  function wheel(e:WheelEvent){
   if((e.target as HTMLElement).closest('.discovery'))return
   e.preventDefault()
   advance(wheelDelta(e,lock))
  }
  function key(e:KeyboardEvent){
   if(e.key==='Escape'){e.preventDefault();previous();return}
   if(e.key==='Tab')reveal()
   if(isolated)return
   if(['ArrowUp','ArrowLeft','+'].includes(e.key))advance(-300)
   if(['ArrowDown','ArrowRight','-'].includes(e.key))advance(300)
  }
  window.addEventListener('wheel',wheel,{passive:false})
  window.addEventListener('keydown',key)
  return ()=>{window.removeEventListener('wheel',wheel);window.removeEventListener('keydown',key)}
 })
 const swipe=useRef<{y:number,moved:boolean}|null>(null)
 function down(e:PointerEvent<HTMLElement>){
  if((e.target as HTMLElement).closest('button,.discovery')||!e.isPrimary)return
  e.currentTarget.setPointerCapture(e.pointerId)
  swipe.current={y:e.clientY,moved:false}
 }
 function move(e:PointerEvent<HTMLElement>){
  const finger=swipe.current
  if(!finger||!e.isPrimary){
   if(e.pointerType==='mouse'&&stage!=='symbol')reveal()
   return
  }
  const dy=finger.y-e.clientY
  if(Math.abs(dy)<3)return
  finger.y=e.clientY;finger.moved=true
  advance(dy*motion.fragmentTravel/Math.max(320,innerHeight*.86))
 }
 function tap(e:PointerEvent<HTMLElement>){
  if(!e.isPrimary||!swipe.current)return
  if(!swipe.current.moved){
   if(isolated)back()
   else if(final)previous()
   else reveal()
  }
  swipe.current=null
 }
 const tone=Math.round(255*smooth(position-1))
 const opacity=stage==='symbol'?1-smooth((position-.74)/.26):awake?1-smooth((position-1)/.67):0
 return <main className="symbolStage" data-stage={final?'limit':stage}
  aria-label={final?tr('Límite de navegación'):label} style={{backgroundColor:'rgb('+tone+' '+tone+' '+tone+')'}}
  onPointerDown={down} onPointerMove={move} onPointerUp={tap} onPointerCancel={()=>{swipe.current=null}}>
  {stage==='symbol'&&<div className="viewport digital" style={{opacity:1-smooth((position-.56)/.44)}}>
   <Scene><Digital progress={position} reduced={reduced.matches}/></Scene>
  </div>}
  <div className="symbolHUD" inert={opacity<=.08} style={{opacity,pointerEvents:opacity>.08?'auto':'none'}}>
   <header>
    <button onClick={back}><ArrowLeft/>{tr('Volver')}</button>
    <nav><Discovery key={stage} entry={entry} active={{name:label,description:''}} project={project} scale={stage}/></nav>
   </header>
   {!isolated&&<footer className="cosmicFooter"><section>
    <button className="glass" onClick={previous}><ChevronLeft/>{tr('Retroceder')}</button>
    <button className="glass" onClick={()=>go(position<1?1:2,true)}>{position<1?views.dark[1]:tr('Continuar')}<ArrowRight/></button>
   </section></footer>}
  </div>
  {opacity<=.08&&<button className="silentReturn" aria-label={tr('Regresar a la vista anterior')} onClick={previous}/>}
 </main>
}
