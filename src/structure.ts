import type {Named,Project} from './data'

export const colors={galaxy:'#99cbff',universe:'#a7bfff',lower:'#68e2ea',higher:'#cfabff',outer:'#92ffda',realm:'#e5b882',dimension:'#c399ff',abstract:'#ffb998'}
export const kinds={galaxy:'Galaxia',universe:'Universo',lower:'Cosmología Inferior',higher:'Cosmología Superior',outer:'Outerversal',realm:'Reino',dimension:'Dimensión',abstract:'Entidad abstracta'}
export type Kind=keyof typeof kinds
export const levels={galaxy:'II-C',universe:'III',lower:'IV',higher:'V',outer:'VI'}
export const links={membership:'Pertenece a',association:'Se asocia con',transcendence:'Trasciende a'}
export type Link={type:keyof typeof links,target:string}
export type Structure=Named & {
 id:string,kind:Kind,parent:string,links:Link[],seed:number,color:string,density:number,
 shape:'spiral'|'elliptical'|'irregular',quantity:'finite'|'infinite'|'unknown',count?:string,
 source:string
}
export const sceneKind=(kind:Kind):kind is keyof typeof levels=>Object.hasOwn(levels,kind)
export const parents:Record<Kind,Kind[]>={
 galaxy:['universe'], universe:['lower'], lower:['higher'], higher:['higher'], outer:[],
 realm:['universe','lower','higher','outer','galaxy'],dimension:['universe','lower','higher','outer','galaxy'],abstract:['outer']
}
// A structural parent represents containment. For annotations it is only the associated view.
export function allows(nodes:Structure[],kind:Kind,id:string,parent:Structure){
 if(!parents[kind].includes(parent.kind))return false
 const seen=new Set([id])
 let n:Structure|undefined=parent
 while(n){
  if(seen.has(n.id))return false
  seen.add(n.id)
  const next:string=n.parent
  n=next?nodes.find(x=>x.id===next):undefined
 }
 return true
}
export function targets(project:Project){
 return [...(project.nodes??[]),...project.systems.flatMap(s=>[{id:s.id,name:s.name,kind:'system'},...s.worlds.map(w=>({id:w.id,name:w.name,kind:'world'}))])]
}
export function unlink(project:Project,id:string){
 return {...project,nodes:project.nodes?.filter(n=>n.id!==id).map(n=>({...n,parent:n.parent===id?'':n.parent,links:n.links.filter(l=>l.target!==id)})),
 systems:project.systems.map(s=>s.galaxy===id?{...s,galaxy:''}:s)}
}
export function validGraph(project:Project){
 const nodes=project.nodes!
 const ids=new Set(targets(project).map(t=>t.id))
 return project.systems.every(s=>s.galaxy===undefined||s.galaxy===''||nodes.some(n=>n.id===s.galaxy&&n.kind==='galaxy'))&&
 nodes.every(n=>Object.hasOwn(kinds,n.kind)&&typeof n.parent==='string'&&
 (!n.parent||nodes.some(p=>p.id===n.parent&&allows(nodes,n.kind,n.id,p)))&&
 Array.isArray(n.links)&&n.links.every(l=>Object.hasOwn(links,l.type)&&l.target!==n.id&&ids.has(l.target))&&
 Number.isSafeInteger(n.seed)&&n.seed>=0&&n.seed<=4294967295&&[1,2,3].includes(n.density)&&
 typeof n.color==='string'&&/^#[0-9a-f]{6}$/i.test(n.color)&&['spiral','irregular','elliptical'].includes(n.shape)&&
 typeof n.source==='string'&&n.source.length<=200&&['finite','infinite','unknown'].includes(n.quantity)&&
 (n.quantity!=='finite'||typeof n.count==='string'&&/^\d{1,80}$/.test(n.count)))&&
 (project.focus===undefined||ids.has(project.focus))
}
