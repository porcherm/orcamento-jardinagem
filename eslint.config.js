/**
 * ESLint (flat config). Só regras embutidas no ESLint, sem plugins.
 * "error" = bug provável; "warn" = sinal de código difícil de manter.
 * O CI roda com --max-warnings 0, então os dois bloqueiam o merge.
 */

const GLOBAIS_DO_NAVEGADOR = Object.fromEntries(
  [
    'window',
    'document',
    'navigator',
    'localStorage',
    'sessionStorage',
    'HTMLFormElement',
    'location',
    'console',
    'setTimeout',
    'clearTimeout',
    'ResizeObserver',
    'IntersectionObserver',
    'Image',
    'File',
    'Blob',
    'fetch',
    'URLSearchParams',
    'HTMLElement',
    'Storage',
    'URL',
    'Intl',
    'structuredClone',
    'encodeURIComponent',
    'decodeURIComponent',
    'getComputedStyle',
    'TextEncoder',
    'TextDecoder',
    'btoa',
    'atob',
    'history',
    'PopStateEvent',
    'Notification',
    'setInterval',
  ].map((nome) => [nome, 'readonly']),
);

const GLOBAIS_DO_SERVICE_WORKER = Object.fromEntries(
  ['self', 'caches', 'fetch', 'Promise', 'Request', 'Response', 'URL'].map((nome) => [nome, 'readonly']),
);

const GLOBAIS_DO_NODE = Object.fromEntries(
  [
    'process',
    'console',
    'URL',
    'setTimeout',
    'clearTimeout',
    'structuredClone',
    'TextEncoder',
    'TextDecoder',
    'btoa',
    'atob',
  ].map((nome) => [nome, 'readonly']),
);

const regrasDeErro = {
  'constructor-super': 'error',
  'for-direction': 'error',
  'getter-return': 'error',
  'no-async-promise-executor': 'error',
  'no-compare-neg-zero': 'error',
  'no-cond-assign': 'error',
  'no-const-assign': 'error',
  'no-constant-condition': 'error',
  'no-dupe-args': 'error',
  'no-dupe-else-if': 'error',
  'no-dupe-keys': 'error',
  'no-duplicate-case': 'error',
  'no-duplicate-imports': 'error',
  'no-empty': 'error',
  'no-fallthrough': 'error',
  'no-func-assign': 'error',
  'no-import-assign': 'error',
  'no-loss-of-precision': 'error',
  'no-redeclare': 'error',
  'no-self-assign': 'error',
  'no-self-compare': 'error',
  'no-shadow': 'error',
  'no-undef': 'error',
  'no-unreachable': 'error',
  'no-unsafe-finally': 'error',
  'no-unsafe-negation': 'error',
  'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrors: 'none' }],
  'no-use-before-define': ['error', { functions: false, variables: false }],
  'use-isnan': 'error',
  'valid-typeof': 'error',
};

const regrasDeCodigoLimpo = {
  eqeqeq: ['error', 'always', { null: 'ignore' }],
  'prefer-const': 'error',
  'no-var': 'error',
  'object-shorthand': 'error',
  'prefer-template': 'error',
  'no-else-return': 'error',
  'no-nested-ternary': 'error',
  'no-param-reassign': ['error', { props: false }],
  'no-implicit-coercion': ['error', { allow: ['!!'] }],
  'no-console': 'warn',
  complexity: ['warn', 10],
  'max-depth': ['warn', 3],
  'max-params': ['warn', 4],
  'max-lines-per-function': ['warn', { max: 60, skipBlankLines: true, skipComments: true }],
  'max-lines': ['warn', { max: 300, skipBlankLines: true, skipComments: true }],
};

export default [
  {
    ignores: ['node_modules/', 'coverage/', '_site/', 'test-results/'],
  },
  {
    files: ['**/*.js'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'module' },
    rules: { ...regrasDeErro, ...regrasDeCodigoLimpo },
  },
  {
    files: ['frontend/src/**/*.js'],
    languageOptions: { globals: GLOBAIS_DO_NAVEGADOR },
  },
  {
    files: ['frontend/sw.js'],
    languageOptions: { sourceType: 'script', globals: GLOBAIS_DO_SERVICE_WORKER },
  },
  {
    files: ['scripts/**/*.js', 'frontend/tests/**/*.js', 'eslint.config.js'],
    languageOptions: { globals: GLOBAIS_DO_NODE },
  },
  {
    // Os testes e2e rodam funções dentro do navegador com pagina.evaluate().
    files: ['frontend/e2e/**/*.js'],
    languageOptions: { globals: { ...GLOBAIS_DO_NODE, ...GLOBAIS_DO_NAVEGADOR } },
  },
  {
    files: ['scripts/**/*.js'],
    rules: { 'no-console': 'off' },
  },
  {
    // Arquivos de teste são longos por natureza (um describe com vários its).
    files: ['frontend/tests/**/*.js', 'frontend/e2e/**/*.js'],
    rules: { 'max-lines-per-function': 'off', 'max-lines': 'off' },
  },
];
