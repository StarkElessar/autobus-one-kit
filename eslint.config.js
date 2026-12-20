import stark, { typeChecked } from '@stark/eslint-config';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

import { argumentsInColumn } from './scripts/eslint-arguments-in-column.ts';
import { effectsLast } from './scripts/eslint-effects-last.ts';
import { createLayerRules, gridLayers } from './scripts/eslint-grid-layers.ts';
import { inlineFunction } from './scripts/eslint-inline-function.ts';

export default defineConfig([
	globalIgnores(['.superpowers/**', 'storybook-static/**', 'tests/consumer/template/**']),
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
		files: ['**/*.{ts,tsx}'],
		plugins: { kit: { rules: { 'effects-last': effectsLast, 'inline-function': inlineFunction } } },
		rules: { 'kit/effects-last': 'error', 'kit/inline-function': 'error' }
	},
	{
		// в тестах и историях привычный вид: test('…', () => {
		files: ['src/**/*.{ts,tsx}'],
		ignores: ['**/*.test.{ts,tsx}', '**/*.stories.tsx'],
		plugins: { layout: { rules: { 'arguments-in-column': argumentsInColumn } } },
		rules: { 'layout/arguments-in-column': 'error' }
	},
	...createLayerRules(gridLayers),
	{
		// контур иконки это одна длинная строка
		files: ['src/icons/*-icon.ts'],
		rules: { '@stylistic/max-len': 'off' }
	},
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
