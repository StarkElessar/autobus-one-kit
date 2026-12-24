import stylelint from 'stylelint';
import { expect, test } from 'vitest';

/** Прогоняет код так, будто это стили компонента, и возвращает имена сработавших правил. */
const lintRules = async (code: string): Promise<string[]> => {
	const { results } = await stylelint.lint({ code, codeFilename: 'src/components/sample/sample.module.scss' });

	return results.flatMap((result) => result.warnings.map((warning) => warning.rule));
};

test.each([
	['.badName { display: flex; }', 'selector-class-pattern'],
	['.root { color: #fff; }', 'color-no-hex'],
	['.root { color: red; }', 'color-named'],
	['.root { color: rgb(0 0 0); }', 'function-disallowed-list'],
	['.root { padding: 4px; }', 'declaration-property-unit-disallowed-list'],
	['.root { border-radius: 4px; }', 'declaration-property-unit-disallowed-list'],
	['.root { font-size: 12px; }', 'declaration-property-unit-disallowed-list'],
	['.root { block-size: 29px; }', 'declaration-property-unit-disallowed-list'],
	['.root { overscroll-behavior: contain; }', 'declaration-property-value-disallowed-list'],
	['.root { overscroll-behavior-x: contain; }', 'declaration-property-value-disallowed-list'],
	['.root { display: flex; &-suffix { display: none; } }', 'scss/selector-no-union-class-name']
])('запрещено: %s', async (code, rule) => {
	expect(await lintRules(code)).toContain(rule);
});

test('токены и вложенность разрешены', async () => {
	const code = [
		'.root-button {',
		'    color: var(--autobus-color-text);',
		'',
		'    &:hover {',
		'        color: var(--autobus-color-primary);',
		'    }',
		'}',
		''
	];

	expect(await lintRules(code.join('\n'))).toEqual([]);
});
