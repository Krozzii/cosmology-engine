import {chromium} from 'playwright'
import {readFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {PNG} from 'pngjs'
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const p=await browser.newPage({viewport:{width:1440,height:900}})
p.setDefaultTimeout(16000)
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-460))})
const tree=p.locator('.tree'),dialog=p.getByRole('dialog')
const btn=(name,r=p)=>r.getByRole('button',{name,exact:true})
const click=(name,r)=>btn(name,r).click()
const wait=async()=>{await p.waitForTimeout(1150);assert.deepEqual(errors,[])}
const capture=async name=>{
 await wait()
 if(process.env.CAPTURE){
  mkdirSync('private/atlas-120',{recursive:true})
  for(let i=0;i<5;i++){
   const png=PNG.sync.read(await p.screenshot({path:'private/atlas-120/'+name+'.png'}))
   let bright=0
   for(let y=240;y<660;y+=6)for(let x=510;x<930;x+=6){
    const k=4*(y*png.width+x)
    if(png.data[k]+png.data[k+1]+png.data[k+2]>130)bright++
   }
   if(name.startsWith('Sistema')||bright>400)return
   await wait()
  }
  throw Error('Empty surface: '+name)
 }
}
const collapse=async()=>{
 if(await btn('Cerrar ficha').isVisible())await click('Cerrar ficha')
 if(await btn('Explorador').getAttribute('aria-expanded')==='true')await click('Explorador')
}
const goto=async name=>{
 await click('Catálogo')
 await p.getByRole('searchbox').fill(name)
 await click(name,dialog)
 await p.locator('header').getByText(name==='Iserath'?'Sistema Iserath':name,{exact:true}).waitFor({timeout:45000})
 await collapse()
}
const save=async()=>{
 await click('Proyectos')
 const event=p.waitForEvent('download')
 await click('Exportar proyecto')
 const file=readFileSync(await (await event).path())
 await click('Cerrar',dialog)
 return JSON.parse(file)
}
const byName=(data,name)=>data.project.systems.flatMap(s=>s.worlds).find(w=>w.name===name)
const image=url=>PNG.sync.read(Buffer.from(url.split(',')[1],'base64'))
const home=process.env.TEST_URL||'http://127.0.0.1:5173/'
try{
 await p.goto(home)
 await click('Explorar ArkFates Desire')
 await btn('Ver sistema estelar').waitFor()
 await collapse()
 await capture('Mirintia')
 await p.locator('.pin.label:visible').filter({hasText:'Sefarudus'}).waitFor()
 await click('Mapa 2D');await click('Restablecer vista');await collapse()
 await capture('Atlas')
 assert.equal(await p.locator('.pin.label:not(.feature,.area):visible').count(),4)
 await click('Globo 3D')
 await click('Restablecer vista')
 await click('Explorador')
 await click('Sefarudus',tree)
 await click('Cerrar inspector')
 await collapse()
 await click('Acercar');await click('Acercar')
 await capture('Sefarudus')
 assert.ok(await p.locator('.pin.area:visible').count()>0)
 await click('Capas cartográficas')
 await p.getByLabel('Divisiones administrativas').uncheck()
 await p.getByLabel('Cuadrícula geográfica').check()
 await click('Listo')
 await wait();assert.equal(await p.locator('.pin.area:visible').count(),0)
 await p.reload()
 await click('Capas cartográficas')
 assert.equal(await p.getByLabel('Divisiones administrativas').isChecked(),false)
 assert.equal(await p.getByLabel('Cuadrícula geográfica').isChecked(),true)
 await p.getByLabel('Divisiones administrativas').check()
 await p.getByLabel('Cuadrícula geográfica').uncheck()
 await click('Listo')
 const initial=await save()
 const target='Iscaria'
 const before=byName(initial,target)
 assert.equal(before.profile.type,'exotic');assert.ok(before.deferred)
 console.log('Maps, labels and layers OK. Exotic',before.profile.color)
 await goto('Iserath')
 await capture('Sistema-antes')
 await btn(target,p.locator('.worldlabels')).dblclick()
 await btn('Ver sistema estelar').waitFor({timeout:40000})
 await collapse()
 await capture(target)
 await click('Ver sistema estelar')
 await capture('Sistema-despues')
 await click('Catálogo')
 await dialog.locator('.filterProfiles summary').click()
 await dialog.getByLabel('Tipo planetario').selectOption('exotic')
 assert.ok(await btn(target,dialog).count())
 await dialog.getByRole('searchbox').fill(target)
 await btn(target,dialog).locator('img').waitFor()
 await click(target,dialog)
 await btn('Ver sistema estelar').waitFor()
 await p.reload()
 await btn('Ver sistema estelar').waitFor()
 assert.deepEqual(byName(await save(),target).profile,before.profile)
 console.log('Stellar, exotic, catalog and reload OK')
 for(const name of ['Magnarius','Calderia','Nerathus','Vestrius','Velmora','Seravion']){
  await goto(name);await capture(name)
 }
 for(const type of ['terrestrial','frozen','crystal','custom']){
  if(await btn('Explorador').getAttribute('aria-expanded')==='false')await click('Explorador')
  await click('Nuevo mundo')
  await p.getByLabel('Nombre del planeta').fill('Test '+type)
  await dialog.getByLabel('Tipo planetario').selectOption(type)
  await dialog.getByLabel('Semilla',{exact:true}).fill('741203')
  if(type==='terrestrial'){
   await dialog.locator('.planetFields summary').click()
   await dialog.getByLabel('División territorial').selectOption('admin')
  }
  if(type==='custom'){
   await dialog.locator('.planetFields summary').click()
   await dialog.getByLabel('Color principal').fill('#894eff')
   await dialog.getByLabel('Civilización',{exact:true}).selectOption('none')
   await dialog.getByLabel('Habitabilidad').selectOption('habitable')
  }
  await click('Generar mundo')
  await btn('Test '+type,tree).waitFor({timeout:50000})
  await collapse();await capture(type)
 }
 const data=await save()
 const textures=new Set()
 for(const name of [target,'Magnarius','Calderia','Nerathus','Vestrius','Velmora','Seravion','Test frozen','Test terrestrial','Test crystal','Test custom']){
  const w=byName(data,name)
  textures.add(w.texture)
  if(name==='Test terrestrial')assert.ok(w.regions.some(a=>a.kind==='admin'))
  if(w.profile.civilization!=='present')assert.equal(w.cities.length,0)
  else assert.ok(w.cities.length)
  if(!w.profile.cartography)assert.equal(w.continents.length+w.pois.length+w.regions.length,0)
  const mask=image(w.mask)
  for(const c of [...w.cities,...w.pois,...w.continents]){
   const i=(Math.floor((c.lng+180)*mask.width/360)%mask.width+mask.width*Math.floor((90-c.lat)*mask.height/180))*4
   assert.equal(mask.data.readUInt16BE(i)-32768,c.region??c.id,name+' '+c.name)
   if(c.areaId)assert.equal(mask.data[i+2],w.regions.find(a=>a.id===c.areaId).code)
  }
  console.log(name,w.profile.type,w.continents.length,w.cities.length,w.pois.length)
 }
 assert.equal(textures.size,11)
 assert.equal(byName(data,'Test custom').profile.color,'#894eff')
 await p.goto(home)
 await p.locator('input[accept=".json"]').setInputFiles({name:'test.cosmos.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
 await btn('Test custom',tree).waitFor({timeout:40000})
 const imported=await save()
 assert.deepEqual(byName(imported,'Test custom'),byName(data,'Test custom'))
 assert.deepEqual(byName(imported,'Mirintia'),byName(initial,'Mirintia'))
 assert.deepEqual(errors,[])
 console.log('Atlas export / import OK')
}catch(e){console.log((await p.locator('body').innerText()).slice(-310),errors);if(process.env.CAPTURE)await p.screenshot({path:'private/atlas-120/error.png'});throw e}
finally{await browser.close()}
