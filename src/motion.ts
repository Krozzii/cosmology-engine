export const modes={
 fast:{label:'Rápido',near:1.8,far:.60,speed:.0016,damping:15,duration:360,fragmentTravel:1800},
 normal:{label:'Normal',near:2.65,far:.36,speed:.00116,damping:10,duration:640,fragmentTravel:3600},
 cinema:{label:'Cinemático',near:3.6,far:.24,speed:.00088,damping:7,duration:960,fragmentTravel:5400}
}
export type Mode=keyof typeof modes
export type Motion=typeof modes[Mode]
export function wheelDelta(e:WheelEvent,lock:{current:number}){
 const now=performance.now()
 if(now<lock.current){
  lock.current=Math.max(lock.current,now+110)
  return 0
 }
 return e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?600:1)
}
