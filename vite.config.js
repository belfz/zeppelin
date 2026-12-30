import { defineConfig } from 'vite'

// The measurement harness and single-file build never run the network
// chooser. Compile the same desktop entry statically in these two modes.
export default defineConfig(({ mode }) => ({
  plugins: ['portable', 'baseline'].includes(mode)
    ? [
        {
          name: 'desktop-entry',
          transformIndexHtml: {
            order: 'pre',
            handler: (page) => page.replace('/src/entry.js', '/src/main.js'),
          },
        },
      ]
    : [],
}))
