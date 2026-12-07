import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import testingLibrary from 'eslint-plugin-testing-library';

export default [
  { ignores: ['build', 'build-worker', '**/.wrangler', 'coverage', 'playwright-report', 'test-results'] },
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.browser },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...js.configs.recommended.rules,
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
  {
    files: ['src/**/*.jsx'],
    ignores: ['src/**/*.test.jsx'],
    plugins: { 'react-refresh': reactRefresh },
    rules: { 'react-refresh/only-export-components': 'warn' },
  },
  {
    files: ['src/**/*.test.{js,jsx}', 'src/setupTests.js', 'src/testSupport/**'],
    ...testingLibrary.configs['flat/react'],
    languageOptions: {
      globals: { ...globals.browser, ...globals.vitest },
    },
  },
  {
    files: ['*.config.js', 'e2e/**/*.js', 'tests/**/*.{js,mjs}', 'server/dev/**/*.mjs'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ['server/**/*.js'],
    languageOptions: { globals: { ...globals.serviceworker, ...globals.node } },
  },
  {
    files: ['server/**/*.test.js'],
    languageOptions: { globals: { ...globals.serviceworker, ...globals.node, ...globals.vitest } },
  },
];
