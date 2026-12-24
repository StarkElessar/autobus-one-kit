import '#styles/tokens.css';

import { type ComponentProps, type ReactNode, StrictMode, useState } from 'react';
import { beforeEach, expect, expectTypeOf, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Field } from '#components/field';
import { applyTheme } from '#storybook/themes';

import { MultiSelect } from './index';

interface City {
	id: number;
	text: string;
}

const cities: City[] = [
	{ id: 1, text: 'Минск' },
	{ id: 2, text: 'Могилёв' },
	{ id: 3, text: 'Москва' },
	{ id: 4, text: 'Новосибирск' },
	{ id: 5, text: 'Брест' }
];

const onValueChange = vi.fn();
const onSearchChange = vi.fn();
const onSubmit = vi.fn();

const field = () => page.getByRole('combobox');
const input = () => field().element() as HTMLInputElement;
const frame = () => input().parentElement as HTMLElement;
const tag = () => document.querySelector<HTMLElement>('[data-summary]');
const summary = () => tag()?.textContent;
const listBox = () => page.getByRole('listbox');
const option = (name: string) => page.getByRole('option', { name, exact: true });
const options = () => page.getByRole('option').elements().map(({ textContent }) => textContent);
const checked = () => page.getByRole('option').elements()
	.filter(({ ariaSelected }) => ariaSelected === 'true')
	.map(({ textContent }) => textContent);
const removeButtons = () => page.getByRole('button', { name: /^Убрать/ }).elements().map(({ ariaLabel }) => ariaLabel);
const active = () => document.getElementById(input().getAttribute('aria-activedescendant') ?? '')?.textContent;
const press = (keys: string) => userEvent.keyboard(keys);
const pause = (time: number) => new Promise((resolve) => {
	setTimeout(resolve, time);
});

type Props = Partial<ComponentProps<typeof MultiSelect<City>>>;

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
	<MultiSelect aria-label='Города' items={cities} onValueChange={onValueChange} {...props}/>
);

beforeEach(async () => {
	applyTheme('classic');
	vi.clearAllMocks();
	await page.viewport(1000, 800);
});

test('MS-1: «Все» выбирает всё и снимает всё', async () => {
	await render(example({ withAll: true, defaultValue: [2] }));
	await field().click();
	expect(options()).toEqual(['Все', ...cities.map(({ text }) => text)]);
	await option('Все').click();
	expect(onValueChange).toHaveBeenLastCalledWith([-1], cities);
	expect(checked()).toHaveLength(6);
	expect(summary()).toBe('Все');
	await option('Все').click();
	expect(onValueChange).toHaveBeenLastCalledWith([], []);
	expect(checked()).toEqual([]);
	expect(onValueChange).toHaveBeenCalledTimes(2);
});

test('MS-1: во время поиска и с поиском на сервере «Все» нет', async () => {
	const screen = await render(example({ withAll: true }));

	await field().fill('мо');
	await expect.poll(options).toEqual(['Могилёв', 'Москва']);
	await field().fill('');
	await expect.poll(options).toHaveLength(6);

	await screen.rerender(example({ withAll: true, onSearchChange }));
	await expect.poll(options).toHaveLength(5);
	await screen.rerender(example({ withAll: true, items: [] }));
	await expect.poll(options).toEqual([]);
});

test('MS-2: отметили остальные, «Все» отмечено само, сняли один: остальные остались', async () => {
	await render(example({ withAll: true, defaultValue: [1, 2, 3, 4] }));
	await field().click();
	await option('Брест').click();
	expect(onValueChange).toHaveBeenLastCalledWith([-1], cities);
	await expect.element(option('Все')).toHaveAttribute('aria-selected', 'true');

	await option('Москва').click();
	expect(onValueChange).toHaveBeenLastCalledWith([1, 2, 4, 5], cities.filter(({ id }) => id !== 3));
	expect(checked()).toEqual(['Минск', 'Могилёв', 'Новосибирск', 'Брест']);
});

test('MS-2: страница перечислила все ключи: «Все» отмечено, клик по нему снимает всё', async () => {
	await render(example({ withAll: true, value: [1, 2, 3, 4, 5] }));
	expect(summary()).toBe('Все');
	await field().click();
	await option('Все').click();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith([], []);
});

test('MS-2, MS-13: «Все» снимают, недоступный остаётся', async () => {
	await render(example({ withAll: true, value: [1, 2, 3, 4, 5], isItemDisabled: ({ id }) => id === 2 }));
	await field().click();
	await option('Все').click();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith([2], [cities[1]]);
});

test('MS-3: клик и Enter переключают, список, отметка и набранное остаются', async () => {
	await render(example());
	await field().fill('мо');
	await press('{Enter}');
	expect(onValueChange).toHaveBeenLastCalledWith([2], [cities[1]]);
	await press('{ArrowDown}{Enter}');
	expect(onValueChange).toHaveBeenLastCalledWith([2, 3], [cities[1], cities[2]]);
	expect(active()).toBe('Москва');
	await option('Могилёв').click();
	expect(onValueChange).toHaveBeenLastCalledWith([3], [cities[2]]);
	await expect.element(listBox()).toBeVisible();
	await expect.element(field()).toHaveValue('мо');
	await expect.element(field()).toHaveFocus();
	expect(onSubmit).not.toHaveBeenCalled();
});

test('MS-3: прокрутка остаётся на месте, уход ничего не выбирает', async () => {
	await render(example({ items: Array.from({ length: 300 }, (_, id) => ({ id, text: `Пункт ${String(id)}` })) }));
	await field().click();
	listBox().element().scrollTop = 3000;
	await pause(50);
	await option('Пункт 130').click();

	const { scrollTop } = listBox().element();

	expect(scrollTop).toBeGreaterThan(2900);
	await option('Пункт 131').click();
	expect(listBox().element().scrollTop).toBe(scrollTop);
	expect(onValueChange).toHaveBeenCalledTimes(2);

	await press('{ArrowDown}');
	await userEvent.tab();
	await expect.element(listBox()).not.toBeInTheDocument();
	expect(onValueChange).toHaveBeenCalledTimes(2);
});

test('MS-4: названия через запятую, потом число, потом «Все»', async () => {
	const screen = await render(example({ value: [3, 1, 2] }));

	expect(summary()).toBe('Москва, Минск, Могилёв');
	await screen.rerender(example({ value: [3, 1, 2, 4] }));
	expect(summary()).toBe('4 из 5');
	await screen.rerender(example({ value: [1, 2, 3, 4, 5] }));
	expect(summary()).toBe('Все');
	await screen.rerender(example({ value: [1, 2], maxVisible: 1 }));
	expect(summary()).toBe('2 из 5');
	// новых пунктов стало больше
	await screen.rerender(example({ value: [1, 2], maxVisible: 1, items: [...cities, { id: 6, text: 'Гродно' }] }));
	expect(summary()).toBe('2 из 6');
	// один выбран из одного: название полезнее
	await screen.rerender(example({ value: [1], items: cities.slice(0, 1) }));
	expect(summary()).toBe('Минск');
});

test('MS-4: сколько всего, неизвестно', async () => {
	const screen = await render(example({ value: [1, 2, 3, 4], onSearchChange }));

	expect(summary()).toBe('Выбрано: 4');
	// выбрано всё, что нашлось, но это не все
	await screen.rerender(example({ value: [1, 2, 3, 4], items: cities.slice(0, 4), onSearchChange }));
	expect(summary()).toBe('Выбрано: 4');
	await screen.rerender(example({ value: [1, 2, 3, 4], items: [], loading: true }));
	expect(summary()).toBe('Выбрано: 4');
	await screen.rerender(example({ value: [-1], withAll: true, items: [], loading: true }));
	expect(summary()).toBe('Все');
});

test('MS-5: ответ на новый поиск выбранное не теряет', async () => {
	function Remote() {
		const [items, setItems] = useState<City[]>([]);

		return (
			<MultiSelect
				aria-label='Города'
				items={items}
				onSearchChange={(query) => {
					onSearchChange(query);
					setItems(query ? cities.filter(({ text }) => text.toLowerCase().includes(query)) : []);
				}}
				onValueChange={onValueChange}
			/>
		);
	}

	await render(form(<Remote/>));
	await field().fill('мос');
	await option('Москва').click();
	await field().fill('брест');
	await option('Брест').click();
	expect(onValueChange).toHaveBeenLastCalledWith([3, 5], [cities[2], cities[4]]);
	await userEvent.tab();
	expect(onSearchChange.mock.calls).toEqual([['мос'], ['брест'], ['']]);
	expect(summary()).toBe('Москва, Брест');
});

test('MS-5: страница убрала пункты сразу после выбора: название осталось', async () => {
	function Remote() {
		const [items, setItems] = useState(cities);

		return (
			<MultiSelect
				aria-label='Города'
				items={items}
				onValueChange={() => {
					setItems([]);
				}}
			/>
		);
	}

	await render(form(<Remote/>));
	await field().click();
	await option('Москва').click();
	await expect.poll(summary).toBe('Москва');
});

test('MS-6: список не выше 480px и не больше свободного места', async () => {
	const items = Array.from({ length: 300 }, (_, id) => ({ id, text: `Пункт ${String(id)}` }));

	await render(example({ items }));
	await field().click();
	await expect.poll(() => listBox().element().clientHeight).toBe(480);
	await page.viewport(1000, 300);
	await expect.poll(() => listBox().element().getBoundingClientRect().bottom).toBeLessThanOrEqual(300);
});

test('MS-7: незнакомые ключи остаются выбранными', async () => {
	const screen = await render(example({ value: [77, 1] }));

	expect(summary()).toBe('Минск');
	await screen.rerender(example({ value: [77, 1], selectedItems: [{ id: 77, text: 'Гродно' }] }));
	expect(summary()).toBe('Гродно, Минск');
	await field().click();
	await option('Брест').click();
	expect(onValueChange).toHaveBeenLastCalledWith([77, 1, 5], [{ id: 77, text: 'Гродно' }, cities[0], cities[4]]);
	await screen.rerender(example({ value: [77, 1, 2, 3] }));
	expect(summary()).toBe('4 из 6');
});

test.each([[[77, 1, 2, 3, 4, 5], [77, 1, 2, 3, 4]], [[-1, 77], [1, 2, 3, 4, 77]]])(
	'MS-7: незнакомый ключ остаётся и рядом с «Все»: %o',
	async (value, next) => {
		await render(example({ withAll: true, value }));
		await field().click();
		await option('Брест').click();
		expect(onValueChange.mock.calls[0]?.[0]).toEqual(next);
	}
);

test('LS-8: названия загружаются: одна «Загрузка…» вместо ключей, потом названия', async () => {
	const screen = await render(example({ value: [1, 2], items: [], loading: true }));

	expect(summary()).toBe('Загрузка…');
	// часть названий уже известна
	await screen.rerender(example({ value: [1, 2], items: cities.slice(0, 1), loading: true }));
	expect(summary()).toBe('Загрузка…');
	await screen.rerender(example({ value: [1, 2, 3, 4], items: cities.slice(0, 1), loading: true }));
	expect(summary()).toBe('Выбрано: 4');
	await screen.rerender(example({ value: [1, 2] }));
	expect(summary()).toBe('Минск, Могилёв');
	// справочник загружается заново: известное не пропадает
	await screen.rerender(example({ value: [1, 2], loading: true }));
	expect(summary()).toBe('Минск, Могилёв');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('LS-8: у плашки без названия ключ не виден', async () => {
	const screen = await render(example({ display: 'chips', value: [77], items: [], loading: true }));

	expect(removeButtons()).toEqual(['Убрать: Загрузка…']);
	await screen.rerender(example({ display: 'chips', value: [77] }));
	expect(removeButtons()).toEqual([]);
});

test('LS-8: ни одного выбранного в списке нет: поле выглядит пустым', async () => {
	await render(example({ value: [77, 78, 79, 80] }));
	expect(tag()).toBeNull();
	expect(input().placeholder).toBe('Нет выбранных');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('LS-8: пункта в списке нет: в числе выбранных его тоже нет', async () => {
	await render(example({ value: [77, 1, 2, 3, 4] }));
	expect(summary()).toBe('4 из 5');
});

test('MS-7: пункт из selectedItems стал недоступным и сменил название', async () => {
	const props: Props = { display: 'chips', value: [77], items: [], selectedItems: [{ id: 77, text: 'Гродно' }] };
	const screen = await render(example(props));

	expect(removeButtons()).toEqual(['Убрать: Гродно']);
	await screen.rerender(example({ ...props, isItemDisabled: () => true }));
	expect(removeButtons()).toEqual([]);
	await screen.rerender(example({ ...props, getText: ({ text }) => text.toUpperCase() }));
	expect(removeButtons()).toEqual(['Убрать: ГРОДНО']);
	await screen.rerender(example({ ...props, isItemDisabled: () => true }));
	expect(removeButtons()).toEqual([]);
});

test('MS-8: у строковых ключей «Все» тоже строка', async () => {
	await render(
		<MultiSelect
			aria-label='Страны'
			withAll
			items={[{ code: 'by', name: 'Беларусь' }, { code: 'ru', name: 'Россия' }]}
			getId={({ code }) => code}
			getText={({ name }) => name}
			onValueChange={(value, items) => {
				expectTypeOf(value).toEqualTypeOf<string[]>();
				expectTypeOf(items).toEqualTypeOf<{ code: string; name: string }[]>();
				onValueChange(value, items);
			}}
		/>
	);
	await field().click();
	await option('Все').click();
	expect(onValueChange.mock.calls[0]?.[0]).toEqual(['-1']);
});

test('MS-9: плашки растут вниз, крестик убирает и список не открывает', async () => {
	await render(example({ display: 'chips', defaultValue: [1, 2, 3, 4, 5] }));
	expect(removeButtons()).toEqual(cities.map(({ text }) => `Убрать: ${text}`));
	expect(frame().getBoundingClientRect().height).toBeGreaterThan(50);
	expect(frame().scrollHeight).toBe(frame().clientHeight);

	await page.getByRole('textbox', { name: 'Дальше' }).click();
	await page.getByRole('button', { name: 'Убрать: Москва' }).click();
	await expect.element(field()).toHaveFocus();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith([1, 2, 4, 5], cities.filter(({ id }) => id !== 3));
	await expect.element(listBox()).not.toBeInTheDocument();
});

test('MS-9: крестик при открытом списке: набранное и список остаются', async () => {
	await render(example({ display: 'chips', defaultValue: [1, 5] }));
	await field().fill('мо');
	await page.getByRole('button', { name: 'Убрать: Минск' }).click();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith([5], [cities[4]]);
	await expect.element(field()).toHaveValue('мо');
	await expect.element(field()).toHaveFocus();
	await expect.element(listBox()).toBeVisible();
});

test('MS-9: «Все» это одна плашка', async () => {
	await render(example({ display: 'chips', withAll: true, defaultValue: [-1] }));
	expect(removeButtons()).toEqual(['Убрать: Все']);
	await page.getByRole('button', { name: 'Убрать: Все' }).click();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith([], []);
	expect(frame().getBoundingClientRect().height).toBe(30);
});

test('MS-9: выбранное видно по плашкам, а список стоит под выросшим полем', async () => {
	await render(example({ display: 'chips' }));
	await field().click();

	for (const { text } of cities) {
		await option(text).click();
	}

	expect(frame().getBoundingClientRect().height).toBeGreaterThan(50);
	await expect.poll(() => document.querySelector('[popover]')?.getBoundingClientRect().top)
		.toBeCloseTo(frame().getBoundingClientRect().bottom, 0);
});

test.each(['line', 'chips'] as const)('MS-10: Backspace стирает буквы, потом снимает всё сразу: %s', async (display) => {
	await render(example({ display, defaultValue: [1, 2, 3] }));
	await field().click();
	await press('мо{Backspace}');
	await expect.element(field()).toHaveValue('м');
	await press('{Backspace}');
	await expect.element(field()).toHaveValue('');
	expect(onValueChange).not.toHaveBeenCalled();
	await press('{Delete}');
	expect(onValueChange).not.toHaveBeenCalled();
	await press('{Backspace}');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith([], []);
	// снимать больше нечего
	await press('{Backspace}');
	expect(onValueChange).toHaveBeenCalledOnce();
	await expect.element(listBox()).toBeVisible();
});

test('MS-10: зажатый Backspace стирает буквы и на выбранном останавливается', async () => {
	await render(example({ defaultValue: [1, 2] }));
	await field().click();
	await press('а{Backspace>4/}');
	await expect.element(field()).toHaveValue('');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('MS-10: «Все» Backspace тоже снимает', async () => {
	await render(example({ withAll: true, defaultValue: [-1] }));
	await field().click();
	await press('{Backspace}');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith([], []);
});

test('MS-11: клик по плашке открывает и закрывает, по полю только открывает', async () => {
	await render(example({ defaultValue: [1, 2] }));
	tag()?.click();
	await expect.element(listBox()).toBeVisible();
	await expect.element(field()).toHaveFocus();
	tag()?.click();
	await expect.element(listBox()).not.toBeInTheDocument();
	await field().click();
	await field().click();
	await expect.element(listBox()).toBeVisible();
	await press('м ');
	await expect.element(field()).toHaveValue('м ');
});

test('MS-12: пусто: видна подсказка', async () => {
	const screen = await render(example());

	await expect.element(field()).toHaveAttribute('placeholder', 'Нет выбранных');
	await screen.rerender(example({ placeholder: 'Любые', value: [] }));
	await expect.element(field()).toHaveAttribute('placeholder', 'Любые');
	await screen.rerender(example({ placeholder: 'Любые', value: [1] }));
	await expect.element(field()).not.toHaveAttribute('placeholder');
});

test('MS-13: недоступный выбранный не снять', async () => {
	await render(example({ display: 'chips', defaultValue: [1, 2], isItemDisabled: ({ id }) => id === 2 }));
	expect(removeButtons()).toEqual(['Убрать: Минск']);
	await field().click();
	await option('Могилёв').click({ force: true });
	expect(onValueChange).not.toHaveBeenCalled();
	await press('{Backspace}{Backspace}');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith([2], [cities[1]]);
});

test('MS-14: скринридер слышит подпись и выбранное', async () => {
	await render(
		<Field.Root>
			<Field.Label>Города вылета</Field.Label>
			<Field.Control><MultiSelect items={cities} display='chips' defaultValue={[1, 3, 4, 5]}/></Field.Control>
		</Field.Root>
	);
	await page.getByText('Города вылета').click();

	const control = page.getByRole('combobox', { name: 'Города вылета' });

	await expect.element(control).toHaveFocus();
	await expect.element(control).toHaveAttribute('aria-description', 'Минск, Москва, Новосибирск, Брест');
	await press('{ArrowDown}');
	await expect.element(page.getByRole('listbox', { name: 'Города вылета' })).toHaveAttribute('aria-multiselectable', 'true');
});

test('LS-3: открыт на первом выбранном по списку, после загрузки тоже', async () => {
	const items = Array.from({ length: 300 }, (_, id) => ({ id, text: `Пункт ${String(id)}` }));
	const screen = await render(example({ items, value: [250, 200] }));

	await field().click();
	await expect.poll(active).toBe('Пункт 200');
	await expect.element(option('Пункт 200')).toBeInViewport();
	await press('{Escape}');

	await screen.rerender(example({ items: [], loading: true, value: [250] }));
	await field().click();
	await screen.rerender(example({ items, value: [250] }));
	await expect.poll(active).toBe('Пункт 250');
	await expect.element(option('Пункт 250')).toBeInViewport();
});

test('LS-12: только для чтения: не открывается и не убирается', async () => {
	await render(example({ display: 'chips', readOnly: true, defaultValue: [1] }));
	await field().click();
	await press('{Backspace}');
	await page.getByRole('button', { name: 'Убрать: Минск' }).click({ force: true });
	await expect.element(listBox()).not.toBeInTheDocument();
	expect(onValueChange).not.toHaveBeenCalled();
});

test('SC-3: только для чтения: выбранное можно выделить', async () => {
	await render(example({ readOnly: true, defaultValue: [1, 2] }));
	await page.getByText('Минск, Могилёв').dblClick();
	expect(getSelection()?.toString().trim()).toMatch(/^(Минск|Могилёв)/);
});

test('SC-1: высота контрола и с выбранным, и с плашками в один ряд, длинное название не растягивает поле', async () => {
	const screen = await render(example());
	const long = [{ id: 1, text: 'Очень длинное название города, которое ни в какое поле не поместится целиком' }];

	expect(frame().getBoundingClientRect().height).toBe(30);

	for (const props of [{ value: [1] }, { value: [1], display: 'chips' as const }, { value: [1], items: long }]) {
		await screen.rerender(example(props));
		expect(frame().getBoundingClientRect()).toMatchObject({ height: 30, width: 240 });
		expect(frame().scrollWidth).toBe(frame().clientWidth);
	}

	await screen.rerender(example({ value: [1], items: long, display: 'chips' }));
	expect(frame().scrollWidth).toBe(frame().clientWidth);
});

test('класс и стиль на рамке, остальное на поле', async () => {
	const ref = vi.fn();

	await render(
		<MultiSelect aria-label='Города' items={cities} className='own' style={{ inlineSize: 111 }} data-testid='city' ref={ref}/>
	);
	expect(ref).toHaveBeenCalledExactlyOnceWith(page.getByTestId('city').element());
	expect(frame()).toHaveClass('own');
	expect(frame().getBoundingClientRect().width).toBe(111);
});
