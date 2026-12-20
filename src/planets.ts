import {profileOf} from './profiles'
import type {World} from './data'
export const solerium=[
 ['mineral',4210,'Planeta rocoso, mineral y árido.'],
 ['volcanic',5820,'Atmósfera densa y actividad volcánica.'],
 ['temperate',6371,'Mundo habitado, tecnológicamente avanzado, con transporte interplanetario. Fantasía científica aristocrática e institucional. Arquitectura monumental neoclásica, áreas residenciales y paisajes naturales. El transporte y las infraestructuras integran energía ARK.'],
 ['desert',3850,'Planeta rocoso de desiertos fríos.'],
 ['giant',58200,'Gigante gaseoso de gran tamaño.'],
 ['rings',43700,'Gigante gaseoso con anillos.'],
 ['ice',23900,'Gigante helado de tonalidades azuladas.']
] as const
export const palette:Record<string,string>={mineral:'#ab805d',volcanic:'#df612c',temperate:'#539b94',desert:'#c3b5a4',giant:'#edbd89',rings:'#ddb773',ice:'#5aa8ef'}
export const gaseous=(w:World)=>!profileOf(w).cartography
