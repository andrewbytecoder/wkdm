// Temporary: exclude legacy React test suites during full migration.
// We will replace them with Vue Testing Library tests as features are ported.
export default [
  'src/**/*.test.tsx',
  'src/**/*.spec.tsx',
  'src/**/*.test.ts',
  'src/**/*.spec.ts',
  // avoid running tests inside dependencies
  '**/node_modules/**',
]

