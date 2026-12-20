import '#styles/tokens.css';

import { type ComponentProps, StrictMode } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Field } from '#components/field';
import { KitProvider } from '#components/kit-provider';
import { createDate } from '#internal/date/date';
import { applyTheme } from '#storybook/themes';

import { MultiCalendar } from './index';

const onValueChange = vi.fn();
const december = (day: number) => createDate(2026, 11, day);

const calendar = (props: ComponentProps<typeof MultiCalendar> = {}) => (
	<StrictMode>
		<KitProvider isNonWorkingDay={(date) => date.getDay() % 6 === 0}>
			<MultiCalendar onValueChange={onValueChange} {...props}/>
			<button type='button'>После</button>
		</KitProvider>
	</StrictMode>
);

const date = (name: RegExp) => page.getByRole('gridcell').getByRole('button', { name });
const title = () => page.getByRole('group').getByRole('button').nth(1);
const week = (number: number) => page.getByRole('button', { name: `Неделя ${String(number)}`, exact: true });
const weekday = (name: string) => page.getByRole('button', { name, exact: true });
const press = (keys: string) => userEvent.keyboard(keys);
const selected = () => [...document.querySelectorAll('[aria-selected="true"]')].map(({ textContent }) => textContent);
const lastDays = () => (onValueChange.mock.lastCall?.[0] as Date[] | undefined)?.map((day) => day.getDate());
const focusDay = (name: RegExp) => {
	(date(name).element() as HTMLElement).focus();
};

beforeEach(() => {
	applyTheme('classic');
	vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'], now: createDate(2026, 11, 19, 12) });
	onValueChange.mockClear();
});

afterEach(() => {
	vi.useRealTimers();
});

test('MC-1: клик добавляет и убирает день, дни приходят по порядку', async () => {
	// порядок страницы любой, повторы и не даты не мешают
	await render(calendar({ defaultValue: [december(16), december(9), december(9), new Date('')] }));
	expect(selected()).toEqual(['9', '16']);

	await userEvent.click(date(/^четверг, 10 декабря/));
	expect(onValueChange).toHaveBeenLastCalledWith([december(9), december(10), december(16)]);
	await userEvent.click(date(/^среда, 16 декабря/));
	expect(onValueChange).toHaveBeenLastCalledWith([december(9), december(10)]);
	// Ctrl не нужен, но и не мешает
	await userEvent.click(date(/^вторник, 1 декабря/), { modifiers: ['Shift'] });
	expect(lastDays()).toEqual([1, 9, 10]);
	expect(selected()).toEqual(['1', '9', '10']);
	expect(onValueChange).toHaveBeenCalledTimes(3);
	await expect.element(page.getByRole('grid')).toHaveAttribute('aria-multiselectable', 'true');
});

test('MC-1: время у дат страницы не важно', async () => {
	await render(calendar({ defaultValue: [createDate(2026, 11, 9, 15, 30)] }));

	await userEvent.click(date(/^среда, 9 декабря/));
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith([]);
});

test('MC-2: номер недели переключает дни недели, соседний месяц не трогает', async () => {
	await render(calendar({ defaultValue: [december(1)] }));

	// 30 ноября стоит в той же неделе
	await userEvent.click(week(49));
	expect(lastDays()).toEqual([1, 2, 3, 4, 5, 6]);
	await userEvent.click(week(49));
	expect(lastDays()).toEqual([]);

	// в последней строке этого месяца дней нет
	await userEvent.click(week(1));
	expect(onValueChange).toHaveBeenCalledTimes(2);
});

test('MC-2: день недели переключает столбец, закрытые дни пропускает', async () => {
	await render(calendar({ max: december(25), isDateDisabled: (day) => day.getDate() === 14 }));

	await userEvent.click(weekday('понедельник'));
	expect(lastDays()).toEqual([7, 21]);
	await userEvent.click(date(/^понедельник, 7 декабря/));
	await userEvent.click(weekday('понедельник'));
	expect(lastDays()).toEqual([7, 21]);
	await userEvent.click(weekday('понедельник'));
	expect(lastDays()).toEqual([]);
});

test('MC-3: день соседнего месяца выбирается, месяц не листается', async () => {
	await render(calendar());

	await userEvent.click(date(/^пятница, 1 января 2027/));
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith([createDate(2027, 0, 1)]);
	await expect.element(title()).toHaveTextContent('Декабрь 2026');
	expect(selected()).toEqual(['1']);
});

test('MC-4: клавиши переключают день, неделю и день недели', async () => {
	await render(calendar());

	focusDay(/^суббота, 19 декабря/);
	await press('{ArrowLeft}{ }');
	expect(lastDays()).toEqual([18]);
	await press('{Enter}');
	expect(lastDays()).toEqual([]);
	await press('{Shift>}{ }{/Shift}');
	expect(lastDays()).toEqual([14, 15, 16, 17, 18, 19, 20]);
	await press('{Shift>}{Enter}{/Shift}');
	expect(lastDays()).toEqual([]);
	await press('{Control>}{Enter}{/Control}');
	expect(lastDays()).toEqual([4, 11, 18, 25]);
	await press('{Control>}{ }{/Control}');
	expect(lastDays()).toEqual([]);
	expect(onValueChange).toHaveBeenCalledTimes(6);
});

test('MC-4: после клика по соседнему месяцу стрелки идут от этого дня', async () => {
	await render(calendar({ defaultValue: [december(16)] }));

	await userEvent.click(date(/^пятница, 1 января 2027/));
	await press('{ArrowRight}{Enter}');
	expect(onValueChange).toHaveBeenLastCalledWith([december(16), createDate(2027, 0, 1), createDate(2027, 0, 2)]);
	await expect.element(title()).toHaveTextContent('Январь 2027');

	// заголовок ряда получает фокус от мыши, стрелки и с него ведут по дням
	await userEvent.click(week(2));
	await press('{ArrowRight}');
	expect(document.activeElement?.textContent).toBe('3');
});

test('MC-4: Tab обходит заголовки рядов', async () => {
	await render(calendar());

	focusDay(/^суббота, 19 декабря/);
	await userEvent.tab();
	await expect.element(page.getByRole('button', { name: 'После' })).toHaveFocus();
	await userEvent.tab({ shift: true });
	await userEvent.tab({ shift: true });
	await expect.element(page.getByRole('button', { name: 'Вперёд' })).toHaveFocus();
});

test('MC-5: какой месяц виден', async () => {
	const screen = await render(calendar({ value: [createDate(2026, 4, 20), createDate(2026, 2, 8)] }));

	await expect.element(title()).toHaveTextContent('Март 2026');
	await screen.rerender(calendar({ value: [createDate(2026, 7, 1)] }));
	await expect.element(title()).toHaveTextContent('Март 2026');
	await screen.rerender(calendar({ value: [], month: createDate(2026, 5, 10) }));
	await expect.element(title()).toHaveTextContent('Июнь 2026');

	// тот же месяц новым объектом не сбивает то, до чего долистали
	await userEvent.click(page.getByRole('button', { name: 'Вперёд' }));
	await screen.rerender(calendar({ value: [], month: createDate(2026, 5, 10) }));
	await expect.element(title()).toHaveTextContent('Июль 2026');
});

test('MC-5: без выбранных дней виден сегодняшний месяц', async () => {
	await render(calendar());
	await expect.element(title()).toHaveTextContent('Декабрь 2026');
});

test('MC-5: страница сменила month, фокус остался в календаре', async () => {
	const screen = await render(calendar({ month: december(1) }));

	focusDay(/19 декабря 2026/);
	await screen.rerender(calendar({ month: createDate(2027, 2, 1) }));
	expect(document.activeElement?.getAttribute('aria-label')).toContain('1 марта 2027');
	await press('{ArrowRight}');
	expect(document.activeElement?.getAttribute('aria-label')).toContain('2 марта 2027');
});

test('FD-1: ошибка поля красит рамку', async () => {
	await render(<Field.Root error='Выберите дни'><Field.Control>{calendar()}</Field.Control></Field.Root>);
	await expect.element(page.getByRole('group').first()).toHaveAttribute('data-invalid');
});

test('MC-6: только для чтения', async () => {
	await render(calendar({ readOnly: true, defaultValue: [december(9)] }));

	await userEvent.click(date(/^четверг, 10 декабря/));
	focusDay(/^среда, 9 декабря/);
	await press('{ArrowRight}{ }{Shift>}{Enter}{/Shift}');
	expect(onValueChange).not.toHaveBeenCalled();
	expect(selected()).toEqual(['9']);
	await expect.element(week(50)).not.toBeInTheDocument();
	await expect.element(page.getByRole('rowheader', { name: '50' })).toBeVisible();
	await expect.element(page.getByRole('grid')).toHaveAttribute('aria-readonly', 'true');

	await userEvent.click(page.getByRole('button', { name: 'Назад' }));
	await expect.element(title()).toHaveTextContent('Ноябрь 2026');
});

test('MC-7: вид дня задаёт страница', async () => {
	await render(calendar({
		getDayProps: (day) => day.getDate() === 10 || day.getMonth() === 9
			? { style: { backgroundColor: 'rgb(1, 2, 3)' }, className: 'night', title: 'Ночная смена', children: <b>10 / 3</b> }
			: undefined
	}));

	const night = date(/^четверг, 10 декабря 2026 г\., Ночная смена$/);

	await expect.element(night).toHaveTextContent('10 / 3');
	await expect.element(night).toHaveStyle({ backgroundColor: 'rgb(1, 2, 3)' });
	await expect.element(night).toHaveClass('night');
	await expect.element(night).toHaveAttribute('title', 'Ночная смена');
	await userEvent.click(title());
	await expect.element(page.getByRole('gridcell').nth(9)).toHaveTextContent('окт');
	await expect.element(page.getByRole('rowheader')).not.toBeInTheDocument();
	await userEvent.click(date(/^Октябрь 2026$/));
	await expect.element(title()).toHaveTextContent('Октябрь 2026');
});

test('MC-8: номера недель, подписи «сегодня» нет', async () => {
	await render(calendar());

	expect(page.getByRole('rowheader').elements().map(({ textContent }) => textContent)).toEqual(['49', '50', '51', '52', '53', '1']);
	await expect.element(page.getByRole('button', { name: /^Сегодня/ })).not.toBeInTheDocument();
});

test('в Field: подпись и правка', async () => {
	const onErrorClear = vi.fn();

	await render(
		<Field.Root error='Выберите дни' onErrorClear={onErrorClear}>
			<Field.Label>Дни рейса</Field.Label>
			<Field.Control><MultiCalendar/></Field.Control>
		</Field.Root>
	);
	await expect.element(page.getByRole('group', { name: 'Дни рейса' })).toBeVisible();
	await userEvent.click(page.getByText('Дни рейса'));
	expect(document.activeElement?.textContent).toBe('19');
	await userEvent.click(week(50));
	expect(onErrorClear).toHaveBeenCalledOnce();
});

test('недоступный календарь', async () => {
	await render(calendar({ disabled: true }));

	await expect.element(week(50)).toBeDisabled();
	await expect.element(date(/^четверг, 10 декабря/)).toBeDisabled();
});
