import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PNG} from 'pngjs'
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const errors=[]
async function start(){
 const context=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'})
 await context.route('**/*',route=>{
  const u=new URL(route.request().url())
  if(u.hostname==='127.0.0.1')return route.continue()
  errors.push(u.origin);return route.abort()
 })
 const p=await context.newPage()
 p.setDefaultTimeout(14000)
 p.on('pageerror',e=>{console.error(e.stack?.slice(0,400));errors.push(e.message)})
 p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,250));errors.push(m.text())}})
 await p.goto('http://127.0.0.1:5173/#editor')
 return p
}
let p=await start()
const btn=(name,where=p)=>where.getByRole('button',{name,exact:true})
const click=(name,where)=>btn(name,where).click()
const tree=()=>p.locator('.tree')
const visible=loc=>loc.waitFor({state:'visible'})
const form=async(name,submit,description='')=>{
 await p.getByLabel('Nombre',{exact:true}).fill(name)
 if(description)await p.getByLabel('Descripción').fill(description)
 await click(submit)
}
const settle=()=>p.waitForTimeout(800)
const ready=()=>visible(p.getByText('Guardado local',{exact:true}))
async function generate(name,seed,template){
 await click('Nuevo mundo')
 await p.getByLabel('Nombre del planeta').fill(name)
 await p.getByLabel('Plantilla').selectOption(template)
 await p.getByLabel('Semilla',{exact:true}).fill(String(seed))
 await click('Generar mundo')
 await visible(p.getByRole('progressbar'))
 await btn(name,tree()).waitFor({timeout:60000})
 await ready()
 await visible(p.locator('.pin.city:visible').first())
 console.log('Generado',name,await p.locator('.pin.city').count())
}
async function download(){
 await click('Proyectos')
 const event=p.waitForEvent('download')
 await click('Exportar proyecto')
 const data=await readFile(await (await event).path())
 await click('Cerrar')
 return data
}
try{
 await click('Proyectos');await click('Nueva cosmología');await form('Ensayo','Crear proyecto')
 await click('Proyectos');await click('Editar proyecto');await form('Ensayo local','Guardar','Prueba de proyectos')
 await click('Crear sistema estelar');await form('Iris','Crear sistema')
 await generate('Miral',741203,'continents')
 await tree().locator('button.child').first().click()
 await click('Renombrar continente');await form('Tierra clara','Guardar','Continente de prueba')
 await click('Cerrar inspector')
 await click('Mapa 2D');await click('Tierra clara',tree());await settle()
 await click('Territorios aproximados')
 assert.equal(await btn('Territorios aproximados').getAttribute('aria-pressed'),'true');await settle()
 if(process.env.CAPTURE)await p.screenshot({path:'.test-map.png'})
 await click('Territorios aproximados')
 await click('Añadir ciudad al mapa')
 await p.mouse.click(720,450)
 await form('Arce','Crear ciudad','Ciudad de prueba')
 await click('Mover ciudad')
 await p.mouse.click(718,450)
 if(await p.getByText('Elige un punto sobre tierra firme.').isVisible())await p.mouse.click(720,450)
 await click('Editar ciudad');await form('Arce nuevo','Guardar','Descripción revisada')
 await click('Globo 3D');await visible(p.locator('aside').getByText('Descripción revisada'))
 await click('Cerrar inspector')
 await generate('Lume',333733,'pangaea')
 await click('Editar planeta');await form('Lume II','Guardar','Segundo planeta')
 await click('Miral',tree());await settle()
 await p.mouse.move(720,400);await p.mouse.wheel(0,1040);await visible(p.getByText('Vista esquemática'))
 await settle()
 await p.waitForFunction(()=>document.elementFromPoint(560,400)?.tagName==='CANVAS')
 const initial=await p.locator('.worldlabels button').first().evaluate(el=>el.style.left)
 await p.mouse.move(560,400);await p.mouse.down();await p.mouse.move(690,410,{steps:4});await p.mouse.up();await settle()
 assert.notEqual(initial,await p.locator('.worldlabels button').first().evaluate(el=>el.style.left))
 await p.mouse.move(625,450);await p.mouse.wheel(0,-1040)
 await visible(btn('Ver sistema estelar'));await ready()
 await p.reload();await visible(btn('Tierra clara',tree()))
 await click('Ciudades',tree());await click('Arce nuevo',tree())
 await visible(p.locator('aside').getByText('Descripción revisada'))
 await click('Cerrar inspector')
 const file=await download()
 const original=JSON.parse(file)
 assert.equal(original.project.systems[0].worlds.length,2)
 for(const w of original.project.systems[0].worlds){
  const mask=PNG.sync.read(Buffer.from(w.mask.split(',')[1],'base64'))
  assert.equal(w.territories,true)
  const owners=new Set()
  for(let i=0;i<mask.data.length;i+=4){
   if(mask.data[i+2]){owners.add(mask.data[i+2]);assert.ok(mask.data[i]>=128)}
  }
  assert.ok(owners.size>1)
  for(const c of [...w.cities,...w.continents]){
   const x=Math.floor((c.lng+180)/360*mask.width),y=Math.floor((90-c.lat)/180*mask.height)
   assert.equal(mask.data.readUInt16BE(4*(y*mask.width+x))-32768,c.region??c.id)
  }
 }
 console.log('Edición, zoom, rotación, máscaras y recarga OK',file.length)
 await p.context().close()
 p=await start()
 await click('Proyectos')
 const input=p.locator('input[type=file]')
 await input.setInputFiles({name:'prueba.json',mimeType:'application/json',buffer:Buffer.from('{}')})
 await visible(p.getByRole('alert'))
 await input.setInputFiles({name:'mundos.cosmos.json',mimeType:'application/json',buffer:file})
 await visible(btn('Miral',tree()));await ready()
 await click('Proyectos');await p.getByText('Archivo',{exact:true}).click();await click('Atlas de ejemplo');await visible(btn('Oria',tree()))
 await click('Proyectos');await click('Ensayo local');await visible(btn('Miral',tree()));await ready()
 const restored=JSON.parse(await download())
 assert.deepEqual(restored.project.systems,original.project.systems)
 await click('Ciudades',tree());await click('Arce nuevo',tree())
 await click('Eliminar ciudad');await click('Cancelar');await click('Eliminar ciudad');await click('Eliminar')
 await btn('Arce nuevo',tree()).waitFor({state:'detached'})
 await click('Nuevo sistema');await form('Destino','Crear sistema')
 await click('Lume II',tree());await click('Editar planeta')
 await p.getByRole('combobox',{name:'Sistema estelar'}).selectOption({label:'Destino'})
 await click('Guardar')
 await click('Editar planeta');await click('Eliminar planeta');await click('Eliminar')
 await ready();await p.reload();await visible(btn('Miral',tree()))
 assert.equal(await btn('Lume II',tree()).count(),0)
 assert.deepEqual(errors,[])
 console.log('OK · importación aislada, igualdad de contenido, confirmaciones, traslado y borrado')
}catch(e){
 console.log((await p.locator('body').innerText()).slice(-850))
 await p.screenshot({path:'.test-error.png'})
 throw e
}finally{await browser.close()}
