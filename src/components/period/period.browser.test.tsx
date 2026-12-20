import '#styles/tokens.css';

import { type ComponentProps, StrictMode, useState } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Field } from '#components/field';
import { createDate } from '#internal/date/date';
import { applyTheme } from '#storybook/themes';

import { Period, type PeriodValue } from './index';

const onValueChange = vi.fn();

const input = (name: string) => page.elementLocator(page.getByLabelText(name, { exact: true }).elements()
	.find((element) => element.matches('input')) ?? document.body);
const start = () => input('Начало');
const end = () => input('Конец');
const last = () => onValueChange.mock.lastCall?.[0] as PeriodValue | undefined;

type Props = ComponentProps<typeof Period>;

const example = (props: Props = {}) => (
	<StrictMode>
		<div style={{ inlineSize: 400 }}>
			<Period aria-label='Период' onValueChange={onValueChange} {...props}/>
			<button type='button'>Дальше</button>
		</div>
	</StrictMode>
);

const enter = async (field: ReturnType<typeof input>, text: string) => {
	await field.fill(text);
	await userEvent.keyboard('{Enter}');
};

const isRed = (field: ReturnType<typeof input>) => field.element().parentElement?.hasAttribute('data-invalid');
const invalid = (field: ReturnType<typeof input>) => !(field.element() as HTMLInputElement).checkValidity();

beforeEach(async () => {
	applyTheme('classic');
	vi.clearAllMocks();
	vi.useFakeTimers({ toFake: ['Date'], now: createDate(2026, 11, 19, 12) });
	await page.viewport(1000, 800);
});

afterEach(() => {
	vi.useRealTimers();
});

test('PR-1: kind решает, что выбирают', async () => {
	const from = createDate(2026, 1, 1, 9, 30);
	const to = createDate(2026, 2, 8, 18);

	for (const [kind, first, second] of [
		['day', '01.02.2026', '08.03.2026'],
		['month', 'Февраль 2026', 'Март 2026'],
		['year', '2026', '2026'],
		['date-time', '01.02.2026 09:30', '08.03.2026 18:00'],
		['time', '09:30', '18:00']
	] as const) {
		const screen = await render(example({ kind, value: { from, to } }));

		await expect.element(start()).toHaveValue(first);
		await expect.element(end()).toHaveValue(second);
		await screen.unmount();
	}

	expect(onValueChange).not.toHaveBeenCalled();
});

test('PR-3: второе поле подтягивается тем же вызовом', async () => {
	await render(example({ defaultValue: { from: createDate(2026, 1, 1), to: createDate(2026, 1, 5) } }));

	await enter(start(), '10.02.2026');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith({ from: createDate(2026, 1, 10), to: createDate(2026, 1, 10) });
	await expect.element(end()).toHaveValue('10.02.2026');

	await enter(end(), '03.02.2026');
	expect(last()).toEqual({ from: createDate(2026, 1, 3), to: createDate(2026, 1, 3) });
	await expect.element(start()).toHaveValue('03.02.2026');

	await enter(end(), '');
	expect(last()).toEqual({ from: createDate(2026, 1, 3), to: null });
	expect(onValueChange).toHaveBeenCalledTimes(3);
});

test('PR-2: выбор в календаре', async () => {
	await render(example({ defaultValue: { from: createDate(2026, 11, 1), to: createDate(2026, 11, 5) } }));

	await userEvent.click(start());
	await userEvent.click(page.getByRole('gridcell').getByRole('button', { name: /15 декабря/ }));
	expect(last()).toEqual({ from: createDate(2026, 11, 15), to: createDate(2026, 11, 15) });
	await expect.element(start()).toHaveFocus();
});

test('PR-2: только время', async () => {
	await render(example({
		kind: 'time',
		step: 15,
		defaultValue: { from: createDate(2026, 1, 1, 9), to: createDate(2026, 1, 2, 18) }
	}));

	await enter(start(), '20');
	expect(last()).toEqual({ from: createDate(2026, 1, 1, 20), to: createDate(2026, 1, 2, 20) });
	await userEvent.click(end());
	await userEvent.click(page.getByRole('option', { name: '20:15' }));
	expect(last()?.to).toEqual(createDate(2026, 1, 2, 20, 15));
});

test('PR-4: период по месяцам', async () => {
	await render(example({ kind: 'month', defaultValue: { from: createDate(2026, 0), to: createDate(2026, 0) } }));

	await enter(end(), '02.2026');
	expect(last()).toEqual({ from: createDate(2026, 0), to: createDate(2026, 1, 28, 23, 59, 59) });
	// тот же месяц это не новое значение
	await enter(end(), 'февраль 2026');
	expect(onValueChange).toHaveBeenCalledOnce();
});

test('PR-6: maxYears укорачивает период и заполняет пустое поле', async () => {
	await render(example({ maxYears: 1 }));

	await enter(start(), '01.02.2026');
	expect(last()).toEqual({ from: createDate(2026, 1, 1), to: createDate(2027, 1, 1) });
	await enter(end(), '01.02.2030');
	expect(last()).toEqual({ from: createDate(2029, 1, 1), to: createDate(2030, 1, 1) });

	await enter(start(), '01.02.2029');
	expect(onValueChange).toHaveBeenCalledTimes(2);
	// очищенное поле вернулось к той же дате: для страницы ничего не изменилось
	await enter(start(), '');
	await expect.element(start()).toHaveValue('01.02.2029');
	expect(onValueChange).toHaveBeenCalledTimes(2);
	await enter(start(), '01.05.2029');
	await enter(start(), '');
	expect(last()?.from).toEqual(createDate(2029, 1, 1));
});

test('PR-6: неверный текст остаётся, второе поле его не заменяет', async () => {
	await render(example({ maxYears: 1 }));

	await enter(end(), '32.02.2026');
	expect(invalid(end())).toBe(true);
	await enter(start(), '01.02.2026');
	await expect.element(end()).toHaveValue('32.02.2026');
	expect(last()).toEqual({ from: createDate(2026, 1, 1), to: null });

	await enter(end(), '05.02.2026');
	await enter(start(), '99');
	await expect.element(start()).toHaveValue('99');
	expect(last()).toEqual({ from: null, to: createDate(2026, 1, 5) });
	// вторая правка рядом с неверным текстом его тоже не трогает
	await enter(end(), '06.02.2026');
	await expect.element(start()).toHaveValue('99');
});

test('PR-6: неверный текст стёрли, поле заполнилось от второго', async () => {
	const onErrorClear = vi.fn();

	await render((
		<Field.Root error='Укажите период' onErrorClear={onErrorClear}>
			<Field.Label>Период</Field.Label>
			<Field.Control>{example({ maxYears: 1, defaultValue: { from: createDate(2026, 1, 1), to: null } })}</Field.Control>
		</Field.Root>
	));

	// прошли мимо: страница сама оставила поле пустым
	await userEvent.click(end());
	await userEvent.tab();
	expect(onValueChange).not.toHaveBeenCalled();

	await enter(end(), '45.45.2026');
	expect(onValueChange).not.toHaveBeenCalled();
	expect(onErrorClear).not.toHaveBeenCalled();

	await enter(end(), '');
	await expect.element(end()).toHaveValue('01.02.2027');
	expect(invalid(end())).toBe(false);
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith({ from: createDate(2026, 1, 1), to: createDate(2027, 1, 1) });
	expect(onErrorClear).toHaveBeenCalledOnce();
});

test('PR-6: без maxYears стёртый неверный текст ничего не меняет', async () => {
	const onErrorClear = vi.fn();

	await render((
		<Field.Root error='Укажите период' onErrorClear={onErrorClear}>
			<Field.Control>{example({ defaultValue: { from: createDate(2026, 1, 1), to: null } })}</Field.Control>
		</Field.Root>
	));
	await enter(end(), '45.45.2026');
	await enter(end(), '');
	expect(invalid(end())).toBe(false);
	expect(onValueChange).not.toHaveBeenCalled();
	expect(onErrorClear).not.toHaveBeenCalled();
});

test('PR-7: значения страницы кит не исправляет', async () => {
	const screen = await render(example({ maxYears: 1, value: { from: createDate(2026, 1, 1), to: null } }));

	await expect.element(end()).toHaveValue('');
	await screen.rerender(example({ value: { from: createDate(2026, 1, 9), to: createDate(2026, 1, 1) } }));
	await expect.element(start()).toHaveValue('09.02.2026');
	await expect.element(end()).toHaveValue('01.02.2026');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('PR-8: имя группы, имена полей, ошибка и неверный текст', async () => {
	const onErrorClear = vi.fn();
	const Form = () => {
		const [error, setError] = useState('Выберите период');

		return (
			<Field.Root
				error={error}
				onErrorClear={() => {
					onErrorClear();
					setError('');
				}}
			>
				<Field.Label>Даты рейса</Field.Label>
				<Field.Control>
					<Period defaultValue={{ from: createDate(2026, 1, 9), to: createDate(2026, 1, 9) }}/>
				</Field.Control>
				<Field.Error/>
			</Field.Root>
		);
	};

	await render(<Form/>);
	await expect.element(page.getByRole('group', { name: 'Даты рейса' })).toBeVisible();
	expect([isRed(start()), isRed(end())]).toEqual([true, true]);

	// подтянулись оба поля, а правка одна
	await enter(start(), '10.02.2026');
	expect(onErrorClear).toHaveBeenCalledOnce();

	await enter(end(), '99');
	await expect.element(page.getByText('Неверная дата')).toBeVisible();
	expect([isRed(start()), isRed(end())]).toEqual([false, true]);
});

test('свойства уходят на группу и на поля, общие границы', async () => {
	const ref = { current: null as HTMLInputElement | null };
	const screen = await render(example({
		'data-filter': 'dates',
		'min': createDate(2026, 1, 5),
		'max': createDate(2026, 1, 10),
		'fromProps': { name: 'from', ref, placeholder: 'с' },
		'toProps': { 'name': 'to', 'aria-label': 'По' }
	} as Props));

	expect(page.getByRole('group', { name: 'Период' }).element().getAttribute('data-filter')).toBe('dates');
	expect(ref.current?.name).toBe('from');
	expect(ref.current?.placeholder).toBe('с');
	await enter(start(), '04.02.2026');
	expect(invalid(start())).toBe(true);
	await enter(input('По'), '11.02.2026');
	expect(invalid(input('По'))).toBe(true);

	await screen.rerender(example({ disabled: true }));
	await expect.element(start()).toBeDisabled();
	await expect.element(end()).toBeDisabled();
	await screen.rerender(example({ readOnly: true }));
	await expect.element(end()).toHaveAttribute('readonly');
});
