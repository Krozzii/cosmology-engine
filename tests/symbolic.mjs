import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {PNG} from 'pngjs'
import {existsSync,readFileSync} from 'node:fs'
const t=JSON.parse(readFileSync((process.env.TEST_URL||!existsSync('private/local-template.json')?'src/public-template.json':'private/local-template.json'),'utf8'))
Object.assign(t,{world:'Mirintia',outer:'Outerversal'})
const {symbol,dark,isolated}=t.views
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const p=await browser.newPage({viewport:process.env.BENCH?{width:1920,height:1080}:{width:1366,height:850},hasTouch:true})
const errors=[]
p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
p.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,900));errors.push(m.text())}})
const btn=(name,where=p)=>where.getByRole('button',{name,exact:true})
const click=(name,where)=>btn(name,where).click()
const tree=p.locator('.tree')
const settle=(ms=900)=>p.waitForTimeout(ms)
const stage=async name=>{await p.locator('[data-stage="'+name+'"]').waitFor({timeout:6500});await settle(500)}
const picture=async name=>{
 const png=PNG.sync.read(await p.screenshot(process.env.CAPTURE&&name?{path:'private/'+name+'.png'}:{}))
 return png.data
}
const uniform=async channel=>{
 const pixels=await picture()
 for(let i=0;i<pixels.length;i+=4)if(pixels[i]!==channel||pixels[i+1]!==channel||pixels[i+2]!==channel)throw Error('Color inesperado '+pixels.slice(i,i+3).join(',')+' en '+i/4)
}
async function perf(){
 const result=await p.evaluate(async()=>{
  const gl=document.querySelector('canvas').getContext('webgl2')
  const renderer=gl.getExtension('WEBGL_debug_renderer_info')
  let frames=0
  const calls=['drawArraysInstanced','drawElementsInstanced']
  for(const key of calls){
   const draw=gl[key].bind(gl)
   gl[key]=(...args)=>{frames++;return draw(...args)}
  }
  const start=performance.now()
  await new Promise(resolve=>setTimeout(resolve,2200))
  const ms=performance.now()-start
  for(const key of calls)delete gl[key]
  return {device:renderer&&gl.getParameter(renderer.UNMASKED_RENDERER_WEBGL),width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,frames,ms}
 })
 console.log(result)
}
try{
 const home=process.env.TEST_URL||'http://127.0.0.1:5173/'
 if(isolated)for(const path of ['private/local-template.json','private/local-template.json?raw'])assert.equal((await p.request.get(home+path)).status(),404)
 await p.goto(home+'#editor')
 await btn(t.world,tree).waitFor({timeout:45000})
 if(isolated){
 await click(isolated[1],tree)
 await stage('isolated')
 await settle()
 await uniform(0)
 await p.keyboard.press('Escape')
 await btn('Ver sistema estelar').waitFor()
 }
 await click(t.outer,tree)
 await settle()
 const wheel=async d=>{await p.mouse.wheel(0,d);await settle(400)}
 await p.mouse.move(620,440)
 await wheel(1150)
 await stage('symbol')
 await settle()
 if(await btn('Cerrar ficha').isVisible())await click('Cerrar ficha')
 const colors=await picture('symbol')
 let green=0
 for(let i=0;i<colors.length;i+=4)if(colors[i+1]>90&&colors[i+1]>colors[i]*1.8)green++
 assert.ok(green>1500,'Falta contraste en el cubo: '+green)
 if(process.env.BENCH)await perf()
 await wheel(2050)
 await stage('symbol')
 const opacity=()=>p.locator('.digital').evaluate(el=>Number(el.style.opacity))
 const faded=await opacity()
 assert.ok(faded<1&&faded>0)
 await settle(300);assert.equal(await opacity(),faded)
 await wheel(-1200);assert.ok(await opacity()>faded)
 await wheel(3200);await stage('dark')
 await uniform(0)
 await wheel(950)
 const gray=await picture()
 assert.ok(gray[0]>50&&gray[0]<210)
 await wheel(1050);await stage('limit')
 await uniform(255)
 await wheel(-2400);await stage('dark')
 await wheel(-4000);await stage('symbol')
 await wheel(-600)
 await btn(t.outer,tree).waitFor()
 console.log('Secuencia reversible, pausa, negro y blanco OK')
 for(const mode of ['cinema','fast']){
  await p.getByLabel('Modo de exploración').selectOption(mode)
  await click(symbol[1])
  await stage('symbol');await settle()
  await click(dark[1])
  await stage('dark')
  await p.mouse.move(650,427)
  await click('Continuar')
  await stage('limit')
  if(mode==='fast')await p.touchscreen.tap(500,400)
  else await p.keyboard.press('Escape')
  await stage('dark')
  await p.keyboard.press('Escape');await stage('symbol')
  await p.keyboard.press('Escape')
  await btn(t.outer,tree).waitFor();await settle()
 }
 await p.emulateMedia({reducedMotion:'reduce'})
 await click(symbol[1])
 await stage('symbol')
 await click(dark[1])
 await stage('dark')
 await p.keyboard.press('Escape');await stage('symbol')
 await p.keyboard.press('Escape')
 await btn(t.outer,tree).waitFor()
 await click('Proyectos')
 await click('Nueva cosmología')
 await p.getByLabel('Nombre',{exact:true}).fill('Ensayo independiente')
 await click('Crear proyecto')
 if(isolated)assert.equal(await btn(isolated[1],tree).count(),0)
 for(const enable of [true,false]){
  await click('Proyectos');await click('Editar proyecto')
  await p.getByRole('checkbox',{name:/vistas simbólicas/}).setChecked(enable)
  await click('Guardar')
  await p.getByText('Guardado local',{exact:true}).waitFor()
  await p.reload()
  await btn('Crear sistema estelar').waitFor()
  if(isolated)assert.equal(await btn(isolated[1],tree).count(),Number(enable))
 }
 assert.deepEqual(errors,[])
 console.log('Modos, atajos, retorno táctil y preferencia por proyecto OK')
}catch(e){console.log((await p.locator('body').innerText()).slice(-720));throw e}
finally{await browser.close()}
