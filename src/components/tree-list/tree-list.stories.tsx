import type { Meta, StoryObj } from '@storybook/react-vite';
import { type ComponentProps, type ComponentType, useRef, useState } from 'react';
import { expect, waitFor } from 'storybook/test';

import { Input } from '#components/input';
import { KitProvider } from '#components/kit-provider';
import { Menu } from '#components/menu';
import { showToast, ToastKind } from '#components/toast';
import { pencilIcon, plusIcon, trashIcon } from '#icons';

import {
	type DataColumn,
	type GridSort,
	SortDirection,
	useGridCellEditing
} from '../grid';
import type { TreeDropPosition, TreeKey } from '../tree-view';

import { TreeList, type TreeListDropEvent } from './index';

interface Article {
	id: number;
	parentId: number | null;
	code: string;
	name: string;
	amount: number;
	active: boolean;
}

const articles: Article[] = [
	{ id: 1, parentId: null, code: '01', name: 'Крепёж', amount: 0, active: true },
	{ id: 11, parentId: 1, code: '01.01', name: 'Болты', amount: 12500, active: true },
	{ id: 12, parentId: 1, code: '01.02', name: 'Гайки', amount: 8700, active: true },
	{ id: 111, parentId: 11, code: '01.01.01', name: 'Болт М8', amount: 5200, active: true },
	{ id: 112, parentId: 11, code: '01.01.02', name: 'Болт М10', amount: 7300, active: false },
	{ id: 2, parentId: null, code: '02', name: 'Инструмент', amount: 0, active: true },
	{ id: 21, parentId: 2, code: '02.01', name: 'Отвёртки', amount: 4300, active: true },
	{ id: 22, parentId: 2, code: '02.02', name: 'Ключи', amount: 9600, active: true },
	{ id: 3, parentId: null, code: '03', name: 'Расходники', amount: 0, active: false }
];

const articleKey = (article: Article) => article.id;
const articleParentKey = (article: Article) => article.parentId;

const columns: Array<DataColumn<Article>> = [
	{ type: 'text', field: 'code', title: 'Код', width: 110 },
	{ type: 'text', field: 'name', title: 'Название' },
	{ type: 'number', field: 'amount', title: 'Сумма', decimals: 2, suffix: ' ₽', width: 120 },
	{ type: 'yesNo', field: 'active', title: 'Да/Нет', width: 90 }
];

const editingColumns: Array<DataColumn<Article>> = columns.map((column) => {
	if (column.type === 'text' && column.field === 'name') {
		return {
			...column,
			edit: ({ row, change }) => (
				<Input
					aria-label='Название'
					value={row.name}
					onValueChange={(name) => {
						change({ name });
					}}
				/>
			)
		};
	}

	return column;
});

const makeVirtualizedArticles = (): Article[] => {
	const rows: Article[] = [];

	for (let section = 1; section <= 100; section++) {
		rows.push({
			id: section,
			parentId: null,
			code: String(section).padStart(2, '0'),
			name: `Раздел ${String(section)}`,
			amount: section,
			active: true
		});

		for (let item = 1; item <= 99; item++) {
			rows.push({
				id: section * 1000 + item,
				parentId: section,
				code: `${String(section).padStart(2, '0')}.${String(item).padStart(2, '0')}`,
				name: `Статья ${String(section)}.${String(item)}`,
				amount: item * 10,
				active: item % 2 === 0
			});
		}
	}

	return rows;
};

const virtualizedArticles = makeVirtualizedArticles();
const virtualizedRootKeys = Array.from({ length: 100 }, (_, index) => index + 1);

const moveArticle = (rows: readonly Article[], event: TreeListDropEvent<Article>): Article[] => {
	const without = rows.filter((row) => row.id !== event.row.id);
	const targetIndex = without.findIndex((row) => row.id === event.target.id);

	if (targetIndex < 0) {
		return [...rows];
	}

	const moved: Article = { ...event.row };

	if (event.position === 'inside') {
		moved.parentId = event.target.id;
		without.splice(targetIndex + 1, 0, moved);
	}
	else if (event.position === 'before') {
		moved.parentId = event.target.parentId;
		without.splice(targetIndex, 0, moved);
	}
	else {
		moved.parentId = event.target.parentId;
		without.splice(targetIndex + 1, 0, moved);
	}

	return without;
};

const rowMenuItems = (
	<>
		<Menu.Item icon={plusIcon}>Добавить</Menu.Item>
		<Menu.Item icon={pencilIcon}>Изменить</Menu.Item>
		<Menu.Item icon={trashIcon}>Удалить</Menu.Item>
	</>
);

function SelectionExample() {
	const [count, setCount] = useState(0);

	return (
		<>
			<TreeList
				aria-label='Справочник статей'
				columns={columns}
				rows={articles}
				getRowKey={articleKey}
				getParentKey={articleParentKey}
				height={300}
				defaultExpandedKeys={[1]}
				massSelection
				onSelectedKeysChange={(keys) => {
					setCount(keys.length);
				}}
			/>
			<div style={{ marginBlockStart: 8 }}>Отмечено: {String(count)}</div>
		</>
	);
}

const sortArticles = (rows: readonly Article[], sort: GridSort | null): readonly Article[] => {
	if (!sort) {
		return rows;
	}

	const field = sort.columnId as keyof Article;
	const sign = sort.direction === SortDirection.Asc ? 1 : -1;

	return [...rows].sort((left, right) => (
		sign * String(left[field]).localeCompare(String(right[field]), 'ru', { numeric: true })
	));
};

/** Ответ «сервера» приходит с задержкой, до него строки прежние. */
function ServerSortingExample() {
	const [rows, setRows] = useState<readonly Article[]>(articles);
	const [loading, setLoading] = useState(false);
	const timerRef = useRef<number>(undefined);

	return (
		<TreeList
			aria-label='Справочник статей'
			columns={columns}
			rows={rows}
			getRowKey={articleKey}
			getParentKey={articleParentKey}
			height={360}
			defaultExpandedKeys={[1, 2]}
			loading={loading}
			manualSort
			onSortChange={(sort) => {
				window.clearTimeout(timerRef.current);
				setLoading(true);
				timerRef.current = window.setTimeout(() => {
					setRows(sortArticles(articles, sort));
					setLoading(false);
				}, 600);
			}}
		/>
	);
}

function DragAndDropExample() {
	const [data, setData] = useState<readonly Article[]>(articles);

	return (
		<TreeList
			aria-label='Справочник статей'
			columns={columns}
			rows={data}
			getRowKey={articleKey}
			getParentKey={articleParentKey}
			height={360}
			defaultExpandedKeys={[1, 2]}
			draggable
			canDrop={(row, target, position: TreeDropPosition) => (
				position !== 'after'
				&& row.id !== target.id
				&& (position !== 'inside' || data.some(({ parentId }) => parentId === target.id))
			)}
			onDrop={(event) => {
				setData((current) => moveArticle(current, event));
			}}
		/>
	);
}

function ExpandButtonsExample() {
	const [expandedKeys, setExpandedKeys] = useState<readonly TreeKey[]>([1]);

	return (
		<TreeList
			aria-label='Справочник статей'
			columns={columns}
			rows={articles}
			getRowKey={articleKey}
			getParentKey={articleParentKey}
			height={360}
			expandedKeys={expandedKeys}
			onExpandedChange={setExpandedKeys}
			expandButtons
		/>
	);
}

function VirtualizedExample() {
	return (
		<>
			<TreeList
				aria-label='Справочник статей'
				columns={columns}
				rows={virtualizedArticles}
				getRowKey={articleKey}
				getParentKey={articleParentKey}
				height={400}
				defaultExpandedKeys={virtualizedRootKeys}
			/>
			<div style={{ marginBlockStart: 8 }}>10 000 строк, отрисованы только видимые</div>
		</>
	);
}

function RowMenuExample() {
	return (
		<TreeList
			aria-label='Справочник статей'
			columns={columns}
			rows={articles}
			getRowKey={articleKey}
			getParentKey={articleParentKey}
			height={360}
			defaultExpandedKeys={[1]}
			rowMenu={() => rowMenuItems}
		/>
	);
}

function CellEditingExample() {
	const [rows, setRows] = useState<readonly Article[]>(articles);
	const editing = useGridCellEditing<Article>({
		rows,
		getRowKey: articleKey,
		onSave: async (changes) => {
			await Promise.resolve();
			setRows((current) => current.map((row) => (
				changes.find((change) => !change.isNew && change.key === row.id)?.row ?? row
			)));
		}
	});

	return (
		<TreeList
			aria-label='Справочник статей'
			columns={editingColumns}
			rows={rows}
			getRowKey={articleKey}
			getParentKey={articleParentKey}
			height={360}
			defaultExpandedKeys={[1]}
			features={[editing.feature]}
		/>
	);
}

const lazyArticles: Article[] = [
	{ id: 501, parentId: null, code: '01', name: 'Склад', amount: 0, active: true },
	{ id: 502, parentId: null, code: '02', name: 'Архив', amount: 0, active: true },
	{ id: 503, parentId: null, code: '03', name: 'Пусто', amount: 0, active: true }
];

const lazyChildArticles: Record<number, Article[]> = {
	501: [
		{ id: 5011, parentId: 501, code: '01.01', name: 'Зона А', amount: 140, active: true },
		{ id: 5012, parentId: 501, code: '01.02', name: 'Зона Б', amount: 260, active: true }
	],
	502: [{ id: 5021, parentId: 502, code: '02.01', name: 'Документы 2025', amount: 80, active: true }]
};

const lazyHasChildren = (row: Article) => row.id === 501 || row.id === 502 || row.id === 503;

function LazyChildrenExample() {
	const [rows, setRows] = useState<readonly Article[]>(lazyArticles);
	const archiveFailed = useRef(false);
	const loadChildren = (row: Article) => new Promise<void>((resolve, reject) => {
		window.setTimeout(() => {
			if (row.id === 502 && !archiveFailed.current) {
				archiveFailed.current = true;
				showToast({ kind: ToastKind.Error, content: '«Архив» не загрузился, раскройте его ещё раз' });
				reject(new Error('Архив недоступен'));

				return;
			}

			if (row.id !== 503) {
				const children = lazyChildArticles[row.id] ?? [];

				setRows((current) => [...current, ...children]);
			}

			resolve();
		}, 600);
	});

	return (
		<TreeList
			aria-label='Склад'
			columns={columns}
			rows={rows}
			getRowKey={articleKey}
			getParentKey={articleParentKey}
			height={360}
			hasChildren={lazyHasChildren}
			onLoadChildren={loadChildren}
		/>
	);
}

type StoryProps = ComponentProps<typeof TreeList<Article>>;

const meta = {
	component: TreeList as ComponentType<StoryProps>,
	args: {
		'aria-label': 'Справочник статей',
		columns,
		rows: articles,
		getRowKey: articleKey,
		getParentKey: articleParentKey,
		height: 360,
		defaultExpandedKeys: [2]
	},
	decorators: [
		(Story) => (
			<div
				style={{
					inlineSize: '100%',
					maxInlineSize: 760,
					minInlineSize: 0,
					fontFamily: 'var(--autobus-font-family)',
					fontSize: 'var(--autobus-font-size)'
				}}
			>
				<Story/>
			</div>
		)
	]
} satisfies Meta<StoryProps>;

export default meta;

type Story = StoryObj<StoryProps>;

/** Справочник статей с вложенными разделами и строкой-листом. */
export const Base: Story = {
	play: async ({ canvas, userEvent }) => {
		const table = canvas.getByRole('table', { name: 'Справочник статей' });
		const getFirst = () => {
			const row = table.querySelector<HTMLTableRowElement>('tbody tr[data-tree-key]');

			if (!row) {
				throw new Error('Строка дерева не найдена');
			}

			return row;
		};
		const getToggle = () => {
			const toggle = getFirst().querySelector<HTMLElement>('[data-tree-toggle]');

			if (!toggle) {
				throw new Error('Стрелка строки не найдена');
			}

			return toggle;
		};

		await expect(getFirst()).toHaveAttribute('data-tree-expanded', 'false');
		await userEvent.click(getToggle());
		await expect(getFirst()).toHaveAttribute('data-tree-expanded', 'true');
		await userEvent.click(getToggle());
		await expect(getFirst()).toHaveAttribute('data-tree-expanded', 'false');
	}
};

/** Сортировка соседей по коду сразу при открытии. */
export const Sorting: Story = {
	args: {
		defaultExpandedKeys: [1, 2],
		defaultSort: { columnId: 'code', direction: SortDirection.Asc }
	}
};

/** Сортирует страница: клик по шапке отправляет запрос, строки меняются, когда пришёл ответ. */
export const ServerSorting: Story = {
	render: () => <ServerSortingExample/>
};

export const Selection: Story = {
	render: () => <SelectionExample/>
};

export const DragAndDrop: Story = {
	render: () => <DragAndDropExample/>
};

export const ExpandButtons: Story = {
	render: () => <ExpandButtonsExample/>
};

export const Virtualized: Story = {
	render: () => <VirtualizedExample/>
};

export const RowMenu: Story = {
	render: () => <RowMenuExample/>
};

export const CellEditing: Story = {
	render: () => <CellEditingExample/>
};

export const Empty: Story = {
	args: { rows: [], keepEmptyBody: true }
};

export const Loading: Story = {
	args: { loading: true }
};

/** Подгрузка детей: дети приходят с задержкой, «Архив» первый раз отвечает отказом, «Пусто» остаётся без детей. */
export const LazyChildren: Story = {
	render: () => <LazyChildrenExample/>,
	// сообщение об ошибке рисует провайдер
	decorators: [(Story) => <KitProvider><Story/></KitProvider>],
	play: async ({ canvas, userEvent }) => {
		const table = await canvas.findByRole('table', { name: 'Склад' });
		const row = table.querySelector<HTMLTableRowElement>('tr[data-tree-key="501"]');
		const toggle = row?.querySelector<HTMLElement>('[data-tree-toggle]');

		if (!toggle) {
			throw new Error('Стрелка строки не найдена');
		}

		await userEvent.click(toggle);
		await waitFor(() => expect(canvas.getByText('Зона А')).toBeVisible(), { timeout: 2000 });
	}
};
