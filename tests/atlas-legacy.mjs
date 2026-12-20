import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PNG} from 'pngjs'
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const p=await browser.newPage({viewport:{width:1440,height:900}})
const png=file=>'data:image/png;base64,'+readFileSync('public/mirintia/'+file+'.png').toString('base64')
const fixture={...JSON.parse(readFileSync('public/mirintia/atlas.json')),id:'test',name:'Legado',description:'',mask:png('mask'),texture:png('terrain')}
delete fixture.regions;delete fixture.pois;delete fixture.cities[0].areaId
const project={id:'previous',name:'Edición anterior',description:'',systems:[{name:'Sol',id:'local',description:'',worlds:[fixture]}]}
const click=(name,root=p)=>root.getByRole('button',{name,exact:true}).click()
async function exported(){
 await click('Proyectos')
 const file=p.waitForEvent('download')
 await click('Exportar proyecto')
 const data=JSON.parse(readFileSync(await (await file).path()))
 await click('Cerrar',p.getByRole('dialog'))
 return data.project.systems[0].worlds[0]
}
try{
 await p.goto(process.env.TEST_URL||'http://127.0.0.1:5173/')
 await p.locator('input[accept=".json"]').setInputFiles({name:'legacy.cosmos.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'cosmology-engine',version:1,project}))})
 await click('Mapa 2D')
 await click('Restablecer vista')
 const old=await exported()
 for(const key of ['mask','texture','seed','cities','continents'])assert.deepEqual(old[key],fixture[key])
 await p.waitForTimeout(1100)
 await p.locator('.geoList summary').click()
 await click('Nueva región',p.locator('.tree'))
 await click('Explorador')
 await p.mouse.click(61,450)
 await p.getByLabel('Nombre',{exact:true}).fill('Paso austral')
 await click('Guardar')
 await p.locator('aside h2').filter({hasText:'Paso austral'}).waitFor()
 const result=await exported()
 const mask=PNG.sync.read(Buffer.from(result.mask.split(',')[1],'base64'))
 for(const col of [0,1023]){
  const i=(256*1024+col)*4
  assert.equal(mask.data.readUInt16BE(i)-32768,2)
  assert.equal(mask.data[i+2],result.regions[0].code)
 }
 console.log('v1, original geography, settlements, and continuous brush at ±180° OK')
}finally{await browser.close()}
