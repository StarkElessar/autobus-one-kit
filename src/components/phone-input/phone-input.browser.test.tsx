import '#styles/tokens.css';

import { type ComponentProps, type SubmitEvent, useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Field } from '#components/field';
import { KitProvider } from '#components/kit-provider';
import * as rules from '#phone';
import { applyTheme } from '#storybook/themes';

import { PhoneInput } from './index';
import { PhoneInputBase } from './phone-input';
import { createPhoneRules, type PhoneRules } from './phone-rules';

type Props = ComponentProps<typeof PhoneInput> & { rulesStore?: ReturnType<typeof createPhoneRules> };

const input = () => page.getByTestId('input').element() as HTMLInputElement;
const flagButton = () => page.getByRole('button', { name: /Выбрать страну|Select a country/ });
const flag = () => flagButton().element().querySelector('[data-country]')?.getAttribute('data-country');
const search = () => page.getByRole('combobox', { name: /Найти страну|Find a country/ });
const isInside = (item: Element | null, list: Element) => {
	const [inner, outer] = [item, list].map((element) => element?.getBoundingClientRect());

	return inner && outer && inner.top >= outer.top && inner.bottom <= outer.bottom;
};
const options = () => page.getByRole('option').elements();
const active = () => document.getElementById(search().element().getAttribute('aria-activedescendant') ?? '');

const loadedRules = createPhoneRules(() => Promise.resolve(rules));

/** Страница, которая возвращает значение обратно. */
function Page({ value: initial = '', onValueChange, rulesStore = loadedRules, ...rest }: Props) {
	const [value, setValue] = useState(initial);

	return (
		<PhoneInputBase
			data-testid='input'
			{...rest}
			rulesStore={rulesStore}
			value={value}
			onValueChange={(next) => {
				onValueChange?.(next);
				setValue(next);
			}}
		/>
	);
}

const paste = async (text: string) => {
	const source = document.createElement('textarea');
	const { activeElement } = document;

	source.value = text;
	document.body.append(source);
	source.select();
	await userEvent.copy();
	source.remove();
	(activeElement as HTMLElement).focus();
	await userEvent.paste();
};

const type = async (text: string) => {
	input().focus();
	await userEvent.keyboard(text);
};

/** Правила, которые грузятся по команде теста. */
const lateRules = () => {
	const attempts: { resolve: (rules: PhoneRules) => void; reject: (error: Error) => void }[] = [];

	return {
		attempts,
		store: createPhoneRules(() => new Promise((resolve, reject) => {
			attempts.push({ resolve, reject });
		}))
	};
};

beforeEach(() => {
	applyTheme('classic');
	loadedRules.load();
});

test('PH-1: наружу номер с плюсом, пустое поле отдаёт пустую строку', async () => {
	const onValueChange = vi.fn();

	await render(<Page onValueChange={onValueChange}/>);
	await type('89123456789');
	expect(onValueChange).toHaveBeenLastCalledWith('+79123456789');

	input().select();
	await userEvent.keyboard('{Backspace}');
	expect(onValueChange).toHaveBeenLastCalledWith('');
	expect(input().value).toBe('');
});

test('PH-2: значение в любой записи показано, события нет', async () => {
	const onValueChange = vi.fn();

	for (const value of ['79123456789', '+79123456789', '8 (912) 345-67-89']) {
		const { unmount } = await render(<Page value={value} onValueChange={onValueChange}/>);

		expect(input().value).toBe('+7 912 345-67-89');
		await unmount();
	}

	await render(<Page value='79123456789 доб. 12' onValueChange={onValueChange}/>);
	expect(input().value).toBe('79123456789 доб. 12');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('PH-2: номер с добавочным показан как был, даже если длина подошла бы стране', async () => {
	await render(<Page value='+4930123456 доб. 12'/>);

	expect(input().value).toBe('+4930123456 доб. 12');
});

test('PH-2: null это пустое поле', async () => {
	await render(<Page value={null}/>);

	expect(input().value).toBe('');
});

test('PH-3: недописанный номер уходит сразу, пробелы и уход с поля событий не дают', async () => {
	const onValueChange = vi.fn();

	await render(<Page onValueChange={onValueChange}/>);
	await type('912');
	expect(onValueChange.mock.calls).toEqual([['+79'], ['+791'], ['+7912']]);

	await userEvent.keyboard(' -(');
	await userEvent.keyboard('{Enter}');
	await userEvent.tab();
	expect(onValueChange).toHaveBeenCalledTimes(3);
	expect(input().value).toBe('912');
});

test('PH-3: пробел в номере, который страница дала без плюса, события не даёт', async () => {
	const onValueChange = vi.fn();

	await render(<Page value='79123456789' onValueChange={onValueChange}/>);
	await type('{End} {Backspace}9');

	expect(onValueChange.mock.calls).toEqual([['+7912345678'], ['+79123456789']]);
});

test('PH-4: лишние цифры не пропадают', async () => {
	const onValueChange = vi.fn();

	await render(<Page value='+79123456789' onValueChange={onValueChange}/>);
	await type('{End}01');
	await userEvent.tab();

	expect(onValueChange).toHaveBeenLastCalledWith('+7912345678901');
	expect(input().value.replace(/\D/g, '')).toBe('7912345678901');
});

test('PH-5: буквы не вводятся, из вставки берётся номер', async () => {
	const onValueChange = vi.fn();

	await render(<Page onValueChange={onValueChange}/>);
	await type('аb№');
	expect(onValueChange).not.toHaveBeenCalled();

	await paste('тел. 89123456789 доб. 12');
	expect(onValueChange.mock.calls).toEqual([['+79123456789']]);
});

test('PH-5: буква поверх выделенного номера его не стирает', async () => {
	const onValueChange = vi.fn();

	await render(<Page value='+79123456789' onValueChange={onValueChange}/>);
	input().focus();
	input().select();
	await userEvent.keyboard('ф');

	expect(input().value).toBe('+7 912 345-67-89');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('PH-5: вставленный номер с плюсом заменяет начатый', async () => {
	const onValueChange = vi.fn();

	await render(<Page onValueChange={onValueChange}/>);
	await type('+7');
	await paste('+375 29 123-45-67');

	expect(onValueChange).toHaveBeenLastCalledWith('+375291234567');
	expect(input().value).toBe('+375 29 123 45 67');
});

test('PH-5: слово с экранной клавиатуры отбирается, когда оно закончено', async () => {
	const onValueChange = vi.fn();

	await render(<Page onValueChange={onValueChange}/>);
	input().focus();
	await cdp().send('Input.imeSetComposition', { text: '8912а', selectionStart: 5, selectionEnd: 5 });
	await cdp().send('Input.insertText', { text: '8912а' });

	await expect.poll(() => input().value).toBe('8 (912)');
	expect(onValueChange.mock.calls).toEqual([['+7912']]);
});

test('PH-5: пока слово не закончено, номер не меняется', async () => {
	const onValueChange = vi.fn();

	await render(<Page value='+79123456789' onValueChange={onValueChange}/>);
	input().focus();
	input().select();
	await cdp().send('Input.imeSetComposition', { text: 'n', selectionStart: 1, selectionEnd: 1 });
	expect(input().value).toBe('n');
	expect(onValueChange).not.toHaveBeenCalled();

	await cdp().send('Input.imeSetComposition', { text: '912', selectionStart: 3, selectionEnd: 3 });
	await cdp().send('Input.insertText', { text: '912' });
	await expect.poll(() => onValueChange.mock.calls).toEqual([['+7912']]);
	expect(input().value).toBe('912');
});

test('PH-16: страница сменила номер посреди слова: слово отброшено', async () => {
	const onValueChange = vi.fn();
	const field = (value: string) => (
		<PhoneInputBase data-testid='input' rulesStore={loadedRules} value={value} onValueChange={onValueChange}/>
	);
	const screen = await render(field('+79123456789'));

	input().focus();
	input().select();
	await cdp().send('Input.imeSetComposition', { text: '8', selectionStart: 1, selectionEnd: 1 });
	await screen.rerender(field('+79031234567'));
	expect(input().value).toBe('+7 903 123-45-67');

	await userEvent.keyboard('{Tab}');
	expect(input().value).toBe('+7 903 123-45-67');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('PH-6: отмена возвращает и номер с добавочным', async () => {
	const onValueChange = vi.fn();
	const value = '+79123456789 доб. 12';

	await render(<Page value={value} onValueChange={onValueChange}/>);
	input().focus();
	input().select();
	await userEvent.keyboard('8');
	await userEvent.keyboard('9');
	await userEvent.keyboard('{ControlOrMeta>}zz{/ControlOrMeta}');

	expect(input().value).toBe(value);
	expect(onValueChange).toHaveBeenLastCalledWith(value);
});

test('PH-18: слово с экранной клавиатуры уходит и до загрузки правил', async () => {
	const onValueChange = vi.fn();

	await render(<Page rulesStore={lateRules().store} onValueChange={onValueChange}/>);
	input().focus();
	await cdp().send('Input.imeSetComposition', { text: '891', selectionStart: 3, selectionEnd: 3 });
	await cdp().send('Input.insertText', { text: '891' });

	await expect.poll(() => onValueChange.mock.calls).toEqual([['891']]);
});

test.each([
	['Chrome', () => new Event('input', { bubbles: true })],
	['Firefox', () => new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText' })]
])('PH-5: из автозаполнения берётся первый номер, %s', async (_, createEvent) => {
	const onValueChange = vi.fn();

	await render(<Page onValueChange={onValueChange}/>);
	input().focus();
	// мимо React: так значение ставит браузер
	Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input(), '+79123456789 доб. 12');
	input().dispatchEvent(createEvent());

	await expect.poll(() => input().value).toBe('+7 912 345-67-89');
	expect(onValueChange.mock.calls).toEqual([['+79123456789']]);
});

test('PH-6: курсор остаётся у своей цифры', async () => {
	const onValueChange = vi.fn();

	await render(<Page value='+79123456789' onValueChange={onValueChange}/>);
	input().focus();
	input().setSelectionRange(6, 6);
	await userEvent.keyboard('{Backspace}');
	await userEvent.keyboard('5');

	expect(input().value).toBe('+7 915 345-67-89');
	expect(input().selectionStart).toBe(6);
	expect(onValueChange).toHaveBeenLastCalledWith('+79153456789');
});

test('PH-6: Backspace и Delete проходят через пробел и дефис', async () => {
	await render(<Page value='+79123456789'/>);
	input().focus();

	// после «+7 912 »
	input().setSelectionRange(7, 7);
	await userEvent.keyboard('{Backspace}');
	expect(input().value.replace(/\D/g, '')).toBe('7913456789');

	// перед пробелом, за которым стоит 4
	expect(input().value).toBe('+7 913 456-78-9');
	input().setSelectionRange(6, 6);
	await userEvent.keyboard('{Delete}');
	expect(input().value).toBe('+7 913 567-89');
	expect(input().selectionStart).toBe(6);
});

test('PH-6: после закрывающей скобки курсор стоит в конце', async () => {
	await render(<Page/>);
	await type('8912');

	expect(input().value).toBe('8 (912)');
	expect(input().selectionStart).toBe(7);
});

test('PH-6: добавочный от страницы можно стереть, цифры при этом остаются', async () => {
	const onValueChange = vi.fn();

	await render(<Page value='7912 доб. 12' onValueChange={onValueChange}/>);
	input().focus();
	input().setSelectionRange(6, 6);
	await userEvent.keyboard('{Delete}');

	expect(input().value.replace(/\d/g, '')).not.toContain('о');
	expect(input().value.replace(/\D/g, '')).toBe('791212');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('PH-6: отмена возвращает прежний номер', async () => {
	const onValueChange = vi.fn();

	await render(<Page value='+79123456789' onValueChange={onValueChange}/>);
	await type('{End}{Backspace}');
	await userEvent.keyboard('{ControlOrMeta>}z{/ControlOrMeta}');

	expect(input().value).toBe('+7 912 345-67-89');
	expect(onValueChange).toHaveBeenLastCalledWith('+79123456789');
});

test('PH-7: номер без кода относится к выбранной стране', async () => {
	const onValueChange = vi.fn();

	const { unmount } = await render(<Page onValueChange={onValueChange}/>);

	await type('9123456789');
	expect(onValueChange).toHaveBeenLastCalledWith('+79123456789');
	await unmount();

	await render(<Page defaultCountry='ae' onValueChange={onValueChange}/>);
	expect(flag()).toBe('ae');
	await type('0501234567');
	expect(onValueChange).toHaveBeenLastCalledWith('+971501234567');
});

test.each([
	['79123456789', '+79123456789', 'ru'],
	['375291234567', '+375291234567', 'by']
])('PH-8: код страны без плюса понимается, %s', async (text, number, country) => {
	const onValueChange = vi.fn();

	await render(<Page onValueChange={onValueChange}/>);
	await type(text);

	expect(onValueChange).toHaveBeenLastCalledWith(number);
	expect(flag()).toBe(country);
});

test('PH-9: после ухода полная запись, события нет', async () => {
	const onValueChange = vi.fn();

	await render(<Page onValueChange={onValueChange}/>);
	await type('9123456789');
	expect(input().value).toBe('912 345-67-89');

	onValueChange.mockClear();
	await userEvent.tab();
	expect(input().value).toBe('+7 912 345-67-89');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('PH-10: флаг следует за номером', async () => {
	await render(<Page/>);
	await type('+375');
	expect(flag()).toBe('by');

	input().select();
	await userEvent.keyboard('+7701');
	expect(flag()).toBe('kz');

	// цифр мало, остаётся выбранная страна
	await userEvent.keyboard('{Backspace}{Backspace}{Backspace}');
	expect(flag()).toBe('kz');

	await userEvent.keyboard('912');
	expect(flag()).toBe('ru');
});

test('PH-10: флаг следует за значением от страницы', async () => {
	const screen = await render(<PhoneInputBase data-testid='input' rulesStore={loadedRules} value='+375291234567'/>);

	expect(flag()).toBe('by');

	await screen.rerender(<PhoneInputBase data-testid='input' rulesStore={loadedRules} value='+77011234567'/>);
	expect(flag()).toBe('kz');
});

test('PH-10: набор без плюса флаг не дёргает, пока номер не полный', async () => {
	await render(<Page/>);

	for (const digit of '770112345') {
		await type(digit);
		expect(flag()).toBe('ru');
	}

	await type('67');
	expect(flag()).toBe('kz');
});

test('PH-11: выбор страны меняет код, фокус переходит в номер', async () => {
	const onValueChange = vi.fn();

	await render(<Page value='+79123456789' onValueChange={onValueChange}/>);
	await flagButton().click();
	await userEvent.fill(search(), 'Беларусь');
	await page.getByRole('option').click();

	expect(onValueChange.mock.calls).toEqual([['+3759123456789']]);
	expect(flag()).toBe('by');
	expect(document.activeElement).toBe(input());
	expect(search().query()).toBeNull();
});

test('PH-11: в пустом поле меняются только флаг и подсказка', async () => {
	const onValueChange = vi.fn();

	await render(<Page onValueChange={onValueChange}/>);
	await flagButton().click();
	await userEvent.fill(search(), 'Беларусь');
	await userEvent.keyboard('{Enter}');

	expect(flag()).toBe('by');
	expect(input().placeholder).toBe('+375');
	expect(onValueChange).not.toHaveBeenCalled();

	await userEvent.keyboard('291234567');
	expect(onValueChange).toHaveBeenLastCalledWith('+375291234567');
});

test('PH-12: в списке флаг, название и код, открыт на выбранной стране', async () => {
	await render(<Page value='+79123456789'/>);
	await flagButton().click();

	const selected = page.getByRole('option', { selected: true });

	await expect.element(selected).toHaveTextContent('Россия+7');
	expect(selected.element().querySelector('[data-country="ru"]')).not.toBeNull();
	expect(active()).toBe(selected.element());

	const list = page.getByRole('listbox').element().getBoundingClientRect();
	const { top, bottom } = selected.element().getBoundingClientRect();

	expect(top).toBeGreaterThan(list.top);
	expect(bottom).toBeLessThan(list.bottom);
});

test('PH-12: рисуются только видимые страны, а скринридер знает, сколько их всего', async () => {
	await render(<Page value='+79123456789'/>);
	await flagButton().click();

	const selected = page.getByRole('option', { selected: true });

	await expect.element(selected).toBeVisible();
	expect(options().length).toBeLessThan(40);
	expect(Number(selected.element().getAttribute('aria-setsize'))).toBeGreaterThan(240);
	expect(Number(selected.element().getAttribute('aria-posinset'))).toBeGreaterThan(100);
});

test('PH-12: прокрутка доходит до последней страны, отмеченная остаётся доступной скринридеру', async () => {
	await render(<Page value='+79123456789'/>);
	await flagButton().click();

	const list = page.getByRole('listbox').element();

	// высота списка уточняется, пока рисуются новые строки
	await expect.poll(() => {
		list.scrollTop = list.scrollHeight;

		return options().pop()?.textContent;
	}).toBe('Япония+81');
	expect(active()?.textContent).toBe('Россия+7');
	expect(isInside(active(), list)).toBe(false);

	// стрелка продолжает с отмеченной
	await userEvent.keyboard('{ArrowDown}');
	await expect.poll(() => active()?.textContent).toBe('Руанда+250');
	await expect.poll(() => isInside(active(), list)).toBe(true);
});

test('PH-12: список шириной с поле и меняется вместе с ним', async () => {
	const form = (width: number) => <div style={{ width }}><Page/></div>;
	const frame = () => (input().parentElement as HTMLElement).getBoundingClientRect();
	const popup = () => (document.querySelector('[popover]') as HTMLElement).getBoundingClientRect();
	const screen = await render(form(400));

	await flagButton().click();
	await expect.poll(() => [popup().left, popup().width, popup().top]).toEqual([frame().left, 400, frame().bottom]);

	await screen.rerender(form(300));
	await expect.poll(() => popup().width).toBe(300);

	// в узком поле названия иначе не прочитать
	await screen.rerender(form(120));
	await expect.poll(() => popup().width).toBe(180);
});

test('PH-12: список не шире окна, даже если поле шире', async () => {
	await render(<div style={{ width: innerWidth + 200 }}><Page/></div>);
	await flagButton().click();

	const popup = () => (document.querySelector('[popover]') as HTMLElement).getBoundingClientRect();

	await expect.poll(() => [popup().left, popup().right]).toEqual([0, document.documentElement.clientWidth]);
});

test('PH-12: после смены языка выбранная страна снова видна', async () => {
	const form = (locale: string) => <KitProvider locale={locale}><Page value='+81312345678'/></KitProvider>;
	const screen = await render(form('ru'));

	await flagButton().click();
	await expect.poll(() => active()?.textContent).toBe('Япония+81');
	await screen.rerender(form('en'));

	await expect.poll(() => active()?.textContent).toBe('Japan+81');
	await expect.poll(() => isInside(active(), document.querySelector('[role="listbox"]') as Element)).toBe(true);
});

test('PH-14: клик по номеру закрывает список', async () => {
	await render(<Page/>);
	await flagButton().click();
	await expect.element(search()).toBeVisible();
	input().dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));

	await expect.poll(() => search().query()).toBeNull();
});

test.each([
	['бел', 'Беларусь'],
	['bela', 'Беларусь'],
	['by', 'Беларусь'],
	['375', 'Беларусь'],
	['+375', 'Беларусь'],
	[' РОССИЯ ', 'Россия']
])('PH-13: по запросу «%s» первой идёт %s', async (query, name) => {
	await render(<Page/>);
	await flagButton().click();
	await userEvent.fill(search(), query);

	expect(options()[0]?.textContent).toContain(name);
	expect(active()).toBe(options()[0]);
});

test('PH-13: ничего не найдено', async () => {
	await render(<Page/>);
	await flagButton().click();
	await userEvent.fill(search(), 'ыыы');

	expect(options()).toHaveLength(0);
	await expect.element(page.getByText('Нет данных')).toBeVisible();
});

test('PH-13: названия стран на языке KitProvider', async () => {
	await render(<KitProvider locale='en'><Page defaultCountry='by'/></KitProvider>);
	await flagButton().click();

	await expect.element(page.getByRole('option', { selected: true })).toHaveTextContent('Belarus+375');
});

test.each([' ', '{Enter}', '{ArrowDown}'])('PH-14: список открывает «%s» на кнопке флага, фокус в поиске', async (key) => {
	await render(<Page/>);
	(flagButton().element() as HTMLElement).focus();
	await userEvent.keyboard(key);

	await expect.element(search()).toHaveFocus();
	await expect.element(search()).toHaveValue('');
});

test('PH-14: стрелки ходят по странам, Enter выбирает и форму не отправляет', async () => {
	const onSubmit = vi.fn((event: SubmitEvent) => {
		event.preventDefault();
	});
	const onValueChange = vi.fn();

	await render(
		<form onSubmit={onSubmit}>
			<Page value='+79123456789' onValueChange={onValueChange}/>
			<button type='submit'>ОК</button>
		</form>
	);
	await flagButton().click();
	await userEvent.fill(search(), 'бел');

	const [first, second] = options();

	await userEvent.keyboard('{ArrowUp}');
	expect(active()).toBe(first);
	await userEvent.keyboard('{ArrowDown}');
	expect(active()).toBe(second);
	await userEvent.keyboard('{ArrowUp}{Enter}');

	expect(onValueChange).toHaveBeenLastCalledWith('+3759123456789');
	expect(onSubmit).not.toHaveBeenCalled();
});

test('PH-14: Enter без найденных стран ничего не делает', async () => {
	const onSubmit = vi.fn((event: SubmitEvent) => {
		event.preventDefault();
	});

	await render(<form onSubmit={onSubmit}><Page/><button type='submit'>ОК</button></form>);
	await flagButton().click();
	await userEvent.fill(search(), 'ыыы');
	await userEvent.keyboard('{Enter}');

	expect(onSubmit).not.toHaveBeenCalled();
	await expect.element(search()).toBeVisible();
});

test('PH-14: стрелка прокручивает список к стране', async () => {
	await render(<Page/>);
	await flagButton().click();
	await userEvent.keyboard('{ArrowDown>12/}');

	const list = page.getByRole('listbox').element().getBoundingClientRect();

	expect(active()?.getBoundingClientRect().bottom).toBeLessThanOrEqual(list.bottom);
});

test('PH-14: Esc закрывает без выбора и возвращает фокус на кнопку', async () => {
	const onValueChange = vi.fn();

	await render(<Page value='+79123456789' onValueChange={onValueChange}/>);
	await flagButton().click();
	await userEvent.keyboard('{ArrowDown}{Escape}');

	expect(search().query()).toBeNull();
	expect(document.activeElement).toBe(flagButton().element());
	expect(onValueChange).not.toHaveBeenCalled();
});

test('PH-14: Tab и клик мимо закрывают без выбора', async () => {
	const onValueChange = vi.fn();

	await render(<><Page value='+79123456789' onValueChange={onValueChange}/><p style={{ marginTop: 500 }}>Мимо</p></>);
	await flagButton().click();
	await userEvent.keyboard('{ArrowDown}');
	await userEvent.tab();
	expect(search().query()).toBeNull();
	expect(document.activeElement).toBe(input());

	await flagButton().click();
	await page.getByText('Мимо').click();
	expect(search().query()).toBeNull();

	// повторный клик по кнопке
	await flagButton().click();
	await flagButton().click();
	expect(search().query()).toBeNull();
	expect(onValueChange).not.toHaveBeenCalled();
});

test('PH-15: подсказка', async () => {
	const { unmount } = await render(<Page/>);

	expect(input().placeholder).toBe('+7 912 345-67-89');
	await unmount();

	const screen = await render(<Page defaultCountry='by'/>);

	expect(input().placeholder).toBe('+375');

	await screen.rerender(<Page defaultCountry='by' placeholder='Телефон'/>);
	expect(input().placeholder).toBe('Телефон');
});

test('PH-16: возврат того же значения не трогает текст и курсор', async () => {
	await render(<Page/>);
	await type('9123456789');
	input().setSelectionRange(2, 2);
	await userEvent.keyboard('{Backspace}');

	expect(input().value).toBe('923 456-78-9');
	expect(input().selectionStart).toBe(1);
});

test('PH-16: другое значение заменяет набранное', async () => {
	const screen = await render(<PhoneInputBase data-testid='input' rulesStore={loadedRules} value=''/>);

	await type('912');
	// страница значение не приняла
	expect(input().value).toBe('');

	await screen.rerender(<PhoneInputBase data-testid='input' rulesStore={loadedRules} value='+375291234567'/>);
	expect(input().value).toBe('+375 29 123 45 67');
});

test.each(['disabled', 'readOnly'])('PH-17: %s закрывает список, и сам он больше не открывается', async (lock) => {
	const screen = await render(<Page/>);

	await flagButton().click();
	await screen.rerender(<Page {...{ [lock]: true }}/>);
	expect(search().query()).toBeNull();

	await screen.rerender(<Page/>);
	expect(search().query()).toBeNull();
});

test('PH-17: fieldset закрывает список', async () => {
	const onValueChange = vi.fn();
	const form = (disabled: boolean) => (
		<fieldset disabled={disabled}><Page value='+79123456789' onValueChange={onValueChange}/></fieldset>
	);
	const screen = await render(form(false));

	await flagButton().click();
	// страница могла и не перерисовать поле
	(document.querySelector('fieldset') as HTMLFieldSetElement).disabled = true;
	await expect.poll(() => search().query()).toBeNull();
	expect(onValueChange).not.toHaveBeenCalled();

	(document.querySelector('fieldset') as HTMLFieldSetElement).disabled = false;
	await flagButton().click();
	expect(search().query()).not.toBeNull();
	await screen.rerender(form(true));
	await expect.poll(() => search().query()).toBeNull();

	await screen.rerender(form(false));
	expect(search().query()).toBeNull();
});

test('PH-17: недоступны и номер, и кнопка', async () => {
	await render(<Page value='+79123456789' disabled/>);

	expect(input().disabled).toBe(true);
	await expect.element(flagButton()).toBeDisabled();
});

test('PH-17: только для чтения номер можно выделить, страну сменить нельзя', async () => {
	const onValueChange = vi.fn();

	await render(<Page value='+79123456789' readOnly onValueChange={onValueChange}/>);
	await type('1');

	expect(document.activeElement).toBe(input());
	expect(onValueChange).not.toHaveBeenCalled();
	await expect.element(flagButton()).toBeDisabled();
});

test('PH-18: до загрузки уходит набранное, после загрузки номер', async () => {
	const onValueChange = vi.fn();
	const { attempts, store } = lateRules();

	await render(<Page rulesStore={store} onValueChange={onValueChange}/>);
	await type('8а9123456789');
	expect(onValueChange).toHaveBeenLastCalledWith('89123456789');
	input().setSelectionRange(3, 3);

	onValueChange.mockClear();
	attempts[0]?.resolve(rules);
	await expect.poll(() => onValueChange.mock.calls).toEqual([['+79123456789']]);
	expect(input().value).toBe('89123456789');
	expect(input().selectionStart).toBe(3);

	await userEvent.tab();
	expect(input().value).toBe('+7 912 345-67-89');
	expect(onValueChange).toHaveBeenCalledTimes(1);
});

test('PH-18: если из поля уже ушли, после загрузки видна полная запись', async () => {
	const onValueChange = vi.fn();
	const { attempts, store } = lateRules();

	await render(<Page rulesStore={store} onValueChange={onValueChange}/>);
	await type('9123456789');
	await userEvent.tab();
	attempts[0]?.resolve(rules);

	await expect.poll(() => input().value).toBe('+7 912 345-67-89');
	expect(onValueChange).toHaveBeenLastCalledWith('+79123456789');
});

test('PH-18: форму отправили раньше, чем загрузились правила: номер верный', async () => {
	const onSave = vi.fn();
	const { attempts, store } = lateRules();

	function Form() {
		const [phone, setPhone] = useState('');

		return (
			<form
				onSubmit={(event) => {
					event.preventDefault();
					// страница ждёт тот же файл
					void new Promise<PhoneRules>((resolve) => {
						store.subscribe(() => {
							resolve(store.get() as PhoneRules);
						});
					}).then(({ parsePhone }) => {
						onSave(parsePhone(phone)?.number);
					});
				}}
			>
				<PhoneInputBase data-testid='input' rulesStore={store} value={phone} onValueChange={setPhone}/>
			</form>
		);
	}

	await render(<Form/>);
	await type('89123456789{Enter}');
	expect(onSave).not.toHaveBeenCalled();

	attempts[0]?.resolve(rules);
	await expect.poll(() => onSave.mock.calls).toEqual([['+79123456789']]);
});

test('PH-18: файл не загрузился, поле работает, фокус пробует снова', async () => {
	const onValueChange = vi.fn();
	const { attempts, store } = lateRules();

	await render(<Page rulesStore={store} onValueChange={onValueChange}/>);
	expect(attempts).toHaveLength(1);
	await flagButton().click();
	expect(search().query()).toBeNull();

	attempts[0]?.reject(new Error('нет сети'));
	await type('8912');
	expect(onValueChange).toHaveBeenLastCalledWith('8912');

	input().blur();
	input().focus();
	expect(attempts).toHaveLength(2);

	attempts[1]?.resolve(rules);
	await expect.poll(() => onValueChange.mock.lastCall).toEqual(['+7912']);
});

test('PH-18: значение от страницы после загрузки события не даёт', async () => {
	const onValueChange = vi.fn();
	const { attempts, store } = lateRules();

	await render(<Page rulesStore={store} value='89123456789' onValueChange={onValueChange}/>);
	expect(input().value).toBe('89123456789');

	attempts[0]?.resolve(rules);
	await expect.poll(() => input().value).toBe('+7 912 345-67-89');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('PH-18: PhoneInput загружает правила сам', async () => {
	await render(<PhoneInput data-testid='input' defaultValue='79123456789'/>);

	await expect.poll(() => input().value).toBe('+7 912 345-67-89');
});

test('FD-2: ошибку снимает новый номер, а не расстановка пробелов', async () => {
	const onErrorClear = vi.fn();

	await render(
		<Field.Root error='Неверный номер' onErrorClear={onErrorClear}>
			<Field.Label>Телефон</Field.Label>
			<Field.Control><Page value='79123456789'/></Field.Control>
		</Field.Root>
	);
	await type('{End} ');
	await userEvent.tab();
	await flagButton().click();
	await userEvent.fill(search(), 'бел');
	await userEvent.keyboard('{Escape}');
	expect(onErrorClear).not.toHaveBeenCalled();

	await type('{End}{Backspace}');
	expect(onErrorClear).toHaveBeenCalled();
});

test('FD-5: клик по подписи ведёт в номер, а не на кнопку флага', async () => {
	await render(
		<Field.Root>
			<Field.Label>Телефон</Field.Label>
			<Field.Control><Page/></Field.Control>
		</Field.Root>
	);
	await page.getByText('Телефон').click();

	expect(document.activeElement).toBe(input());
	expect(page.getByRole('textbox', { name: 'Телефон' }).element()).toBe(input());
});

test('два поля с одними правилами работают порознь', async () => {
	await render(<><Page value='+79123456789'/><Page data-testid='second' value='+375291234567'/></>);

	expect(page.getByTestId('second').element()).toHaveProperty('value', '+375 29 123 45 67');
	await type('{End}{Backspace}');
	expect(page.getByTestId('second').element()).toHaveProperty('value', '+375 29 123 45 67');
});
