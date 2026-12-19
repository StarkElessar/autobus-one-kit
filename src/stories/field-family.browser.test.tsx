import '#styles/tokens.css';

import type { ReactNode } from 'react';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { AutoComplete } from '#components/auto-complete';
import { ComboBox } from '#components/combo-box';
import { DropDownList } from '#components/drop-down-list';
import { Input } from '#components/input';
import { MaskedInput } from '#components/masked-input';
import { MultiSelect } from '#components/multi-select';
import { NumericInput } from '#components/numeric-input';
import { PasswordInput } from '#components/password-input';
import { PhoneInput } from '#components/phone-input';
import { TextArea } from '#components/text-area';
import { applyTheme, themeNames } from '#storybook/themes';

const States = {
	Normal: 'обычные',
	Focus: 'в фокусе',
	Invalid: 'с ошибкой',
	InvalidFocus: 'с ошибкой в фокусе',
	Disabled: 'недоступные',
	ReadOnly: 'только для чтения'
} as const;

type State = typeof States[keyof typeof States];

const family = [
	'Input',
	'PasswordInput',
	'NumericInput',
	'MaskedInput',
	'PhoneInput',
	'ComboBox',
	'MultiSelect',
	'AutoComplete',
	'TextArea'
];

const renderFamily = (state: State): ReactNode => {
	const props = {
		invalid: state === States.Invalid || state === States.InvalidFocus,
		disabled: state === States.Disabled,
		readOnly: state === States.ReadOnly
	};

	return (
		<>
			<Input {...props} data-testid='Input' defaultValue='1'/>
			<PasswordInput {...props} data-testid='PasswordInput' defaultValue='1'/>
			<NumericInput {...props} data-testid='NumericInput' defaultValue={1}/>
			<MaskedInput {...props} data-testid='MaskedInput' mask='0' defaultValue='1'/>
			<PhoneInput {...props} data-testid='PhoneInput' defaultValue='+79123456789'/>
			<ComboBox {...props} data-testid='ComboBox' items={[{ id: 1, text: '1' }]} defaultValue={1}/>
			<MultiSelect {...props} data-testid='MultiSelect' items={[{ id: 1, text: '1' }]}/>
			<AutoComplete {...props} data-testid='AutoComplete' items={['1']} defaultValue='1'/>
			<TextArea {...props} data-testid='TextArea' defaultValue='1'/>
		</>
	);
};

/** Вид, общий для всех полей: рамка и текст. */
const readView = (name: string) => {
	const control = page.getByTestId(name).element() as HTMLElement;
	const frame = control.parentElement as HTMLElement;
	const frameStyle = getComputedStyle(frame);
	const textStyle = getComputedStyle(control);

	return {
		background: frameStyle.backgroundColor,
		borderColor: frameStyle.borderColor,
		borderWidth: frameStyle.borderWidth,
		radius: frameStyle.borderRadius,
		shadow: frameStyle.boxShadow,
		opacity: frameStyle.opacity,
		filter: frameStyle.filter,
		width: frame.getBoundingClientRect().width,
		font: textStyle.font,
		color: textStyle.color,
		padding: textStyle.paddingInline,
		height: name === 'TextArea' ? null : frame.getBoundingClientRect().height
	};
};

const cases = themeNames.flatMap((theme) => Object.values(States).map((state) => ({ theme, state })));

test.each(cases)('поля $state в теме $theme выглядят одинаково', async ({ theme, state }) => {
	applyTheme(theme);
	document.documentElement.style.setProperty('--autobus-transition-duration', '0s');
	await render(renderFamily(state));

	const views = family.map((name) => {
		if (state === States.Focus || state === States.InvalidFocus) {
			(page.getByTestId(name).element() as HTMLElement).focus();
		}

		return readView(name);
	});

	const [{ height, ...expected }] = views as [ReturnType<typeof readView>];

	expect(views).toEqual(family.map((name) => ({ ...expected, height: name === 'TextArea' ? null : height })));
});

test.each(themeNames)('кнопка внутри рамки скруглена по её внутреннему краю, тема %s', async (theme) => {
	applyTheme(theme);
	await render(
		<>
			{renderFamily(States.Normal)}
			<DropDownList aria-label='Город' items={[{ id: 1, text: '1' }]}/>
		</>
	);

	const buttons = [
		page.getByRole('button', { name: 'Показать список' }),
		page.getByRole('button', { name: 'Показать пароль' }),
		page.getByRole('button', { name: /Выбрать страну/ })
	].map((button) => ({ button: button.element(), frame: button.element().parentElement }));
	const picker = page.getByRole('combobox', { name: 'Город' }).element();

	for (const { button, frame } of [...buttons, { button: picker.lastElementChild, frame: picker.parentElement }]) {
		const { borderStartEndRadius, borderWidth } = getComputedStyle(frame as Element);

		expect(parseFloat(getComputedStyle(button as Element).borderStartEndRadius))
			.toBe(parseFloat(borderStartEndRadius) - parseFloat(borderWidth));
	}
});
