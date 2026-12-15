import { mulberry32 } from './vendor/loremapper/core/math'
import { BIOME_CHANNELS } from './vendor/loremapper/core/planet'
import { makeName } from './vendor/loremapper/editor/generation/placeNames'
import { planWorldTowns } from './vendor/loremapper/model/worldTowns'
import { analyzeGeography } from './vendor/loremapper/terrain/geography'
import { generate, previewImage, type GenResult } from './vendor/loremapper/terrain/generators/procedural/release/generator'

export type GenerationRequest = {
  seed: number
  template: 'continents' | 'pangaea' | 'archipelago'
  landFraction: number
}

export type GeneratedWorld = {
  territories: boolean
  texture: string
  mask: string
  continents: { id: number; areaKm2: number; lat: number; lng: number; extreme: number; name: string }[]
  cities: { name: string; lat: number; lng: number; region: number; capital: boolean }[]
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

function maskPixels(labels: Int32Array, grid: ReturnType<typeof planWorldTowns>['grid']) {
  const pixels = new Uint8ClampedArray(labels.length * 4)
  for (let i = 0; i < labels.length; i++) {
    const encoded = labels[i] + 32768
    pixels[i * 4] = encoded >> 8
    pixels[i * 4 + 1] = encoded & 255
    // RG retains the physical region. B is the optional coarse realm + 1, zero if unknown.
    if (labels[i] >= 0) {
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

function placeCities(terrain: GenResult, labels: Int32Array, seed: number) {
  const { towns, grid, realms } = planWorldTowns({
    ...terrain.region,
    wrapX: true,
    cellKm,
    heightAt: (x, y) => terrain.height[cellAt(x, y)] - seaLevel,
    biomeAt: (x, y) => dominantBiome(terrain, x, y),
    rivers: terrain.rivers,
    count: 26,
    seed: String(seed),
  })
  const random = mulberry32(seed ^ 0x9e3779b9)
  const names = new Set<string>()
  const cities: GeneratedWorld['cities'] = []
  for (const town of towns) {
    const region = labels[cellAt(town.x, town.y)]
    if (region < 0 || town.kind !== 'town' || town.rank === 3) continue
    let name = makeName('town', random)
    while (names.has(name)) name = makeName('town', random)
    names.add(name)
    cities.push({ name, ...coordinates(town.x, town.y), region, capital: town.rank === 0 })
  }
  return { cities, grid, territories: realms.length > 1 }
}

self.onmessage = async ({ data }: MessageEvent<GenerationRequest>) => {
  try {
    report({ progress: 0, message: 'Preparando la generación' })
    if (!data || !Number.isFinite(data.seed)
      || !['continents', 'pangaea', 'archipelago'].includes(data.template)
      || !Number.isFinite(data.landFraction) || data.landFraction <= 0 || data.landFraction >= 1) {
      throw new Error('La semilla, la plantilla o la proporción de tierra no son válidas.')
    }
    const { seed, template, landFraction } = data
    const terrain = generate({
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
      mountains: 0.8,
      roughness: 0.45,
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
    const { labels, land } = analyzeGeography(terrain.height, width, height, { kind: 'planet', radiusKm }, seaLevel)
    const random = mulberry32(seed ^ 0x7f4a7c15)
    const continents = land.filter(region => region.kind === 'continent').map(region => ({
      id: region.id,
      areaKm2: region.areaKm2,
      ...coordinates(region.anchorX, region.anchorY),
      extreme: region.extreme,
      name: makeName('realm', random),
    }))
    report({ progress: 90, message: 'Ubicando ciudades' })
    const { cities, grid, territories } = placeCities(terrain, labels, seed)
    report({ progress: 95, message: 'Exportando mapas' })
    const [texture, mask] = await Promise.all([
      pngDataUrl(previewImage(terrain, width)),
      pngDataUrl(maskPixels(labels, grid)),
    ])
    report({ progress: 100, message: 'Mundo generado' })
    report({ result: { texture, mask, continents, cities, territories } })
  } catch (error) {
    report({ error: error instanceof Error ? error.message : String(error) })
  }
}
