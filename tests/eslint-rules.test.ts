import { readdirSync } from 'node:fs';

import { Linter } from 'eslint';
import { expect, test } from 'vitest';

import { argumentsInColumn } from '../scripts/eslint-arguments-in-column.ts';
import { effectsLast } from '../scripts/eslint-effects-last.ts';
import { createLayerRules, gridLayers } from '../scripts/eslint-grid-layers.ts';
import { inlineFunction } from '../scripts/eslint-inline-function.ts';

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

const countNamedFunctions = (body: string) => new Linter().verify(`function useView() { ${body} }`, {
	languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
	plugins: { kit: { rules: { 'inline-function': inlineFunction } } },
	rules: { 'kit/inline-function': 'error' }
}).length;

test.each([
	['const close = () => {}; return { close };', 1],
	['const close = function () {}; return { close };', 1],
	['const close = useCallback(() => {}, []); return { close };', 1],
	['const close = React.useCallback(() => {}, []); return { close };', 1],
	['const close = () => {}; return <View value={{ close }}/>;', 1],
	['const close = useCallback(() => {}, []); return <View value={{ close }}/>;', 0],
	['const close = () => {}; close(); return { close };', 0],
	['const close = () => {}; return { onClose: close };', 0],
	['const close = () => {}; return useMemo(() => ({ close }), []);', 0],
	['const size = getSize(); return { size };', 0],
	['const { close } = useList(); return { close };', 0]
])('функция только для объекта: %s, ошибок %i', (body, errors) => {
	expect(countNamedFunctions(body)).toBe(errors);
});

const toColumn = (code: string) => new Linter().verifyAndFix(code, {
	plugins: { layout: { rules: { 'arguments-in-column': argumentsInColumn } } },
	rules: { 'layout/arguments-in-column': 'error' }
}).output;

test.each([
	['useEffect(() => {\ngo();\n}, [a]);', 'useEffect(\n() => {\ngo();\n},\n[a]\n);'],
	['update(place, popup, () => {\ngo();\n});', 'update(\nplace,\npopup,\n() => {\ngo();\n}\n);'],
	['update(\nplace, function () {\ngo();\n}\n);', 'update(\nplace,\nfunction () {\ngo();\n}\n);'],
	['update(place, /* почему */ () => {\ngo();\n});', 'update(\nplace, /* почему */\n() => {\ngo();\n}\n);']
])('аргументы встают в столбик: %s', (code, fixed) => {
	expect(toColumn(code)).toBe(fixed);
	expect(toColumn(fixed)).toBe(fixed);
});

test.each([
	'list.map((item) => {\nreturn item;\n});',
	'useMemo(() => a + b, [a, b]);',
	'update(a, {\nb: 1\n});'
])('эти аргументы остаются как есть: %s', (code) => {
	expect(toColumn(code)).toBe(code);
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
