import { readFileSync } from 'node:fs'
import { defineConfig } from '@playwright/test'

// The app renders in software (SwiftShader) in CI and sandboxes: 1-5 fps, so timeouts are generous
// and everything runs sequentially in one worker.
// Locally set PW_CHROMIUM_PATH (e.g. /opt/pw-browsers/chromium); in CI Playwright's own browser is used.
const executablePath = process.env.PW_CHROMIUM_PATH || undefined
// The address the app is built and served on: 4185, or E2E_PORT (a second copy of the tree tested beside the first:
// outside CI a server already answering is reused, so two copies on one port would test the wrong build).
const port = Number(process.env.E2E_PORT) || 4185

/** The specs that run on the drawing-free context (none with `E2E_DRAW=real`). */
const FAST: RegExp[] =
  process.env.E2E_DRAW === 'real'
    ? []
    : (JSON.parse(readFileSync(new URL('./tests/e2e/areas.json', import.meta.url), 'utf8')).fast as string[]).map((name) => new RegExp(`[\\\\/]${name}\\.spec\\.ts$`))

export default defineConfig<object, { fast: boolean }>({
  testDir: './tests/e2e',
  timeout: 240_000,
  expect: { timeout: 30_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  // on CI, also each spec file's seconds and every flaky or failed test, in the job's summary (tests/e2e/fileTimes.ts:
  // the times scripts/ci-shards.mjs deals the shards out by, in tests/e2e/times.json)
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }], ['./tests/e2e/fileTimes.ts']] : [['list']],
  use: {
    baseURL: `http://localhost:${port}`,
    viewport: { width: 640, height: 360 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // `PW_GPU=1`: Chromium's new headless (`channel: 'chromium'`), since the default headless shell draws WebGL in
    // software whatever it is told (Chromium's own source); the specs then refuse to run on a software renderer
    // (tests/e2e/helpers.ts, `onGpu`)
    ...(process.env.PW_GPU && !executablePath ? { channel: 'chromium' } : {}),
    launchOptions: {
      executablePath,
      // software WebGL (SwiftShader) everywhere, the same picture on every machine; `PW_GPU=1` on a computer with a
      // graphics card draws on it instead (the platform's own ANGLE), several times faster for the heavy specs
      args: process.env.PW_GPU ? ['--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    },
  },
  // two projects, one after the other in the one worker: `fast`, the specs that read no pixel of the game's canvas (the
  // `fast` list of tests/e2e/areas.json), their shared page on the drawing-free context (tests/e2e/helpers.ts); then
  // the rest on a real one. With `E2E_DRAW=real` (every night: full.yml) there is one project, all on a real context
  projects: FAST.length
    ? [
        { name: 'fast', testMatch: FAST, use: { browserName: 'chromium', fast: true } },
        { name: 'chromium', testIgnore: FAST, use: { browserName: 'chromium' } },
      ]
    : [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: {
    command: `npm run build && npx vite preview --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    // outside CI a server already answering on the port is used as it is, unless E2E_FRESH says never: a run killed
    // half way can leave an old build's server there, and the next run would test it
    reuseExistingServer: !process.env.CI && !process.env.E2E_FRESH,
    timeout: 300_000,
  },
})
