import '#styles/tokens.css';

import { type ComponentProps, type ReactNode, StrictMode, useRef, useState } from 'react';
import { beforeEach, expect, expectTypeOf, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Field } from '#components/field';
import { Tabs } from '#components/tabs';
import { applyTheme } from '#storybook/themes';

import { ComboBox } from './index';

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
const onOpenChange = vi.fn();
const onSearchChange = vi.fn();
const onSubmit = vi.fn();

const field = () => page.getByRole('combobox');
const input = () => field().element() as HTMLInputElement;
const arrow = () => page.getByRole('button', { name: 'Показать список' });
const listBox = () => page.getByRole('listbox');
const option = (name: string) => page.getByRole('option', { name, exact: true });
const options = () => page.getByRole('option').elements().map(({ textContent }) => textContent);
const active = () => document.getElementById(input().getAttribute('aria-activedescendant') ?? '')?.textContent;
const press = (keys: string) => userEvent.keyboard(keys);
const pause = (time: number) => new Promise((resolve) => {
	setTimeout(resolve, time);
});

type Props = Partial<ComponentProps<typeof ComboBox<City>>>;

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
	<ComboBox
		aria-label='Город'
		items={cities}
		onValueChange={onValueChange}
		onOpenChange={onOpenChange}
		{...props}
	/>
);

beforeEach(async () => {
	applyTheme('classic');
	vi.clearAllMocks();
	await page.viewport(1000, 700);
});

test('CB-1: клик открывает, повторный только ставит курсор, стрелка открывает и закрывает', async () => {
	await render(example({ defaultValue: 3 }));
	await field().click();
	await expect.element(listBox()).toBeVisible();
	await field().click();
	await expect.element(listBox()).toBeVisible();
	await arrow().click();
	await expect.element(listBox()).not.toBeInTheDocument();
	await expect.element(field()).toHaveFocus();
	await expect.element(arrow()).toHaveAttribute('aria-expanded', 'false');
	await arrow().click();
	await expect.element(listBox()).toBeVisible();
	await expect.element(arrow()).toHaveAttribute('aria-expanded', 'true');
	expect(onOpenChange.mock.calls).toEqual([[true], [false], [true]]);
	await expect.element(field()).toHaveAttribute('autocomplete', 'off');
});

test('CB-1: Tab обходит кнопку со стрелкой, с неё поле тоже получает фокус', async () => {
	await render(example());
	await arrow().click();
	await expect.element(field()).toHaveFocus();
	await press('{Escape}');
	await userEvent.tab();
	await expect.element(page.getByLabelText('Дальше')).toHaveFocus();
});

test('CB-2: стёртый текст сразу даёт null, список остаётся весь', async () => {
	await render(example({ defaultValue: 3 }));
	await field().click();
	await press('{ControlOrMeta>}a{/ControlOrMeta}{Backspace}');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(null, null);
	expect(options()).toHaveLength(5);
	await press('{Enter}');
	await expect.element(listBox()).not.toBeInTheDocument();
	expect(onSubmit).not.toHaveBeenCalled();
	await userEvent.tab();
	await expect.element(field()).toHaveValue('');
	expect(onValueChange).toHaveBeenCalledOnce();
});

test('CB-2: страница пустое значение не приняла: после ухода прежний текст', async () => {
	await render(example({ value: 3 }));
	await field().click();
	await press('{ControlOrMeta>}a{/ControlOrMeta}{Backspace}');
	await expect.element(field()).toHaveValue('');
	await userEvent.tab();
	await expect.element(field()).toHaveValue('Москва');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(null, null);
});

test('CB-3: поиск по вхождению, «е» находит «ё», следующее открытие показывает всё', async () => {
	await render(example());
	await field().fill('ЛЕВ');
	expect(options()).toEqual(['Могилёв']);
	await field().fill('ск');
	expect(options()).toEqual(['Минск', 'Москва', 'Новосибирск']);
	await press('{Escape}');
	await expect.element(field()).toHaveValue('');
	await field().click();
	expect(options()).toHaveLength(5);
	expect(onValueChange).not.toHaveBeenCalled();
});

test('CB-4: набор открывает список и отмечает первый найденный, Enter его выбирает', async () => {
	await render(example());
	await field().fill('мо');
	await expect.element(listBox()).toBeVisible();
	await expect.poll(active).toBe('Могилёв');
	await field().fill('моск');
	await expect.poll(active).toBe('Москва');
	await press('{Enter}');
	await expect.element(listBox()).not.toBeInTheDocument();
	await expect.element(field()).toHaveValue('Москва');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(3, cities[2]);
	expect(onSubmit).not.toHaveBeenCalled();
});

test('CB-4: ничего не нашлось: Enter ничего не делает', async () => {
	await render(example({ defaultValue: 3 }));
	await field().fill('ббб');
	await expect.element(page.getByText('Нет данных')).toBeVisible();
	await press('{Enter}');
	await expect.element(field()).toHaveValue('ббб');
	expect(onValueChange).not.toHaveBeenCalled();
	expect(onSubmit).not.toHaveBeenCalled();
});

test('CB-5: единственный пункт выбирается сам, стёртый не возвращается', async () => {
	const one = [cities[2] as City];
	const screen = await render(example({ autoSelectSingle: true, loading: true, items: [] }));

	expect(onValueChange).not.toHaveBeenCalled();
	await screen.rerender(example({ autoSelectSingle: true, items: one }));
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(3, one[0]);
	await expect.element(field()).toHaveValue('Москва');

	await field().clear();
	await userEvent.tab();
	await screen.rerender(example({ autoSelectSingle: true, items: [...one] }));
	await expect.element(field()).toHaveValue('');

	await screen.rerender(example({ autoSelectSingle: true, loading: true, items: one }));
	await screen.rerender(example({ autoSelectSingle: true, items: one }));
	await expect.element(field()).toHaveValue('Москва');
});

const skipped: Props[] = [
	{ value: 5 },
	{ disabled: true },
	{ readOnly: true },
	{ loading: true },
	{ autoSelectSingle: false },
	{ onSearchChange },
	{ isItemDisabled: () => true },
	{ items: cities }
];

test.each(skipped)('CB-5: сам не выбирается: %o', async (props) => {
	await render(example({ autoSelectSingle: true, items: cities.slice(0, 1), ...props }));
	await pause(50);
	expect(onValueChange).not.toHaveBeenCalled();
});

test('CB-5: в недоступной форме не выбирается, в открытой для правки да', async () => {
	const inForm = (disabled: boolean) => (
		<fieldset disabled={disabled}>{example({ autoSelectSingle: true, items: cities.slice(0, 1) })}</fieldset>
	);
	const screen = await render(inForm(true));

	await pause(50);
	expect(onValueChange).not.toHaveBeenCalled();
	await screen.rerender(inForm(false));
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(1, cities[0]);
});

test('CB-5: единственный загрузился в открытый список: выбран, когда список закрыли', async () => {
	const screen = await render(example({ autoSelectSingle: true, loading: true, items: [] }));

	await field().click();
	await screen.rerender(example({ autoSelectSingle: true, items: cities.slice(0, 1) }));
	await expect.element(option('Минск')).toBeVisible();
	expect(onValueChange).not.toHaveBeenCalled();
	await userEvent.tab();
	await expect.element(field()).toHaveValue('Минск');
	expect(onValueChange).toHaveBeenCalledOnce();
});

test('CB-5: выбор человека, который страница не приняла, сам не повторяется', async () => {
	const screen = await render(example({ autoSelectSingle: true, loading: true, items: [], value: null }));

	await field().click();
	await screen.rerender(example({ autoSelectSingle: true, items: cities.slice(0, 1), value: null }));
	await option('Минск').click();
	await pause(50);
	expect(onValueChange).toHaveBeenCalledOnce();
});

test('CB-5: нашёлся один: сам он не выбирается', async () => {
	await render(example({ autoSelectSingle: true }));
	await field().fill('брест');
	await pause(50);
	expect(onValueChange).not.toHaveBeenCalled();
});

test('CB-6: набранное целиком название выбирается при уходе', async () => {
	await render(example());
	await field().fill(' москва ');
	await userEvent.tab();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(3, cities[2]);
	await expect.element(field()).toHaveValue('Москва');

	await field().fill('брест');
	await page.getByLabelText('Дальше').click();
	expect(onValueChange).toHaveBeenLastCalledWith(5, cities[4]);
	expect(onValueChange).toHaveBeenCalledTimes(2);
});

test.each(['моск', 'ббб', '  '])('CB-6: «%s»: при уходе прежнее значение', async (text) => {
	await render(example({ defaultValue: 5 }));
	await field().fill(text);
	await userEvent.tab();
	await expect.element(field()).toHaveValue('Брест');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('CB-6: дошли стрелками: выбирается отмеченный, а не набранный', async () => {
	await render(example());
	await field().fill('мо');
	await press('{ArrowDown}');
	await userEvent.tab();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(3, cities[2]);
});

test('CB-6: у двух пунктов одно название, выбран второй: он и остаётся', async () => {
	const twins = [{ id: 1, text: 'Анна' }, { id: 2, text: 'Анна' }];

	await render(example({ items: twins, defaultValue: 2 }));
	await field().fill('анна');
	await userEvent.tab();
	expect(onValueChange).not.toHaveBeenCalled();
});

test('CB-6: недоступный пункт набором не выбрать', async () => {
	await render(example({ isItemDisabled: ({ id }) => id === 3 }));
	await field().fill('москва');
	await userEvent.tab();
	await expect.element(field()).toHaveValue('');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('CB-6: вкладку со списком сменила страница: ничего не выбрано', async () => {
	function Place() {
		const [tab, setTab] = useState('a');

		return (
			<>
				<button
					type='button'
					onMouseDown={(event) => {
						event.preventDefault();
					}}
				>
					Мимо
				</button>
				<Tabs.Root value={tab} onValueChange={setTab}>
					<Tabs.Panel value='a' keepMounted>
						<ComboBox
							aria-label='Город'
							items={cities}
							onValueChange={onValueChange}
							onKeyDown={({ key }) => {
								if (key === 'F2') {
									setTab('b');
								}
							}}
						/>
					</Tabs.Panel>
				</Tabs.Root>
			</>
		);
	}

	await render(<Place/>);
	await field().click();
	await press('{ArrowDown}{F2}');
	await pause(50);
	expect(listBox().elements()).toEqual([]);
	expect(onValueChange).not.toHaveBeenCalled();
});

/** Страница ищет сама: отвечает, когда скажет тест. */
function Remote(props: Props) {
	const [query, setQuery] = useState('');
	const [answer, setAnswer] = useState({ query: '', items: [] as City[] });
	/** Отвечают на последний текст, даже если страница с ним ещё не нарисована. */
	const sentRef = useRef('');

	return (
		<>
			<ComboBox
				aria-label='Город'
				items={answer.items}
				loading={answer.query !== query}
				onSearchChange={(next) => {
					onSearchChange(next);
					setQuery(next);
					sentRef.current = next;

					if (next === '') {
						setAnswer({ query: '', items: [] });
					}
				}}
				onValueChange={onValueChange}
				{...props}
			/>
			<button
				type='button'
				onMouseDown={(event) => {
					event.preventDefault();
				}}
				onClick={() => {
					const sent = sentRef.current;

					setAnswer({ query: sent, items: cities.filter(({ text }) => text.toLowerCase().includes(sent.slice(0, 2))) });
				}}
			>
				Ответ
			</button>
		</>
	);
}

const answer = () => {
	(page.getByRole('button', { name: 'Ответ' }).element() as HTMLElement).click();
};

test('CB-7: страница получает текст через паузу и с третьей буквы, пункты показаны как пришли', async () => {
	await render(form(<Remote/>));
	await field().click();
	await expect.element(page.getByText('Начните вводить, минимум 3 симв.')).toBeVisible();
	await field().fill('мо');
	await pause(300);
	expect(onSearchChange).not.toHaveBeenCalled();
	await expect.element(page.getByText('Начните вводить, минимум 3 симв.')).toBeVisible();

	await field().fill('мос');
	await field().fill('моск ');
	expect(onSearchChange).not.toHaveBeenCalled();
	await expect.poll(() => onSearchChange.mock.calls).toEqual([['моск']]);
	await expect.element(page.getByText('Загрузка…')).toBeVisible();
	answer();
	// «Могилёв» не содержит «моск», но прислала его страница
	await expect.poll(options).toEqual(['Могилёв', 'Москва']);
	await expect.poll(active).toBe('Могилёв');
});

test('CB-7: порог меняется, а пункты без поиска видны сразу', async () => {
	await render(example({ onSearchChange, minSearchLength: 1 }));
	await field().click();
	expect(options()).toHaveLength(5);
	await field().fill('м');
	await expect.poll(() => onSearchChange.mock.calls).toEqual([['м']]);
});

test('CB-7: текст снова стал коротким: поиск у страницы сброшен', async () => {
	await render(form(<Remote/>));
	await field().fill('мос');
	await expect.poll(() => onSearchChange.mock.calls.length).toBe(1);
	answer();
	await expect.poll(options).toHaveLength(2);
	await field().fill('мо');
	expect(onSearchChange).toHaveBeenLastCalledWith('');
	await expect.element(page.getByText('Начните вводить, минимум 3 симв.')).toBeVisible();
});

test('CB-9: пока нового ответа нет, прежний пункт не выбрать ни Enter, ни уходом', async () => {
	await render(form(<Remote/>));
	await field().fill('мос');
	await expect.poll(() => onSearchChange.mock.calls.length).toBe(1);
	answer();
	await expect.poll(options).toHaveLength(2);

	await field().fill('москва');
	await expect.element(page.getByText('Загрузка…')).toBeVisible();
	await press('{Enter}{ArrowDown}{Enter}');
	await userEvent.tab();
	expect(onValueChange).not.toHaveBeenCalled();
	await expect.element(field()).toHaveValue('');
	await pause(300);
	expect(onSearchChange.mock.calls).toEqual([['мос'], ['']]);
});

test('CB-9: вернули тот же текст до паузы: прежний ответ снова годится', async () => {
	await render(form(<Remote/>));
	await field().fill('мос');
	await expect.poll(() => onSearchChange.mock.calls.length).toBe(1);
	answer();
	await expect.poll(options).toHaveLength(2);
	await field().fill('моск');
	await field().fill('мос');
	// раньше, чем пройдёт пауза
	await pause(50);
	expect(options()).toHaveLength(2);
	await pause(300);
	expect(onSearchChange).toHaveBeenCalledOnce();
});

test('LS-8: название загружается: поле пустое с подсказкой «Загрузка…», уход выбор не меняет', async () => {
	const screen = await render(example({ value: 3, items: [], loading: true, placeholder: 'Город' }));

	await expect.element(field()).toHaveValue('');
	expect(input().placeholder).toBe('Загрузка…');
	await field().click();
	await press('{Tab}');
	expect(onValueChange).not.toHaveBeenCalled();
	await screen.rerender(example({ value: 3, placeholder: 'Город' }));
	await expect.element(field()).toHaveValue('Москва');
	expect(input().placeholder).toBe('Город');
});

test('LS-8: пункта нет в загруженном списке: поле пустое', async () => {
	await render(example({ value: 77, placeholder: 'Город' }));
	await expect.element(field()).toHaveValue('');
	expect(input().placeholder).toBe('Город');
	await field().click();
	await press('{Tab}');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('CB-12: ушли раньше, чем пришёл список: текст ждёт в поле, потом пункт выбирается', async () => {
	const screen = await render(example({ items: [], loading: true }));

	await field().fill('москва');
	await userEvent.tab();
	await expect.element(field()).toHaveValue('москва');
	expect(onValueChange).not.toHaveBeenCalled();
	await screen.rerender(example());
	await expect.element(field()).toHaveValue('Москва');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(3, cities[2]);
	// и дальше поле обычное
	await screen.rerender(example({ loading: true }));
	await screen.rerender(example());
	expect(onValueChange).toHaveBeenCalledOnce();
});

test('CB-12: единственный пункт, который ждали, выбран один раз', async () => {
	const screen = await render(example({ items: [], loading: true, autoSelectSingle: true }));

	await field().fill('минск');
	await userEvent.tab();
	await screen.rerender(example({ items: cities.slice(0, 1), autoSelectSingle: true }));
	await expect.element(field()).toHaveValue('Минск');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(1, cities[0]);
});

test('CB-12: набранного в списке не оказалось: в поле прежнее значение', async () => {
	const screen = await render(example({ defaultValue: 5, loading: true }));

	await field().fill('ббб');
	await userEvent.tab();
	await expect.element(field()).toHaveValue('ббб');
	await screen.rerender(example({ defaultValue: 5 }));
	await expect.element(field()).toHaveValue('Брест');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('CB-12: пока текст ждал, поле стёрли: ничего не выбрано', async () => {
	const screen = await render(example({ items: [], loading: true }));

	await field().fill('москва');
	await userEvent.tab();
	await field().fill('');
	await userEvent.tab();
	await expect.element(field()).toHaveValue('');
	await screen.rerender(example());
	await pause(50);
	await expect.element(field()).toHaveValue('');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('CB-12: пока текст ждал, страница поставила другое: оно и остаётся', async () => {
	const screen = await render(example({ value: null, items: [], loading: true }));

	await field().fill('москва');
	await userEvent.tab();
	await screen.rerender(example({ value: 5, loading: true }));
	await expect.element(field()).toHaveValue('Брест');
	await screen.rerender(example({ value: 5 }));
	await pause(50);
	expect(onValueChange).not.toHaveBeenCalled();
});

test('CB-12: страница выбор не приняла: спросили один раз, в поле прежнее значение', async () => {
	const screen = await render(example({ value: 5, loading: true }));

	await field().fill('москва');
	await userEvent.tab();
	await screen.rerender(example({ value: 5 }));
	await expect.element(field()).toHaveValue('Брест');
	await screen.rerender(example({ value: 5 }));
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(3, cities[2]);
});

test('CB-12: Esc при загрузке: набранное пропадает', async () => {
	const screen = await render(example({ items: [], loading: true }));

	await field().fill('москва');
	await press('{Escape}');
	await expect.element(field()).toHaveValue('');
	await screen.rerender(example());
	await pause(50);
	expect(onValueChange).not.toHaveBeenCalled();
});

test('CB-12: ищет сервер: после ухода ответа никто не ждёт', async () => {
	await render(example({ items: [], loading: true, onSearchChange }));
	await field().fill('москва');
	await userEvent.tab();
	await expect.element(field()).toHaveValue('');
});

test('CB-9: выбрали найденное: поиск сброшен, название осталось', async () => {
	await render(form(<Remote/>));
	await field().fill('мос');
	await expect.poll(() => onSearchChange.mock.calls.length).toBe(1);
	answer();
	await option('Москва').click();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(3, cities[2]);
	expect(onSearchChange).toHaveBeenLastCalledWith('');
	await expect.element(field()).toHaveValue('Москва');

	// ответ, который опоздал, ничего не меняет
	answer();
	await expect.element(field()).toHaveValue('Москва');
	await expect.element(listBox()).not.toBeInTheDocument();
});

test('CB-10: при закрытом списке стрелки его открывают, Enter отправляет форму, Home остаётся полю', async () => {
	await render(example({ defaultValue: 3 }));
	await userEvent.tab();
	await press('{Enter}');
	expect(onSubmit).toHaveBeenCalledOnce();
	await press('{ArrowUp}');
	await expect.element(listBox()).toBeVisible();
	await press('{Escape}{ArrowDown}');
	await expect.poll(active).toBe('Москва');
	await press('{End}{Home}');
	expect(input().selectionStart).toBe(0);
	expect(active()).toBe('Москва');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('CB-10: Shift со стрелкой выделяет текст', async () => {
	await render(example({ defaultValue: 3 }));
	await userEvent.tab();
	await press('{Home}{Shift>}{ArrowDown}{/Shift}');
	await expect.element(listBox()).not.toBeInTheDocument();
});

test('CB-11: страница сменила значение во время набора', async () => {
	const screen = await render(example({ value: 1 }));

	await field().fill('бр');
	await screen.rerender(example({ value: 3 }));
	await expect.element(field()).toHaveValue('Москва');
	await userEvent.tab();
	expect(onValueChange).not.toHaveBeenCalled();
});

test('CB-11: вместе с набранным пропадают отметка и поиск на сервере', async () => {
	const screen = await render(example({ value: 1 }));

	await field().fill('мо');
	await press('{ArrowDown}');
	await expect.poll(active).toBe('Москва');
	await screen.rerender(example({ value: 5 }));
	await expect.poll(active).toBe('Брест');
	await userEvent.tab();
	expect(onValueChange).not.toHaveBeenCalled();

	await screen.rerender(example({ value: 5, onSearchChange }));
	await field().fill('мос');
	await screen.rerender(example({ value: 1, onSearchChange }));
	await pause(300);
	expect(onSearchChange).not.toHaveBeenCalled();
	await field().fill('мос');
	await expect.poll(() => onSearchChange.mock.calls).toEqual([['мос']]);
	await screen.rerender(example({ value: 3, onSearchChange }));
	await expect.poll(() => onSearchChange.mock.calls).toEqual([['мос'], ['']]);
});

test('LS-5: слово из IME Enter заканчивает, а не выбирает', async () => {
	await render(example());
	await field().fill('мо');
	input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true }));
	await pause(50);
	expect(onValueChange).not.toHaveBeenCalled();
	await expect.element(listBox()).toBeVisible();
});

test('LS-7: выбрали мышью: одно событие, фокус в поле', async () => {
	await render(example());
	await field().click();
	await option('Брест').click();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(5, cities[4]);
	await expect.element(field()).toHaveFocus();
	await userEvent.tab();
	expect(onValueChange).toHaveBeenCalledOnce();
});

test('LS-12: поле только для чтения: текст выделяется, список и стрелка закрыты', async () => {
	await render(example({ readOnly: true, defaultValue: 3 }));
	await field().click();
	await press('{ArrowDown}');
	await expect.element(listBox()).not.toBeInTheDocument();
	await expect.element(arrow()).toBeDisabled();
	input().select();
	expect(getSelection()?.toString()).toBe('Москва');
});

test('LS-13: подпись относится к полю и к списку, клик по ней ведёт в поле', async () => {
	await render(
		<Field.Root error='Не заполнено'>
			<Field.Label>Город вылета</Field.Label>
			<Field.Control><ComboBox items={cities}/></Field.Control>
		</Field.Root>
	);
	await page.getByText('Город вылета').click();
	await expect.element(page.getByRole('combobox', { name: 'Город вылета' })).toHaveFocus();
	await press('{ArrowDown}');
	await expect.element(page.getByRole('listbox', { name: 'Город вылета' })).toBeVisible();
	expect(listBox().element().id).toBe(input().getAttribute('aria-controls'));
});

test('CB-8: класс и стиль на рамке, остальное на поле', async () => {
	const ref = vi.fn();

	await render(
		<ComboBox
			aria-label='Город'
			items={cities}
			className='own'
			style={{ backgroundColor: 'rgb(1, 2, 3)' }}
			data-testid='city'
			ref={ref}
			onValueChange={(value, item) => {
				expectTypeOf(value).toEqualTypeOf<number | null>();
				expectTypeOf(item).toEqualTypeOf<City | null>();
			}}
		/>
	);

	const control = page.getByTestId('city').element();
	const frame = control.parentElement as HTMLElement;

	expect(control.tagName).toBe('INPUT');
	expect(ref).toHaveBeenCalledExactlyOnceWith(control);
	expect(frame).toHaveClass('own');
	expect(getComputedStyle(frame).backgroundColor).toBe('rgb(1, 2, 3)');
	expect(frame.getBoundingClientRect().height).toBe(30);
});
