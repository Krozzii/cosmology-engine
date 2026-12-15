import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
const t=JSON.parse(await readFile((process.env.TEST_URL||!existsSync('private/local-template.json')?'src/public-template.json':'private/local-template.json'),'utf8'))
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const p=await browser.newPage({viewport:{width:1440,height:900}})
const errors=[]
p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
const tree=p.locator('.tree')
const button=(name,root=p)=>root.getByRole('button',{name,exact:true})
const click=(name,root)=>button(name,root).click()
const wait=()=>p.waitForTimeout(900)
const current=async name=>{await tree.locator('.on').getByText(name,{exact:true}).or(tree.locator('button.on').filter({hasText:name})).first().waitFor({timeout:9000});await wait()}
try{
 await p.goto((process.env.TEST_URL||'http://127.0.0.1:5173/')+'#editor')
 await button(t.world,tree).waitFor({timeout:45000})
 await wait()
 const mode=p.getByLabel('Modo de exploración')
 assert.equal(await mode.inputValue(),'normal')
 await click('Cerrar ficha')
 await click('Información de escala')
 await click('Cerrar ficha')
 await mode.selectOption('cinema')
 await p.mouse.move(640,450);await p.mouse.wheel(0,980);await wait()
 await button('Ver sistema estelar').waitFor()
 await click('Restablecer vista')
 await mode.selectOption('normal')
 await wait()
 const chain=[t.world,t.system,t.galaxy,t.universe,t.lower,t.higher,t.outer]
 for(const [delta,path] of [[1040,chain.slice(1)],[-1040,chain.slice(0,-1).reverse()]]){
  for(const name of path){
   await p.mouse.move(640,450);await p.mouse.wheel(0,delta)
   await current(name)
  }
 }
 assert.equal(await button('Cerrar ficha').count(),0)
 console.log('Rueda en ambos sentidos OK')
 await click('Ver sistema estelar')
 for(const n of chain.slice(2))await click('Ver '+n)
 await click(t.world,tree)
 await click('Proyectos')
 await click('Crear copia de '+t.name)
 await click('Editar planeta')
 await p.getByLabel('Nombre',{exact:true}).fill('Planeta de ensayo')
 await click('Guardar')
 await p.getByText('Guardado local',{exact:true}).waitFor()
 await p.reload()
 await button('Planeta de ensayo',tree).waitFor()
 await click('Proyectos');await click(t.name)
 await button(t.world,tree).waitFor()
 await click('Proyectos');await click('Nueva cosmología')
 await p.getByLabel('Nombre',{exact:true}).fill('Vacío')
 await click('Crear proyecto')
 await button('Crear sistema estelar').waitFor()
 assert.equal(await button(t.world,tree).count(),0)
 assert.deepEqual(errors,[])
 console.log('Botones, explorador, copia independiente, recarga y proyecto vacío OK')
}catch(e){console.log((await p.locator('body').innerText()).slice(-650));throw e}
finally{await browser.close()}
