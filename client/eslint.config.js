import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { globalIgnores } from 'eslint/config'
import eslintConfigPrettier from 'eslint-config-prettier'

export default tseslint.config([
  globalIgnores(['dist', 'public/mockServiceWorker.js']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.recommended, reactRefresh.configs.vite, eslintConfigPrettier],
    plugins: {
      'react-hooks': reactHooks,
    },
    rules: {
      // The installed eslint-plugin-react-hooks ships its recommended preset in the
      // legacy eslintrc shape (plugins as a string array), which ESLint 10's flat
      // config rejects. Registering the plugin and the two rules we actually want
      // by hand avoids that bug and keeps the rule set small and explainable.
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
    },
  },
])
