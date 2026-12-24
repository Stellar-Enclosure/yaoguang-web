import react from '@vitejs/plugin-react'
import { defineStellarViteConfig } from '@stellar-enclosure/stellar-enclosure-web-shared/vite-plugin'
import { mergeConfig } from 'vite'
import { defineConfig } from 'vitest/config'

const baseConfig = defineStellarViteConfig({
  appCode: 'yaoguang',
  port: 18145,
  defaultBasePath: '/',
  reactPlugin: react(),
  testGlobals: true,
  testExclude: ['e2e/**', 'node_modules/**', 'dist/**'],
})

export default defineConfig((env) =>
  mergeConfig(baseConfig(env), {
    test: {
      testTimeout: 30000,
      hookTimeout: 30000,
      server: {
        deps: {
          inline: ['@stellar-enclosure/stellar-enclosure-web-shared'],
        },
      },
      coverage: {
        reporter: ['text', 'html'],
      },
    },
  }),
)
