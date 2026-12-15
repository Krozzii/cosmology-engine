import type {GenerationMessage,GenerationRequest} from './generate.worker'
import type {Project,World} from './data'
import type {Structure} from './structure'

declare const __LOCAL_TEMPLATE__:null|{
 names:Record<'higher'|'lower'|'universe'|'galaxy'|'system'|'planet',string[]>
 viewsEn?:Record<'symbol'|'dark'|'isolated',[string,string,string,string]>
 views:Record<'symbol'|'dark'|'isolated',[string,string,string,string]>
 name:string,world:string,seed:number,system:string,galaxy:string,universe:string,lower:string,higher:string,outer:string
}
export const template=__LOCAL_TEMPLATE__
export const authorEdition=!!template?.views.isolated
export const defaultId=authorEdition?'local-starter-51':'public-starter-1'
export const note='Demostración no canónica. Geografía, nombres auxiliares, cantidades y estructuras provisionales.'
const uid=()=>crypto.randomUUID()

export async function materialize(world:World,signal:AbortSignal,progress:(v:number,message:string)=>void):Promise<World>{
 const config:GenerationRequest={seed:world.seed,template:world.template as GenerationRequest['template'],landFraction:world.landFraction!}
 const {description}=world
 const worker=new Worker(new URL('./generate.worker.ts',import.meta.url),{type:'module'})
 try{
  return await new Promise<World>((resolve,reject)=>{
   signal.addEventListener('abort',()=>reject(new DOMException('Cancel','AbortError')),{once:true})
   worker.onerror=()=>reject(Error('No se pudo generar el mapa provisional.'))
   worker.onmessage=({data}:MessageEvent<GenerationMessage>)=>{
    if('error' in data)return reject(Error(data.error))
    if('progress' in data)return progress(data.progress,data.message)
    const {cities,continents,...images}=data.result
    resolve({...world,...images,deferred:undefined,
     cities:cities.map(c=>({...c,id:uid(),description:world.description===note?note:""})),
     continents:continents.map(c=>({...c,areaKm2:c.areaKm2*(world.radius/6371)**2,description:description===note?note:""}))})
   }
   worker.postMessage(config)
  })
 }finally{worker.terminate()}
}

export async function makeStarter():Promise<Project>{
 if(!template)throw Error('Plantilla local no disponible.')
 const {names,seed,name}=template
 const nodes:Structure[]=[]
 const colors=['#9acfff','#c3a0ff','#89ead3','#f9b889','#97baff','#faabcb']
 function layer(kind:'higher'|'lower'|'universe'|'galaxy',parents:string[],distribution:number[]){
  return names[kind].map((name,i)=>{
   const id=uid(),index=nodes.length
   nodes.push({id,name,kind,parent:parents[distribution[i]]??'',color:colors[index%colors.length],
    seed:seed+index,shape:kind==='galaxy'&&i%4===2?'irregular':i%3===1?'elliptical':'spiral',density:2,
    source:'Ejemplo procedural no canónico',description:note,links:[],quantity:'unknown'})
   return id
  })
 }
 const high=layer('higher',[],[])
 const low=layer('lower',high,[0,0,0,1])
 const universes=layer('universe',low,[0,0,1,2,2,2,3,3])
 const galaxies=layer('galaxy',universes,[0,0,0,1,2,2,3,4,4,4,4,5,6,6,7,7])
 nodes.push({id:uid(),name:template.outer,kind:'outer',parent:'',color:'#92ffda',seed:seed+31,shape:'spiral',density:2,
  source:'Ejemplo procedural no canónico',description:note,quantity:'unknown',links:high.map(target=>({target,type:'transcendence'}))})
 const hosts=[0,0,1,2,2,3,4,4,4,5,6,7,8,8,9,10,11,11,12,13,14,14,15,15]
 const counts=[1,3,2,1,4,2,1,2,3,1,2,2,1,3,2,2,4,1,2,1,3,1,2,2]
 let cursor=0
 const systems=names.system.map((name,i)=>({
  id:uid(),name,description:note,galaxy:galaxies[hosts[i]],light:(['gold','blue','red'] as const)[i%3],
  worlds:Array.from({length:counts[i]},():World=>{
   const n=cursor++
   return {id:uid(),name:names.planet[n],description:note,deferred:true,seed:seed+n*7919,
    template:['continents','archipelago','pangaea','continents'][n%4],landFraction:n ? .22+(n*17%34)/100:.34,
    radius:n?3500+n*1789%5900:6371,texture:'',mask:'',cities:[],continents:[]}
  })
 }))
 if(cursor!==names.planet.length)throw Error('Distribución incompleta')
 return {id:defaultId,name,description:note,illustrative:true,focus:systems[0].worlds[0].id,nodes,systems}
}
