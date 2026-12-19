import type { Rule } from 'eslint';

type Statement = Parameters<NonNullable<Rule.NodeListener['BlockStatement']>>[0]['body'][number];

/**
 * Порядок в компоненте и хуке: сначала хуки, переменные и функции, потом эффекты, последним `return`.
 * Свой хук, от которого ничего не берут, например `useCloseWhenDisabled(…)`, тоже эффект.
 */
const isEffect = (statement: Statement): boolean => {
	if (statement.type !== 'ExpressionStatement' || statement.expression.type !== 'CallExpression') {
		return false;
	}

	const { callee } = statement.expression;
	const isFromReact = callee.type === 'MemberExpression' && callee.object.type === 'Identifier' && callee.object.name === 'React';
	const hook = isFromReact ? callee.property : callee;

	return hook.type === 'Identifier' && /^use[A-Z]/.test(hook.name);
};

/** `return` и ранний выход `if (…) { return … }`: он бывает только после всех хуков. */
const isReturn = (statement: Statement): boolean => {
	if (statement.type !== 'IfStatement') {
		return statement.type === 'ReturnStatement';
	}

	const { consequent, alternate } = statement;
	const inner = consequent.type === 'BlockStatement' ? consequent.body : [consequent];

	return !alternate && inner.length === 1 && inner[0]?.type === 'ReturnStatement';
};

export const effectsLast: Rule.RuleModule = {
	meta: {
		type: 'layout',
		schema: [],
		messages: { order: 'Эффекты стоят последними, сразу перед return: сначала хуки, переменные и функции' }
	},
	create: (context) => ({
		':function > BlockStatement': ({ body }: { body: Statement[] }) => {
			body.forEach((statement, index) => {
				if (isEffect(statement) && body.slice(index).some((next) => !isEffect(next) && !isReturn(next))) {
					context.report({ node: statement, messageId: 'order' });
				}
			});
		}
	})
};
