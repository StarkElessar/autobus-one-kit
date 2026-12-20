import { readdirSync } from 'node:fs';

import { Linter } from 'eslint';
import { expect, test } from 'vitest';

import { effectsLast } from '../scripts/eslint-effects-last.ts';
import { createLayerRules, gridLayers } from '../scripts/eslint-grid-layers.ts';

const countErrors = (body: string) => new Linter().verify(`function View() { ${body} }`, {
	plugins: { kit: { rules: { 'effects-last': effectsLast } } },
	rules: { 'kit/effects-last': 'error' }
}).length;

test.each([
	'const [a] = useState(0); const go = () => {}; useEffect(() => {}); useLayoutEffect(() => {}); return a;',
	'const ref = useRef(null); useEffect(() => {});',
	'useEffect(() => {}); if (hidden) { return null; } return 1;',
	'useEffect(() => {}); if (hidden) return null; return 1;',
	'vi.useRealTimers(); close();'
])('порядок верный: %s', (body) => {
	expect(countErrors(body)).toBe(0);
});

test.each([
	'useEffect(() => {}); const go = () => {}; return go;',
	'useLayoutEffect(() => {}); const [a] = useState(0); return a;',
	'React.useEffect(() => {}); const a = 1; return a;',
	'useCloseWhenDisabled(ref); const a = 1; return a;',
	'useEffect(() => {}); if (hidden) { hide(); } return 1;',
	'useEffect(() => {}); if (hidden) { return 1; } else { hide(); } return 1;'
])('эффект не на месте: %s', (body) => {
	expect(countErrors(body)).toBe(1);
});

const countLayerErrors = (from: string, source: string) => new Linter()
	.verify(`import '${source}';`, createLayerRules(['table', 'columns', 'paging']), `src/components/grid/${from}`)
	.filter(({ ruleId }) => ruleId)
	.length;

test.each([
	['columns/a.ts', '../table/column', 0],
	['paging/a.ts', '../columns/state', 0],
	['columns/a.ts', './state', 0],
	['table/a.ts', '../columns/state', 1],
	['table/a.ts', '../paging/state', 1],
	['columns/a.ts', '../paging/state', 1],
	['table/a.ts', '../index', 1],
	['paging/a.ts', '../index', 1],
	['table/a.test.ts', '../index', 0]
])('слои грида: %s берёт %s, ошибок %i', (from, source, errors) => {
	expect(countLayerErrors(from, source)).toBe(errors);
});

test('у каждой папки грида есть место среди слоёв', () => {
	const folders = readdirSync('src/components/grid', { withFileTypes: true })
		.filter((entry) => entry.isDirectory())
		.map(({ name }) => name);

	expect([...gridLayers].sort()).toEqual(folders.sort());
});
