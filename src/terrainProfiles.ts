import { Simplex3 } from './vendor/loremapper/core/noise3'
import { mulberry32 } from './vendor/loremapper/core/math'
import type { PlanetProfile } from './profiles'

export type TerrainFeatureKind = 'range' | 'river' | 'peak' | 'crater' | 'glacier' | 'basin'
export type TerrainPoint = { x: number; y: number; kind: TerrainFeatureKind }
export type ProfileTerrain = {
  height: Float32Array
  pixels: Uint8ClampedArray
  features: TerrainPoint[]
  rivers: { points: [number, number][]; widthKm: number; widthCells: number }[]
}

const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
type RGB = [number, number, number]
function rgb(s: string, fallback: RGB): RGB {
  const match = /^#?([\da-f]{6})$/i.exec(s ?? '')
  if (!match) return fallback
  const n = parseInt(match[1], 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}
function blend(a: RGB, b: RGB, t: number): RGB {
  t = clamp(t)
  return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
}
const wrap = (x: number, w: number) => ((x % w) + w) % w

// Linear interpolation inside tetrahedra gives planar crystal faces in 3D.
function lattice(x: number, y: number, z: number, seed: number) {
  const n = Math.imul(x, 0x1f123bb5) ^ Math.imul(y, 0x5f356495) ^ Math.imul(z, 0x6c8e9cf5) ^ seed
  const h = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  return ((h ^ (h >>> 16)) >>> 0) / 2147483647.5 - 1
}
function facet(x: number, y: number, z: number, seed: number) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z)
  const f = [x - i, y - j, z - k]
  const order = [0, 1, 2].sort((a, b) => f[b] - f[a])
  const p = [i, j, k]
  const v0 = lattice(...p as [number, number, number], seed)
  p[order[0]]++
  const v1 = lattice(...p as [number, number, number], seed)
  p[order[1]]++
  const v2 = lattice(...p as [number, number, number], seed)
  const v3 = lattice(i + 1, j + 1, k + 1, seed)
  return v0 * (1 - f[order[0]]) + v1 * (f[order[0]] - f[order[1]])
    + v2 * (f[order[1]] - f[order[2]]) + v3 * f[order[2]]
}

type Crater = { x: number; y: number; z: number; radius: number; limit: number }
type Storm = { lon: number; lat: number; sx: number; sy: number; spin: number }

export function generateProfileTerrain(profile: PlanetProfile, seed: number, fraction: number, w: number, h: number, template: string = 'continents'): ProfileTerrain {
  const random = mulberry32(seed ^ 0x214a7b35)
  const simplex = new Simplex3(seed)
  const noise = (x: number, y: number, z: number) => simplex.noise(x, y, z)
  const type = profile.type
  const giant = type === 'gas' || type === 'ice'
  const liquid = !giant && !!profile.liquid && profile.liquid.toLowerCase() !== 'none'
  const relief = clamp(profile.relief / 100), activity = clamp(profile.activity / 100)
  const cloud = clamp(profile.clouds / 100)
  const base = rgb(profile.color, [144, 120, 98]), ocean = rgb(profile.liquidColor, [40, 91, 119])
  const heights = new Float32Array(w * h), detail = new Float32Array(w * h)
  const pixels = new Uint8ClampedArray(w * h * 4)
  const xs = new Float64Array(w), ys = new Float64Array(w), cs = new Float64Array(h), sn = new Float64Array(h)
  for (let x = 0; x < w; x++) {
    const lon = ((x + .5) / w * 2 - 1) * Math.PI
    xs[x] = Math.cos(lon); ys[x] = Math.sin(lon)
  }
  for (let y = 0; y < h; y++) {
    const lat = (.5 - (y + .5) / h) * Math.PI
    cs[y] = Math.cos(lat); sn[y] = Math.sin(lat)
  }
  const craters: Crater[] = []
  if (!giant && (type === 'rocky' || type === 'metallic' || type === 'custom' || type === 'volcanic' || type === 'desert')) {
    const count = type === 'rocky' ? 92 : type === 'metallic' ? 55 : type === 'volcanic' ? 24 : 32
    for (let i = 0; i < count; i++) {
      const z = random() * 2 - 1, a = random() * Math.PI * 2, r = Math.sqrt(1 - z * z)
      const radius = .009 + random() ** 2 * (type === 'rocky' ? .14 : .075)
      craters.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, z, radius, limit: Math.cos(radius * 1.4) })
    }
  }
  const storms: Storm[] = []
  if (giant) for (let i = 0; i < 20; i++) storms.push({
    lon: (random() * 2 - 1) * Math.PI, lat: (random() * 1.65 - .825) * Math.PI / 2,
    sx: .035 + random() ** 2 * .29, sy: .012 + random() * .065, spin: random() < .5 ? -1 : 1,
  })
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x, a = cs[y] * xs[x], b = cs[y] * ys[x], c = sn[y]
    const n0 = noise(a * 1.75 + 4, b * 1.75, c * 1.75)
    const n1 = noise(a * 4.3, b * 4.3 + 9, c * 4.3)
    const n2 = noise(a * 11, b * 11, c * 11 + 5)
    if (giant) {
      const lat = (.5 - (y + .5) / h) * Math.PI, lon = ((x + .5) / w * 2 - 1) * Math.PI
      let warp = n0 * .065 + n1 * .035 + n2 * .012
      let vortex = 0
      for (const s of storms) {
        const dy = (lat - s.lat) / s.sy
        if (Math.abs(dy) > 2) continue
        const dl = lon - s.lon
        const dx = (dl > Math.PI ? dl - 2 * Math.PI : dl < -Math.PI ? dl + 2 * Math.PI : dl) * cs[y] / s.sx
        const d = dx * dx + dy * dy
        if (d < 4) {
          const influence = Math.exp(-d * .9)
          warp += influence * Math.sin(Math.atan2(dy, dx) + d * 3) * s.spin * .19
          vortex += influence * .28
        }
      }
      const q = lat + warp * (.4 + activity)
      const band = Math.sin(q * (type === 'ice' ? 25 : 34)) * .30
        + Math.sin(q * 83 + n1 * 2) * .13 + Math.sin(q * 167) * .06
      detail[k] = band + n2 * (.035 + cloud * .09) + vortex
      heights[k] = -1
      continue
    }
    const ridge = 1 - Math.abs(n2)
    let v = n0 * .75 + n1 * .32 + n2 * (.08 + relief * .16)
    let texture = n1 * .35 + n2 * .22
    switch (type) {
      case 'desert': {
        const dune = Math.sin((c * 42 + a * 15 + n0 * 5 + n1 * 1.3) * Math.PI)
        v = n0 * .72 + n1 * .24 + dune * .035 * relief
        texture = n0 * .25 + dune * .24 + n2 * .08
        break
      }
      case 'volcanic': {
        const fracture = Math.pow(1 - Math.abs(n1), 12)
        v += (ridge - .6) * relief * .75 + fracture * activity * .38
        texture = fracture * activity * 1.8 + n2 * .15 - .2
        break
      }
      case 'frozen': {
        const glacier = Math.abs(noise(a * 5, b * 5, c * 18))
        v += (Math.abs(c) ** 3 - .4) * .45 + glacier * relief * .16
        texture = Math.pow(1 - glacier, 5) * -.7 + Math.abs(c) * .35
        break
      }
      case 'crystal': {
        const planes = facet(a * 19, b * 19, c * 19, seed)
        v += planes * (.15 + relief * .38)
        texture = planes * .8 + n1 * .25
        break
      }
      case 'metallic': {
        const veins = Math.sin(a * 56 + b * 38 + c * 61 + n0 * 8 + n1 * 3)
        v += (ridge - .6) * relief * .35
        texture = veins * .22 + n2 * .18 + n0 * .28
        break
      }
      case 'reactive': {
        const cells = Math.pow(1 - Math.abs(n1), 6)
        v += cells * relief * .38
        texture = cells * (.4 + activity) + n2 * .2 - .25
        break
      }
      case 'exotic': {
        const folded = Math.sin(a * 32 + b * 27 + c * 39 + n1 * 6)
        v += folded * relief * .16
        texture = folded * .55 + n2 * .2
        break
      }
      default: v += (ridge - .6) * relief * .45
    }
    if (craters.length) for (const crater of craters) {
      const dot = a * crater.x + b * crater.y + c * crater.z
      if (dot < crater.limit) continue
      const d = Math.sqrt(Math.max(0, 2 - 2 * dot)) / crater.radius
      const bowl = d < .86 ? -(1 - (d / .86) ** 2) * .28 : 0
      const rim = Math.exp(-(((d - .95) / .16) ** 2)) * .25
      v += (bowl + rim) * (.5 + relief)
      texture += rim * .6 + bowl * .22
    }
    if(liquid&&template==='archipelago')v=v*.62+n2*.4
    if(liquid&&template==='pangaea')v=v*.38+a*.76+b*.24
    heights[k] = v
    detail[k] = texture
  }

  if (!giant) {
    // Match the requested land share by spherical area, retaining submerged basins.
    const samples: { v: number; weight: number }[] = []
    for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4)
      samples.push({ v: heights[y * w + x], weight: cs[y] })
    samples.sort((a, b) => b.v - a.v)
    const target = liquid ? clamp(type === 'ocean' ? Math.min(.12, fraction) : fraction) : 1
    const total = samples.reduce((s, p) => s + p.weight, 0)
    let acc = 0, threshold = samples[samples.length - 1].v - .1
    if (target <= 0) threshold = 2
    else if (target < 1) for (const sample of samples) {
      acc += sample.weight
      if (acc >= total * target) { threshold = sample.v; break }
    }
    for (let k = 0; k < heights.length; k++) {
      const v = heights[k] - threshold
      heights[k] = liquid ? v * (1200 + relief * 10500) : Math.max(50, (v + .08) * (1200 + relief * 10500))
    }
  }

  const dark = blend(base, [12, 16, 25], .66), light = blend(base, [245, 235, 215], .62)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x, o = k * 4, d = detail[k], e = heights[k]
    let col: RGB
    if (giant) {
      col = d < 0 ? blend(base, dark, -d * 1.3) : blend(base, light, d * 1.25)
    } else if (liquid && e <= 0) {
      col = blend(ocean, [7, 15, 30], clamp(-e / 9000) * (type==='exotic'?.32:.7))
      col = blend(col, [170, 205, 210], clamp(1 + e / 450) * (type==='volcanic'?.02:.22))
    } else {
      const shade = (heights[y * w + wrap(x - 1, w)] - heights[y * w + wrap(x + 1, w)]) / (300 + relief * 1300)
      const value = d * .75 + clamp(shade, -.5, .5) * relief + clamp(e / 10000, 0, .5) * .25
      col = value < 0 ? blend(base, dark, -value) : blend(base, light, value)
      if (type === 'volcanic') {
        col = blend(col, [42, 30, 29], .56 * (1 - clamp(d)))
        col = blend(col, [255, 96, 22], clamp((d - .20) * 1.6) * activity)
      }
      if (type === 'reactive') col = blend(col, [110, 242, 120], clamp((d - .12) * .8) * activity)
      if (type === 'frozen') col = blend(col, [216, 238, 246], clamp(Math.abs(sn[y]) ** 3 * .65 + d * .15))
      if (type === 'crystal') col = blend(col, [185, 210, 255], clamp(d * .4) * relief)
    }
    if (!giant && cloud > 0) {
      const a = cs[y] * xs[x], b = cs[y] * ys[x], c = sn[y]
      const vapour = noise(a * 7 + 12, b * 7, c * 10) * .7 + noise(a * 19, b * 19, c * 23) * .3
      col = blend(col, [226, 232, 231], clamp((vapour - .6 + cloud * .9) * 1.5) * cloud * .5)
    }
    pixels[o] = col[0]; pixels[o + 1] = col[1]; pixels[o + 2] = col[2]; pixels[o + 3] = 255
  }
  const features: TerrainPoint[] = []
  const rivers: ProfileTerrain['rivers'] = []
  if (liquid && !giant) {
    const used = new Uint8Array(w * h)
    const maxRivers = type === 'ocean' ? 4 : Math.round(3 + relief * 9)
    for (let attempt = 0; attempt < 220 && rivers.length < maxRivers; attempt++) {
      let x = Math.floor(random() * w), y = Math.floor((.06 + random() * .88) * h)
      if (heights[y * w + x] < 450 || used[y * w + x]) continue
      const path: [number, number][] = [[x, y]]
      for (let step = 0; step < 240 && heights[y * w + x] > 0; step++) {
        let nx = x, ny = y, best = 0
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const yy = y + dy, xx = wrap(x + dx, w)
          if (yy < 0 || yy >= h || (!dx && !dy)) continue
          const slope = (heights[y * w + x] - heights[yy * w + xx]) / Math.hypot(dx * cs[y], dy)
          if (slope > best) { best = slope; nx = xx; ny = yy }
        }
        if (!best || used[ny * w + nx]) break
        x = nx; y = ny; path.push([x, y])
      }
      if (path.length < 9 || heights[y * w + x] > 0) continue
      for (const [xx, yy] of path) used[yy * w + xx] = 1
      rivers.push({ points: path, widthKm: 5, widthCells: 1 })
      const mid = path[Math.floor(path.length / 2)]
      features.push({ x: mid[0], y: mid[1], kind: 'river' })
    }
    const riverColor = blend(ocean, [195, 220, 222], .2)
    for (const river of rivers) for (const [x, y] of river.points) {
      const o = (y * w + x) * 4
      pixels[o] = riverColor[0]; pixels[o + 1] = riverColor[1]; pixels[o + 2] = riverColor[2]
    }
  }
  if (!giant) for (const crater of craters) {
    const x = wrap((Math.atan2(crater.y, crater.x) / Math.PI + 1) * w / 2, w)
    const y = (.5 - Math.asin(crater.z) / Math.PI) * h
    if (heights[Math.min(h - 1, Math.floor(y)) * w + Math.floor(x)] > 0) features.push({ x, y, kind: 'crater' })
    if (features.filter(f => f.kind === 'crater').length >= 8) break
  }
  return { height: heights, pixels, features, rivers }
}
