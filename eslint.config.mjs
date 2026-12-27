import js from '@eslint/js'
import vitest from '@vitest/eslint-plugin'
import globals from 'globals'
import { defineConfig } from 'eslint/config'

export default defineConfig([
  {
    files: ['**/*.{js,mjs,cjs}'],
    ...js.configs.recommended,
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node
      }
    }
  },
  {
    files: ['**/*.{test,spec}.{js,mjs,cjs}'],
    ...vitest.configs.recommended,
    languageOptions: {
      globals: vitest.environments.env.globals
    }
  }
])
