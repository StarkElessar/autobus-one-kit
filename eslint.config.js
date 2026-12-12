import stark, { typeChecked } from '@stark/eslint-config';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

export default defineConfig([
	globalIgnores(['storybook-static/**', 'stand/.reference/**', 'tests/consumer/template/**']),
	...stark,
	{
		files: ['**/*.{ts,tsx}'],
		languageOptions: { globals: globals.browser }
	},
	...typeChecked,
	{
		files: ['**/*.{ts,tsx}'],
		languageOptions: {
			parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname }
		}
	},
	{ files: ['**/*.{ts,tsx}'], ...reactHooks.configs.flat.recommended },
	{
		// Общий конфиг не знает алиасов вида #styles/ и ставит их в самый конец
		files: ['**/*.{ts,tsx}'],
		rules: {
			'simple-import-sort/imports': ['error', {
				groups: [
					['^.+\\.s?css(\\?.*)?$'],
					['^\\u0000'],
					['^node:'],
					['^@?\\w'],
					['^#'],
					['^\\.\\.'],
					['^\\.']
				]
			}]
		}
	}
]);
