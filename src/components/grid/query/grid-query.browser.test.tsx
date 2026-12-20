import '#styles/tokens.css';

import { StrictMode, useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Field } from '#components/field';
import { applyTheme } from '#storybook/themes';

import { Grid, type GridColumn, GridPager, type GridPagerProps, type GridQuery, useGridColumns, useGridSorting } from '../index';

interface Order {
	id: number;
}

const columns: Array<GridColumn<Order>> = [
	{ id: 'id', title: 'Id', cell: ({ id }) => id },
	{ id: 'client', title: 'Клиент', cell: () => 'Анна' },
	{ id: 'note', title: 'Комментарий', sortable: false, cell: () => 'Текст' }
];

const rows: Order[] = Array.from({ length: 100 }, (_, index) => ({ id: index + 1 }));
const onQueryChange = vi.fn<(query: GridQuery) => void>();
const onRefresh = vi.fn();

interface ExampleProps extends Partial<GridPagerProps> {
	initial?: Partial<GridQuery>;
	width?: number;
	/** Страница приложения новых настроек не принимает. */
	isFixed?: boolean;
}

function Example({
	initial,
	width = 900,
	isFixed = false,
	loading,
	...props
}: ExampleProps) {
	const [query, setQuery] = useState<GridQuery>({ page: 1, pageSize: 20, ...initial });

	const change = (next: GridQuery) => {
		onQueryChange(next);

		if (!isFixed) {
			setQuery(next);
		}
	};
	const sorting = useGridSorting<Order>({ query, onQueryChange: change });
	const gridColumns = useGridColumns<Order>();

	return (
		<div style={{ inlineSize: width }}>
			<Grid
				data-testid='grid'
				columns={columns}
				rows={rows}
				getRowKey={({ id }) => id}
				height={300}
				loading={loading}
				features={[gridColumns, sorting]}
				scrollKey={`${String(query.page)} ${JSON.stringify(query.sort)}`}
				bottom={<GridPager query={query} onQueryChange={change} total={60} loading={loading} onRefresh={onRefresh} {...props}/>}
			/>
		</div>
	);
}

const example = (props: ExampleProps = {}) => <StrictMode><Example {...props}/></StrictMode>;
const head = (name: string) => page.getByRole('columnheader', { name });
const button = (name: string) => page.getByRole('button', { name, exact: true });
const numbers = () => page.getByRole('button', { name: /^Страница/ }).elements().map(({ textContent }) => textContent.trim());
const lastQuery = () => onQueryChange.mock.lastCall?.[0];
const scroller = () => page.getByRole('table').element().parentElement as HTMLElement;

beforeEach(() => {
	applyTheme('classic');
	vi.clearAllMocks();
});

test('GQ-1: клики по шапке сортируют вверх, вниз и снимают сортировку', async () => {
	await render(example());

	// нажимается вся ячейка, а не только текст
	await userEvent.click(head('Id'), { position: { x: 5, y: 5 } });
	expect(lastQuery()?.sort).toEqual({ columnId: 'id', direction: 'asc' });
	await userEvent.click(button('Id'));
	expect(lastQuery()?.sort).toEqual({ columnId: 'id', direction: 'desc' });
	await userEvent.click(button('Id'));
	expect(lastQuery()?.sort).toBeNull();

	await userEvent.click(button('Id'));
	await userEvent.click(button('Клиент'));
	expect(lastQuery()?.sort).toEqual({ columnId: 'client', direction: 'asc' });
});

test('GQ-2: направление видно и слышно', async () => {
	await render(example({ initial: { sort: { columnId: 'id', direction: 'asc' } } }));

	const arrow = () => head('Id').element().querySelector('path')?.getAttribute('d');
	const up = arrow();

	expect(up).toBeTruthy();
	expect(head('Id').element().getAttribute('aria-sort')).toBe('ascending');
	expect(head('Клиент').element().getAttribute('aria-sort')).toBeNull();
	expect(head('Клиент').element().querySelector('svg')).toBeNull();

	await userEvent.click(button('Id'));
	expect(head('Id').element().getAttribute('aria-sort')).toBe('descending');
	expect(arrow()).not.toBe(up);
});

test('GQ-3: шапка работает с клавиатуры', async () => {
	await render(example());
	await userEvent.keyboard('{Tab}');
	await expect.element(button('Id')).toHaveFocus();
	expect(getComputedStyle(button('Id').element(), '::after').boxShadow).not.toBe('none');
	await userEvent.keyboard('{Enter}');
	expect(lastQuery()?.sort?.direction).toBe('asc');
	await userEvent.keyboard(' ');
	expect(lastQuery()?.sort?.direction).toBe('desc');
	await expect.element(button('Id')).toHaveFocus();
});

test('GQ-4: колонку без сортировки нажать нельзя', async () => {
	await render(example());
	await expect.element(head('Комментарий')).toHaveTextContent('Комментарий');
	expect(head('Комментарий').element().querySelector('button')).toBeNull();
});

test('GQ-5: новая сортировка и новый размер возвращают на первую страницу', async () => {
	await render(example({ initial: { page: 3 } }));
	await userEvent.click(button('Id'));
	expect(onQueryChange.mock.calls).toEqual([[{ page: 1, pageSize: 20, sort: { columnId: 'id', direction: 'asc' } }]]);

	await userEvent.click(button('Страница 2'));
	onQueryChange.mockClear();
	await userEvent.click(page.getByRole('combobox', { name: 'элементов на странице' }));
	await userEvent.click(page.getByRole('option', { name: '10', exact: true }));
	expect(onQueryChange.mock.calls).toEqual([[{ page: 1, pageSize: 10, sort: { columnId: 'id', direction: 'asc' } }]]);
});

test('GQ-6: новая страница начинается с первой строки', async () => {
	await render(example());

	for (const name of ['Страница 2', 'Id']) {
		scroller().scrollTop = 900;
		await userEvent.click(button(name));
		expect(scroller().scrollTop).toBe(0);
	}

	// размер и обновление прокрутку не трогают
	scroller().scrollTop = 900;
	await userEvent.click(button('Обновить'));
	expect(scroller().scrollTop).toBe(900);
});

test('GQ-7: кнопки страниц, на краях не работают', async () => {
	await render(example());

	const steps = ['Первая страница', 'Предыдущая страница', 'Следующая страница', 'Последняя страница'];
	const isOff = (name: string) => button(name).element().getAttribute('aria-disabled') === 'true';

	expect(steps.map(isOff)).toEqual([true, true, false, false]);
	(button('Предыдущая страница').element() as HTMLElement).click();
	expect(onQueryChange).not.toHaveBeenCalled();

	await userEvent.click(button('Следующая страница'));
	expect(lastQuery()?.page).toBe(2);
	await expect.element(button('Страница 2')).toHaveAttribute('aria-current', 'page');
	await userEvent.keyboard('{Enter}');
	expect(lastQuery()?.page).toBe(3);

	// дошли до края, фокус остался
	expect(steps.map(isOff)).toEqual([false, false, true, true]);
	await expect.element(button('Следующая страница')).toHaveFocus();
	onQueryChange.mockClear();
	await userEvent.keyboard('{Enter}');
	await userEvent.click(button('Страница 3'));
	expect(onQueryChange).not.toHaveBeenCalled();

	await userEvent.click(button('Предыдущая страница'));
	expect(lastQuery()?.page).toBe(2);
	await userEvent.click(button('Последняя страница'));
	expect(lastQuery()?.page).toBe(3);
	await userEvent.click(button('Первая страница'));
	expect(lastQuery()?.page).toBe(1);
});

test('GQ-8: номера десятками', async () => {
	await render(example({ total: 500 }));
	expect(numbers()).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '…']);

	await userEvent.click(button('Страница 11'));
	expect(lastQuery()?.page).toBe(11);
	expect(numbers()).toEqual(['…', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '…']);
	await userEvent.click(button('Страница 21'));
	expect(numbers()).toEqual(['…', '21', '22', '23', '24', '25']);
	await userEvent.click(button('Страница 20'));
	expect(lastQuery()?.page).toBe(20);
});

test('GQ-9: размер страницы из списка', async () => {
	const { rerender } = await render(example({ initial: { pageSize: 30 } }));
	const size = page.getByRole('combobox', { name: 'элементов на странице' });
	const options = () => page.getByRole('option').elements().map(({ textContent }) => textContent);

	await expect.element(size).toHaveTextContent('30');
	await userEvent.click(size);
	expect(options()).toEqual(['10', '20', '30', '50', '100', '200', '500', '1000']);
	await userEvent.keyboard('{Escape}');

	await rerender(example({ pageSizes: [30, 60] }));
	await userEvent.click(size);
	expect(options()).toEqual(['30', '60']);
});

test('GQ-9: самое длинное число помещается', async () => {
	await render(example({ initial: { pageSize: 1000 } }));

	const size = page.getByRole('combobox').element();

	for (const part of [size, ...size.querySelectorAll('*')].filter(({ clientWidth }) => clientWidth)) {
		expect(part.scrollWidth).toBeLessThanOrEqual(part.clientWidth);
	}
});

test('GQ-8: на узком гриде кнопки переносятся, а не уезжают за край', async () => {
	await render(example({ width: 320, total: 5000, initial: { page: 15 } }));

	const { right } = page.getByTestId('grid').element().getBoundingClientRect();

	for (const element of page.getByRole('navigation').getByRole('button').elements()) {
		expect(element.getBoundingClientRect().right).toBeLessThan(right);
	}
});

test('GQ-9: размер страницы не снимает ошибку поля, в котором стоит грид', async () => {
	const onErrorClear = vi.fn();

	await render(<Field.Root error='Добавьте позицию' onErrorClear={onErrorClear}>{example()}</Field.Root>);
	await userEvent.click(page.getByRole('combobox'));
	await userEvent.click(page.getByRole('option', { name: '50', exact: true }));
	expect(lastQuery()?.pageSize).toBe(50);
	expect(onErrorClear).not.toHaveBeenCalled();
});

test('GQ-10: сколько записей показано, обновление', async () => {
	const { rerender } = await render(example({ initial: { page: 3 }, total: 47 }));
	const pager = () => page.getByRole('navigation', { name: 'Страницы' }).element().textContent;

	expect(pager()).toMatch(/Отображены записи 41 - 47 из 47$/);
	await userEvent.click(button('Обновить'));
	expect(onRefresh).toHaveBeenCalledOnce();

	await rerender(example({ total: 0 }));
	expect(pager()).toMatch(/Нет записей для отображения$/);

	await rerender(example({ total: undefined, onRefresh: undefined }));
	expect(pager()).not.toMatch(/запис/);
	expect(numbers()).toEqual(['3']);
	expect(button('Обновить').query()).toBeNull();
	expect(onQueryChange).not.toHaveBeenCalled();
});

test('GQ-11: страницы больше нет, подвал один раз просит последнюю', async () => {
	const { rerender } = await render(example({ initial: { page: 5 }, isFixed: true, total: 45, loading: true }));

	expect(onQueryChange).not.toHaveBeenCalled();
	await rerender(example({ isFixed: true, total: 0 }));
	expect(onQueryChange).not.toHaveBeenCalled();

	await rerender(example({ isFixed: true, total: 45 }));
	await rerender(example({ isFixed: true, total: 45, title: 'Ещё раз' }));
	expect(onQueryChange.mock.calls).toEqual([[{ page: 3, pageSize: 20 }]]);

	// вернулись на ту же страницу, например кнопкой браузера
	await rerender(example({ isFixed: true, total: 100 }));
	await rerender(example({ isFixed: true, total: 45 }));
	expect(onQueryChange).toHaveBeenCalledTimes(2);

	// записей стало ещё меньше: это уже другая просьба
	await rerender(example({ isFixed: true, total: 25 }));
	expect(lastQuery()?.page).toBe(2);
});

test('GQ-12: подвал внутри рамки, слой загрузки его не закрывает', async () => {
	await render(example({ loading: true }));

	const grid = page.getByTestId('grid').element().getBoundingClientRect();
	const pager = page.getByRole('navigation').element().getBoundingClientRect();

	expect(grid.height).toBe(300);
	expect(pager.bottom).toBe(grid.bottom - 1);
	expect(pager.width).toBe(grid.width - 2);
	expect(scroller().getBoundingClientRect().bottom).toBe(pager.top);
	await userEvent.click(button('Страница 2'));
	expect(lastQuery()?.page).toBe(2);
	await expect.element(page.getByRole('status')).toBeInTheDocument();
});
