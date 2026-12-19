import { Linter } from 'eslint';
import { expect, test } from 'vitest';

import { effectsLast } from '../scripts/eslint-effects-last.ts';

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
