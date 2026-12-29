import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { MeshStandardMaterial, ShaderLib, type WebGLProgramParametersWithUniforms, type WebGLRenderer } from 'three'
import { sculptSurfaceTexture, type SculptSurfaceKind } from '../proceduralTextures'
import { MOST_SHELTERS, ownSculptMaterial, sculptMaterial, sculptSeason, sculptWet, seasonal, setSculptSeason, setSculptShelters, setSculptWet, type SculptMaterialOptions } from './material'

// The season's chunk in the materials (src/lib/sculpt/material.ts, update-v1/missions/10-seasons-weather.md F4): which
// materials take it, that it goes into three's own shaders where it means to (after the normal is known, before the
// light is worked out), and that the season is set on all of them at once by uniforms they share — spring being nothing
// at all.

/** A material's shaders as three would compile them (its onBeforeCompile run on the standard material's own). */
function compiled(m: MeshStandardMaterial) {
  const shader = {
    uniforms: { ...ShaderLib.standard.uniforms },
    vertexShader: ShaderLib.standard.vertexShader,
    fragmentShader: ShaderLib.standard.fragmentShader,
  } as unknown as WebGLProgramParametersWithUniforms
  m.onBeforeCompile(shader, {} as WebGLRenderer)
  return shader
}

const SPRING = { cover: 0, foliage: { color: '#ffffff', far: '#ffffff', amount: 0 }, grass: '#ffffff' }

describe('which materials the season reaches', () => {
  it('what is built (a surface) and leaves (foliage); not what lives and moves, nor what is swept', () => {
    const has = (o: SculptMaterialOptions) => 'SCULPT_SEASON' in (ownSculptMaterial(o).defines ?? {})
    expect(has({ surface: { kind: 'shingle', size: 0.6 } })).toBe(true)
    expect(has({ surface: { kind: 'bark', size: 0.6 } })).toBe(true)
    expect(has({ detail: { scale: 3, bump: 0.1, shade: 0.1 }, foliage: true })).toBe(true)
    // a sheep's wool, a person's cloth, a crop, a bed's soil
    expect(has({ detail: { scale: 38, bump: 0.012, shade: 0.34 } })).toBe(false)
    expect(has({ roughness: 0.6 })).toBe(false)
    // leaves turn tree by tree: by their model's place, or by the place each vertex carries
    expect(ownSculptMaterial({ foliage: true }).defines).toMatchObject({ SEASON_FOLIAGE: '', SEASON_LEAF: '' })
    expect(ownSculptMaterial({ foliage: true }).defines).not.toHaveProperty('SEASON_LEAF_AT')
    expect(ownSculptMaterial({ foliage: 'placed' }).defines).toMatchObject({ SEASON_LEAF_AT: '' })
  })

  it('a plain material given the season: its defines kept, the leaves, the lawn, or no snow as asked', () => {
    const m = seasonal(new MeshStandardMaterial(), { grass: true })
    expect(m.defines).toMatchObject({ STANDARD: '', SCULPT_SEASON: '', SEASON_GRASS: '' })
    expect(seasonal(new MeshStandardMaterial(), { foliage: true }).defines).toHaveProperty('SEASON_FOLIAGE')
    expect(seasonal(new MeshStandardMaterial(), { cover: false }).defines).toHaveProperty('SEASON_BARE')
    expect(seasonal(new MeshStandardMaterial()).defines).not.toHaveProperty('SEASON_BARE')
    // a copy (a static batch's merged mesh) has it too, with its own options
    const copy = seasonal(new MeshStandardMaterial({ roughness: 0.7 }), { foliage: true }).clone()
    expect(copy.defines).toMatchObject({ STANDARD: '', SCULPT_SEASON: '', SEASON_FOLIAGE: '' })
    expect(copy.roughness).toBe(0.7)
    expect(compiled(copy).fragmentShader).toContain('seasonAt')
  })
})

describe('the chunk in the shaders', () => {
  it('a seasonal material: its uniforms, the noise, and the colours worked out before the light', () => {
    const s = compiled(seasonal(new MeshStandardMaterial(), { foliage: true }))
    for (const u of ['seasonCover', 'seasonFoliage', 'seasonFar', 'seasonGrass', 'seasonShelter', 'seasonShelterTop', 'seasonShelters']) expect(s.uniforms, u).toHaveProperty(u)
    expect(s.fragmentShader).toContain('uniform vec4 seasonShelter[ 8 ]')
    expect(s.fragmentShader.indexOf('seasonAt = cameraPosition')).toBeGreaterThan(s.fragmentShader.indexOf('#include <normal_fragment_maps>'))
    expect(s.fragmentShader.indexOf('seasonAt = cameraPosition')).toBeLessThan(s.fragmentShader.indexOf('#include <lights_physical_fragment>'))
    expect(s.vertexShader).toContain('leafPlace')
  })

  it('a kit material with a surface and one of leaves get it; one without, its shaders as they were', () => {
    expect(compiled(ownSculptMaterial({ surface: { kind: 'stone', size: 0.54 } })).fragmentShader).toContain('seasonAt')
    const leaves = compiled(ownSculptMaterial({ detail: { scale: 3, bump: 0.12, shade: 0.1 }, foliage: 'placed' }))
    expect(leaves.vertexShader).toContain('attribute vec3 leafAt')
    expect(compiled(ownSculptMaterial({ roughness: 0.55 })).fragmentShader).not.toContain('seasonAt')
  })
})

describe('the season set on every material at once', () => {
  it('spring is nothing: no snow, the leaves as they are, the lawn white', () => {
    setSculptSeason(SPRING)
    const s = sculptSeason()
    expect(s.cover).toBe(0)
    expect(s.foliage[3]).toBe(0)
    expect(s.grass).toEqual([1, 1, 1])
  })

  it('winter: snow and the turn within 0–1, colours in the shader’s (linear) colours', () => {
    setSculptSeason({ cover: 3, foliage: { color: '#808080', far: '#808080', amount: -1 }, grass: '#f2f5fa' })
    const s = sculptSeason()
    expect(s.cover).toBe(1)
    expect(s.foliage[3]).toBe(0)
    // sRGB 0x80 is about 0.216 in linear
    expect(s.foliage[0]).toBeCloseTo(0.2159, 3)
    setSculptSeason(SPRING)
  })

  it('the roofs: as many as the shader holds, the rest left out', () => {
    const roof = (i: number) => ({ x0: i, x1: i + 1, z0: 0, z1: 1, top: 3 })
    setSculptShelters([roof(0), roof(1)])
    expect(sculptSeason().shelters).toBe(2)
    setSculptShelters(Array.from({ length: MOST_SHELTERS + 3 }, (_, i) => roof(i)))
    expect(sculptSeason().shelters).toBe(MOST_SHELTERS)
    setSculptShelters([])
    expect(sculptSeason().shelters).toBe(0)
  })
})

/** What a material asks of three, in one short word: its two shaders' text, its defines, its uniforms' names, its key. */
const wordOf = (o: SculptMaterialOptions) => {
  const m = ownSculptMaterial(o)
  const s = compiled(m)
  return createHash('sha1')
    .update([s.vertexShader, s.fragmentShader, JSON.stringify(m.defines), Object.keys(s.uniforms).join(), m.customProgramCacheKey()].join('\0'))
    .digest('hex')
    .slice(0, 12)
}
const DETAIL = { scale: 30, bump: 0.004, shade: 0.2 }
/** Every switch of the material, alone and together. */
const ALL: Record<string, SculptMaterialOptions> = {
  plain: {},
  shiny: { roughness: 0.3, metalness: 0.6, doubleSided: true },
  detail: { detail: DETAIL },
  leaf: { leaf: true, doubleSided: true },
  stone: { surface: { kind: 'stone', size: 0.54 } },
  turned: { surface: { kind: 'boards', size: 0.6, joint: [0.2, 0.2, 0.2], turn: true }, detail: DETAIL },
  tints: { tint2: true, tintBase: true },
  glow: { glow: 2 },
  crown: { foliage: true, detail: DETAIL },
  placed: { foliage: 'placed', leaf: true },
  all: { surface: { kind: 'clay', size: 1 }, detail: DETAIL, leaf: true, doubleSided: true, tint2: true, tintBase: true, glow: 1, foliage: 'placed' },
}

describe('the game’s own materials, from before things could age', () => {
  // (a word that changes here is a shader every phone compiles anew and every picture of the game drawn by it: a new three
  // changes them all at once, and then they are written again)
  it('compile to the very same text', () => {
    expect(Object.fromEntries(Object.entries(ALL).map(([k, o]) => [k, wordOf(o)]))).toEqual({
      all: 'ae44522beaad',
      crown: '4811e9d9a59d',
      detail: '095b435a8b6e',
      glow: '0682f14ec100',
      leaf: '47bda55763f7',
      placed: '1dce3bc0aea4',
      plain: '848688a16ba8',
      shiny: '848688a16ba8',
      stone: '6213367591bf',
      tints: 'cc55aa738e4a',
      turned: 'b9f3726404d4',
    })
  })

  it('and their pictures are painted as they were: tone, relief and joints (the fourth channel nothing of theirs reads)', () => {
    const word = (k: SculptSurfaceKind) => {
      const data = sculptSurfaceTexture(k).image.data as Uint8Array
      return createHash('sha1')
        .update(data.filter((_, i) => i % 4 < 3))
        .digest('hex')
        .slice(0, 12)
    }
    expect(Object.fromEntries((['stone', 'brick', 'boards', 'shingle', 'bark', 'clay'] as const).map((k) => [k, word(k)]))).toEqual({
      bark: '7404db7f4c87',
      boards: '799958706643',
      brick: '3773041d6d65',
      clay: 'cf2c7116fad3',
      shingle: '13d6ed09dd77',
      stone: '48c3e0ed9e29',
    })
  })
})

describe('years and neglect, where a material is asked to be worn', () => {
  it('its text is another and so is its key: never one program with the game’s own', () => {
    for (const [k, o] of Object.entries(ALL)) {
      const m = ownSculptMaterial({ ...o, worn: true })
      const s = compiled(m)
      expect(m.customProgramCacheKey(), k).not.toBe(ownSculptMaterial(o).customProgramCacheKey())
      expect(s.vertexShader, k).toContain('vWorn = worn;')
      expect(s.uniforms, k).toHaveProperty('wornRows')
      // the wear, then the snow over it, then the wet: after the normal is known, before the light
      const at = ['#include <normal_fragment_maps>', 'highp uvec4 wornRow =', 'if ( seasonCover > 0.0 )', 'if ( wornWet > 0.0 && vWorn.z > 0.0 )', '#include <lights_physical_fragment>'].map((w) =>
        s.fragmentShader.indexOf(w),
      )
      expect(at, k).toEqual([...at].sort((a, b) => a - b))
      expect(at[0], k).toBeGreaterThan(0)
    }
    expect(sculptMaterial({ worn: true })).not.toBe(sculptMaterial())
  })

  it('no picture and no reading more: the surface’s own, all four channels of it at once', () => {
    const count = (s: string, w: string) => s.split(w).length - 1
    for (const [k, o] of Object.entries(ALL)) {
      const [as, worn] = [compiled(ownSculptMaterial(o)).fragmentShader, compiled(ownSculptMaterial({ ...o, worn: true })).fragmentShader]
      for (const w of ['texture2D(', 'uniform sampler2D']) expect(count(worn, w), `${k} ${w}`).toBe(count(as, w))
      expect(worn, k).not.toContain(').rgb * sw')
      // one varying, and that one flat (the season's own, of leaves only, is in the text of any that has the season)
      const varyings = (s: string) => count(s.replace('varying vec2 vLeaf;', ''), 'varying ')
      expect(varyings(worn) - varyings(as), k).toBe(1)
      expect(worn, k).toContain('flat varying vec4 vWorn;')
    }
  })

  it('snow and wet reach it whatever it is made with', () => {
    expect(ownSculptMaterial({ worn: true }).defines).toHaveProperty('SCULPT_SEASON')
    const s = compiled(ownSculptMaterial({ worn: true }))
    setSculptWet(3)
    expect(s.uniforms.wornWet.value).toBe(1)
    setSculptWet(NaN)
    expect(sculptWet()).toBe(0)
  })

  it('what opens is in the fourth channel: cracks in what is mineral, splits in boards, a slate gone; none in bark', () => {
    const share = (k: SculptSurfaceKind, below: number) => {
      const a = (sculptSurfaceTexture(k).image.data as Uint8Array).filter((_, i) => i % 4 === 3)
      return a.filter((v) => v < below * 255).length / a.length
    }
    for (const k of ['stone', 'brick', 'clay', 'boards', 'shingle'] as const) {
      expect(share(k, 0.9), k).toBeGreaterThan(0.01)
      expect(share(k, 0.9), k).toBeLessThan(0.25)
      // more of it, and wider, the worse it gets
      expect(share(k, 0.7), k).toBeLessThan(share(k, 0.9))
    }
    expect(share('bark', 1)).toBe(0)
  })
})
