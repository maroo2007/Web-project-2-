/** Component and flow tests (Jest + React Testing Library). */
module.exports = {
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/src'],
  // React Router 7 needs TextEncoder, which jsdom doesn't provide
  setupFiles: ['<rootDir>/src/test/polyfills.ts'],
  setupFilesAfterEnv: ['<rootDir>/src/test/setup.ts'],
  transform: {
    '^.+\\.(t|j)sx?$': [
      'ts-jest',
      {
        diagnostics: false,
        tsconfig: {
          jsx: 'react-jsx',
          esModuleInterop: true,
          module: 'commonjs',
          moduleResolution: 'node',
          isolatedModules: true,
          types: ['jest', '@testing-library/jest-dom'],
        },
      },
    ],
  },
  moduleNameMapper: {
    '\\.css$': 'identity-obj-proxy',
    '^@musequest/shared$': '<rootDir>/../shared/src/index.ts',
    // lib/env.ts reads import.meta, which Jest cannot parse
    '^\\./env$': '<rootDir>/src/test/envMock.ts',
    '^(\\.\\./)+lib/env$': '<rootDir>/src/test/envMock.ts',
  },
  testMatch: ['**/*.test.ts?(x)'],
};
