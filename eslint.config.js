const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier/flat');

module.exports = defineConfig([
  expoConfig,
  prettierConfig,
  {
    // Business rules stay pure: no framework, no database, no UI.
    files: ['src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            'react',
            'react-native*',
            'expo*',
            'drizzle-orm*',
            '@/db/*',
            '@/ui/*',
            '@/services/*',
          ],
        },
      ],
    },
  },
  { ignores: ['dist/*', '.expo/*', 'coverage/*'] },
]);
