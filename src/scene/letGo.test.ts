import { BoxGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, Texture } from 'three'
import { describe, expect, it } from 'vitest'
import { letGo } from './letGo'

// A map as it goes: its shapes and its drawn signs let go of, what is loaded or kept left as it is.

/** What was let go of, by name, as `letGo` goes. */
function watch() {
  const gone: string[] = []
  return { gone, see: <T extends { addEventListener: any }>(name: string, of: T) => (of.addEventListener('dispose', () => gone.push(name)), of) }
}
const picture = () => new CanvasTexture({} as HTMLCanvasElement)

describe('a map going', () => {
  it('lets go of every shape in it once, the whole one behind a sun’s copy too, and of the signs drawn for it', () => {
    const { gone, see } = watch()
    const shared = see('shared', new BoxGeometry())
    const sign = see('sign', picture())
    const caster = new Mesh(see('copy', new BoxGeometry()))
    caster.userData.sunWhole = see('whole', new BoxGeometry())
    const inner = new Group().add(new Mesh(shared, [new MeshBasicMaterial({ map: sign }), new MeshBasicMaterial()]), caster)
    letGo(new Group().add(inner, new Mesh(shared)))
    expect(gone.sort()).toEqual(['copy', 'shared', 'sign', 'whole'])
  })

  it('leaves a loaded texture and one made once and kept', () => {
    const { gone, see } = watch()
    const kept = see('kept', picture())
    kept.userData.kept = true
    letGo(new Group().add(new Mesh(new BoxGeometry(), new MeshBasicMaterial({ map: see('loaded', new Texture()), alphaMap: kept }))))
    expect(gone).toEqual([])
  })
})
