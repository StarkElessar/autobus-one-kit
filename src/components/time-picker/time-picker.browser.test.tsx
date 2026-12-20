import '#styles/tokens.css';

import { type ComponentProps, type ReactNode, StrictMode, useState } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { createDate } from '#internal/date/date';
import { applyTheme } from '#storybook/themes';

import { TimePicker } from './index';

const onValueChange = vi.fn();
const onOpenChange = vi.fn();
const onSubmit = vi.fn();

const field = () => page.getByRole('combobox');
const input = () => field().element() as HTMLInputElement;
const button = () => page.getByRole('button', { name: 'Показать список' });
const listBox = () => page.getByRole('listbox');
const option = (name: string) => page.getByRole('option', { name, exact: true });
const options = () => page.getByRole('option').elements().map(({ textContent }) => textContent);
const active = () => document.getElementById(input().getAttribute('aria-activedescendant') ?? '')?.textContent;
const press = (keys: string) => userEvent.keyboard(keys);
const last = () => onValueChange.mock.lastCall?.[0] as Date | null | undefined;

type Props = Partial<ComponentProps<typeof TimePicker>>;

const form = (children: ReactNode) => (
	<StrictMode>
		<form
			style={{ inlineSize: 240 }}
			onSubmit={(event) => {
				event.preventDefault();
				onSubmit();
			}}
		>
			{children}
			<input aria-label='Дальше' style={{ marginBlockStart: 300 }}/>
			<button type='submit'>Сохранить</button>
		</form>
	</StrictMode>
);

const example = (props: Props = {}) => form(
	<TimePicker aria-label='Время' onValueChange={onValueChange} onOpenChange={onOpenChange} {...props}/>
);

const enter = async (text: string) => {
	await field().fill(text);
	await userEvent.tab();
};

beforeEach(async () => {
	applyTheme('classic');
	vi.clearAllMocks();
	vi.useFakeTimers({ toFake: ['Date'], now: createDate(2026, 11, 19, 12) });
	await page.viewport(1000, 700);
});

afterEach(() => {
	vi.useRealTimers();
});

test('TP-1: записи времени', async () => {
	await render(example());

	for (const text of ['9:30', '09:30', '930', '0930', '9.30', '9,30', '9-30', '9 30', ' 9:30 ', '9:30:15']) {
		await enter(text);
		await expect.element(field()).toHaveValue('09:30');
	}

	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(createDate(2026, 11, 19, 9, 30));
	await enter('9');
	await expect.element(field()).toHaveValue('09:00');

	await enter('25:00');
	await expect.element(field()).toHaveValue('25:00');
	expect(last()).toBeNull();
	expect(input().validationMessage).toBe('Неверное время');
});

test('TP-2: день остаётся, даже если время сначала набрали неверно', async () => {
	await render(example({ defaultValue: createDate(2025, 2, 8, 10, 15) }));

	await enter('11:00');
	expect(last()).toEqual(createDate(2025, 2, 8, 11));
	await enter('25:00');
	expect(last()).toBeNull();
	await enter('26:00');
	await enter('15:00');
	expect(last()).toEqual(createDate(2025, 2, 8, 15));

	// поле очистили: день больше не известен
	await enter('');
	await enter('16:00');
	expect(last()).toEqual(createDate(2026, 11, 19, 16));
});

test('TP-2: страница сменила дату: время встаёт в её день', async () => {
	const screen = await render(example({ value: createDate(2025, 2, 8, 10) }));

	await screen.rerender(example({ value: createDate(2025, 4, 1, 10) }));
	await enter('10:00');
	expect(onValueChange).not.toHaveBeenCalled();
	await enter('11:00');
	expect(last()).toEqual(createDate(2025, 4, 1, 11));

	// в другой записи времени нет: день прошлой к ней не относится
	await screen.rerender(example({ value: null }));
	await enter('25:00');
	await screen.rerender(example({ value: createDate(2025, 6, 7, 10) }));
	await enter('25:00');
	await screen.rerender(example({ value: null }));
	await screen.rerender(example({ value: createDate(2025, 8, 9, 10) }));
	await screen.rerender(example({ value: null }));
	await enter('12:00');
	expect(last()).toEqual(createDate(2026, 11, 19, 12));
});

test('DT-7: страница показала другую запись: набранное и отмеченное к ней не относятся', async () => {
	const screen = await render(example({ value: createDate(2025, 2, 8, 9) }));

	// время то же, день другой
	await field().fill('11:00');
	await screen.rerender(example({ value: createDate(2025, 2, 9, 9) }));
	await expect.element(field()).toHaveValue('09:00');
	await userEvent.tab();

	await userEvent.click(field());
	await press('{ArrowDown}');
	expect(active()).toBe('09:30');
	await screen.rerender(example({ value: createDate(2025, 2, 9, 14) }));
	expect(active()).toBe('14:00');
	await press('{ArrowDown}');
	await screen.rerender(example({ value: createDate(2025, 2, 10, 14) }));
	expect(active()).toBe('14:00');
	await press('{Enter}');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('TP-2: то же время не меняет секунды', async () => {
	await render(example({ value: createDate(2025, 2, 8, 10, 15, 42) }));

	await enter('1015');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('TP-3: список открыт на времени из поля, шаг 30 минут', async () => {
	await render(example({ defaultValue: createDate(2026, 11, 19, 14, 30) }));

	await userEvent.click(field());
	await expect.element(option('14:30')).toHaveAttribute('aria-selected', 'true');
	await expect.element(option('14:30')).toBeInViewport();
	await expect.element(option('14:30')).toHaveAttribute('aria-setsize', '48');
	expect(active()).toBe('14:30');
});

test('TP-3: времени в списке нет: отмечен ближайший, уход и Enter его не берут', async () => {
	const value = createDate(2026, 11, 19, 9, 5);

	await render(example({ value }));
	await userEvent.click(field());
	expect(active()).toBe('09:00');
	await expect.element(page.getByRole('option', { selected: true })).not.toBeInTheDocument();
	await press('{Enter}');
	await expect.element(listBox()).not.toBeInTheDocument();
	expect(onSubmit).not.toHaveBeenCalled();

	await userEvent.click(field());
	await userEvent.tab();
	await expect.element(listBox()).not.toBeInTheDocument();
	await expect.element(field()).toHaveValue('09:05');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('TP-3: шаг задаёт step', async () => {
	await render(example({ step: 15 }));

	await userEvent.click(button());
	expect(options().slice(0, 3)).toEqual(['00:00', '00:15', '00:30']);
	await expect.element(field()).toHaveFocus();
	await userEvent.click(button());
	await expect.element(listBox()).not.toBeInTheDocument();
	expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
});

test('TP-4: стрелки открывают список и ходят по нему, Enter, Tab и клик мимо берут пункт', async () => {
	await render(example({ defaultValue: createDate(2026, 11, 19, 9, 5) }));

	await userEvent.tab();
	await expect.element(listBox()).not.toBeInTheDocument();
	await press('{ArrowDown}');
	await expect.element(listBox()).toBeVisible();
	expect(onValueChange).not.toHaveBeenCalled();
	await press('{ArrowDown}{Enter}');
	expect(last()).toEqual(createDate(2026, 11, 19, 9, 30));
	expect(onSubmit).not.toHaveBeenCalled();
	await expect.element(listBox()).not.toBeInTheDocument();

	await press('{ArrowUp}{ArrowUp}');
	await userEvent.tab();
	expect(last()).toEqual(createDate(2026, 11, 19, 9));

	await userEvent.click(field());
	await press('{ArrowDown}{ArrowDown}');
	await userEvent.click(page.getByLabelText('Дальше'));
	expect(last()).toEqual(createDate(2026, 11, 19, 10));
	await expect.element(field()).toHaveValue('10:00');

	await userEvent.click(field());
	await press('{ArrowDown}{Escape}');
	await userEvent.click(field());
	await press('{ArrowDown}{Alt>}{ArrowUp}{/Alt}');
	await expect.element(listBox()).not.toBeInTheDocument();
	await userEvent.tab();
	expect(onValueChange).toHaveBeenCalledTimes(3);
});

test('TP-4: клик выбирает, отметка идёт за набором', async () => {
	await render(example());

	await userEvent.click(field());
	await press('1610');
	expect(active()).toBe('16:00');
	await expect.element(option('16:00')).toBeInViewport();
	await userEvent.click(option('16:30'));
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(createDate(2026, 11, 19, 16, 30));
	await expect.element(field()).toHaveValue('16:30');
	await expect.element(field()).toHaveFocus();

	// набранное после стрелок важнее отмеченного
	await press('{ArrowDown}{ArrowDown}{ControlOrMeta>}a{/ControlOrMeta}8:15{Enter}');
	expect(last()).toEqual(createDate(2026, 11, 19, 8, 15));
});

test('TP-4: поле только для чтения список не открывает', async () => {
	await render(example({ readOnly: true, defaultValue: createDate(2026, 11, 19, 9) }));

	await userEvent.click(field());
	await press('{ArrowDown}');
	await expect.element(listBox()).not.toBeInTheDocument();
	await expect.element(button()).toBeDisabled();
});

test('TP-5: пропавшего весной часа нет', async () => {
	// пояс браузера в тесте не сменить: 02:00-03:00 считаем пропавшими сами
	// eslint-disable-next-line @typescript-eslint/unbound-method -- вызывается через call
	const setHours = Date.prototype.setHours;

	vi.spyOn(Date.prototype, 'setHours').mockImplementation(function shift(this: Date, hours, minutes = 0, ...more) {
		const isLost = this.getMonth() === 2 && this.getDate() === 29 && minutes >= 120 && minutes < 180;

		return setHours.call(this, hours, isLost ? minutes + 60 : minutes, ...more);
	});
	await render(example({ defaultValue: createDate(2026, 2, 29, 1) }));

	await userEvent.click(field());
	expect(options().slice(2, 5)).toEqual(['01:00', '01:30', '03:00']);
	await enter('02:30');
	expect(input().checkValidity()).toBe(false);
});

test('страница хранит значение сама', async () => {
	const Controlled = () => {
		const [value, setValue] = useState<Date | null>(createDate(2025, 2, 8, 10));

		return <TimePicker aria-label='Время' value={value} onValueChange={setValue}/>;
	};

	await render(form(<Controlled/>));
	await enter('25');
	await expect.element(field()).toHaveValue('25');
	await enter('1130');
	await expect.element(field()).toHaveValue('11:30');
});
