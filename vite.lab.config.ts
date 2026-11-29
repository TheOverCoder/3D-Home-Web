import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { dirname, resolve } from 'node:path'

// the game's service worker module, and the lab's stand-in for it (lab/noSw.ts: a lab page registers none)
const GAME_SW = resolve(__dirname, 'src/lib/sw.ts')
const noSw = {
  name: 'lab-no-sw',
  enforce: 'pre' as const,
  resolveId: (source: string, importer?: string) => (importer && /(^|\/)sw$/.test(source) && resolve(dirname(importer), `${source}.ts`) === GAME_SW ? resolve(__dirname, 'lab/noSw.ts') : null),
}

// The design lab (lab/, lab/README.md): the game's interface on phone frames with no game round it — design references
// built side by side and chosen before anything goes into the game. `npm run lab` serves it as you work (port 5180);
// `npm run lab:build` makes dist-lab, published as a link of its own in seconds (no CI: it is not the game).
export default defineConfig({
  root: resolve(__dirname, 'lab'),
  base: './',
  publicDir: false,
  plugins: [noSw, react()],
  server: { port: 5180, strictPort: true, host: true, fs: { allow: [resolve(__dirname)] } },
  build: {
    outDir: resolve(__dirname, 'dist-lab'),
    emptyOutDir: true,
    // every picture a file of its own (the link's files), none inlined into the script
    assetsInlineLimit: 0,
    rollupOptions: { input: { index: resolve(__dirname, 'lab/index.html'), frame: resolve(__dirname, 'lab/frame.html') } },
  },
})
