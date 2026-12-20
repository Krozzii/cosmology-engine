import type {World} from './data'

export const types=['terrestrial','ocean','desert','volcanic','frozen','rocky','metallic','crystal','exotic','reactive','gas','ice','custom'] as const
export type PlanetType=typeof types[number]
export const habitations=['unknown','habitable','hostile','custom'] as const
export const biospheres=['unknown','none','life','custom'] as const
export const societies=['unknown','none','present','lost','custom'] as const
export type PlanetProfile={
 division?:'admin'|'country'|'natural',type:PlanetType,color:string,liquidColor:string,liquid:string,composition:string,materials:string,atmosphere:string,
 clouds:number,relief:number,activity:number,density:number,temperature:string,rings:boolean,cartography:boolean,
 habitability:typeof habitations[number],life:typeof biospheres[number],civilization:typeof societies[number],notes:string
}
const presets:Record<PlanetType,[string,string,string,string,string,string,string,number,number,number]>={
 terrestrial:['#539b94','#216b99','Agua','Corteza continental','Silicatos','Templada','Templada',18,60,25],
 ocean:['#3075bd','#2464a7','Agua','Océano global','Sales','Húmeda','Templada',36,42,18],
 desert:['#c7965b','#80634a','','Dunas','Areniscas','Seca','Cálida',4,55,6],
 volcanic:['#df612c','#ff6023','Lava','Campos volcánicos','Basalto','Densa','Muy cálida',25,84,93],
 frozen:['#a8d5eb','#467d9b','','Placas glaciares','Hielo','Tenue','Fría',14,56,12],
 rocky:['#ab805d','#735443','','Roca árida','Minerales','','Fría',0,76,8],
 metallic:['#909bb2','#706765','','Vetillas metálicas','Hierro y níquel','','Variable',0,80,27],
 crystal:['#52cabc','#256c78','','Cristales facetados','Cristales','Tenue','Fría',8,83,19],
 exotic:['#a259dd','#582a9d','Fluido iridiscente','Estratos iridiscentes','Minerales exóticos','Brumosa','Variable',21,70,50],
 reactive:['#b7d74c','#989624','Fluido reactivo','Depósitos químicos','Sales reactivas','Densa','Cálida',38,44,80],
 gas:['#edbd89','#c18d62','','Envoltura gaseosa','Gases','Profunda','Variable',80,0,0],
 ice:['#5aa8ef','#4877b0','','Envoltura de volátiles','Volátiles','Profunda','Muy fría',64,0,0],
 custom:['#859471','#265a78','Agua','Personalizada','','','',12,55,20]
}
export const giant=(type:PlanetType)=>type==='gas'||type==='ice'
export function preset(type:PlanetType):PlanetProfile{
 const [color,liquidColor,liquid,composition,materials,atmosphere,temperature,clouds,relief,activity]=presets[type]
 const earth=type==='terrestrial'
 return {division:'country',type,color,liquidColor,liquid,composition,materials,atmosphere,temperature,clouds,relief,activity,
  density:55,rings:false,cartography:!giant(type),habitability:earth?'habitable':'unknown',life:earth?'life':'unknown',civilization:earth?'present':'none',notes:''}
}
const legacy:Record<string,PlanetType>={mineral:'rocky',volcanic:'volcanic',temperate:'terrestrial',desert:'desert',giant:'gas',rings:'gas',ice:'ice'}
const derived=new WeakMap<World,PlanetProfile>()
export function profileOf(w:World):PlanetProfile{
 if(w.profile)return w.profile
 const cached=derived.get(w)
 if(cached)return cached
 const hue=w.seed*.618%1
 const options:PlanetType[]=['volcanic','desert','rocky','metallic','reactive','terrestrial','crystal','ocean','frozen','ice','exotic','gas','exotic']
 const type=legacy[w.surface??'']??(w.deferred?options[Math.floor(Math.abs(hue)*options.length)]:'terrestrial')
 const p=preset(type)
 if(w.surface==='volcanic')p.liquidColor='#f85a1c'
 if(w.surface==='rings'){p.rings=true;p.color='#ddb773'}
 if(w.surface==='desert'){p.color='#c3b5a4';p.temperature='Fría'}
 if(!w.surface&&w.deferred){
  // Preserve the seeded hue of pre-profile stellar previews.
  const channel=(n:number)=>{
   const k=(n+12*hue)%12
   const value=.54-.34*.46*Math.max(-1,Math.min(k-3,9-k,1))
   return Math.round(255*(1.055*value**(1/2.4)-.055)).toString(16).padStart(2,'0')
  }
  p.color='#'+channel(0)+channel(8)+channel(4)
  if(type==='exotic'){
   p.color= hue<.80?'#9863dc':'#af6ade'
   p.liquidColor='#8347bd'
  }
 }
 if(!w.deferred&&w.surface!=='temperate'){
  p.civilization=w.cities.length?'present':'unknown'
  p.life=w.cities.length?'life':'unknown'
  p.habitability='unknown'
 }
 derived.set(w,p)
 return p
}
export function validProfile(p:PlanetProfile){
 return !!p&&(p.division===undefined||['admin','country','natural'].includes(p.division))&&types.includes(p.type)&&habitations.includes(p.habitability)&&biospheres.includes(p.life)&&societies.includes(p.civilization)
 &&[p.color,p.liquidColor].every(s=>typeof s==='string'&&/^#[0-9a-f]{6}$/i.test(s))
 &&[p.composition,p.materials,p.liquid,p.atmosphere,p.temperature,p.notes].every(s=>typeof s==='string'&&s.length<=500)
 &&[p.clouds,p.activity,p.relief,p.density].every(n=>Number.isFinite(n)&&n>=0&&n<=100)
 &&typeof p.rings==='boolean'&&typeof p.cartography==='boolean'&&!(giant(p.type)&&p.cartography)
}
