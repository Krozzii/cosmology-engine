import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PNG} from 'pngjs'
const b=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const p=await b.newPage({viewport:{width:1440,height:900}})
p.setDefaultTimeout(11000)
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))})
const home=process.env.TEST_URL||'http://127.0.0.1:5173/'
const tree=p.locator('.tree'),aside=p.locator('aside')
const btn=(name,root=p)=>root.getByRole('button',{name,exact:true})
const click=(name,root)=>btn(name,root).click()
async function form(name){
 await p.getByLabel('Nombre',{exact:true}).fill(name)
 await click('Guardar')
 await p.getByRole('dialog').waitFor({state:'detached'})
 await p.getByText('Guardado local',{exact:true}).waitFor()
}
async function exportData(){
 await click('Proyectos')
 const download=p.waitForEvent('download')
 await click('Exportar proyecto')
 const data=readFileSync(await (await download).path())
 await click('Cerrar')
 return JSON.parse(data).project
}
try{
 await p.goto(home)
 await click('Explorar ArkFates Desire')
 await btn('Ver sistema estelar').waitFor()
 const d=await exportData()
 const universe=d.nodes.find(n=>n.name==='Aetherion')
 const galaxies=d.nodes.filter(n=>n.parent===universe.id)
 const systems=d.systems.filter(s=>galaxies.some(g=>s.galaxy===g.id))
 assert.deepEqual([galaxies.length,systems.length,systems.flatMap(s=>s.worlds).length],[5,15,48])
 const sys=systems[0],w=sys.worlds[2]
 assert.equal(sys.sun.name,'Aureon')
 assert.deepEqual(sys.worlds.map(w=>w.name),'Vestrius Calderia Mirintia Nerathus Magnarius Seravion Velmora'.split(' '))
 assert.deepEqual(w.continents.map(c=>c.name),'Sefarudus Valerudus Nemeria Astravus'.split(' '))
 const mask=PNG.sync.read(Buffer.from(w.mask.split(',')[1],'base64'))
 const codes=new Set()
 for(let i=0;i<mask.data.length;i+=4){
  if(mask.data[i]===128&&mask.data[i+1]===0)codes.add(mask.data[i+2])
  else assert.equal(mask.data[i+2],0)
 }
 assert.equal(w.regions.length,8)
 assert.deepEqual(codes,new Set(w.regions.map(a=>a.code)))
 for(const [name,r] of [['Micos','Mucontria'],['Palac Ar','Mucontria'],['Palageus OS','Mucontria'],['Mansión Bugerns','Misor']]){
  const o=[...w.cities,...w.pois].find(c=>c.name===name),a=w.regions.find(a=>a.id===o.areaId)
  assert.equal(a.name,r)
  const i=Math.floor((180+o.lng)/360*mask.width)+mask.width*Math.floor((90-o.lat)/180*mask.height)
  assert.equal(mask.data[i*4+2],a.code)
 }
 console.log('Aetherion, Solerium, Mirintia, territorios y ubicaciones OK')
 await click('Mapa 2D');await click('Restablecer vista');await p.waitForTimeout(1000)
 await click('Nueva región',tree)
 await p.mouse.click(924,496)
 await form('Región ensayo')
 await click('Editar región',aside);await form('Distrito de ensayo')
 await click('Pintar territorio',aside);await p.mouse.click(934,496);await p.waitForTimeout(700);await click('Terminar')
 await click('Nuevo punto de interés',tree);await p.mouse.click(928,496);await form('Punto prueba')
 await click('Editar lugar',aside);await form('Lugar de ensayo')
 await click('Gestionar galería',aside)
 await p.locator('input[multiple]').setInputFiles(['public/oria.png','public/lyra.png'])
 await click('Hacer principal 2')
 await click('Ampliar imagen 1')
 await p.waitForFunction(()=>document.querySelector('.gallery-expanded')?.naturalWidth>0)
 await click('Volver a la galería')
 await click('Cerrar',p.getByRole('dialog'))
 await p.getByText('Guardado local',{exact:true}).waitFor()
 await p.reload()
 await click('Lugar de ensayo',tree)
 await btn('Ampliar imagen principal',aside).waitFor()
 const edited=await exportData()
 const atlas=edited.systems[0].worlds[2]
 const poi=atlas.pois.find(o=>o.name==='Lugar de ensayo')
 assert.equal(poi.images.length,2)
 assert.equal(atlas.regions.find(a=>a.id===poi.areaId).name,'Distrito de ensayo')
 await p.goto(home)
 await p.locator('input[accept=".json"]').setInputFiles({name:'test.cosmos.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'cosmology-engine',version:2,project:edited}))})
 await click('Lugar de ensayo',tree)
 await click('Gestionar galería',aside);await click('Eliminar imagen 1');await click('Confirmar eliminación');await click('Cerrar',p.getByRole('dialog'))
 assert.equal((await exportData()).systems[0].worlds[2].pois.at(-1).images.length,1)
 await click('Eliminar',aside);await click('Eliminar',p.getByRole('dialog'))
 await click('Distrito de ensayo',tree);await click('Eliminar',aside);await click('Eliminar',p.getByRole('dialog'))
 await btn('Distrito de ensayo',tree).waitFor({state:'detached'})
 assert.deepEqual(errors,[])
 console.log('Región, pincel, POI, galería, ampliación, recarga, exportación e importación OK')
}catch(e){console.log(errors,(await p.locator('body').innerText()).slice(-460));throw e}
finally{await b.close()}
