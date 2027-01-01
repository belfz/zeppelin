import { createServer } from 'vite'

// Patch a test-only future edition *before* the catalogue and its ledger are
// constructed. There are no switches in the player's URL, controls or saves.
export async function testEdition({ flags = [], extra = '', replace = (s) => s } = {}) {
  const server = await createServer({
    logLevel: 'error',
    server: { host: '127.0.0.1', port: 0, open: false, hmr: false, watch: null },
    plugins: [{
      name: 'future-market',
      enforce: 'pre',
      transform(code, id) {
        if (id.endsWith('/passage/equipment-ledger.js'))
          return code.replace('export const catalogueVersion = 2', 'export const catalogueVersion = 3')
        if (!id.endsWith('/passage/catalogue.js')) return
        for (const flag of flags) code = code.replace(flag + ': false', flag + ': true')
        return replace(code).replace('const index = validateCatalogue', extra + '\nconst index = validateCatalogue')
      },
    }],
  })
  await server.listen()
  return server
}

// Exercise a second independent join, a wider tier and an extra fork. Reuse
// existing effects and artwork. No new layout, comparison or ledger rules.
export const expansion = `
catalogue.push(
  power('test-drive', 'Trial drive', 800, ['engine-2', 'tank-2'], { accelerationTime: 0.94 },
    'A second reduction gear.', { art: 'clutch', fitting: null }),
  power('test-long', 'Trial endurance', 100, ['test-drive', 'tank-2'], { cruiseBurn: 0.95 },
    'A governor for slow flights.', { exclusive: 'trial', art: 'governor', fitting: null }),
  power('test-short', 'Trial sprint', 100, ['test-drive', 'tank-2'], { accelerationTime: 0.9 },
    'A lighter clutch.', { exclusive: 'trial', art: 'clutch', fitting: null }),
  power('test-top', 'Trial booster', 120, ['test-short'], { accelerationTime: 0.8 },
    'A stronger flywheel.', { art: 'clutch', fitting: null })
)
`
