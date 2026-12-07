// A zone with daylight saving time, to catch date arithmetic that assumes 24 hour days.
process.env.TZ = 'Europe/Paris';

const expoPreset = require('jest-expo/android/jest-preset');

/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo/android',
  roots: ['<rootDir>/src', '<rootDir>/app'],
  // The first one gives lists a size, so that their rows are rendered in tests.
  setupFiles: ['@shopify/flash-list/jestSetup', '<rootDir>/src/test/setupNativeModules.ts'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    // Jest picks the ESM build by default and cannot load it.
    '^lucide-react-native$':
      '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
  },
  // FlashList ships ES modules only: compile it like the React Native packages.
  transformIgnorePatterns: expoPreset.transformIgnorePatterns.map((pattern) =>
    pattern.replace('(?!(.pnpm|', '(?!(.pnpm|@shopify/flash-list|'),
  ),
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/db/migrations/**'],
  coverageThreshold: {
    './src/domain/': { statements: 90, branches: 90, functions: 90, lines: 90 },
  },
};
