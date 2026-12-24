import '#styles/tokens.css';

import { type ComponentProps, StrictMode, useState } from 'react';
import { beforeEach, expect, expectTypeOf, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Field } from '#components/field';
import { Window } from '#components/window';
import { applyTheme } from '#storybook/themes';

import { DropDownList } from './index';

interface City {
	id: number;
	text: string;
	country?: string;
}

const cities: City[] = [
	{ id: 1, text: 'Минск', country: 'Беларусь' },
	{ id: 2, text: 'Брест', country: 'Беларусь' },
	{ id: 3, text: 'Москва', country: 'Россия' },
	{ id: 4, text: 'Новый Уренгой', country: 'Россия' },
	{ id: 5, text: 'Новосибирск', country: 'Россия' }
];
const many: City[] = Array.from({ length: 500 }, (_, index) => ({ id: index, text: `Пункт ${String(index)}` }));

const onValueChange = vi.fn();
const onOpenChange = vi.fn();
const onSubmit = vi.fn();

const field = () => page.getByRole('combobox');
const listBox = () => page.getByRole('listbox');
const option = (name: string) => page.getByRole('option', { name, exact: true });
const active = () => document.getElementById(field().element().getAttribute('aria-activedescendant') ?? '')?.textContent;
const press = (keys: string) => userEvent.keyboard(keys);
/** Playwright русские буквы вставляет текстом, без нажатий клавиш. */
const typeLetters = async (text: string) => {
	for (const key of text) {
		field().element().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
		// между нажатиями поле успевает перерисоваться
		await pause(20);
	}
};
const pause = (time: number) => new Promise((resolve) => {
	setTimeout(resolve, time);
});

const example = (props: Partial<ComponentProps<typeof DropDownList<City>>> = {}) => (
	<StrictMode>
		<form
			style={{ inlineSize: 240 }}
			onSubmit={(event) => {
				event.preventDefault();
				onSubmit();
			}}
		>
			<DropDownList
				aria-label='Город'
				items={cities}
				onValueChange={onValueChange}
				onOpenChange={onOpenChange}
				{...props}
			/>
			<input aria-label='Дальше' style={{ marginBlockStart: 300 }}/>
			<button type='submit'>Сохранить</button>
		</form>
	</StrictMode>
);

beforeEach(async () => {
	applyTheme('classic');
	onValueChange.mockClear();
	onOpenChange.mockClear();
	onSubmit.mockClear();
	await page.viewport(1000, 700);
});

test('DL-1: клик открывает и ставит фокус, повторный закрывает без выбора', async () => {
	await render(example());
	// Safari по нажатию кнопку не фокусирует
	field().element().addEventListener('mousedown', (event) => {
		event.preventDefault();
	});
	await field().click();
	await expect.element(listBox()).toBeVisible();
	await expect.element(field()).toHaveFocus();

	await press('{ArrowDown}');
	await field().click();
	await expect.element(listBox()).not.toBeInTheDocument();
	expect(onValueChange).not.toHaveBeenCalled();
});

const openKeys = ['{ArrowDown}', '{ArrowUp}', '{Enter}', ' ', '{Alt>}{ArrowDown}{/Alt}'];

test.each(openKeys)('DL-2: «%s» открывает и значение не меняет', async (key) => {
	await render(example({ defaultValue: 3 }));
	await userEvent.tab();
	await press(key);
	await expect.element(listBox()).toBeVisible();
	expect(active()).toBe('Москва');
	expect(onValueChange).not.toHaveBeenCalled();
	expect(onSubmit).not.toHaveBeenCalled();
});

test('DL-2: Home и End ведут к краям, пробел выбирает', async () => {
	await render(example({ defaultValue: 3 }));
	await userEvent.tab();
	await press('{Enter}{End}');
	expect(active()).toBe('Новосибирск');
	await press('{Home}');
	expect(active()).toBe('Минск');
	await press(' ');
	await expect.element(listBox()).not.toBeInTheDocument();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(1, cities[0]);
});

test('DL-3: буквы открывают список и ведут к пункту', async () => {
	await render(example());
	await userEvent.tab();
	await typeLetters('новый у');
	await expect.poll(active).toBe('Новый Уренгой');
	expect(onValueChange).not.toHaveBeenCalled();
	await press('{Enter}');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(4, cities[3]);
});

test('DL-3: одна буква подряд перебирает пункты по кругу, недоступные мимо', async () => {
	await render(example({ isItemDisabled: ({ id }) => id === 4 }));
	await userEvent.tab();
	await typeLetters('м');
	await expect.poll(active).toBe('Минск');
	await typeLetters('м');
	await expect.poll(active).toBe('Москва');
	await typeLetters('м');
	await expect.poll(active).toBe('Минск');

	await pause(1100);
	await typeLetters('н');
	await expect.poll(active).toBe('Новосибирск');
});

test('DL-3: через секунду слово начинается заново, а пробел опять выбирает', async () => {
	await render(example());
	await userEvent.tab();
	await typeLetters('б');
	await expect.poll(active).toBe('Брест');
	await pause(1100);
	await press(' ');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(2, cities[1]);
});

test('DL-3: сочетания клавиш остаются браузеру', async () => {
	await render(example());
	await userEvent.tab();
	await press('{Control>}b{/Control}');
	await expect.element(listBox()).not.toBeInTheDocument();
});

test('DL-4: пока ничего не выбрано, видна подсказка', async () => {
	const screen = await render(example());

	await expect.element(field()).toHaveTextContent('Выберите значение');
	await screen.rerender(example({ placeholder: 'Любой город' }));
	await expect.element(field()).toHaveTextContent('Любой город');
});

test('LS-1: закрытого списка в DOM нет, в открытом нарисована только часть', async () => {
	await render(example({ items: many }));
	expect(document.querySelector('[popover], [role="listbox"]')).toBeNull();

	await field().click();
	await expect.element(listBox()).toBeVisible();
	expect(page.getByRole('option').elements().length).toBeLessThan(40);

	await press('{Escape}');
	expect(document.querySelector('[popover], [role="listbox"]')).toBeNull();
});

test('LS-2: список под полем во всю его ширину, а у нижнего края над ним', async () => {
	const screen = await render(example({ items: many }));
	const frame = () => field().element().parentElement?.getBoundingClientRect() ?? new DOMRect();
	const panel = () => document.querySelector('[popover]')?.getBoundingClientRect() ?? new DOMRect();

	await field().click();
	await expect.poll(() => panel().top).toBeCloseTo(frame().bottom, 0);
	expect(panel().width).toBeCloseTo(frame().width, 0);
	expect(panel().left).toBeCloseTo(frame().left, 0);
	await press('{Escape}');

	await screen.rerender(<div style={{ paddingBlockStart: 600 }}>{example({ items: many })}</div>);
	await field().click();
	await expect.poll(() => panel().bottom).toBeCloseTo(frame().top, 0);
});

test('LS-2: список сжался до свободного места: прокручивается он, а не панель', async () => {
	await page.viewport(1000, 160);
	await render(example({ items: many, defaultValue: 250 }));
	await field().click();
	await expect.element(option('Пункт 250')).toBeVisible();

	const panel = document.querySelector('[popover]');

	expect(panel?.scrollHeight).toBe(panel?.clientHeight);
	expect(panel?.getBoundingClientRect().bottom).toBeLessThanOrEqual(160);
});

test('LS-3: открыт на выбранном, он отмечен', async () => {
	await render(example({ items: many, defaultValue: 300 }));
	await field().click();
	await expect.element(option('Пункт 300')).toBeInViewport();
	await expect.element(option('Пункт 300')).toHaveAttribute('aria-selected', 'true');
	expect(active()).toBe('Пункт 300');
});

test('LS-4: отметка одна на мышь и клавиши, недоступные пропускаются', async () => {
	await render(example({ isItemDisabled: ({ id }) => id === 2 }));
	await field().click();
	expect(active()).toBe('Минск');
	await press('{ArrowUp}');
	expect(active()).toBe('Минск');
	await press('{ArrowDown}');
	expect(active()).toBe('Москва');
	await field().hover();
	await option('Новосибирск').hover();
	await expect.poll(active).toBe('Новосибирск');
	expect(document.querySelectorAll('[data-active]')).toHaveLength(1);
	expect(getComputedStyle(option('Новосибирск').element()).backgroundColor).toBe('rgb(85, 197, 243)');
	await expect.element(field()).toHaveFocus();
});

test('LS-5: Enter выбирает и форму не отправляет, Esc и Alt+↑ закрывают без выбора', async () => {
	await render(example({ defaultValue: 1 }));
	await userEvent.tab();
	await press('{Enter}{ArrowDown}{Escape}');
	await expect.element(listBox()).not.toBeInTheDocument();
	await press('{Enter}{ArrowDown}{Alt>}{ArrowUp}{/Alt}');
	await expect.element(listBox()).not.toBeInTheDocument();
	expect(onValueChange).not.toHaveBeenCalled();

	await press('{Enter}{ArrowDown}{Enter}');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(2, cities[1]);
	expect(onSubmit).not.toHaveBeenCalled();
	await expect.element(field()).toHaveFocus();
});

test('LS-5: в окне Esc закрывает сначала список', async () => {
	const onClose = vi.fn();

	await render(<Window.Root title='Заявка' modal onClose={onClose}><Window.Content>{example()}</Window.Content></Window.Root>);
	await field().click();
	await expect.element(listBox()).toBeVisible();
	await press('{Escape}');
	await expect.element(listBox()).not.toBeInTheDocument();
	expect(onClose).not.toHaveBeenCalled();
	await press('{Escape}');
	expect(onClose).toHaveBeenCalledOnce();
});

test('LS-6: Tab и клик мимо выбирают то, до чего дошли клавишами, один раз', async () => {
	await render(example({ defaultValue: 1 }));
	await userEvent.tab();
	await press('{Enter}{ArrowDown}');
	await userEvent.tab();
	await expect.element(page.getByLabelText('Дальше')).toHaveFocus();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(2, cities[1]);

	await field().click();
	await press('{ArrowDown}');
	await page.getByLabelText('Дальше').click();
	await expect.element(listBox()).not.toBeInTheDocument();
	expect(onValueChange).toHaveBeenCalledTimes(2);
	expect(onValueChange).toHaveBeenLastCalledWith(3, cities[2]);
});

test('LS-6: страница выбор не приняла: событие всё равно одно', async () => {
	await render(example({ value: 1 }));
	await userEvent.tab();
	await press('{Enter}{ArrowDown}');
	await userEvent.tab();
	await expect.element(page.getByLabelText('Дальше')).toHaveFocus();
	expect(onValueChange).toHaveBeenCalledOnce();
});

test('LS-6: отмеченный мышью или самим списком при уходе не выбирается', async () => {
	await render(example());
	await userEvent.tab();
	await press('{Enter}');
	await userEvent.tab();
	await expect.element(listBox()).not.toBeInTheDocument();

	await field().click();
	await option('Москва').hover();
	await option('Брест').hover();
	await expect.poll(active).toBe('Брест');
	await userEvent.tab();
	expect(onValueChange).not.toHaveBeenCalled();
});

test('LS-6: фокус увела страница: список закрыт, выбрано то, до чего дошли', async () => {
	await render(example());
	await field().click();
	await press('{ArrowDown}');
	(page.getByLabelText('Дальше').element() as HTMLElement).focus();
	await expect.element(listBox()).not.toBeInTheDocument();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(2, cities[1]);
});

test('нажатие мимо пунктов, но внутри списка его не закрывает', async () => {
	await render(example({ items: [] }));
	await field().click();
	await page.getByText('Нет данных').click();
	await expect.element(listBox()).toBeInTheDocument();
	await expect.element(field()).toHaveFocus();
});

test('LS-7: то же самое значение: события нет. Значение страницы тоже без события', async () => {
	const screen = await render(example({ value: 1 }));

	await field().click();
	await option('Минск').click();
	await expect.element(listBox()).not.toBeInTheDocument();
	await screen.rerender(example({ value: 3 }));
	await expect.element(field()).toHaveTextContent('Москва');
	expect(onValueChange).not.toHaveBeenCalled();

	// страница выбор не приняла
	await field().click();
	await option('Брест').click();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(2, cities[1]);
	await expect.element(field()).toHaveTextContent('Москва');
});

test('LS-8: названия нет в items: ключ не виден, название от страницы или то, что уже показывали', async () => {
	const screen = await render(example({ items: [], value: 3, loading: true }));

	await expect.element(field()).toHaveTextContent('Загрузка…');
	await screen.rerender(example({ items: [], value: 3 }));
	await expect.element(field()).toHaveTextContent('Выберите значение');
	await screen.rerender(example({ items: [], value: 3, selectedItem: { id: 3, text: 'Гродно' } }));
	await expect.element(field()).toHaveTextContent('Гродно');
	await screen.rerender(example({ value: 3 }));
	await expect.element(field()).toHaveTextContent('Москва');
	await screen.rerender(example({ items: [], value: 3, loading: true }));
	await expect.element(field()).toHaveTextContent('Москва');
});

test('LS-8: страница сменила items в ответ на закрытие: название выбранного на месте', async () => {
	function Place() {
		const [items, setItems] = useState(cities);

		return (
			<DropDownList
				aria-label='Город'
				items={items}
				onOpenChange={(open) => {
					setItems(open ? cities : []);
				}}
			/>
		);
	}

	await render(<Place/>);
	await field().click();
	await option('Брест').click();
	await expect.element(field()).toHaveTextContent('Брест');
});

test('LS-9: группы собраны вместе, заголовок текущей закреплён', async () => {
	const items = many.map((item) => ({ ...item, country: item.id % 2 ? 'Нечётные' : 'Чётные' }));

	await render(example({ items, groupBy: ({ country = '' }) => country, defaultValue: 301 }));
	await field().click();
	await expect.element(option('Пункт 301')).toBeInViewport();
	await expect.element(page.getByText('Нечётные')).toBeInViewport();
	expect(option('Пункт 301').element().ariaPosInSet).toBe('401');
});

test('свой вид пункта и группы', async () => {
	await render(example({
		groupBy: ({ country }) => country ?? '',
		renderItem: ({ text }) => <b>{text}</b>,
		renderGroup: (group) => `Страна: ${group}`
	}));
	await field().click();
	await expect.element(page.getByText('Страна: Беларусь')).toBeVisible();
	expect(option('Брест').element().querySelector('b')).not.toBeNull();
});

test('LS-10: загрузка прячет прежние пункты, потом список встаёт на выбранный', async () => {
	const screen = await render(example({ loading: true, defaultValue: 3 }));

	await expect.element(field()).toHaveTextContent('Москва');
	await field().click();
	await expect.element(page.getByText('Загрузка…')).toBeVisible();
	await press('{ArrowDown}{Enter}');
	await typeLetters('м');
	expect(onValueChange).not.toHaveBeenCalled();

	await screen.rerender(example({ defaultValue: 3 }));
	await expect.poll(active).toBe('Москва');
	await screen.rerender(example({ items: [], defaultValue: 3 }));
	await expect.element(page.getByText('Нет данных')).toBeVisible();
});

test('LS-11: onOpenChange приходит по разу', async () => {
	await render(example());
	await field().click();
	await press('{ArrowDown}');
	await page.getByLabelText('Дальше').click();
	expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
});

test('LS-12: недоступное и только для чтения не открываются', async () => {
	const screen = await render(example({ disabled: true, defaultValue: 1 }));

	await field().click({ force: true });
	await expect.element(listBox()).not.toBeInTheDocument();

	await screen.rerender(example({ readOnly: true, defaultValue: 1 }));
	await field().click();
	await press('{ArrowDown}');
	await typeLetters('м');
	await expect.element(field()).toHaveFocus();
	await expect.element(listBox()).not.toBeInTheDocument();
	expect(onOpenChange).not.toHaveBeenCalled();
});

test.each([{ disabled: true }, { readOnly: true }])('LS-12: стало %o при открытом списке: он закрыт без выбора', async (props) => {
	const screen = await render(example());

	await field().click();
	await press('{ArrowDown}');
	await screen.rerender(example(props));
	await expect.element(listBox()).not.toBeInTheDocument();
	await screen.rerender(example());
	await pause(50);
	await expect.element(listBox()).not.toBeInTheDocument();
	expect(onValueChange).not.toHaveBeenCalled();
	expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
});

test('LS-13: скринридер слышит подпись, значение, отмеченный пункт и его место', async () => {
	await render(
		<Field.Root error='Не заполнено'>
			<Field.Label>Город вылета</Field.Label>
			<Field.Control><DropDownList items={cities} defaultValue={3}/></Field.Control>
		</Field.Root>
	);
	await page.getByText('Город вылета').click();

	const control = page.getByRole('combobox', { name: 'Город вылета' });

	await expect.element(control).toHaveFocus();
	await expect.element(control).toHaveTextContent('Москва');
	await expect.element(control).toHaveAttribute('aria-expanded', 'false');
	await press('{Enter}');
	await expect.element(control).toHaveAttribute('aria-expanded', 'true');
	await expect.element(page.getByRole('listbox', { name: 'Город вылета' })).toBeVisible();
	expect(listBox().element().id).toBe(control.element().getAttribute('aria-controls'));
	expect(option('Москва').element().ariaPosInSet).toBe('3');
	expect(option('Москва').element().ariaSetSize).toBe('5');
	await expect.element(option('Москва')).toHaveAttribute('aria-selected', 'true');
});

test('ключ и название берутся из любых полей, типы их требуют', async () => {
	const items = [{ code: 'by', title: 'Беларусь' }, { code: 'ru', title: 'Россия' }];

	await render(
		<DropDownList
			aria-label='Страна'
			items={items}
			getId={({ code }) => code}
			getText={({ title }) => title}
			defaultValue='ru'
			onValueChange={(value, item) => {
				expectTypeOf(value).toEqualTypeOf<string>();
				expectTypeOf(item).toEqualTypeOf<{ code: string; title: string }>();
				onValueChange(value, item);
			}}
		/>
	);
	await field().click();
	await option('Беларусь').click();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('by', items[0]);

	const mixed: ({ id: number; text: string } | { code: string; title: string })[] = [];
	const coded = [{ id: 1, code: 'by', text: 'Беларусь' }];

	// @ts-expect-error -- у части пунктов нет ни id, ни text
	<DropDownList items={mixed}/>;
	<DropDownList
		items={mixed}
		getId={(item) => {
			expectTypeOf(item).toEqualTypeOf<typeof mixed[number]>();

			return 'id' in item ? item.id : item.code;
		}}
		getText={(item) => 'text' in item ? item.text : item.title}
	/>;
	// тип ключа задаёт getId, даже если в пункте есть свой id
	<DropDownList
		items={coded}
		getId={(item: typeof coded[number]) => item.code}
		value='by'
		onValueChange={(value) => {
			expectTypeOf(value).toEqualTypeOf<string>();
		}}
	/>;
	// @ts-expect-error -- в пункте нет ни id, ни text
	<DropDownList items={items}/>;
	// @ts-expect-error -- ключ это число
	<DropDownList items={cities} value='1'/>;
	<DropDownList
		items={cities}
		onValueChange={(value) => {
			expectTypeOf(value).toEqualTypeOf<number>();
		}}
	/>;
});

test('LS-7: пункт 0 такой же, как остальные', async () => {
	await render(
		<DropDownList aria-label='Скидка' items={[0, 10, 20]} getId={(item) => item} getText={String} onValueChange={onValueChange}/>
	);
	await field().click();
	await option('0').click();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(0, 0);
});

test('LS-8: selectedItem тоже бывает нулём', async () => {
	await render(
		<DropDownList
			aria-label='Скидка'
			items={[]}
			getId={(item: number) => item}
			getText={(item) => `${String(item)}%`}
			value={0}
			selectedItem={0}
		/>
	);
	await expect.element(field()).toHaveTextContent('0%');
});

test('LS-8: название из selectedItem остаётся, когда страница его убрала', async () => {
	const screen = await render(example({ value: 77, items: [], selectedItem: { id: 77, text: 'Гродно' } }));

	await expect.element(field()).toHaveTextContent('Гродно');
	await screen.rerender(example({ value: 77, items: [] }));
	await expect.element(field()).toHaveTextContent('Гродно');
});

test('LS-6: страница сменила значение: прежняя отметка при уходе не выбирается', async () => {
	const screen = await render(example({ value: 1 }));

	await field().click();
	await press('{ArrowDown}');
	await screen.rerender(example({ value: 5 }));
	await userEvent.tab();
	expect(onValueChange).not.toHaveBeenCalled();
});

test('класс и стиль на рамке, остальное на кнопке, ref тоже', async () => {
	const ref = vi.fn();

	await render(
		<DropDownList
			aria-label='Город'
			items={cities}
			className='own'
			style={{ inlineSize: 111 }}
			data-testid='city'
			ref={ref}
		/>
	);

	const button = page.getByTestId('city').element();

	expect(button.tagName).toBe('BUTTON');
	expect(ref).toHaveBeenCalledWith(button);
	expect(button.parentElement).toHaveClass('own');
	expect(button.parentElement?.getBoundingClientRect().width).toBe(111);
	expect(button.parentElement?.getBoundingClientRect().height).toBe(30);
});
