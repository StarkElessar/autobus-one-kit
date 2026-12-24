const tokensOnly = 'Значение берётся из токена --autobus-*, литерал не поменять темой.';

/** Стили компонентов: ни цветов, ни размеров в литералах, только токены. */
const componentRules = {
	'color-no-hex': [true, { message: tokensOnly }],
	'color-named': ['never', { message: tokensOnly }],
	'function-disallowed-list': [
		['rgb', 'rgba', 'hsl', 'hsla', 'hwb', 'lab', 'lch', 'oklab', 'oklch', 'color'],
		{ message: tokensOnly }
	],
	'declaration-property-unit-disallowed-list': [
		{
			'/^(padding|margin|inset)/': ['px', 'rem', 'em'],
			'/^((row|column)-)?gap$/': ['px', 'rem', 'em'],
			'/^((min|max)-)?(height|block-size)$/': ['px', 'rem', 'em'],
			'/^border-(.+-)?radius$/': ['px', 'rem', 'em'],
			'font-size': ['px', 'rem', 'em']
		},
		{ message: tokensOnly }
	],
	'declaration-property-value-disallowed-list': [
		{ '/^overscroll-behavior/': ['contain'] },
		{ message: 'С contain в Safari содержимое у края отрывается от рамки, нужен none.' }
	]
};

/** @type {import('stylelint').Config} */
export default {
	extends: ['@stark/stylelint-config'],
	rules: {
		'selector-class-pattern': [
			'^[a-z][a-z0-9]*(-[a-z0-9]+)*$',
			{ message: 'Класс пишется в kebab-case, в компоненте он читается в camelCase.' }
		],
		// &-suffix не найти поиском по имени класса
		'scss/selector-no-union-class-name': true
	},
	overrides: [
		{ files: ['src/components/**/*.scss', 'src/internal/**/*.scss'], rules: componentRules }
	]
};
