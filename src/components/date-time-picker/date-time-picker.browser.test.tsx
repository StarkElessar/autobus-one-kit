import '#styles/tokens.css';

import { type ComponentProps, StrictMode } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { createDate } from '#internal/date/date';
import { applyTheme } from '#storybook/themes';

import { DateTimePicker } from './index';

const onValueChange = vi.fn();
const onOpenChange = vi.fn();
const onSubmit = vi.fn();

const field = () => page.getByRole('textbox', { name: 'Выезд' });
const input = () => field().element() as HTMLInputElement;
const timeButton = () => page.getByRole('button', { name: 'Показать время' });
const dateButton = () => page.getByRole('button', { name: 'Показать календарь' });
const calendar = () => page.getByRole('group', { name: 'Календарь' });
const listBox = () => page.getByRole('listbox');
const day = (name: RegExp) => page.getByRole('gridcell').getByRole('button', { name });
const option = (name: string) => page.getByRole('option', { name, exact: true });
const options = () => page.getByRole('option').elements().map(({ textContent }) => textContent);
const active = () => document.getElementById(input().getAttribute('aria-activedescendant') ?? '')?.textContent;
const press = (keys: string) => userEvent.keyboard(keys);
const last = () => onValueChange.mock.lastCall?.[0] as Date | null | undefined;

const example = (props: Partial<ComponentProps<typeof DateTimePicker>> = {}) => (
	<StrictMode>
		<form
			style={{ inlineSize: 240 }}
			onSubmit={(event) => {
				event.preventDefault();
				onSubmit();
			}}
		>
			<DateTimePicker aria-label='Выезд' onValueChange={onValueChange} onOpenChange={onOpenChange} {...props}/>
			<input aria-label='Дальше' style={{ marginBlockStart: 400 }}/>
			<button type='submit'>Сохранить</button>
		</form>
	</StrictMode>
);

const enter = async (text: string) => {
	await field().fill(text);
	await userEvent.tab();
};

beforeEach(async () => {
	applyTheme('classic');
	vi.clearAllMocks();
	vi.useFakeTimers({ toFake: ['Date'], now: createDate(2026, 11, 19, 12) });
	await page.viewport(1000, 800);
});

afterEach(() => {
	vi.useRealTimers();
});

test('DM-1: дата и время в любом сочетании', async () => {
	await render(example());

	for (const text of ['01.02.2026 10:30', '01.02.2026, 1030', '01022026 1030', '1/2/26 10.30', '2026-02-01T10:30']) {
		await enter(text);
		await expect.element(field()).toHaveValue('01.02.2026 10:30');
	}

	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(createDate(2026, 1, 1, 10, 30));
	await enter('930');
	expect(last()).toEqual(createDate(2026, 1, 1, 9, 30));
	await enter('05.02.2026');
	expect(last()).toEqual(createDate(2026, 1, 5));

	await enter('05.02.2026 25:00');
	expect(last()).toBeNull();
	expect(input().validationMessage).toBe('Неверная дата');
	// текст неверный, но день ещё известен
	await enter('15:00');
	expect(last()).toEqual(createDate(2026, 1, 5, 15));

	await enter('');
	await enter('9:15');
	expect(last()).toEqual(createDate(2026, 11, 19, 9, 15));
});

test('DM-2: клик открывает календарь, кнопки меняют панели', async () => {
	await render(example());

	await userEvent.click(field());
	await expect.element(calendar()).toBeVisible();
	await userEvent.click(timeButton());
	await expect.element(listBox()).toBeVisible();
	await expect.element(calendar()).not.toBeInTheDocument();
	await expect.element(timeButton()).toHaveAttribute('aria-expanded', 'true');
	await expect.element(dateButton()).toHaveAttribute('aria-expanded', 'false');
	await expect.element(field()).toHaveFocus();

	// клик по полю открытую панель не меняет
	await userEvent.click(field());
	await expect.element(listBox()).toBeVisible();
	await userEvent.click(dateButton());
	await expect.element(calendar()).toBeVisible();
	await userEvent.click(dateButton());
	await expect.element(calendar()).not.toBeInTheDocument();
	expect(onOpenChange.mock.calls).toEqual([[true], [false]]);

	await userEvent.click(timeButton());
	await userEvent.click(timeButton());
	await expect.element(listBox()).not.toBeInTheDocument();
	// после списка времени клик по полю снова открывает календарь
	await userEvent.click(field());
	await expect.element(calendar()).toBeVisible();
});

test('DM-3: день сохраняет время, время сохраняет день', async () => {
	await render(example({ defaultValue: createDate(2026, 11, 19, 9, 5) }));

	await userEvent.click(dateButton());
	await userEvent.click(day(/10 декабря/));
	expect(last()).toEqual(createDate(2026, 11, 10, 9, 5));
	await expect.element(calendar()).not.toBeInTheDocument();

	await userEvent.click(timeButton());
	await userEvent.click(option('10:30'));
	expect(last()).toEqual(createDate(2026, 11, 10, 10, 30));
	await expect.element(listBox()).not.toBeInTheDocument();
	await expect.element(field()).toHaveValue('10.12.2026 10:30');
	await expect.element(field()).toHaveFocus();
});

test('DM-3: в пустом поле день даёт 00:00, время даёт сегодня', async () => {
	const screen = await render(example());

	await userEvent.click(field());
	await userEvent.click(day(/10 декабря/));
	expect(last()).toEqual(createDate(2026, 11, 10));

	await screen.rerender(example({ key: 'другое' }));
	await userEvent.click(timeButton());
	await userEvent.click(option('01:00'));
	expect(last()).toEqual(createDate(2026, 11, 19, 1));
});

test('DM-3: время из списка встаёт в день, который только набрали', async () => {
	await render(example({ defaultValue: createDate(2026, 11, 19, 9), step: 15 }));

	await userEvent.click(timeButton());
	await press('{ControlOrMeta>}a{/ControlOrMeta}05.02.2026');
	await userEvent.click(option('00:15'));
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(createDate(2026, 1, 5, 0, 15));
});

test('DM-4: список открыт на времени поля и берёт пункт со стрелок', async () => {
	await render(example({ defaultValue: createDate(2026, 11, 19, 14, 10) }));

	await userEvent.tab();
	await press('{ArrowDown}');
	await expect.element(listBox()).not.toBeInTheDocument();

	await userEvent.click(timeButton());
	expect(active()).toBe('14:00');
	await press('{ArrowDown}{Enter}');
	expect(last()).toEqual(createDate(2026, 11, 19, 14, 30));
	expect(onSubmit).not.toHaveBeenCalled();

	await userEvent.click(timeButton());
	await press('{ArrowDown}');
	await userEvent.tab();
	expect(last()).toEqual(createDate(2026, 11, 19, 15));

	await userEvent.click(timeButton());
	await press('{ControlOrMeta>}a{/ControlOrMeta}05.02.2026 8:10');
	expect(active()).toBe('08:00');
	await press('{Enter}');
	expect(last()).toEqual(createDate(2026, 1, 5, 8, 10));

	await userEvent.click(dateButton());
	await press('{ArrowDown}');
	await expect.element(page.getByRole('gridcell', { selected: true })).toHaveTextContent('5');
	expect(input().hasAttribute('aria-activedescendant')).toBe(false);
});

test('DT-7: страница сменила дату при открытом списке: отмеченное стрелками забыто', async () => {
	const screen = await render(example({ value: createDate(2026, 11, 19, 9) }));

	await userEvent.click(timeButton());
	await press('{ArrowDown}');
	await screen.rerender(example({ value: createDate(2026, 11, 20, 9) }));
	expect(active()).toBe('09:00');
	await userEvent.tab();
	expect(onValueChange).not.toHaveBeenCalled();
});

test('DT-7: новая дата с другими часами: пункт отмечен в её списке, а не в списке набранного дня', async () => {
	const limits = { min: createDate(2026, 11, 1, 12), max: createDate(2026, 11, 2, 10) };
	const screen = await render(example({ ...limits, value: createDate(2026, 11, 1, 13) }));

	await userEvent.click(timeButton());
	await field().fill('01.12.2026 18:00');
	await screen.rerender(example({ ...limits, value: createDate(2026, 11, 2, 9) }));
	expect(active()).toBe('09:00');
	await press('{ArrowDown}{Enter}');
	expect(last()).toEqual(createDate(2026, 11, 2, 9, 30));
});

test('DM-5: границы вместе со временем', async () => {
	await render(example({
		defaultValue: createDate(2026, 11, 20, 23, 30),
		min: createDate(2026, 11, 10, 9, 15, 40),
		max: createDate(2026, 11, 25, 18)
	}));

	await enter('10.12.2026 9:14');
	expect(input().checkValidity()).toBe(false);
	await enter('10.12.2026 9:15');
	expect(last()).toEqual(createDate(2026, 11, 10, 9, 15));
	await userEvent.click(timeButton());
	expect(options()[0]).toBe('09:30');

	await enter('20.12.2026 23:30');
	await userEvent.click(dateButton());
	await expect.element(day(/9 декабря 2026/).first()).toHaveAttribute('aria-disabled', 'true');
	await userEvent.click(day(/25 декабря/));
	expect(last()).toEqual(createDate(2026, 11, 25, 18));

	await enter('20.12.2026 5:00');
	await userEvent.click(dateButton());
	await userEvent.click(day(/10 декабря/));
	expect(last()?.getHours()).toBe(9);
	expect(last()?.getMinutes()).toBe(15);
});

test('DM-5: сегодня раньше границы: время без даты встаёт в первый доступный день', async () => {
	await render(example({
		min: createDate(2027, 0, 5, 8),
		isDateDisabled: (date) => date.getTime() === createDate(2027, 0, 6).getTime()
	}));

	await enter('9:00');
	expect(last()).toEqual(createDate(2027, 0, 5, 9));
	await enter('06.01.2027 9:00');
	expect(input().checkValidity()).toBe(false);
});
