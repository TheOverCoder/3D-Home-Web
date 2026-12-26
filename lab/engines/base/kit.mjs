import path from 'node:path'
import { createRequire } from 'node:module'
import { rolldown } from 'rolldown'

// Bundling an engine for a page or for Node, without Vite: the solid engine's WebAssembly is asked for by a URL only Vite
// knows, so it is left out (the kit then builds without cuts: no engine may lean on them).
const three = path.resolve(path.dirname(createRequire(import.meta.url).resolve('three')), '..')
export async function bundle(input, file, platform = 'browser', minify = false) {
  const r = await rolldown({
    input,
    platform,
    logLevel: 'silent',
    resolve: { alias: { 'three/addons': path.join(three, 'examples/jsm') } },
    plugins: [
      {
        name: 'no-solids',
        resolveId: (id) => (id.startsWith('manifold-3d') ? { id: '\0none' } : null),
        load: (id) => (id === '\0none' ? 'export default () => { throw new Error("no solids here") }' : null),
      },
    ],
  })
  await r.write(typeof file === 'string' ? { file, format: 'esm', codeSplitting: false, minify } : file)
  await r.close()
}
