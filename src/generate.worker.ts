import { mulberry32 } from './vendor/loremapper/core/math'
import { BIOME_CHANNELS } from './vendor/loremapper/core/planet'
import { makeName } from './vendor/loremapper/editor/generation/placeNames'
import { planWorldTowns } from './vendor/loremapper/model/worldTowns'
import { analyzeGeography } from './vendor/loremapper/terrain/geography'
import { generate, previewImage, type GenResult } from './vendor/loremapper/terrain/generators/procedural/release/generator'
import type { PlanetProfile } from './profiles'
import { generateProfileTerrain, type TerrainPoint, type TerrainFeatureKind } from './terrainProfiles'

export type GenerationRequest = {
  seed: number
  template: 'continents' | 'pangaea' | 'archipelago'
  landFraction: number
  profile?: PlanetProfile
}

export type GeneratedWorld = {
  territories: boolean
  texture: string
  mask: string
  continents: { id: number; areaKm2: number; lat: number; lng: number; extreme: number; name: string }[]
  areas?: {name:string;kind:'country'|'natural'|'admin';code:number;continent:number}[]
  cities: { code?:number; tier?:'town'|'city'|'village'; name: string; lat: number; lng: number; region: number; capital: boolean }[]
  features?: { name: string; lat: number; lng: number; kind: string; region: number; code?:number }[]
}

export type GenerationMessage = { progress: number; message: string } | { error: string } | { result: GeneratedWorld }

const width = 1024
const height = 512
const radiusKm = 6371
const seaLevel = 0
const cellKm = 2 * Math.PI * radiusKm / width

const stages: Readonly<Record<string, readonly [start: number, end: number, message: string]>> = {
  'Moving tectonic plates': [5, 32, 'Moviendo placas tectónicas'],
  'Shaping coasts': [32, 38, 'Dibujando costas'],
  'Raising mountains': [38, 45, 'Levantando montañas'],
  'Simulating climate': [45, 52, 'Simulando el clima'],
  'Carving valleys': [52, 62, 'Tallando valles'],
  'Tracing rivers': [62, 68, 'Trazando ríos'],
  'Adding detail': [68, 75, 'Añadiendo detalles al relieve'],
  'Painting biomes': [75, 79, 'Pintando biomas'],
  'Tracing mountain ranges': [79, 82, 'Trazando cordilleras'],
}

function report(message: GenerationMessage) {
  self.postMessage(message)
}

function coordinates(x: number, y: number) {
  return {
    lat: 90 - y * 180 / height,
    lng: ((x % width + width) % width) * 360 / width - 180,
  }
}

async function pngDataUrl(pixels: Uint8ClampedArray) {
  const canvas = new OffscreenCanvas(width, height)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No se pudo crear el lienzo del mapa.')
  const image = context.createImageData(width, height)
  image.data.set(pixels)
  context.putImageData(image, 0, 0)
  const blob = await canvas.convertToBlob({ type: 'image/png' })
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

function maskPixels(labels: Int32Array, grid: ReturnType<typeof planWorldTowns>['grid'] | null) {
  const pixels = new Uint8ClampedArray(labels.length * 4)
  for (let i = 0; i < labels.length; i++) {
    const encoded = labels[i] + 32768
    pixels[i * 4] = encoded >> 8
    pixels[i * 4 + 1] = encoded & 255
    // RG retains the physical region. B is the optional coarse realm + 1, zero if unknown.
    if (labels[i] >= 0 && grid) {
      const x = Math.min(grid.gw - 1, Math.floor((i % width + .5) / grid.step))
      const y = Math.min(grid.gh - 1, Math.floor((Math.floor(i / width) + .5) / grid.step))
      pixels[i * 4 + 2] = grid.owner[y * grid.gw + x] + 1
    }
    pixels[i * 4 + 3] = 255
  }
  return pixels
}

function cellAt(x: number, y: number) {
  const column = (Math.floor(x) % width + width) % width
  const row = Math.max(0, Math.min(height - 1, Math.floor(y)))
  return row * width + column
}

function dominantBiome(terrain: GenResult, x: number, y: number) {
  const { biome, biomeRegion } = terrain
  if (!biome) return -1
  const cell = cellAt(x, y)
  const column = (cell % width) >> 1
  const row = Math.floor(cell / width) >> 1
  const offset = (row * biomeRegion.w + column) * BIOME_CHANNELS
  let best = -1
  let weight = 40
  for (let channel = 0; channel < BIOME_CHANNELS; channel++) {
    if (biome[offset + channel] > weight) {
      best = channel
      weight = biome[offset + channel]
    }
  }
  return best
}

function placeCities(terrain: GenResult, labels: Int32Array, seed: number, count = 26) {
  const { towns, grid, realms } = planWorldTowns({
    ...terrain.region,
    wrapX: true,
    cellKm,
    heightAt: (x, y) => terrain.height[cellAt(x, y)] - seaLevel,
    biomeAt: (x, y) => Math.max(0, dominantBiome(terrain, x, y)),
    rivers: terrain.rivers,
    count,
    seed: String(seed),
  })
  const random = mulberry32(seed ^ 0x9e3779b9)
  const names = new Set<string>()
  const cities: GeneratedWorld['cities'] = []
  for (const town of towns) {
    const region = labels[cellAt(town.x, town.y)]
    if (region < 0 || town.kind !== 'town') continue
    let name = makeName('town', random)
    while (names.has(name)) name = makeName('town', random)
    names.add(name)
    cities.push({ name, tier:town.rank===3?'village':town.rank===2?'town':'city', ...coordinates(town.x, town.y), region, capital: town.rank === 0 })
  }
  return { cities, grid, territories: realms.length > 1 }
}

function geographyFor(heightMap: Float32Array, seed: number) {
  const geography = analyzeGeography(heightMap, width, height, { kind: 'planet', radiusKm }, seaLevel)
  const random = mulberry32(seed ^ 0x7f4a7c15)
  const selected = geography.land.filter(r => r.kind === 'continent').slice(0, 32)
  if (!selected.length && geography.land.length) selected.push(geography.land[0])
  const mapping = new Int32Array(geography.land.length).fill(-1)
  const vectors = selected.map(r => {
    const lat = (90 - r.anchorY * 180 / height) * Math.PI / 180
    const lng = (r.anchorX * 360 / width - 180) * Math.PI / 180
    return [Math.cos(lat) * Math.cos(lng), Math.cos(lat) * Math.sin(lng), Math.sin(lat)]
  })
  selected.forEach((r, i) => { mapping[r.id] = i })
  for (const r of geography.land) {
    if (mapping[r.id] >= 0 || !vectors.length) continue
    const lat = (90 - r.anchorY * 180 / height) * Math.PI / 180
    const lng = (r.anchorX * 360 / width - 180) * Math.PI / 180
    const v = [Math.cos(lat) * Math.cos(lng), Math.cos(lat) * Math.sin(lng), Math.sin(lat)]
    let best = -Infinity, id = 0
    vectors.forEach((q, i) => {
      const dot = v[0] * q[0] + v[1] * q[1] + v[2] * q[2]
      if (dot > best) { best = dot; id = i }
    })
    mapping[r.id] = id
  }
  const continents: GeneratedWorld['continents'] = selected.map((r, id) => ({
    id, areaKm2: 0, ...coordinates(r.anchorX, r.anchorY), extreme: r.extreme, name: makeName('realm', random),
  }))
  for (const r of geography.land) if (mapping[r.id] >= 0) {
    const c = continents[mapping[r.id]]
    c.areaKm2 += r.areaKm2
    c.extreme = Math.max(c.extreme, r.extreme)
  }
  const labels = geography.labels
  for (let i = 0; i < labels.length; i++) labels[i] = labels[i] >= 0 ? mapping[labels[i]] : -1
  const coast=coastalFeatures(geography,seed)
  return { labels, continents, coast }
}

function coastalFeatures(geo:ReturnType<typeof analyzeGeography>,seed:number){
 const random=mulberry32(seed^0x123471)
 const islands=geo.land.filter(r=>r.kind!=='continent'&&r.id!==0).slice(0,16)
 const result:NonNullable<GeneratedWorld['features']>=[]
 for(const r of [...geo.water.slice(0,10),...islands]){
  if(r.areaKm2<geo.mapKm2*.000014)continue
  const kind=r.kind==='islet'?'island':r.kind
  const prefix=kind==='ocean'?'Océano':kind==='sea'?'Mar':kind==='lake'?'Lago':'Isla'
  const region=geo.labels[cellAt(r.anchorX,r.anchorY)]
  result.push({name:prefix+' '+makeName('realm',random),kind,region,...coordinates(r.anchorX,r.anchorY)})
 }
 const group=islands.filter(a=>islands.filter(b=>Math.hypot(Math.min(Math.abs(a.anchorX-b.anchorX),width-Math.abs(a.anchorX-b.anchorX)),a.anchorY-b.anchorY)<50).length>=3)
 if(group.length){
  const r=group[0]
  result.push({kind:'archipelago',name:'Archipiélago '+makeName('realm',random),region:geo.labels[cellAt(r.anchorX,r.anchorY)],...coordinates(r.anchorX,r.anchorY)})
 }
 return result
}

// Keep the blue channel unique across continents for the existing territory brush.
function divisions(pixels:Uint8ClampedArray,labels:Int32Array,terrain:GenResult,seed:number,division:PlanetProfile['division']){
 const areas:NonNullable<GeneratedWorld['areas']>=[]
 const random=mulberry32(seed^0x5071)
 const ids=new Map<number,number>()
 for(let i=0;i<labels.length;i++){
  if(labels[i]<0)continue
  const k=i*4+2
  const owner=division==='natural'?0:pixels[k]
  const elevation=terrain.height[i]
  const category=owner|| (elevation>2200?258:elevation>650?257:256)
  const key=labels[i]*512+category
  let code=ids.get(key)
  if(code===undefined){
   if(areas.length===255){pixels[k]=0;continue}
   code=areas.length+1
   ids.set(key,code)
   const kind=owner&&division?division:'natural'
   const prefix=kind!=='natural'?'':category===258?'Altos de ':category===257?'Serranías de ':'Tierras de '
   areas.push({name:prefix+makeName('realm',random),continent:labels[i],kind,code})
  }
  pixels[k]=code
 }
 return areas
}

function geographicFeatures(terrain: GenResult, labels: Int32Array, seed: number, points: TerrainPoint[], profile?: PlanetProfile) {
  const random = mulberry32(seed ^ 0x6a09e667)
  const candidates = [...points]
  const pickLand = (path: [number, number][], kind: TerrainFeatureKind) => {
    const land = path.filter(([x, y]) => labels[cellAt(x, y)] >= 0)
    if (land.length) {
      const [x, y] = land[Math.floor(land.length / 2)]
      candidates.push({ x, y, kind })
    }
  }
  for (const range of (terrain.ranges ?? []).slice(0, 10)) pickLand(range.points, 'range')
  if (!points.some(p => p.kind === 'river')) for (const river of terrain.rivers.slice(0, 10)) pickLand(river.points, 'river')
  // Find local high points on the generated surface, with a minimum spacing.
  const peaks: { x: number; y: number; elevation: number }[] = []
  for (let y = 8; y < height - 8; y += 32) for (let x = 8; x < width; x += 32) {
    let best = -Infinity, bx = x, by = y
    for (let dy = -8; dy <= 8; dy += 2) for (let dx = -8; dx <= 8; dx += 2) {
      const k = cellAt(x + dx, y + dy)
      if (labels[k] >= 0 && terrain.height[k] > best) { best = terrain.height[k]; bx = x + dx; by = y + dy }
    }
    if (Number.isFinite(best)) peaks.push({ x: bx, y: by, elevation: best })
  }
  peaks.sort((a, b) => b.elevation - a.elevation)
  const chosen: typeof peaks = []
  for (const p of peaks) {
    if (chosen.some(q => Math.hypot(Math.min(Math.abs(p.x - q.x), width - Math.abs(p.x - q.x)), p.y - q.y) < 55)) continue
    chosen.push(p)
    candidates.push({ x: p.x, y: p.y, kind: profile?.type === 'frozen' && Math.abs(p.y - height / 2) > height * .3 ? 'glacier' : 'peak' })
    if (chosen.length === 6) break
  }
  if (!terrain.ranges?.length && (profile?.relief ?? 0) > 45) {
    for (const p of chosen.slice(0, 3)) {
      let bx = p.x, by = p.y, best = -Infinity
      for (let dy = -16; dy <= 16; dy += 2) for (let dx = -16; dx <= 16; dx += 2) {
        if (Math.hypot(dx, dy) < 12 || Math.hypot(dx, dy) > 18) continue
        const k = cellAt(p.x + dx, p.y + dy)
        if (labels[k] >= 0 && terrain.height[k] > best) { best = terrain.height[k]; bx = p.x + dx; by = p.y + dy }
      }
      if (Number.isFinite(best)) candidates.push({ x: bx, y: by, kind: 'range' })
    }
  }
  if (profile?.type === 'frozen') {
    for (const sign of [-1, 1]) {
      let best = -Infinity, bx = 0, by = 0
      for (let y = 12; y < height - 12; y += 4) {
        if ((y - height / 2) * sign < height * .32) continue
        for (let x = 0; x < width; x += 8) {
          const k = cellAt(x, y)
          if (labels[k] < 0) continue
          const slope = Math.abs(terrain.height[k] - terrain.height[cellAt(x + 3, y + 3)])
          const score = terrain.height[k] - slope * 3
          if (score > best) { best = score; bx = x; by = y }
        }
      }
      if (Number.isFinite(best)) candidates.push({ x: bx, y: by, kind: 'glacier' })
    }
  }
  const prefixes: Record<TerrainFeatureKind, string> = { range: 'Cordillera de', river: 'Río', peak: 'Pico', crater: 'Cráter de', glacier: 'Glaciar de', basin: 'Cuenca de' }
  return candidates.filter(p => labels[cellAt(p.x, p.y)] >= 0).slice(0, 32).map(p => ({
    name: prefixes[p.kind] + ' ' + makeName('realm', random), ...coordinates(p.x, p.y),
    kind: p.kind, region: labels[cellAt(p.x, p.y)],
  }))
}

function tintTerrestrial(pixels: Uint8ClampedArray, profile: PlanetProfile) {
  if (profile.color.toLowerCase() === '#539b94' && profile.liquidColor.toLowerCase() === '#216b99') return
  const color = parseInt(profile.color.slice(1), 16), liquid = parseInt(profile.liquidColor.slice(1), 16)
  if (!Number.isFinite(color) || !Number.isFinite(liquid)) return
  for (let i = 0; i < pixels.length; i += 4) {
    const water = pixels[i + 2] > pixels[i + 1] && pixels[i + 1] > pixels[i]
    const tone = water ? liquid : color, amount = water ? .32 : .12
    pixels[i] = pixels[i] * (1 - amount) + (tone >> 16) * amount
    pixels[i + 1] = pixels[i + 1] * (1 - amount) + ((tone >> 8) & 255) * amount
    pixels[i + 2] = pixels[i + 2] * (1 - amount) + (tone & 255) * amount
  }
}

self.onmessage = async ({ data }: MessageEvent<GenerationRequest>) => {
  try {
    report({ progress: 0, message: 'Preparando la generación' })
    if (!data || !Number.isFinite(data.seed)
      || !['continents', 'pangaea', 'archipelago'].includes(data.template)
      || !Number.isFinite(data.landFraction) || data.landFraction < 0 || data.landFraction > 1
      || (!data.profile && (data.landFraction <= 0 || data.landFraction >= 1))) {
      throw new Error('La semilla, la plantilla o la proporción de tierra no son válidas.')
    }
    const { seed, template, landFraction, profile } = data
    const procedural = profile && (profile.type !== 'terrestrial' || !profile.liquid || profile.liquid.toLowerCase() === 'none' || landFraction <= 0 || landFraction >= 1)
    let points: TerrainPoint[] = []
    let customPixels: Uint8ClampedArray | undefined
    let terrain: GenResult
    if (procedural) {
      report({ progress: 12, message: 'Generando superficie' })
      const surface = generateProfileTerrain(profile, seed, landFraction, width, height,template)
      points = surface.features
      customPixels = surface.pixels
      terrain = { height: surface.height, biome: null, biomeRegion: { x0: 0, y0: 0, w: width / 2, h: height / 2 },
        region: { x0: 0, y0: 0, w: width, h: height }, rivers: surface.rivers }
    } else terrain = generate({
      W: width,
      H: height,
      radiusKm,
      seaLevel,
      maxElevation: 10000,
      minElevation: -11000,
      oceanFloor: -3800,
      type: template,
      seed,
      landFraction,
      realism: 'easy',
      template: 'none',
      mountains: profile ? Math.max(.02, profile.relief / 100) : 0.8,
      roughness: profile ? Math.max(.02, profile.activity / 100 * .65) : 0.45,
      biomes: true,
      rivers: 32,
      region: null,
    }, (stage, fraction) => {
      const phase = stages[stage]
      if (!phase) return
      const [start, end, message] = phase
      report({ progress: Math.round(start + (end - start) * fraction), message })
    })
    report({ progress: 83, message: 'Midiendo continentes e islas' })
    const mapEnabled = !profile || (profile.cartography && profile.type !== 'gas' && profile.type !== 'ice')
    const { labels, continents, coast } = mapEnabled ? geographyFor(terrain.height, seed) :
      { labels: new Int32Array(width * height).fill(-1), continents: [], coast: [] }
    const features:NonNullable<GeneratedWorld['features']> = mapEnabled ? [...coast.slice(0,Math.ceil((profile?.density??55)*.25)), ...geographicFeatures(terrain, labels, seed, points, profile).slice(0,Math.ceil((profile?.density??55)*.45))] : []
    report({ progress: 90, message: 'Ubicando ciudades' })
    const settlementCount = profile ? Math.round(26 * profile.density / 55) : 26
    const settlement = mapEnabled && (!profile || profile.civilization === 'present') && settlementCount > 0 && continents.length
      ? placeCities(terrain, labels, seed, settlementCount) : { cities: [], grid: null, territories: false }
    const { cities, grid, territories } = settlement
    report({ progress: 95, message: 'Exportando mapas' })
    const pixels = customPixels ?? previewImage(terrain, width)
    if (!customPixels && profile) tintTerrestrial(pixels, profile)
    const cells=maskPixels(labels, grid)
    const areas=mapEnabled&&profile?.density!==0?divisions(cells,labels,terrain,seed,grid?(profile?.division??'country'):'natural'):[]
    for(const p of [...cities,...features]){
     const i=cellAt((p.lng+180)*width/360,(90-p.lat)*height/180)
     p.region=labels[i];p.code=cells[i*4+2]
    }
    const [texture, mask] = await Promise.all([
      pngDataUrl(pixels),
      pngDataUrl(cells),
    ])
    report({ progress: 100, message: 'Mundo generado' })
    report({ result: { texture, mask, continents, cities, territories:territories||!!areas.length, features, areas } })
  } catch (error) {
    report({ error: error instanceof Error ? error.message : String(error) })
  }
}
