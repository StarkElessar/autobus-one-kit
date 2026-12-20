import '#styles/tokens.css';

import { type ComponentProps, type ReactNode, StrictMode, useState } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Field } from '#components/field';
import { Input } from '#components/input';
import { createDate } from '#internal/date/date';
import { applyTheme } from '#storybook/themes';

import { DatePicker } from './index';

const onValueChange = vi.fn();
const onOpenChange = vi.fn();
const onSubmit = vi.fn();

const field = () => page.getByLabelText('Дата', { exact: true });
const input = () => field().element() as HTMLInputElement;
const button = () => page.getByRole('button', { name: 'Показать календарь' });
const calendar = () => page.getByRole('group', { name: 'Календарь' });
const day = (name: string | RegExp) => page.getByRole('gridcell').getByRole('button', { name });
const title = () => calendar().getByRole('button').nth(1);
const press = (keys: string) => userEvent.keyboard(keys);
const selection = () => input().value.slice(input().selectionStart ?? 0, input().selectionEnd ?? 0);
const last = () => onValueChange.mock.lastCall?.[0] as Date | null | undefined;

type Props = Partial<ComponentProps<typeof DatePicker>>;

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
			<input aria-label='Дальше' style={{ marginBlockStart: 400 }}/>
			<button type='submit'>Сохранить</button>
		</form>
	</StrictMode>
);

const example = (props: Props = {}) => form(
	<DatePicker aria-label='Дата' onValueChange={onValueChange} onOpenChange={onOpenChange} {...props}/>
);

/** Набирает текст и уходит с поля. */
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

test('DT-1: набранное уходит один раз, по Enter или при уходе, и переписывается в обычный вид', async () => {
	await render(example());

	await userEvent.tab();
	await press('1.2.26');
	expect(onValueChange).not.toHaveBeenCalled();
	await press('{Enter}');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(createDate(2026, 1, 1));
	expect(onSubmit).toHaveBeenCalledOnce();
	await expect.element(field()).toHaveValue('01.02.2026');
	await userEvent.tab();
	expect(onValueChange).toHaveBeenCalledOnce();

	await enter('05022026');
	expect(last()).toEqual(createDate(2026, 1, 5));
	await enter('5.2.2026');
	expect(onValueChange).toHaveBeenCalledTimes(2);

	await enter('');
	expect(last()).toBeNull();
	await enter('   ');
	await expect.element(field()).toHaveValue('');
	expect(onValueChange).toHaveBeenCalledTimes(3);
});

test('DT-1: тот же день с другим временем значение не меняет', async () => {
	await render(example({ value: createDate(2026, 1, 1, 10, 30) }));

	await enter('1.2.2026');
	expect(onValueChange).not.toHaveBeenCalled();
	await expect.element(field()).toHaveValue('01.02.2026');
});

test('DT-2: неверный текст остаётся, значение null, правка убирает ошибку', async () => {
	await render(example({ defaultValue: createDate(2026, 1, 1) }));
	const isRed = () => input().parentElement?.hasAttribute('data-invalid');

	await enter('29.02.2025');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(null);
	await expect.element(field()).toHaveValue('29.02.2025');
	expect(isRed()).toBe(true);

	await userEvent.click(field());
	await userEvent.tab();
	expect(onValueChange).toHaveBeenCalledOnce();
	expect(isRed()).toBe(true);

	await userEvent.click(field());
	await press('{End}{Backspace}');
	expect(isRed()).toBe(false);
	await press('4{Enter}');
	expect(last()).toEqual(createDate(2024, 1, 29));
	await expect.element(field()).toHaveValue('29.02.2024');
});

test('DT-2: внутри Field виден текст ошибки, подсвечен только этот контрол, ошибка страницы важнее', async () => {
	const row = (error?: string) => form(
		<Field.Root error={error}>
			<Field.Label>Выезд</Field.Label>
			<Field.Control>
				<DatePicker aria-label='Дата'/>
				<Input aria-label='Рейс'/>
			</Field.Control>
			<Field.Error data-testid='error'/>
		</Field.Root>
	);
	const screen = await render(row());
	const error = page.getByTestId('error');

	await enter('31.02.2026');
	await expect.element(error).toHaveTextContent('Неверная дата');
	expect(page.getByLabelText('Рейс').element().parentElement).not.toHaveAttribute('data-invalid');

	await screen.rerender(row('Укажите выезд'));
	await expect.element(error).toHaveTextContent('Укажите выезд');

	await screen.rerender(row());
	await enter('01.02.2026');
	await expect.element(error).not.toBeInTheDocument();
});

test('DT-3: браузер не отправляет форму с неверной датой', async () => {
	await render(example());

	await userEvent.tab();
	await press('31.02.2026{Enter}');
	expect(onSubmit).not.toHaveBeenCalled();
	expect(input().form?.checkValidity()).toBe(false);
	expect(input().validationMessage).toBe('Неверная дата');

	await press('{ControlOrMeta>}a{/ControlOrMeta}28.02.2026{Enter}');
	expect(onSubmit).toHaveBeenCalledOnce();
});

test('DT-4: фокус выделяет всё, следующий клик ставит курсор', async () => {
	await render(example({ defaultValue: createDate(2026, 1, 1) }));

	await userEvent.tab();
	expect(selection()).toBe('01.02.2026');
	await userEvent.tab();

	await userEvent.click(field(), { position: { x: 20, y: 10 } });
	expect(selection()).toBe('01.02.2026');
	await userEvent.click(field(), { position: { x: 20, y: 10 } });
	expect(selection()).toBe('');
	await userEvent.click(field(), { position: { x: 40, y: 10 } });
	expect(selection()).toBe('');

	await userEvent.tab();
	await userEvent.click(button());
	expect(selection()).toBe('01.02.2026');
});

test('DT-4: мышь сдвинулась во время клика: выделено всё, а при выделении мышью только её часть', async () => {
	await render(example({ defaultValue: createDate(2026, 1, 1) }));

	const drag = async (distance: number) => {
		input().dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: 50 }));
		input().focus();
		// так выделяет сам браузер
		input().setSelectionRange(0, 4);
		input().dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 50 + distance }));
		const result = selection();

		await userEvent.tab();

		return result;
	};

	expect(await drag(2)).toBe('01.02.2026');
	expect(await drag(-40)).toBe('01.0');
});

test('DT-5: клик открывает, кнопка открывает и закрывает, фокус всё время в поле', async () => {
	await render(example());

	await userEvent.tab();
	await expect.element(field()).toHaveFocus();
	await expect.element(calendar()).not.toBeInTheDocument();

	await userEvent.click(field());
	await expect.element(calendar()).toBeVisible();
	await userEvent.click(field());
	await expect.element(calendar()).toBeVisible();
	await expect.element(button()).toHaveAttribute('aria-controls', calendar().element().id);

	await userEvent.click(button());
	await expect.element(calendar()).not.toBeInTheDocument();
	await userEvent.click(button());
	await userEvent.click(title());
	await expect.element(field()).toHaveFocus();

	await userEvent.tab();
	await expect.element(calendar()).not.toBeInTheDocument();
	await expect.element(page.getByLabelText('Дальше')).toHaveFocus();
	expect(onOpenChange.mock.calls).toEqual([[true], [false], [true], [false]]);
});

test('DT-5: клик мимо закрывает и принимает набранное', async () => {
	await render(example());

	await userEvent.click(field());
	await press('01.02.2026');
	await userEvent.click(page.getByLabelText('Дальше'));
	await expect.element(calendar()).not.toBeInTheDocument();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(createDate(2026, 1, 1));
});

test('DT-5: недоступное поле и поле только для чтения не открываются', async () => {
	const screen = await render(example({ readOnly: true, defaultValue: createDate(2026, 1, 1) }));

	await userEvent.click(field());
	await expect.element(calendar()).not.toBeInTheDocument();
	await expect.element(button()).toBeDisabled();

	await screen.rerender(example({ defaultValue: createDate(2026, 1, 1) }));
	await userEvent.click(field());
	await expect.element(calendar()).toBeVisible();
	await screen.rerender(example({ disabled: true, defaultValue: createDate(2026, 1, 1) }));
	await expect.element(calendar()).not.toBeInTheDocument();
	await expect.element(button()).toBeDisabled();
});

test('DT-6: при открытом календаре Enter принимает, форму отправляет следующий, Esc только закрывает', async () => {
	await render(example());

	await userEvent.click(field());
	await press('01.02.2026{Enter}');
	expect(onValueChange).toHaveBeenCalledOnce();
	expect(onSubmit).not.toHaveBeenCalled();
	await expect.element(calendar()).not.toBeInTheDocument();
	await press('{Enter}');
	expect(onSubmit).toHaveBeenCalledOnce();

	await userEvent.click(field());
	await press('{ControlOrMeta>}a{/ControlOrMeta}05.02{Escape}');
	await expect.element(calendar()).not.toBeInTheDocument();
	await expect.element(field()).toHaveValue('05.02');
	expect(onValueChange).toHaveBeenCalledOnce();
});

test('DT-7: другое значение страницы заменяет набранное и снимает ошибку, прежнее не трогает', async () => {
	const screen = await render(example({ value: null }));

	await enter('31.02.2026');
	await screen.rerender(example({ value: null }));
	await expect.element(field()).toHaveValue('31.02.2026');

	await screen.rerender(example({ value: createDate(2026, 4, 9) }));
	await expect.element(field()).toHaveValue('09.05.2026');
	expect(input().checkValidity()).toBe(true);

	await field().fill('10.05');
	await screen.rerender(example({ value: createDate(2026, 4, 9) }));
	await expect.element(field()).toHaveValue('10.05');
	await screen.rerender(example({ value: createDate(2026, 5, 1) }));
	await userEvent.tab();
	await expect.element(field()).toHaveValue('01.06.2026');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('DT-7: страница не приняла новую дату, в поле остаётся её значение', async () => {
	await render(example({ value: createDate(2026, 4, 9) }));

	await enter('01.02.2026');
	expect(onValueChange).toHaveBeenCalledOnce();
	await expect.element(field()).toHaveValue('09.05.2026');
	await enter('31.02.2026');
	await expect.element(field()).toHaveValue('09.05.2026');
	expect(input().checkValidity()).toBe(true);
});

test('DT-7: страница хранит значение сама', async () => {
	const Controlled = () => {
		const [value, setValue] = useState<Date | null>(createDate(2026, 4, 9));

		return <DatePicker aria-label='Дата' value={value} onValueChange={setValue}/>;
	};

	await render(form(<Controlled/>));
	await enter('31.02.2026');
	await expect.element(field()).toHaveValue('31.02.2026');
	expect(input().checkValidity()).toBe(false);
	await enter('1.3.2026');
	await expect.element(field()).toHaveValue('01.03.2026');
});

test('DT-8: переключение в другое окно набранное не принимает и не выделяет', async () => {
	await render(example());

	await userEvent.click(field());
	await press('01.0');
	// поле при этом остаётся активным элементом
	input().dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
	input().dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
	expect(input().checkValidity()).toBe(true);
	await expect.element(calendar()).toBeVisible();
	expect(selection()).toBe('');
	await press('2.2026{Enter}');
	expect(last()).toEqual(createDate(2026, 1, 1));
});

test('DP-1: записи даты', async () => {
	await render(example());

	for (const text of [
		'02.01.2026',
		'02012026',
		'2.1.26',
		'020126',
		'02,01,2026',
		'02-01-2026',
		'02/01/2026',
		'02 01 2026',
		' 02.01.2026 ',
		'2026-01-02',
		'02.01.2026 10:30'
	]) {
		await enter(text);
		await expect.element(field()).toHaveValue('02.01.2026');
	}

	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(createDate(2026, 0, 2));
});

test('DP-2: год из двух цифр', async () => {
	await render(example());

	await enter('01.01.46');
	await expect.element(field()).toHaveValue('01.01.2046');
	await enter('01.01.47');
	await expect.element(field()).toHaveValue('01.01.1947');
});

test('DP-3: открытый календарь идёт за набором', async () => {
	await render(example({ defaultValue: createDate(2026, 4, 9) }));
	const selected = page.getByRole('gridcell', { selected: true });

	await userEvent.click(field());
	await expect.element(title()).toHaveTextContent('Май 2026');
	await expect.element(selected).toHaveTextContent('9');

	await press('01.02');
	await expect.element(title()).toHaveTextContent('Май 2026');
	await expect.element(selected).not.toBeInTheDocument();
	await press('.2027');
	await expect.element(title()).toHaveTextContent('Февраль 2027');
	await expect.element(selected).toHaveTextContent('1');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('DP-4: выбор закрывает календарь и заменяет неверный текст, повторный выбор тоже закрывает', async () => {
	await render(example());

	await enter('31.02.2026');
	await userEvent.click(field());
	await userEvent.click(day(/10 декабря/));
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(createDate(2026, 11, 10));
	await expect.element(calendar()).not.toBeInTheDocument();
	await expect.element(field()).toHaveFocus();
	await expect.element(field()).toHaveValue('10.12.2026');
	expect(input().checkValidity()).toBe(true);

	await userEvent.click(field());
	await userEvent.click(day(/10 декабря/));
	await expect.element(calendar()).not.toBeInTheDocument();
	await userEvent.click(field());
	await userEvent.click(page.getByRole('button', { name: /^Сегодня/ }));
	await expect.element(field()).toHaveValue('19.12.2026');
	expect(onValueChange).toHaveBeenCalledTimes(2);
});

test('DP-5: стрелки двигают курсор и календарь не открывают', async () => {
	await render(example({ defaultValue: createDate(2026, 4, 9) }));

	await userEvent.tab();
	await press('{ArrowDown}{Alt>}{ArrowDown}{/Alt}');
	await expect.element(calendar()).not.toBeInTheDocument();

	await userEvent.click(field());
	await press('{Home}{ArrowRight}{ArrowRight}');
	expect(input().selectionStart).toBe(2);
	await press('{ArrowDown}{PageDown}');
	await expect.element(title()).toHaveTextContent('Май 2026');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('DP-6: дата вне границ и закрытая дата неверные', async () => {
	await render(example({
		min: createDate(2026, 4, 10, 15),
		max: createDate(2026, 4, 20),
		isDateDisabled: (date) => date.getDay() === 0
	}));

	for (const text of ['09.05.2026', '21.05.2026', '17.05.2026']) {
		await enter(text);
		expect(input().checkValidity()).toBe(false);
	}

	expect(onValueChange).not.toHaveBeenCalled();
	await enter('11.05.2026');
	expect(last()).toEqual(createDate(2026, 4, 11));
	await userEvent.click(field());
	await expect.element(day(/21 мая/)).toHaveAttribute('aria-disabled', 'true');
	await expect.element(day(/17 мая/)).toHaveAttribute('aria-disabled', 'true');
});

test('DP-6: без границ читаются годы с 1900 по 2099', async () => {
	await render(example());

	await enter('31.12.1899');
	expect(input().checkValidity()).toBe(false);
	await enter('01.01.2100');
	expect(input().checkValidity()).toBe(false);
	await enter('31.12.2099');
	expect(last()).toEqual(createDate(2099, 11, 31));
});

test('DP-7: месяц', async () => {
	await render(example({ unit: 'month', min: createDate(2025, 2, 15) }));

	for (const text of ['март 2025', 'марта 2025', '03.2025', '032025']) {
		await enter(text);
		await expect.element(field()).toHaveValue('Март 2025');
	}

	// граница стоит в середине месяца, сам месяц доступен
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(createDate(2025, 2, 1));
	await enter('02.2025');
	expect(input().checkValidity()).toBe(false);

	await userEvent.click(field());
	await userEvent.click(day('Май 2026'));
	expect(last()).toEqual(createDate(2026, 4, 1));
	await expect.element(field()).toHaveValue('Май 2026');
});

test('DP-7: год', async () => {
	await render(example({ unit: 'year' }));

	await enter('2025');
	expect(last()).toEqual(createDate(2025, 0, 1));
	await userEvent.click(field());
	await userEvent.click(day('2023'));
	await expect.element(field()).toHaveValue('2023');
	expect(last()).toEqual(createDate(2023, 0, 1));
});

test('className и style уходят на рамку, ref на input', async () => {
	const ref = vi.fn();

	await render(example({ ref, className: 'own', style: { inlineSize: 111 } }));
	expect(ref).toHaveBeenCalledWith(input());
	expect(input().parentElement).toHaveClass('own');
	expect(input().parentElement?.getBoundingClientRect().width).toBe(111);
});
