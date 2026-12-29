import { existsSync } from 'node:fs'
import { chromium, firefox, webkit } from 'playwright'

// Keep the same launch options and separate captures for every run of
// the portable save, pause menu and collision exercises.
export async function passageBrowser() {
  const engine = process.argv.includes('--webkit')
    ? webkit
    : process.argv.includes('--firefox')
      ? firefox
      : chromium
  const custom = engine === chromium && process.env.AURELIA_CHROMIUM
  const options =
    engine !== chromium
      ? {}
      : custom
        ? { executablePath: custom }
        : { channel: existsSync(chromium.executablePath()) ? 'chromium' : 'chrome' }
  const browser = await engine.launch(options)
  const name = custom ? 'other-chromium' : engine.name()
  console.log(name, browser.version())
  return { browser, name }
}
