import {spawnSync} from 'node:child_process'
import {createInterface} from 'node:readline'
import {createServer} from 'vite'

const url='http://127.0.0.1:5173/'
async function running(){
  let response
  try {
    response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(4000)})
  } catch(error) {
    if(error.cause?.code==='ECONNREFUSED')return false
    throw new Error('El puerto 5173 no responde. Comprueba el servidor local.')
  }
  const page=await response.text()
  if(!response.ok||!page.includes('<title>Continuum')||!page.includes('/src/main.tsx'))
    throw new Error('Otra aplicacion ocupa el puerto 5173. Cierrala antes de iniciar Continuum.')
  return true
}

let server
try {
  if(await running()){
    console.log('Continuum ya esta activo en '+url)
  } else {
    server=await createServer({server:{host:'127.0.0.1',port:5173,strictPort:true,open:false}})
    await server.listen()
    if(!await running())throw new Error('No se pudo verificar el servidor.')
    console.log('Continuum disponible en '+url+'   Para detenerlo pulsa Q y Enter, o Ctrl+C.')
    const input=createInterface({input:process.stdin})
    const stop=async()=>{input.close();await server.close()}
    input.on('line',line=>{if(line.trim().toLowerCase()==='q')void stop()})
    input.on('SIGINT',stop)
  }
  const result=spawnSync('cmd.exe',['/d','/c','start','""',url],{windowsHide:true})
  if(result.status!==0)console.warn('No se pudo abrir el navegador. Abre manualmente '+url)
} catch(error){
  console.error('Continuum: '+error.message)
  await server?.close()
  process.exitCode=1
}
