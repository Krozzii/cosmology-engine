import {useSyncExternalStore} from 'react'
import type {Mode} from './motion'
export const profiles={
 performance:{density:55,resolution:80,fps:30},
 balanced:{density:100,resolution:100,fps:0},
 quality:{density:135,resolution:130,fps:0}
}
export const defaults={layers:{surface:true,continents:true,political:true,administrative:true,water:true,nature:true,settlements:true,places:true,grid:false},...profiles.balanced,mode:'normal' as Mode,orbits:true,labels:true,cards:true,catalogList:false,catalogType:false,reduce:false,lang:'es' as 'es'|'en'}
type Pref=typeof defaults
const saved=localStorage.getItem('exploration')
let prefs:Pref={...defaults,mode:saved==='fast'||saved==='cinema'?saved:'normal',orbits:localStorage.getItem('orbitLines')!=='off'}
try{prefs={...prefs,...JSON.parse(localStorage.getItem('cosmos.preferences')||'{}')}}catch{/* use defaults */}
prefs.layers={...defaults.layers,...prefs.layers}
if(!['fast','normal','cinema'].includes(prefs.mode))prefs.mode=defaults.mode
if(![0,30,60,90,120].includes(prefs.fps))prefs.fps=defaults.fps
if(!Number.isFinite(prefs.resolution)||prefs.resolution<60||prefs.resolution>200)prefs.resolution=defaults.resolution
if(!Number.isFinite(prefs.density)||prefs.density<30||prefs.density>150)prefs.density=defaults.density
const subs=new Set<()=>void>()
const media=matchMedia('(prefers-reduced-motion: reduce)')
export const motionPreference={get matches(){return prefs.reduce||media.matches}}
function sync(){
 document.documentElement.lang=prefs.lang
 document.documentElement.classList.toggle('quiet',motionPreference.matches)
 document.documentElement.classList.toggle('noLabels',!prefs.labels)
}
sync()
media.addEventListener('change',sync)
export function setPrefs(values:Partial<Pref>){
 prefs={...prefs,...values}
 sync()
 localStorage.setItem('cosmos.preferences',JSON.stringify(prefs))
 subs.forEach(fn=>fn())
}
function subscribe(fn:()=>void){subs.add(fn);return ()=>{subs.delete(fn)}}
export const usePrefs=()=>useSyncExternalStore(subscribe,()=>prefs)
export const bi=(es:string,en:string)=>prefs.lang==='en'?en:es
export const pixelRatio=(percent:number)=>Math.min(2,Math.min(window.devicePixelRatio||1,1.6)*percent/100)
