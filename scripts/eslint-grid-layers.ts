import type { Linter } from 'eslint';

/** Слои грида снизу вверх. Имя слоя это имя его папки. */
export const gridLayers = ['table', 'columns', 'query', 'groups', 'menu', 'rows', 'editing', 'data', 'excel'];

/** Слой берёт что-либо только у тех, что ниже. Тесты и истории собирают грид целиком, им можно всё. */
export const createLayerRules = (layers: readonly string[]): Linter.Config[] => layers.map((layer, index) => ({
	files: [`src/components/grid/${layer}/**/*.{ts,tsx}`],
	ignores: ['**/*.test.{ts,tsx}', '**/*.stories.tsx'],
	rules: {
		'no-restricted-imports': ['error', {
			patterns: [{
				regex: `^\\.\\./(index$|\\.$|(${[...layers.slice(index + 1), '-'].join('|')})/)`,
				message: 'Слой грида не знает о слоях над ним.'
			}]
		}]
	}
}));
