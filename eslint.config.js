const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier/flat');

module.exports = defineConfig([
  expoConfig,
  prettierConfig,
  {
    // Business rules stay pure: src/domain only imports its own files, by relative path.
    files: ['src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              // Anything not relative (libraries, "@/"), or a relative path leaving the domain.
              regex: '^(?!\\.{1,2}/)|^(\\.\\./)+(db|services|ui|i18n|test)(/|$)',
              message: 'src/domain must stay free of frameworks, database and UI.',
            },
          ],
        },
      ],
    },
  },
  { ignores: ['dist/*', '.expo/*', 'coverage/*', 'src/db/migrations/*'] },
]);
