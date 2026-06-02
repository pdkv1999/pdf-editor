/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['**/*.test.ts'],
  moduleNameMapper: {
    '^@pdf-editor/shared$': '<rootDir>/../../packages/shared/src',
  },
  setupFilesAfterFramework: [],
  collectCoverageFrom: ['src/**/*.ts', '!src/tests/**', '!src/index.ts'],
};
