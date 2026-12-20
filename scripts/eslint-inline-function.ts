import type { Rule, Scope } from 'eslint';

type Declarator = Parameters<NonNullable<Rule.NodeListener['VariableDeclarator']>>[0];

/** Функция, в том числе обёрнутая в `useCallback`. */
const isFunction = (init: Declarator['init']): boolean => {
	if (init?.type !== 'CallExpression') {
		return init?.type === 'ArrowFunctionExpression' || init?.type === 'FunctionExpression';
	}

	const { callee } = init;
	const hook = callee.type === 'MemberExpression' ? callee.property : callee;

	return hook.type === 'Identifier' && hook.name === 'useCallback';
};

/** `{ columns }`: имя переменной повторяет ключ. */
const isShorthand = ({ identifier }: Scope.Reference): boolean => {
	const { parent } = identifier as typeof identifier & Rule.NodeParentExtension;

	return parent.type === 'Property' && parent.shorthand;
};

/** Функция нужна только как значение ключа: пишется сразу в объекте, отдельное имя ничего не добавляет. */
export const inlineFunction: Rule.RuleModule = {
	meta: {
		type: 'suggestion',
		schema: [],
		messages: { inline: 'Функция «{{name}}» нужна только объекту: пишется прямо в нём, без отдельной переменной' }
	},
	create: (context) => ({
		VariableDeclarator: (declarator: Declarator) => {
			const [variable] = context.sourceCode.getDeclaredVariables(declarator);

			if (!variable || !isFunction(declarator.init)) {
				return;
			}

			const [usage, ...others] = variable.references.filter((reference) => reference.isRead());

			// хук посреди разметки читается хуже, чем отдельная переменная
			const isHookInMarkup = declarator.init?.type === 'CallExpression'
				&& usage && context.sourceCode.getAncestors(usage.identifier as Rule.Node).some(({ type }) => type.startsWith('JSX'));

			if (isHookInMarkup) {
				return;
			}

			// объект во вложенной функции, например в useMemo, создаётся в другой момент: там имя нужно
			if (usage && !others.length && usage.from === variable.scope && isShorthand(usage)) {
				context.report({ node: declarator, messageId: 'inline', data: { name: variable.name } });
			}
		}
	})
};
