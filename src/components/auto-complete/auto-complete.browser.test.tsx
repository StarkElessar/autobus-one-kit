import '#styles/tokens.css';

import { type ComponentProps, type ReactNode, StrictMode, useState } from 'react';
import { beforeEach, expect, expectTypeOf, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Field } from '#components/field';
import { applyTheme } from '#storybook/themes';

import { AutoComplete } from './index';

const streets = ['Лесная улица', 'Луговая улица', 'Садовая улица', 'Лесной проезд'];

const onValueChange = vi.fn();
const onItemSelect = vi.fn();
const onSearchChange = vi.fn();
const onSubmit = vi.fn();

const field = () => page.getByRole('combobox');
const input = () => field().element() as HTMLInputElement;
const listBox = () => page.getByRole('listbox');
const option = (name: string) => page.getByRole('option', { name, exact: true });
const options = () => page.getByRole('option').elements().map(({ textContent }) => textContent);
const active = () => document.getElementById(input().getAttribute('aria-activedescendant') ?? '')?.textContent;
const press = (keys: string) => userEvent.keyboard(keys);
const pause = (time: number) => new Promise((resolve) => {
	setTimeout(resolve, time);
});

type Props = Partial<ComponentProps<typeof AutoComplete<string>>>;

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
	<AutoComplete aria-label='Адрес' items={streets} onValueChange={onValueChange} onItemSelect={onItemSelect} {...props}/>
);

beforeEach(async () => {
	applyTheme('classic');
	vi.clearAllMocks();
	await page.viewport(1000, 700);
});

test('AC-1: страница получает каждый текст, подсказка подставляет свой', async () => {
	await render(example());
	await field().click();
	await press('лес');
	expect(onValueChange.mock.calls).toEqual([['л'], ['ле'], ['лес']]);
	expect(options()).toEqual(['Лесная улица', 'Лесной проезд']);
	await option('Лесной проезд').click();
	expect(onValueChange).toHaveBeenLastCalledWith('Лесной проезд');
	expect(onValueChange).toHaveBeenCalledTimes(4);
	expect(onItemSelect).toHaveBeenCalledExactlyOnceWith('Лесной проезд');
	await expect.element(field()).toHaveValue('Лесной проезд');
	await expect.element(field()).toHaveFocus();
	await expect.element(listBox()).not.toBeInTheDocument();
});

test('AC-1: текст, которого нет в подсказках, остаётся', async () => {
	await render(example());
	await field().fill('Лес');
	await userEvent.tab();
	await expect.element(field()).toHaveValue('Лес');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('Лес');
	expect(onItemSelect).not.toHaveBeenCalled();
});

test('AC-2: Enter без отметки отправляет форму, с отметкой подставляет подсказку', async () => {
	await render(example());
	await field().fill('лес');
	await expect.element(listBox()).toBeVisible();
	expect(active()).toBeUndefined();
	await press('{Enter}');
	expect(onSubmit).toHaveBeenCalledOnce();
	await expect.element(field()).toHaveValue('лес');
	await expect.element(listBox()).not.toBeInTheDocument();

	await press('{ArrowDown}{ArrowDown}');
	await expect.poll(active).toBe('Лесная улица');
	await press('{Enter}');
	await expect.element(field()).toHaveValue('Лесная улица');
	expect(onSubmit).toHaveBeenCalledOnce();
});

test('AC-2: после новой буквы и после закрытия отметки нет, Enter отправляет форму', async () => {
	await render(example());
	await field().click();
	await press('лес{ArrowDown}');
	await expect.poll(active).toBe('Лесная улица');
	await press('н');
	await expect.poll(active).toBeUndefined();
	await press('{Enter}');
	expect(onSubmit).toHaveBeenCalledTimes(1);

	await press('{ArrowDown}{ArrowDown}{Escape}{Enter}');
	expect(onSubmit).toHaveBeenCalledTimes(2);
	await press('{ArrowDown}');
	await expect.element(listBox()).toBeVisible();
	expect(active()).toBeUndefined();
	expect(onItemSelect).not.toHaveBeenCalled();
});

test('AC-3: букв для поиска на сервере мало: прежних подсказок не видно', async () => {
	await render(example({ onSearchChange }));
	await field().fill('лес');
	await expect.element(listBox()).toBeVisible();
	await field().fill('ле');
	await expect.element(listBox()).not.toBeInTheDocument();
});

test('AC-4: Shift со стрелкой выделяет текст, список не открывает', async () => {
	await render(example({ defaultValue: 'лес' }));
	await field().click();
	await press('{Shift>}{ArrowDown}{/Shift}');
	await pause(50);
	await expect.element(listBox()).not.toBeInTheDocument();
});

test('AC-3: нет подсказок или они загружаются: нет и панели', async () => {
	const screen = await render(example());

	await field().fill('лесю');
	await pause(50);
	expect(document.querySelector('[popover]')).toBeNull();
	await expect.element(field()).toHaveAttribute('aria-expanded', 'false');

	await field().fill('лес');
	await expect.element(field()).toHaveAttribute('aria-expanded', 'true');
	await screen.rerender(example({ loading: true }));
	await expect.element(listBox()).not.toBeInTheDocument();
	await press('{Enter}');
	expect(onSubmit).toHaveBeenCalledOnce();
	// после отправки подсказки уже не нужны
	await screen.rerender(example());
	await pause(50);
	await expect.element(listBox()).not.toBeInTheDocument();
});

test('AC-4: клик не открывает, стрелка открывает, стёртое закрывает', async () => {
	await render(example());
	await field().click();
	await pause(50);
	await expect.element(listBox()).not.toBeInTheDocument();
	await press('{ArrowDown}');
	await expect.poll(options).toEqual(streets);
	expect(active()).toBeUndefined();
	await field().fill('лес');
	await expect.poll(options).toHaveLength(2);
	await field().fill('');
	await expect.element(listBox()).not.toBeInTheDocument();
	expect(onValueChange).toHaveBeenLastCalledWith('');
});

test('AC-5: поиск на сервере, подставленный текст его не начинает', async () => {
	function Remote() {
		const [items, setItems] = useState<string[]>([]);

		return (
			<AutoComplete
				aria-label='Адрес'
				items={items}
				onSearchChange={(query) => {
					onSearchChange(query);
					setItems(query ? streets.filter((street) => street.toLowerCase().includes(query)) : []);
				}}
			/>
		);
	}

	await render(form(<Remote/>));
	await field().click();
	await press('ле');
	await pause(300);
	expect(onSearchChange).not.toHaveBeenCalled();
	await press('с');
	await expect.poll(options).toEqual(['Лесная улица', 'Лесной проезд']);
	await option('Лесная улица').click();
	await pause(300);
	expect(onSearchChange.mock.calls).toEqual([['лес'], ['']]);
	await expect.element(listBox()).not.toBeInTheDocument();

	// стрелка ищет по тексту, который стоит в поле
	await press('{ArrowDown}');
	await expect.poll(() => onSearchChange.mock.calls.length).toBe(3);
	expect(onSearchChange).toHaveBeenLastCalledWith('Лесная улица');
});

test('AC-5: новая буква: прежних подсказок не видно, Enter их не подставит', async () => {
	await render(example({ onSearchChange }));
	await field().fill('лес');
	await expect.poll(() => options().length).toBe(4);
	await press('{ArrowDown}н{Enter}');
	expect(onValueChange).toHaveBeenLastCalledWith('лесн');
	expect(onItemSelect).not.toHaveBeenCalled();
	await pause(300);
	expect(onSearchChange.mock.calls).toEqual([['лес'], ['']]);
});

test('AC-6: страница поставила другой текст: список закрыт, отмеченное не подставляется', async () => {
	const screen = await render(example({ value: 'лес', onSearchChange }));

	await field().click();
	await press('{ArrowDown}');
	await expect.element(listBox()).toBeVisible();
	await press('{ArrowDown}');
	await screen.rerender(example({ value: 'Садовая улица', onSearchChange }));
	await expect.element(listBox()).not.toBeInTheDocument();
	await userEvent.tab();
	expect(onItemSelect).not.toHaveBeenCalled();
	expect(onSearchChange).toHaveBeenLastCalledWith('');
});

test('AC-6: страница правит набранное на лету: подсказки видны', async () => {
	function Upper() {
		const [text, setText] = useState('');

		return (
			<AutoComplete
				aria-label='Адрес'
				items={streets}
				value={text}
				onValueChange={(next) => {
					setText(next.toUpperCase());
				}}
				onKeyDown={({ key }) => {
					if (key === 'F2') {
						setText('УЛИЦА');
					}
				}}
			/>
		);
	}

	await render(form(<Upper/>));
	await field().click();
	await press('лес');
	await expect.element(field()).toHaveValue('ЛЕС');
	await expect.poll(options).toHaveLength(2);
	await press('{F2}');
	await expect.element(field()).toHaveValue('УЛИЦА');
	await expect.element(listBox()).not.toBeInTheDocument();
	await press('{ArrowDown}{ArrowDown}{Enter}');
	await expect.element(field()).toHaveValue('ЛЕСНАЯ УЛИЦА');
});

test('LS-5: Esc закрывает, текст остаётся, отмеченное не подставляется', async () => {
	await render(example());
	await field().fill('лес');
	await press('{ArrowDown}{Escape}');
	await expect.element(listBox()).not.toBeInTheDocument();
	await expect.element(field()).toHaveValue('лес');
	await press('{Alt>}{ArrowDown}{/Alt}');
	await expect.element(listBox()).toBeVisible();
	await press('{Alt>}{ArrowUp}{/Alt}');
	await expect.element(listBox()).not.toBeInTheDocument();
	expect(onItemSelect).not.toHaveBeenCalled();
});

test('LS-5: слово из IME Enter заканчивает, а не подставляет', async () => {
	await render(example());
	await field().fill('лес');
	await press('{ArrowDown}');
	input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true }));
	await pause(50);
	expect(onItemSelect).not.toHaveBeenCalled();
});

test('LS-6: Tab и клик мимо подставляют то, до чего дошли стрелками, один раз', async () => {
	await render(example());
	await field().fill('лес');
	await press('{ArrowDown}');
	await userEvent.tab();
	expect(onItemSelect).toHaveBeenCalledExactlyOnceWith('Лесная улица');

	await field().fill('лес');
	await press('{ArrowDown}{ArrowDown}');
	await page.getByRole('textbox', { name: 'Дальше' }).click();
	expect(onItemSelect).toHaveBeenLastCalledWith('Лесной проезд');
	expect(onItemSelect).toHaveBeenCalledTimes(2);

	await field().fill('лес');
	await option('Лесной проезд').hover();
	await option('Лесная улица').hover();
	await userEvent.tab();
	expect(onItemSelect).toHaveBeenCalledTimes(2);
	await expect.element(field()).toHaveValue('лес');
});

test('LS-12: только для чтения: не открывается', async () => {
	await render(example({ readOnly: true, defaultValue: 'лес' }));
	await field().click();
	await press('{ArrowDown}');
	await pause(50);
	await expect.element(listBox()).not.toBeInTheDocument();
});

test('подсказки любого вида, одинаковые тексты тоже, типы требуют getText', async () => {
	const items = [{ code: 1, title: 'Мир' }, { code: 2, title: 'Мир' }];

	await render(
		<AutoComplete
			aria-label='Адрес'
			items={items}
			getText={({ title }) => title}
			renderItem={({ code, title }) => `${title} ${String(code)}`}
			onItemSelect={(item) => {
				expectTypeOf(item).toEqualTypeOf<{ code: number; title: string }>();
				onItemSelect(item);
			}}
		/>
	);
	await field().fill('мир');
	await press('{ArrowDown}{ArrowDown}');
	await expect.poll(active).toBe('Мир 2');
	await press('{Enter}');
	expect(onItemSelect).toHaveBeenCalledExactlyOnceWith(items[1]);
	await expect.element(field()).toHaveValue('Мир');

	// @ts-expect-error -- в подсказке нет text
	<AutoComplete items={items}/>;
	<AutoComplete items={[{ id: 1, text: 'Мир' }]}/>;
});

test('LS-13: подпись поля у списка, класс и стиль на рамке, ref на поле', async () => {
	const ref = vi.fn();

	await render(
		<Field.Root>
			<Field.Label>Адрес посадки</Field.Label>
			<Field.Control><AutoComplete items={streets} className='own' style={{ inlineSize: 111 }} ref={ref}/></Field.Control>
		</Field.Root>
	);
	await page.getByRole('combobox', { name: 'Адрес посадки' }).fill('лес');
	await expect.element(page.getByRole('listbox', { name: 'Адрес посадки' })).toBeVisible();
	expect(ref).toHaveBeenCalledExactlyOnceWith(input());
	expect(input().parentElement).toHaveClass('own');
	expect(input().parentElement?.getBoundingClientRect().width).toBe(111);
});
