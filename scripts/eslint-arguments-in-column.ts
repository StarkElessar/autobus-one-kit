import type { AST, Rule } from 'eslint';

type Call = Parameters<NonNullable<Rule.NodeListener['CallExpression']>>[0];

/**
 * Если среди нескольких аргументов есть функция на несколько строк, каждый аргумент стоит на своей строке.
 * Иначе то, что передано после функции, например зависимости эффекта, теряется за её телом.
 */
export const argumentsInColumn: Rule.RuleModule = {
	meta: {
		type: 'layout',
		fixable: 'whitespace',
		schema: [],
		messages: { column: 'Среди аргументов есть функция на несколько строк: каждый аргумент пишется на своей строке' }
	},
	create: (context) => ({
		CallExpression: (call: Call) => {
			const { sourceCode } = context;
			const hasLongFunction = call.arguments.some(({ type, loc }) => (
				/Function/.test(type) && loc && loc.start.line !== loc.end.line
			));

			if (call.arguments.length < 2 || !hasLongFunction) {
				return;
			}

			const starts = call.arguments.map((argument) => sourceCode.getFirstToken(argument));
			const closing = sourceCode.getLastToken(call);

			// аргумент в скобках начинается со скобки, но в ките таких нет: их убирает no-extra-parens
			const glued = [...starts, closing]
				.filter((token): token is AST.Token => token !== null)
				.filter((token) => sourceCode.getTokenBefore(token)?.loc.end.line === token.loc.start.line);

			if (glued.length) {
				context.report({
					node: call,
					messageId: 'column',
					// отступы после этого расставит правило indent
					fix: (fixer) => glued.map((token) => {
						const before = sourceCode.getTokenBefore(token, { includeComments: true });

						return fixer.replaceTextRange([before?.range?.[1] ?? token.range[0], token.range[0]], '\n');
					})
				});
			}
		}
	})
};
