import '#styles/tokens.css';

import { type ComponentProps, StrictMode } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Field } from '#components/field';
import { KitProvider } from '#components/kit-provider';
import { createDate, DateUnit } from '#internal/date/date';
import { applyTheme } from '#storybook/themes';

import { Calendar } from './index';

const onValueChange = vi.fn();

const isWeekend = (date: Date) => date.getDay() % 6 === 0;

const calendar = (props: ComponentProps<typeof Calendar> = {}) => (
	<StrictMode>
		<KitProvider isNonWorkingDay={isWeekend}>
			<button type='button'>До</button>
			<Calendar defaultValue={createDate(2026, 11, 16)} onValueChange={onValueChange} {...props}/>
			<button type='button'>После</button>
		</KitProvider>
	</StrictMode>
);

/** Кнопка дня по началу полной даты: «среда, 16 декабря». */
const date = (name: string | RegExp) => page.getByRole('gridcell').getByRole('button', { name });
const title = () => page.getByRole('group').getByRole('button').nth(1);
const back = () => page.getByRole('button', { name: 'Назад' });
const forward = () => page.getByRole('button', { name: 'Вперёд' });
const todayLink = () => page.getByRole('button', { name: /^Сегодня/ });
const press = (keys: string) => userEvent.keyboard(keys);
const focused = () => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent;
const selected = () => [...document.querySelectorAll('[aria-selected="true"]')].map(({ textContent }) => textContent);
const texts = () => page.getByRole('gridcell').elements().map(({ textContent }) => textContent);

beforeEach(() => {
	applyTheme('classic');
	vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'], now: createDate(2026, 11, 19, 12) });
	onValueChange.mockClear();
});

afterEach(() => {
	vi.useRealTimers();
});

test('CL-1: клик выбирает день, день соседнего месяца переводит в его месяц', async () => {
	await render(calendar());

	await userEvent.click(date(/^четверг, 10 декабря/));
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(createDate(2026, 11, 10));
	expect(selected()).toEqual(['10']);

	await userEvent.click(date(/^четверг, 10 декабря/));
	expect(onValueChange).toHaveBeenCalledOnce();

	await userEvent.click(date(/^пятница, 1 января 2027/));
	expect(onValueChange).toHaveBeenLastCalledWith(createDate(2027, 0, 1));
	await expect.element(title()).toHaveTextContent('Январь 2027');
	expect(selected()).toEqual(['1']);
});

test('CL-2: заголовок ведёт к месяцам и годам, выбор возвращает обратно', async () => {
	await render(calendar());

	await userEvent.click(title());
	await expect.element(title()).toHaveTextContent('2026');
	expect(texts()).toEqual(['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек']);

	await userEvent.click(title());
	await expect.element(title()).toHaveTextContent('2020-2029');
	expect(texts()).toHaveLength(10);
	await expect.element(title()).toHaveAttribute('aria-disabled', 'true');

	await userEvent.click(date('2025'));
	await userEvent.click(date('Февраль 2025'));
	await expect.element(title()).toHaveTextContent('Февраль 2025');
	expect(onValueChange).not.toHaveBeenCalled();

	await userEvent.click(date(/^пятница, 28 февраля/));
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(createDate(2025, 1, 28));
});

test('CL-2: кнопки листают месяц, год и десять лет', async () => {
	await render(calendar());

	await userEvent.click(forward());
	await expect.element(title()).toHaveTextContent('Январь 2027');
	await userEvent.click(back());
	await userEvent.click(back());
	await expect.element(title()).toHaveTextContent('Ноябрь 2026');

	await userEvent.click(title());
	await userEvent.click(back());
	await expect.element(title()).toHaveTextContent('2025');

	await userEvent.click(title());
	await userEvent.click(forward());
	await expect.element(title()).toHaveTextContent('2030-2039');
});

test('CL-2: высота на всех уровнях одна', async () => {
	await render(calendar());
	const group = page.getByRole('group').element();
	const height = group.getBoundingClientRect().height;

	await userEvent.click(title());
	expect(group.getBoundingClientRect().height).toBe(height);
	const month = date('Март 2026').element().getBoundingClientRect();
	expect(month.height).toBeGreaterThan(60);

	await userEvent.click(title());
	expect(group.getBoundingClientRect().height).toBe(height);
});

test('CL-3: закрытые дни не выбираются, дальше границ не пролистать', async () => {
	await render(calendar({
		min: createDate(2026, 10, 20),
		max: createDate(2026, 11, 20),
		isDateDisabled: (checked) => checked.getDate() === 10 || checked.getDate() === 20
	}));

	for (const name of [/^понедельник, 21 декабря/, /^четверг, 10 декабря/]) {
		await expect.element(date(name)).toHaveAttribute('aria-disabled', 'true');
		date(name).element().dispatchEvent(new MouseEvent('click', { bubbles: true }));
	}

	expect(onValueChange).not.toHaveBeenCalled();
	await expect.element(forward()).toHaveAttribute('aria-disabled', 'true');
	forward().element().dispatchEvent(new MouseEvent('click', { bubbles: true }));
	await expect.element(title()).toHaveTextContent('Декабрь 2026');

	await userEvent.click(back());
	await expect.element(title()).toHaveTextContent('Ноябрь 2026');
	await expect.element(back()).toHaveAttribute('aria-disabled', 'true');

	await userEvent.click(title());
	await expect.element(date('Октябрь 2026')).toHaveAttribute('aria-disabled', 'true');
	// закрыт первый день месяца, а не сам месяц
	await expect.element(date('Ноябрь 2026')).not.toHaveAttribute('aria-disabled');
	await expect.element(forward()).toHaveAttribute('aria-disabled', 'true');
});

test('CL-3: без границ календарь стоит между 1900 и 2099 годами', async () => {
	const screen = await render(calendar({ value: createDate(2099, 11, 31) }));

	await expect.element(forward()).toHaveAttribute('aria-disabled', 'true');
	await screen.rerender(calendar({ value: createDate(1900, 0, 1) }));
	await expect.element(back()).toHaveAttribute('aria-disabled', 'true');
	await expect.element(forward()).not.toHaveAttribute('aria-disabled');
});

test('CL-4: ссылка внизу выбирает сегодня с любого уровня', async () => {
	await render(calendar({ defaultValue: createDate(2020, 4, 1) }));

	await expect.element(todayLink()).toHaveTextContent('19 декабря 2026 г.');
	await userEvent.click(title());
	await userEvent.click(todayLink());
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(createDate(2026, 11, 19));
	await expect.element(title()).toHaveTextContent('Декабрь 2026');

	// уже выбрано, но месяц другой: ссылка возвращает к нему
	await userEvent.click(forward());
	await userEvent.click(title());
	await userEvent.click(todayLink());
	await expect.element(title()).toHaveTextContent('Декабрь 2026');
	expect(onValueChange).toHaveBeenCalledOnce();
});

test('CL-4: сегодня вне границ недоступно, в полночь день сменяется', async () => {
	const screen = await render(calendar({ max: createDate(2026, 11, 19) }));

	await expect.element(date(/^суббота, 19 декабря/)).toHaveAttribute('aria-current', 'date');
	await expect.element(todayLink()).not.toHaveAttribute('aria-disabled');

	vi.setSystemTime(createDate(2026, 11, 20));
	vi.advanceTimersByTime(60_000);
	await expect.element(todayLink()).toHaveTextContent('20 декабря 2026 г.');
	await expect.element(todayLink()).toHaveAttribute('aria-disabled', 'true');
	await expect.element(date(/^суббота, 19 декабря/)).not.toHaveAttribute('aria-current');
	todayLink().element().dispatchEvent(new MouseEvent('click', { bubbles: true }));
	expect(onValueChange).not.toHaveBeenCalled();

	await screen.rerender(calendar({ max: createDate(2026, 11, 31) }));
	await expect.element(date(/^воскресенье, 20 декабря/)).toHaveAttribute('aria-current', 'date');
});

test('CL-5: нерабочий день красный, выбранный нерабочий как выбранный, сегодня обведено', async () => {
	await render(calendar({ defaultValue: createDate(2026, 11, 13) }));
	const background = (name: RegExp) => getComputedStyle(date(name).element()).backgroundColor;

	expect(background(/^суббота, 12 декабря/)).toBe('rgb(220, 53, 69)');
	expect(background(/^воскресенье, 13 декабря/)).toBe('rgb(63, 126, 163)');
	expect(background(/^понедельник, 14 декабря/)).toBe('rgba(0, 0, 0, 0)');
	expect(getComputedStyle(date(/^суббота, 19 декабря/).element()).outlineStyle).toBe('solid');

	await userEvent.hover(date(/^понедельник, 14 декабря/));
	await vi.waitFor(() => {
		expect(background(/^понедельник, 14 декабря/)).toBe('rgb(85, 197, 243)');
	});
});

test('CL-6: Tab ведёт на выбранный день, дальше стрелки', async () => {
	await render(calendar());

	await userEvent.click(page.getByRole('button', { name: 'До' }));
	for (let index = 0; index < 4; index++) {
		await press('{Tab}');
	}
	expect(focused()).toMatch(/^среда, 16 декабря/);

	await press('{ArrowRight}{ArrowDown}');
	expect(focused()).toMatch(/^четверг, 24 декабря/);
	await press('{Home}');
	expect(focused()).toMatch(/^понедельник, 21 декабря/);
	await press('{End}{ArrowDown}');
	expect(focused()).toMatch(/^воскресенье, 3 января 2027/);
	await press('{PageUp}');
	expect(focused()).toMatch(/^четверг, 3 декабря 2026/);
	await press('{Shift>}{PageDown}{/Shift}');
	expect(focused()).toMatch(/^пятница, 3 декабря 2027/);
	expect(onValueChange).not.toHaveBeenCalled();

	await press('{Enter}');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(createDate(2027, 11, 3));
	await press('{Tab}');
	expect(focused()).toMatch(/^Сегодня/);
	await press('{Tab}');
	expect(focused()).toBe('После');
});

test('CL-6: без значения Tab ведёт на сегодня, фокус не теряется при смене уровня и у границы', async () => {
	await render(calendar({ defaultValue: null, max: createDate(2027, 0, 10) }));

	await userEvent.click(title());
	await press('{Tab}{Tab}');
	expect(focused()).toBe('Декабрь 2026');
	await press('{ArrowLeft}{Enter}');
	expect(focused()).toMatch(/19 ноября 2026/);

	await press('{PageDown}{PageDown}{PageDown}');
	expect(focused()).toMatch(/10 января 2027/);
	await press('{ArrowRight}');
	expect(focused()).toMatch(/10 января 2027/);

	await userEvent.click(back());
	await userEvent.click(forward());
	expect(focused()).toBe('Вперёд');
});

test('CL-7: месяц и год отдают первое число', async () => {
	const screen = await render(calendar({ unit: DateUnit.Month }));

	await expect.element(todayLink()).toHaveTextContent('Декабрь 2026');
	expect(selected()).toEqual(['дек']);
	await userEvent.click(date('Март 2026'));
	expect(onValueChange).toHaveBeenLastCalledWith(createDate(2026, 2, 1));

	await screen.rerender(<Calendar key='год' unit={DateUnit.Year} onValueChange={onValueChange}/>);
	await userEvent.click(date('2023'));
	expect(onValueChange).toHaveBeenLastCalledWith(createDate(2023, 0, 1));
});

test('CL-7: закрытый месяц получает своё первое число', async () => {
	await render(calendar({ unit: DateUnit.Month, isDateDisabled: (checked) => checked.getTime() === createDate(2026, 2, 1).getTime() }));

	await expect.element(date('Март 2026')).toHaveAttribute('aria-disabled', 'true');
	await expect.element(date('Апрель 2026')).not.toHaveAttribute('aria-disabled');
});

test('CL-7: после выбора месяца фокус остаётся на нём', async () => {
	await render(calendar({ unit: DateUnit.Month }));

	await userEvent.click(date('Март 2026'));
	expect(focused()).toBe('Март 2026');
	await press('{ArrowRight}');
	expect(focused()).toBe('Апрель 2026');
});

test('CL-7: страница сменила unit', async () => {
	const screen = await render(calendar());

	await screen.rerender(calendar({ unit: DateUnit.Month }));
	await userEvent.click(date('Март 2026'));
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(createDate(2026, 2));
	await screen.rerender(calendar({ unit: DateUnit.Day }));
	expect(texts()).toHaveLength(42);
});

test('CL-8: новая дата страницы открывает свой месяц, прежняя не сбивает показанный', async () => {
	const screen = await render(calendar({ value: createDate(2026, 11, 16) }));

	await userEvent.click(forward());
	await screen.rerender(calendar({ value: createDate(2026, 11, 16) }));
	await expect.element(title()).toHaveTextContent('Январь 2027');

	await userEvent.click(title());
	await screen.rerender(calendar({ value: createDate(2025, 4, 9) }));
	await expect.element(title()).toHaveTextContent('Май 2025');
	expect(onValueChange).not.toHaveBeenCalled();

	// значением управляет страница, и она его не приняла
	await userEvent.click(date(/10 мая 2025/));
	expect(selected()).toEqual(['9']);
	expect(onValueChange).toHaveBeenCalledOnce();

	await screen.rerender(<Calendar key='другой' value={new Date('')}/>);
	expect(selected()).toEqual([]);
	await expect.element(title()).toHaveTextContent('Декабрь 2026');
});

test('CL-8: фокус на дате переживает смену даты страницей, чужой фокус календарь не забирает', async () => {
	const screen = await render(calendar({ value: createDate(2026, 11, 16) }));

	(date(/^среда, 16 декабря/).element() as HTMLElement).focus();
	await screen.rerender(calendar({ value: createDate(2025, 4, 9) }));
	expect(focused()).toContain('9 мая 2025');

	// Home на понедельнике оставляет фокус на месте
	await screen.rerender(calendar({ value: createDate(2026, 11, 14) }));
	await press('{Home}');
	expect(focused()).toContain('14 декабря 2026');
	await screen.rerender(calendar({ value: createDate(2025, 4, 9) }));
	expect(focused()).toContain('9 мая 2025');

	await userEvent.click(page.getByRole('button', { name: 'После' }));
	await screen.rerender(calendar({ value: createDate(2026, 11, 16) }));
	expect(focused()).toBe('После');

	(document.activeElement as HTMLElement).blur();
	await screen.rerender(calendar({ value: createDate(2025, 4, 9) }));
	expect(document.activeElement).toBe(document.body);
});

test('CL-10: ошибка красит рамку', async () => {
	const root = () => page.getByRole('group', { name: 'Дата' }).element();
	const example = (error: string, invalid?: boolean) => (
		<Field.Root error={error}>
			<Field.Label>Дата</Field.Label>
			<Field.Control><Calendar invalid={invalid}/></Field.Control>
		</Field.Root>
	);
	const screen = await render(example(''));
	const border = getComputedStyle(root()).borderColor;

	await screen.rerender(example('Выберите дату'));
	const red = getComputedStyle(root()).borderColor;

	expect(red).not.toBe(border);
	await screen.rerender(example('', true));
	expect(getComputedStyle(root()).borderColor).toBe(red);
});

test('CL-9: дата читается целиком, нерабочий день назван', async () => {
	await render(calendar());

	await expect.element(page.getByRole('group', { name: 'Календарь' })).toBeVisible();
	await expect.element(page.getByRole('grid', { name: 'Декабрь 2026' })).toBeVisible();
	await expect.element(page.getByRole('columnheader', { name: 'пн' })).toBeVisible();
	await expect.element(date('суббота, 12 декабря 2026 г., нерабочий день')).toBeVisible();
	await expect.element(page.getByRole('gridcell', { selected: true })).toHaveTextContent('16');
});

test('подпись поля называет календарь и ведёт на выбранный день, правка снимает ошибку', async () => {
	const onErrorClear = vi.fn();

	await render(
		<Field.Root error='Выберите день' onErrorClear={onErrorClear}>
			<Field.Label>Дата выезда</Field.Label>
			<Field.Control><Calendar defaultValue={createDate(2026, 11, 16)}/></Field.Control>
		</Field.Root>
	);

	await expect.element(page.getByRole('group', { name: 'Дата выезда' })).toBeVisible();
	await userEvent.click(page.getByText('Дата выезда'));
	expect(focused()).toMatch(/^среда, 16 декабря/);
	await press('{ArrowRight} ');
	expect(onErrorClear).toHaveBeenCalledOnce();
});

test('недоступный календарь не принимает ни клики, ни фокус', async () => {
	const screen = await render(calendar({ disabled: true }));

	expect(page.getByRole('group').getByRole('button').elements().every((button) => button.matches(':disabled'))).toBe(true);

	await screen.rerender(<fieldset disabled><Calendar defaultValue={createDate(2026, 11, 16)}/></fieldset>);
	const element = page.getByRole('group', { name: 'Календарь' }).element();
	expect(getComputedStyle(element).opacity).toBe('0.65');
});

test('смена языка меняет названия', async () => {
	await render(<KitProvider locale='en'><Calendar defaultValue={createDate(2026, 11, 16)}/></KitProvider>);

	await expect.element(page.getByRole('button', { name: 'Wednesday, December 16, 2026' })).toBeVisible();
	await expect.element(page.getByRole('grid', { name: 'December 2026' })).toBeVisible();
	await expect.element(page.getByRole('group', { name: 'Calendar' })).toBeVisible();
});
