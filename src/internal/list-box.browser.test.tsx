import '#styles/tokens.css';

import { useMemo, useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { applyTheme } from '#storybook/themes';

import { ListBox } from './index';
import { gatherGroups, type ListEntry, type ListId } from './list';
import { useList } from './use-list';

interface Props {
	entries: ListEntry[];
	startFromFirst?: boolean;
	initialId?: ListId;
	selected?: ListId[];
	onSelect?: (id: ListId) => void;
}

const makeEntries = (count: number, rest?: (index: number) => Partial<ListEntry>): ListEntry[] => (
	Array.from({ length: count }, (_, index) => ({ id: index, text: `Пункт ${String(index)}`, item: null, ...rest?.(index) }))
);

/** Поле и открытый список под ним. */
function Place({ entries, startFromFirst, initialId, selected = [], onSelect }: Props) {
	const list = useList({ entries: useMemo(() => gatherGroups(entries), [entries]), startFromFirst, initialId });

	return (
		<div style={{ width: 240 }}>
			<input
				aria-activedescendant={list.activeDomId}
				data-moved={list.isMoved}
				onKeyDown={(event) => {
					list.handleKey(event, { edges: true });
				}}
			/>
			<ListBox
				list={list}
				selected={new Set(selected)}
				empty='Пусто'
				onSelect={({ id }) => {
					onSelect?.(id);
				}}
			/>
		</div>
	);
}

const field = () => page.getByRole('textbox').element() as HTMLInputElement;
const view = () => page.getByRole('listbox').element();
const options = () => page.getByRole('option').elements();
const active = () => document.getElementById(field().getAttribute('aria-activedescendant') ?? '');
const header = () => view().querySelector('[data-sticky="true"]');

const press = async (keys: string) => {
	field().focus();
	await userEvent.keyboard(keys);
};

/** Пункт целиком в видимой части и не под закреплённым заголовком. */
const isInView = (element: Element | null) => {
	if (!element) {
		return false;
	}

	const { top, bottom } = element.getBoundingClientRect();
	const { top: viewTop, bottom: viewBottom } = view().getBoundingClientRect();

	return top >= (header()?.getBoundingClientRect().bottom ?? viewTop) - 1 && bottom <= viewBottom + 1;
};

beforeEach(() => {
	applyTheme('classic');
});

test('100 000 пунктов: в DOM только видимые, End и Home доходят до краёв', async () => {
	await render(<Place entries={makeEntries(100_000)}/>);
	expect(options().length).toBeLessThan(40);
	expect(options()[0]).toHaveAttribute('aria-setsize', '100000');

	await press('{End}');
	await expect.poll(() => active()?.textContent).toBe('Пункт 99999');
	await expect.poll(() => isInView(active())).toBe(true);
	expect(active()).toHaveAttribute('aria-posinset', '100000');
	expect(options().length).toBeLessThan(40);

	await press('{Home}');
	await expect.poll(() => isInView(active())).toBe(true);
	expect(active()).toHaveTextContent('Пункт 0');
});

test('выбранный виден сразу, хотя пункты разной высоты и с группами', async () => {
	const entries = makeEntries(600, (index) => ({
		group: `Группа ${String(Math.floor(index / 40))}`,
		...index % 3 === 0 && { text: `Пункт ${String(index)} с длинным названием, которое занимает две строки или даже три` }
	}));

	await render(<Place entries={entries} initialId={431} selected={[431]}/>);
	await expect.poll(() => isInView(active())).toBe(true);
	expect(active()).toHaveTextContent('Пункт 431');
	expect(active()).toHaveAttribute('aria-selected', 'true');
	expect(header()).toHaveTextContent('Группа 10');
});

test('заголовок закреплён и не закрывает отмеченный пункт, к которому шли снизу', async () => {
	await render(<Place entries={makeEntries(100, (index) => ({ group: index < 50 ? 'А' : 'Б' }))} initialId={40}/>);
	await expect.poll(() => isInView(active())).toBe(true);

	for (let step = 0; step < 12; step++) {
		await press('{ArrowUp}');
		await expect.poll(() => isInView(active())).toBe(true);
	}

	expect(active()).toHaveTextContent('Пункт 28');
	expect(header()).toHaveTextContent('А');
	expect(header()?.getBoundingClientRect().top).toBe(view().getBoundingClientRect().top);
});

test('название группы слышно у пункта', async () => {
	await render(<Place entries={makeEntries(2, () => ({ group: 'Продажи' }))}/>);
	await expect.element(page.getByRole('option').first()).toHaveAccessibleDescription('Продажи');
});

test('новый массив с теми же пунктами не сбивает ни прокрутку, ни отметку', async () => {
	function Page() {
		const [count, setCount] = useState(0);

		return (
			<>
				<button
					type='button'
					onClick={() => {
						setCount(count + 1);
					}}
				>
					{count}
				</button>
				<Place entries={makeEntries(300)} initialId={150}/>
			</>
		);
	}

	await render(<Page/>);
	await expect.poll(() => isInView(active())).toBe(true);

	view().scrollTop = 0;
	await expect.element(page.getByText('Пункт 0', { exact: true })).toBeVisible();
	(page.getByRole('button').element() as HTMLElement).click();
	await expect.element(page.getByRole('button')).toHaveTextContent('1');

	expect(view().scrollTop).toBe(0);
	expect(active()).toHaveTextContent('Пункт 150');
});

test('PageDown и PageUp листают на экран', async () => {
	await render(<Place entries={makeEntries(100)}/>);
	await press('{ArrowDown}{PageDown}');

	const index = Number(active()?.getAttribute('aria-posinset')) - 1;
	const height = options()[0]?.getBoundingClientRect().height ?? 0;

	// один пункт остаётся с прошлого экрана
	expect(index).toBe(Math.floor(view().clientHeight / height) - 1);
	await expect.poll(() => isInView(active())).toBe(true);

	await press('{PageUp}');
	expect(active()).toHaveTextContent('Пункт 0');
});

test('отмечен один пункт: мышь ведёт отметку, стрелки продолжают с неё', async () => {
	await render(<Place entries={makeEntries(5)}/>);
	await press('{ArrowDown}');
	expect(field()).toHaveAttribute('data-moved', 'true');

	await page.getByRole('textbox').hover();
	await page.getByText('Пункт 2').hover();
	await expect.poll(() => active()?.textContent).toBe('Пункт 2');
	expect(view().querySelectorAll('[data-active]')).toHaveLength(1);
	expect(field()).toHaveAttribute('data-moved', 'false');

	await press('{ArrowDown}');
	expect(active()).toHaveTextContent('Пункт 3');
});

test('список прокрутили клавишами под неподвижной мышью: отметка не прыгает к ней', async () => {
	await render(<Place entries={makeEntries(100)}/>);
	await page.getByRole('textbox').hover();
	await page.getByText('Пункт 5', { exact: true }).hover();
	await expect.poll(() => active()?.textContent).toBe('Пункт 5');

	for (let step = 0; step < 10; step++) {
		await press('{ArrowDown}');
	}

	await new Promise((resolve) => setTimeout(resolve, 200));
	expect(active()).toHaveTextContent('Пункт 15');
});

test('недоступный пункт не отмечается и не выбирается', async () => {
	const onSelect = vi.fn();

	await render(<Place entries={makeEntries(3, (index) => ({ disabled: index === 1 }))} onSelect={onSelect}/>);
	await press('{ArrowDown}{ArrowDown}');
	expect(active()).toHaveTextContent('Пункт 2');

	const option = page.getByText('Пункт 1');

	await expect.element(option).toHaveAttribute('aria-disabled', 'true');
	await option.click({ force: true });
	expect(active()).toHaveTextContent('Пункт 2');
	expect(onSelect).not.toHaveBeenCalled();
});

test('клик выбирает и не забирает фокус у поля', async () => {
	const onSelect = vi.fn();

	await render(<Place entries={makeEntries(3)} onSelect={onSelect}/>);
	field().focus();
	await page.getByText('Пункт 1').click();

	expect(onSelect).toHaveBeenCalledExactlyOnceWith(1);
	expect(field()).toHaveFocus();
});

test('клавиши с Ctrl, Shift и Alt достаются полю', async () => {
	await render(<Place entries={makeEntries(3)}/>);
	await press('{Shift>}{End}{/Shift}{Control>}{Home}{/Control}{Alt>}{ArrowDown}{/Alt}');
	expect(active()).toBeNull();
});

test('пунктов нет', async () => {
	await render(<Place entries={[]}/>);
	await press('{ArrowDown}');
	await expect.element(page.getByText('Пусто')).toBeVisible();
	expect(active()).toBeNull();
});

test('браузер повторяет событие неподвижной мыши: отметка на месте', async () => {
	await render(<Place entries={makeEntries(5)} initialId={1}/>);
	page.getByText('Пункт 3').element().dispatchEvent(new PointerEvent('pointermove', { bubbles: true }));
	await press('{ArrowDown}');
	expect(active()).toHaveTextContent('Пункт 2');
});

test('прокрутка не больше нужной: ни от мыши, ни от стрелки к видимому пункту', async () => {
	await render(<Place entries={makeEntries(100)}/>);
	await press('{ArrowDown}');
	view().scrollTop = 10;
	await page.getByRole('textbox').hover();
	await page.getByText('Пункт 3', { exact: true }).hover();
	await expect.poll(() => active()?.textContent).toBe('Пункт 3');
	await press('{ArrowDown}');
	expect(active()).toHaveTextContent('Пункт 4');
	expect(view().scrollTop).toBe(10);

	// нижний виден только краем
	const last = options().find((option) => option.getBoundingClientRect().bottom > view().getBoundingClientRect().bottom);

	last?.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, movementY: 1 }));
	await expect.poll(() => active()).toBe(last);
	expect(view().scrollTop).toBe(10);
});

test('до пункта дошли стрелками, а он исчез: отмечен первый, но это уже не выбор человека', async () => {
	const screen = await render(<Place entries={makeEntries(5)} startFromFirst/>);

	await press('{ArrowDown}{ArrowDown}');
	expect(active()).toHaveTextContent('Пункт 2');
	await screen.rerender(<Place entries={makeEntries(2)} startFromFirst/>);
	expect(active()).toHaveTextContent('Пункт 0');
	expect(field()).toHaveAttribute('data-moved', 'false');
});

test('отмеченный пункт стал недоступным: отметки нет, стрелки продолжают с его места', async () => {
	const screen = await render(<Place entries={makeEntries(5)}/>);

	await press('{ArrowDown}{ArrowDown}');
	await screen.rerender(<Place entries={makeEntries(5, (index) => ({ disabled: index === 1 }))}/>);
	expect(active()).toBeNull();
	expect(view().querySelector('[data-active]')).toBeNull();

	await press('{ArrowDown}');
	expect(active()).toHaveTextContent('Пункт 2');
});

test('PageDown не перескакивает через невиденные пункты, когда они разной высоты', async () => {
	const long = 'с длинным названием, которое в поле такой ширины занимает уже три строки или даже немного больше';

	await render(<Place entries={makeEntries(50, (index) => index === 0 ? {} : { text: `Пункт ${String(index)} ${long}` })}/>);
	await press('{ArrowDown}{PageDown}');

	const index = Number(active()?.getAttribute('aria-posinset')) - 1;

	expect(index).toBeGreaterThan(0);
	expect(index).toBeLessThan(4);
});

test('список сжался у края экрана: выбранный целиком виден под заголовком', async () => {
	const entries = makeEntries(100, () => ({ group: 'Группа' }));
	const style = document.createElement('style');

	document.head.append(style);

	try {
		// уже при открытии
		style.textContent = '[role="listbox"] { max-block-size: 60px !important }';

		const { unmount } = await render(<Place entries={entries} initialId={50}/>);

		await expect.poll(() => isInView(active())).toBe(true);
		await unmount();

		// и после него
		style.textContent = '';
		await render(<Place entries={entries} initialId={50}/>);
		await expect.poll(() => isInView(active())).toBe(true);
		style.textContent = '[role="listbox"] { max-block-size: 60px !important }';
		await expect.poll(() => view().clientHeight).toBe(60);
		await expect.poll(() => isInView(active())).toBe(true);
	}
	finally {
		style.remove();
	}
});

test('список прокрутили от отмеченного пункта: стрелка возвращает к следующему за ним', async () => {
	await render(<Place entries={makeEntries(200)} initialId={100}/>);
	await expect.poll(() => isInView(active())).toBe(true);
	view().scrollTop = 0;
	await expect.poll(() => isInView(active())).toBe(false);
	await press('{ArrowDown}');
	await expect.poll(() => active()?.textContent).toBe('Пункт 101');
	await expect.poll(() => isInView(active())).toBe(true);
});

test('список прокрутили, потом сбросили к тому же пункту на новом месте: он виден', async () => {
	function ResetPlace() {
		const [entries, setEntries] = useState(() => makeEntries(200));
		const list = useList({ entries, initialId: 100 });

		return (
			<div style={{ width: 240 }}>
				<input aria-activedescendant={list.activeDomId}/>
				<button
					type='button'
					onClick={() => {
						setEntries([{ id: 'new', text: 'Новый', item: null }, ...entries]);
						list.reset(100);
					}}
				>
					Сбросить
				</button>
				<ListBox list={list} selected={new Set()} empty='Пусто' onSelect={() => undefined}/>
			</div>
		);
	}

	await render(<ResetPlace/>);
	await expect.poll(() => isInView(active())).toBe(true);
	view().scrollTop = 0;
	await expect.poll(() => isInView(active())).toBe(false);
	await page.getByRole('button', { name: 'Сбросить' }).click();
	await expect.poll(() => active()?.textContent).toBe('Пункт 100');
	await expect.poll(() => isInView(active())).toBe(true);
});
