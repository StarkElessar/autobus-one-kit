import '#styles/tokens.css';

import { type ComponentProps } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { touch } from '#internal/touch-test-utils';
import { applyTheme } from '#storybook/themes';

import { editorContent, expectHtml, lastValue, selectByBrackets, waitFrame, watchBlur } from './editor-test-utils';
import { Editor } from './index';

type Props = Partial<ComponentProps<typeof Editor>>;

const onValueChange = vi.fn<(value: string) => void>();
const tool = (name: string) => page.getByRole('button', { name, exact: true });
const menu = () => page.getByRole('menu');
const menuItem = (name: string) => page.getByRole('menuitem', { name, exact: true });
const tableGrid = () => page.getByRole('grid', { name: 'Размер таблицы', exact: true });
const gridCell = (columns: number, rows: number) => page.getByRole('gridcell', {
	name: `${String(columns)} × ${String(rows)}`,
	exact: true
});
const currentSize = (columns: number, rows: number) => page.getByText(
	`${String(columns)} × ${String(rows)}`,
	{ exact: true }
);

const renderEditor = (props: Props = {}) => render(
	<Editor tools='full' onValueChange={onValueChange} {...props}/>
);

const open = async (html: string, props: Props = {}) => {
	await renderEditor({ defaultValue: html, ...props });

	if (html.includes('[') && html.includes(']')) {
		await selectByBrackets();
	}
};

const clickTool = async (name: string) => {
	await tool(name).click();
	await waitFrame();
};

const openGrid = async () => {
	await clickTool('Таблица');
	await expect.element(tableGrid()).toBeVisible();
};

const insertTable = async (columns: number, rows: number) => {
	await openGrid();
	await gridCell(columns, rows).hover();
	await gridCell(columns, rows).click();
	await waitFrame(2);
};

const chooseTable = async (itemName: string) => {
	await clickTool('Таблица');
	await expect.element(menu()).toBeVisible();
	await menuItem(itemName).click();
	await waitFrame(2);
};

const undo = async () => {
	await userEvent.keyboard('{Control>}z{/Control}');
	await waitFrame(2);
};

const emptyTable = (columns: number, rows: number): string => {
	const cells = `<td style="width:${String(100 / columns)}%"><br></td>`.repeat(columns);
	const row = `<tr>${cells}</tr>`;

	return `<table style="width:100%"><tbody>${row.repeat(rows)}</tbody></table>`;
};

const touchCell = (element: Element) => {
	for (const type of ['pointerover', 'pointerenter', 'pointermove', 'pointerdown']) {
		element.dispatchEvent(new PointerEvent(type, {
			bubbles: true,
			cancelable: true,
			button: 0,
			pointerType: 'touch'
		}));
	}

	element.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, cancelable: true }));
};

const touchTool = async (name: string) => {
	touch(tool(name).element());
	await waitFrame();
};

const expectSameGridWidth = (html: string) => {
	const holder = document.createElement('div');

	holder.innerHTML = html;
	const table = holder.querySelector('table');

	if (!table) {
		throw new Error('Таблица не найдена');
	}

	const occupied = new Map<number, Set<number>>();
	const mark = (rowIndex: number, columnIndex: number) => {
		let columns = occupied.get(rowIndex);

		if (!columns) {
			columns = new Set<number>();
			occupied.set(rowIndex, columns);
		}

		columns.add(columnIndex);
	};
	const widths: number[] = [];

	Array.from(table.rows).forEach((row, rowIndex) => {
		let column = 0;

		for (const cell of Array.from(row.cells)) {
			while (occupied.get(rowIndex)?.has(column)) {
				column += 1;
			}

			const columnSpan = cell.colSpan || 1;
			const rowSpan = cell.rowSpan || 1;

			for (let rowStep = 0; rowStep < rowSpan; rowStep += 1) {
				for (let columnStep = 0; columnStep < columnSpan; columnStep += 1) {
					mark(rowIndex + rowStep, column + columnStep);
				}
			}

			column += columnSpan;
		}

		const width = Math.max(...Array.from(occupied.get(rowIndex) ?? []), -1) + 1;

		widths.push(width);
	});

	expect(widths).toHaveLength(table.rows.length);
	expect(new Set(widths).size).toBe(1);
};

beforeEach(async () => {
	vi.clearAllMocks();
	applyTheme('classic');
	await page.viewport(1000, 800);
});

test('RT-31: сетка таблицы 8 на 6, ячейки построчно подписаны колонками и строками', async () => {
	await open('<p>а[]б</p>');
	await openGrid();
	const cells = page.getByRole('gridcell').elements();
	const labels = Array.from({ length: 6 }, (_, rowIndex) => Array.from(
		{ length: 8 },
		(_, columnIndex) => `${String(columnIndex + 1)} × ${String(rowIndex + 1)}`
	)).flat();

	expect(cells).toHaveLength(48);
	expect(cells.map((cell) => cell.getAttribute('aria-label'))).toEqual(labels);
});

test('RT-31: наведение, касание и стрелки меняют размер под сеткой', async () => {
	await open('<p>а[]б</p>');
	await openGrid();
	await gridCell(3, 2).hover();
	await expect.element(currentSize(3, 2)).toBeVisible();
	touchCell(gridCell(2, 4).element());
	await expect.element(currentSize(2, 4)).toBeVisible();
	await userEvent.keyboard('{ArrowRight}');
	await expect.element(currentSize(3, 4)).toBeVisible();
});

test('RT-31: стрелки меняют размер, Enter вставляет таблицу, Esc закрывает сетку', async () => {
	await open('<p>а[]б</p>');
	await openGrid();
	await expect.element(tableGrid()).toHaveFocus();
	await userEvent.keyboard('{ArrowLeft}{ArrowUp}{ArrowRight}');
	await expect.element(currentSize(2, 1)).toBeVisible();
	await userEvent.keyboard('{ArrowDown}');
	await expect.element(currentSize(2, 2)).toBeVisible();
	await userEvent.keyboard('{ArrowRight>9/}{ArrowDown>9/}');
	await expect.element(currentSize(8, 6)).toBeVisible();
	await userEvent.keyboard('{Escape}');
	await expect.element(tableGrid()).not.toBeInTheDocument();
	expect(onValueChange).not.toHaveBeenCalled();
	await openGrid();
	await userEvent.keyboard('{ArrowRight}{Enter}');
	await waitFrame(2);
	expectHtml(lastValue(onValueChange), `<p>а</p>${emptyTable(2, 1)}<p>б</p>`);
});

test('RT-31: клик по ячейке сетки вставляет таблицу', async () => {
	await open('<p>а[]б</p>');
	await insertTable(2, 1);
	expectHtml(lastValue(onValueChange), `<p>а</p>${emptyTable(2, 1)}<p>б</p>`);
});

test('RT-31: таблица встаёт на место курсора, делит абзац и ставит курсор в первую ячейку', async () => {
	await open('<p>а[]б</p>');
	await insertTable(2, 1);
	expectHtml(lastValue(onValueChange), `<p>а</p>${emptyTable(2, 1)}<p>б</p>`);
	await userEvent.keyboard('в');
	expectHtml(
		lastValue(onValueChange),
		`<p>а</p>${emptyTable(2, 1).replace('<br>', 'в')}<p>б</p>`
	);
});

test.each([
	{ name: 'в абзаце в конце текста', before: '<p>а[]</p>', table: '<p>а</p>' },
	{ name: 'в пустом редакторе', before: '', table: '' }
])('RT-31: $name под таблицей остаётся пустой абзац', async ({ before, table }) => {
	await open(before);
	await insertTable(2, 1);
	expectHtml(lastValue(onValueChange), `${table}${emptyTable(2, 1)}<p><br></p>`);
});

test('RT-31: вставка таблицы отменяется одним шагом', async () => {
	await open('<p>а[]б</p>');
	await insertTable(2, 1);
	expectHtml(lastValue(onValueChange), `<p>а</p>${emptyTable(2, 1)}<p>б</p>`);
	await undo();
	expectHtml(lastValue(onValueChange), '<p>аб</p>');
});

test('RT-32: в таблице кнопка Таблица открывает меню из семи команд', async () => {
	await open('<table><tbody><tr><td>а[]</td></tr></tbody></table>');
	await clickTool('Таблица');
	await expect.element(menu()).toBeVisible();
	expect(page.getByRole('menuitem').elements().map((item) => item.textContent.trim())).toEqual([
		'Строка выше',
		'Строка ниже',
		'Столбец слева',
		'Столбец справа',
		'Удалить строку',
		'Удалить столбец',
		'Удалить таблицу'
	]);
});

test.each([
	{
		name: 'строка выше',
		item: 'Строка выше',
		before: '<table><tbody><tr><th style="text-align:center">а[]</th><td style="background-color:#000000">б</td></tr></tbody></table>',
		after: '<table><tbody><tr><th style="text-align:center"><br></th><td style="background-color:#000000"><br></td></tr>'
			+ '<tr><th style="text-align:center">а</th><td style="background-color:#000000">б</td></tr></tbody></table>'
	},
	{
		name: 'строка ниже',
		item: 'Строка ниже',
		before: '<table><tbody><tr><th style="text-align:center">а[]</th><td style="background-color:#000000">б</td></tr></tbody></table>',
		after: '<table><tbody><tr><th style="text-align:center">а</th><td style="background-color:#000000">б</td></tr>'
			+ '<tr><th style="text-align:center"><br></th><td style="background-color:#000000"><br></td></tr></tbody></table>'
	},
	{
		name: 'столбец слева',
		item: 'Столбец слева',
		before: '<table><tbody><tr><td style="text-align:center">а[]</td><td style="text-align:center">б</td></tr>'
			+ '<tr><td>в</td><td>г</td></tr></tbody></table>',
		after: '<table><tbody><tr><td style="text-align:center"><br></td><td style="text-align:center">а</td>'
			+ '<td style="text-align:center">б</td></tr><tr><td><br></td><td>в</td><td>г</td></tr></tbody></table>'
	},
	{
		name: 'столбец справа',
		item: 'Столбец справа',
		before: '<table><tbody><tr><td style="text-align:center">а[]</td><td style="text-align:center">б</td></tr>'
			+ '<tr><td>в</td><td>г</td></tr></tbody></table>',
		after: '<table><tbody><tr><td style="text-align:center">а</td><td style="text-align:center"><br></td>'
			+ '<td style="text-align:center">б</td></tr><tr><td>в</td><td><br></td><td>г</td></tr></tbody></table>'
	}
])('RT-32: $name добавляет пустые ячейки с видом и тегом соседних', async ({ item, before, after }) => {
	await open(before);
	await chooseTable(item);
	expectHtml(lastValue(onValueChange), after);
});

test('RT-32: строка внутри объединённой по вертикали увеличивает rowspan', async () => {
	await open('<table><tbody><tr><td rowspan="2">а</td><td>б[]</td></tr><tr><td>в</td></tr></tbody></table>');
	await chooseTable('Строка ниже');
	const value = lastValue(onValueChange);

	expectHtml(
		value,
		'<table><tbody><tr><td rowspan="3">а</td><td>б</td></tr><tr><td><br></td></tr>'
			+ '<tr><td>в</td></tr></tbody></table>'
	);
	expectSameGridWidth(value);
});

test('RT-32: удаление строки внутри объединённой по вертикали уменьшает rowspan', async () => {
	await open('<table><tbody><tr><td rowspan="2">а</td><td>б</td></tr><tr><td>в[]</td></tr></tbody></table>');
	await chooseTable('Удалить строку');
	const value = lastValue(onValueChange);

	expectHtml(value, '<table><tbody><tr><td>а</td><td>б</td></tr></tbody></table>');
	expectSameGridWidth(value);
});

test('RT-32: столбец внутри объединённой по горизонтали увеличивает colspan', async () => {
	await open(
		'<table><tbody><tr><td colspan="2">а</td><td>б</td></tr>'
			+ '<tr><td>в[]</td><td>г</td><td>д</td></tr></tbody></table>'
	);
	await chooseTable('Столбец справа');
	const value = lastValue(onValueChange);

	expectHtml(
		value,
		'<table><tbody><tr><td colspan="3">а</td><td>б</td></tr>'
			+ '<tr><td>в</td><td><br></td><td>г</td><td>д</td></tr></tbody></table>'
	);
	expectSameGridWidth(value);
});

test('RT-32: удаление столбца внутри объединённой по горизонтали уменьшает colspan', async () => {
	await open(
		'<table><tbody><tr><td colspan="2">а</td><td>б</td></tr>'
			+ '<tr><td>в</td><td>г[]</td><td>д</td></tr></tbody></table>'
	);
	await chooseTable('Удалить столбец');
	const value = lastValue(onValueChange);

	expectHtml(
		value,
		'<table><tbody><tr><td>а</td><td>б</td></tr><tr><td>в</td><td>д</td></tr></tbody></table>'
	);
	expectSameGridWidth(value);
});

test.each([
	{
		name: 'строку',
		item: 'Удалить строку',
		before: '<table><tbody><tr><td>а[]</td><td>б</td></tr><tr><td>в</td><td>г</td></tr></tbody></table>',
		after: '<table><tbody><tr><td>в</td><td>г</td></tr></tbody></table>'
	},
	{
		name: 'столбец',
		item: 'Удалить столбец',
		before: '<table><tbody><tr><td>а[]</td><td>б</td></tr><tr><td>в</td><td>г</td></tr></tbody></table>',
		after: '<table><tbody><tr><td>б</td></tr><tr><td>г</td></tr></tbody></table>'
	}
])('RT-32: удаление $name оставляет курсор в соседней ячейке', async ({ item, before, after }) => {
	await open(before);
	await chooseTable(item);
	expectHtml(lastValue(onValueChange), after);
	const selection = window.getSelection();
	const anchor = selection?.anchorNode ?? null;
	const element = anchor instanceof Element ? anchor : anchor?.parentElement ?? null;
	const cell = element?.closest('td') ?? null;

	if (!cell) {
		throw new Error('Курсор не остался в ячейке');
	}

	expect(editorContent().contains(cell)).toBe(true);
});

test.each([
	{ name: 'строку', item: 'Удалить строку' },
	{ name: 'столбец', item: 'Удалить столбец' },
	{ name: 'таблицу', item: 'Удалить таблицу' }
])('RT-32: удаление единственной $name убирает таблицу, курсор остаётся в редакторе, набор продолжается', async ({ item }) => {
	await open('<table><tbody><tr><td>а[]</td></tr></tbody></table>');
	await chooseTable(item);
	expectHtml(lastValue(onValueChange), '');
	expect(editorContent().querySelector('table')).toBeNull();
	const active = document.activeElement;
	const selection = window.getSelection();
	const anchor = selection?.anchorNode ?? null;
	const inside = active === editorContent()
		|| (active instanceof Node && editorContent().contains(active))
		|| (anchor instanceof Node && editorContent().contains(anchor));

	expect(inside).toBe(true);
	await userEvent.keyboard('я');
	expect(lastValue(onValueChange)).toContain('я');
});

test('RT-32: добавление и удаление строки отменяются одним шагом', async () => {
	await open(
		'<table><tbody><tr><td>а[]</td><td>б</td></tr><tr><td>в</td><td>г</td></tr></tbody></table>'
	);
	await chooseTable('Строка ниже');
	expectHtml(
		lastValue(onValueChange),
		'<table><tbody><tr><td>а</td><td>б</td></tr><tr><td><br></td><td><br></td></tr>'
			+ '<tr><td>в</td><td>г</td></tr></tbody></table>'
	);
	await undo();
	expectHtml(
		lastValue(onValueChange),
		'<table><tbody><tr><td>а</td><td>б</td></tr><tr><td>в</td><td>г</td></tr></tbody></table>'
	);
	await chooseTable('Удалить строку');
	expectHtml(lastValue(onValueChange), '<table><tbody><tr><td>в</td><td>г</td></tr></tbody></table>');
	await undo();
	expectHtml(
		lastValue(onValueChange),
		'<table><tbody><tr><td>а</td><td>б</td></tr><tr><td>в</td><td>г</td></tr></tbody></table>'
	);
});

test.each([
	{
		name: 'Delete стирает текст во всех ячейках',
		before: '<table><tbody><tr><td>[а</td><td>с</td><td>б]</td></tr></tbody></table>',
		keys: '{Delete}',
		after: '<table><tbody><tr><td><br></td><td><br></td><td><br></td></tr></tbody></table>'
	},
	{
		name: 'набор буквы оставляет букву в первой ячейке',
		before: '<table><tbody><tr><td>[а</td><td>с</td><td>б]</td></tr></tbody></table>',
		keys: 'я',
		after: '<table><tbody><tr><td>я</td><td><br></td><td><br></td></tr></tbody></table>'
	}
])('RT-33: $name', async ({ before, keys, after }) => {
	await open(before);
	await userEvent.keyboard(keys);
	expectHtml(lastValue(onValueChange), after);
	expect(editorContent().querySelectorAll('td')).toHaveLength(3);
});

test('RT-33: таблица, выделенная вместе с текстом вокруг, удаляется и отменяется одним шагом', async () => {
	await open(
		'<p>[а</p><table><tbody><tr><td>в</td></tr></tbody></table><p>б]</p>'
	);
	await userEvent.keyboard('{Delete}');
	expectHtml(lastValue(onValueChange), '');
	expect(editorContent().querySelector('table')).toBeNull();
	await undo();
	expectHtml(
		lastValue(onValueChange),
		'<p>а</p><table><tbody><tr><td>в</td></tr></tbody></table><p>б</p>'
	);
});

test('RT-32: меню таблицы не пропадает, когда выделение ушло вместе с фокусом', async () => {
	await open('<table><tbody><tr><td>а[]</td></tr></tbody></table>');
	await clickTool('Таблица');
	await expect.element(menu()).toBeVisible();
	window.getSelection()?.removeAllRanges();
	await waitFrame(2);
	await menuItem('Строка ниже').click();
	await waitFrame(2);
	expect(editorContent().querySelectorAll('tr')).toHaveLength(2);
});

test('RT-23: сетка, открытая пальцем, не забирает фокус из текста', async () => {
	await open('<p>а[]</p>');
	const onBlur = watchBlur();
	await touchTool('Таблица');
	await expect.element(gridCell(2, 1)).toBeVisible();
	touch(gridCell(2, 1).element());
	await waitFrame(2);
	expect(onBlur).not.toHaveBeenCalled();
	expect(editorContent().querySelectorAll('td')).toHaveLength(2);
});

test('RT-23: меню таблицы, открытое пальцем, не забирает фокус из текста', async () => {
	await open('<table><tbody><tr><td>а[]</td></tr></tbody></table>');
	const onBlur = watchBlur();
	await touchTool('Таблица');
	await expect.element(menu()).toBeVisible();
	touch(menuItem('Строка ниже').element());
	await waitFrame(2);
	expect(onBlur).not.toHaveBeenCalled();
	expect(editorContent().querySelectorAll('tr')).toHaveLength(2);
});

test('RT-23: после касания сетка с клавиатуры снова берёт фокус', async () => {
	await open('<p>а[]</p>');
	await touchTool('Таблица');
	await touchTool('Таблица');
	await expect.element(tableGrid()).not.toBeInTheDocument();
	(tool('Таблица').element() as HTMLElement).focus();
	await userEvent.keyboard('{Enter}');
	await expect.element(tableGrid()).toHaveFocus();
});

test('RT-31: повторное нажатие закрывает сетку, с клавиатуры она открывается и вставляет', async () => {
	await open('<p>а[]</p>');
	await openGrid();
	await clickTool('Таблица');
	await expect.element(tableGrid()).not.toBeInTheDocument();
	(tool('Таблица').element() as HTMLElement).focus();
	await userEvent.keyboard('{Enter}');
	await expect.element(tableGrid()).toHaveFocus();
	await userEvent.keyboard('{ArrowRight} ');
	await waitFrame(2);
	expect(editorContent().querySelectorAll('td')).toHaveLength(2);
	expect(document.activeElement).toBe(editorContent());
});
