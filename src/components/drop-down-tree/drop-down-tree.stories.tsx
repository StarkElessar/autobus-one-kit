import type { StoryObj } from '@storybook/react-vite';
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react';
import { expect, fn, screen, waitFor } from 'storybook/test';

import { KitProvider } from '#components/kit-provider';
import { showToast, ToastKind } from '#components/toast';

import type { TreeKey } from '../tree-view';

import { DropDownTree } from './index';

interface Place {
	id: number;
	name: string;
	children?: Place[];
}

const places: Place[] = [
	{
		id: 1,
		name: 'Северный округ',
		children: [
			{
				id: 11,
				name: 'Сосновка',
				children: [
					{ id: 111, name: 'Верхний квартал' },
					{ id: 112, name: 'Нижний квартал' }
				]
			},
			{ id: 12, name: 'Берёзовка' }
		]
	},
	{
		id: 2,
		name: 'Южный округ',
		children: [
			{ id: 21, name: 'Луговое' },
			{ id: 22, name: 'Полевое' }
		]
	},
	{ id: 3, name: 'Прочее' }
];

const regionData: Place[] = [
	{ id: 1, name: 'Северный округ' },
	{ id: 2, name: 'Южный округ' },
	{ id: 3, name: 'Западный округ' }
];

const metroByRegion: Record<number, Place[]> = {
	1: [
		{ id: 101, name: 'Станция Сосновая' },
		{ id: 102, name: 'Станция Берёзовая' }
	],
	2: [
		{ id: 201, name: 'Станция Луговая' },
		{ id: 202, name: 'Станция Полевая' }
	],
	3: [{ id: 301, name: 'Станция Западная' }]
};

const manyPlaces: Place[] = Array.from({ length: 100 }, (_, rootIndex) => ({
	id: rootIndex + 1,
	name: `Раздел ${String(rootIndex + 1)}`,
	children: Array.from({ length: 99 }, (_, childIndex) => ({
		id: (rootIndex + 1) * 1000 + childIndex,
		name: `Лист ${String(rootIndex + 1)}.${String(childIndex + 1)}`
	}))
}));

const getKey = (node: Place) => node.id;
const getChildren = (node: Place) => node.children;
const getText = (node: Place) => node.name;

interface StoryArgs {
	'aria-label'?: string;
	data: readonly Place[];
	getKey: (node: Place) => TreeKey;
	getChildren?: ((node: Place) => readonly Place[] | null | undefined) | undefined;
	getText: (node: Place) => string;
	loading?: boolean;
	multiple?: boolean;
	checkChildren?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	display?: 'line' | 'chips';
	maxVisible?: number;
	defaultExpandedKeys?: readonly TreeKey[];
	value?: TreeKey | null | readonly TreeKey[];
	defaultValue?: TreeKey | null | readonly TreeKey[];
	onValueChange?: ((...args: unknown[]) => void) | undefined;
}

const lazyPlaces: Place[] = [
	{ id: 1, name: 'Север' },
	{ id: 2, name: 'Архив' },
	{ id: 3, name: 'Пусто' }
];

const lazyChildPlaces: Record<number, Place[]> = {
	1: [
		{ id: 11, name: 'Верхний' },
		{ id: 12, name: 'Нижний' }
	],
	2: [{ id: 21, name: 'Старый посёлок' }]
};

const lazyHasChildren = (node: Place) => node.id === 1 || node.id === 2 || node.id === 3;

function LazyChildrenPlaces() {
	const [data, setData] = useState<Place[]>(lazyPlaces);
	const archiveFailed = useRef(false);
	const loadChildren = (node: Place) => new Promise<void>((resolve, reject) => {
		window.setTimeout(() => {
			if (node.id === 2 && !archiveFailed.current) {
				archiveFailed.current = true;
				showToast({ kind: ToastKind.Error, content: '«Архив» не загрузился, раскройте его ещё раз' });
				reject(new Error('Архив недоступен'));

				return;
			}

			if (node.id !== 3) {
				const children = lazyChildPlaces[node.id] ?? [];

				setData((current) => current.map((place) => (
					place.id === node.id ? { ...place, children } : place
				)));
			}

			resolve();
		}, 600);
	});

	return (
		<DropDownTree
			aria-label='Местность'
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			hasChildren={lazyHasChildren}
			onLoadChildren={loadChildren}
		/>
	);
}

const meta = {
	component: DropDownTree<Place>,
	args: {
		'aria-label': 'Местность',
		'data': places,
		'getKey': getKey,
		'getChildren': getChildren,
		'getText': getText,
		'onValueChange': fn()
	},
	decorators: [(Story: () => ReactNode, { parameters }: { parameters: { box?: CSSProperties } }) => (
		<div style={{ width: 240, ...parameters.box }}><Story/></div>
	)]
};

export default meta;

type Story = StoryObj<StoryArgs>;

/** Один узел выбирается кликом, список закрывается, в поле его название. */
export const Base: Story = {
	args: { defaultValue: 112 },
	play: async ({ args, canvas, userEvent }) => {
		const input = canvas.getByRole('combobox');

		await userEvent.click(input);
		await userEvent.click(await screen.findByRole('treeitem', { name: 'Прочее' }));
		await expect(args.onValueChange).toHaveBeenCalledWith(3, places[2]);
		await expect(input).toHaveValue('Прочее');
	}
};

export const Empty: Story = {};

/** Список открыт на выбранном узле, его предки раскрыты. */
export const OpenList: Story = {
	args: { defaultValue: 112 },
	parameters: { box: { height: 280 }, screenshot: { play: true } },
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('combobox'));
		await expect(await screen.findByRole('tree')).toBeVisible();
	}
};

/** Несколько узлов, больше `maxVisible`: вместо названий число из всех узлов дерева. */
export const Multiple: Story = {
	args: { multiple: true, defaultValue: [111, 112, 21], maxVisible: 2 },
	parameters: { box: { height: 280 }, screenshot: { play: true } },
	play: async ({ canvas, userEvent }) => {
		await expect(canvas.getByText('3 из 9')).toBeVisible();
		await userEvent.click(canvas.getByRole('combobox'));
		await expect(await screen.findByRole('tree')).toBeVisible();
	}
};

/** `checkChildren`: видны отмеченный, промежуточный и пустой флажки. */
export const CheckChildren: Story = {
	args: { multiple: true, checkChildren: true, defaultExpandedKeys: [1, 11], defaultValue: [111] },
	parameters: { box: { height: 280 }, screenshot: { play: true } },
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('combobox'));
		await expect(await screen.findByRole('tree')).toBeVisible();
		await expect(await screen.findByRole('treeitem', { name: 'Сосновка' })).toHaveAttribute('aria-checked', 'mixed');
		await expect(screen.getByRole('treeitem', { name: 'Верхний квартал' })).toHaveAttribute('aria-checked', 'true');
		await expect(screen.getByRole('treeitem', { name: 'Нижний квартал' })).toHaveAttribute('aria-checked', 'false');
	}
};

/** Плашка на каждый выбранный узел, поле растёт вниз. */
export const Chips: Story = {
	args: { multiple: true, display: 'chips', defaultValue: [111, 21, 3] }
};

/** Набрано слово: видны найденные узлы и их предки. */
export const Search: Story = {
	parameters: { box: { height: 220 }, screenshot: { play: true } },
	play: async ({ canvas, userEvent }) => {
		await userEvent.type(canvas.getByRole('combobox'), 'квартал');
		await expect(await screen.findByRole('treeitem', { name: 'Верхний квартал' })).toBeVisible();
		await expect(screen.getByRole('treeitem', { name: 'Северный округ' })).toBeVisible();
		await expect(screen.getByRole('treeitem', { name: 'Сосновка' })).toBeVisible();
	}
};

/** Страница по выбору округа грузит станции с задержкой; при нескольких округах станции недоступны. */
export const Cascade: Story = {
	parameters: { box: { height: 320 } },
	render: function Cascade() {
		const [regionKeys, setRegionKeys] = useState<TreeKey[]>([]);
		const [metro, setMetro] = useState<Place[]>([]);
		const [metroKeys, setMetroKeys] = useState<TreeKey[]>([]);
		const [loading, setLoading] = useState(false);
		const timerRef = useRef(0);

		useEffect(() => () => {
			window.clearTimeout(timerRef.current);
		}, []);

		return (
			<div style={{ display: 'grid', gap: 8 }}>
				<DropDownTree<Place>
					multiple
					aria-label='Округ'
					data={regionData}
					getKey={getKey}
					getChildren={getChildren}
					getText={getText}
					value={regionKeys}
					onValueChange={(next) => {
						setRegionKeys(next);
						setMetroKeys([]);
						setMetro([]);
						window.clearTimeout(timerRef.current);

						if (next.length !== 1) {
							setLoading(false);

							return;
						}

						const regionId = Number(next[0]);

						setLoading(true);
						timerRef.current = window.setTimeout(() => {
							setMetro(metroByRegion[regionId] ?? []);
							setLoading(false);
						}, 400);
					}}
				/>
				<DropDownTree<Place>
					multiple
					aria-label='Станции'
					data={metro}
					getKey={getKey}
					getChildren={getChildren}
					getText={getText}
					loading={loading}
					disabled={regionKeys.length !== 1}
					value={metroKeys}
					onValueChange={setMetroKeys}
				/>
			</div>
		);
	},
	play: async ({ canvas, userEvent }) => {
		const region = canvas.getByRole('combobox', { name: 'Округ' });
		const metro = canvas.getByRole('combobox', { name: 'Станции' });

		await expect(metro).toBeDisabled();
		await userEvent.click(region);
		await userEvent.click(await screen.findByRole('treeitem', { name: 'Северный округ' }));
		await waitFor(() => expect(metro).not.toBeDisabled());
		await userEvent.click(metro);
		await expect(await screen.findByText('Загрузка…')).toBeVisible();
		await expect(await screen.findByRole('treeitem', { name: 'Станция Сосновая' })).toBeVisible();
		await userEvent.click(region);
		await userEvent.click(await screen.findByRole('treeitem', { name: 'Южный округ' }));
		await expect(metro).toBeDisabled();
	}
};

/** Узлы грузятся, список говорит об этом вместо узлов. */
export const Loading: Story = {
	args: { data: [], loading: true },
	parameters: { box: { height: 130 } },
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('combobox'));
		await expect(await screen.findByText('Загрузка…')).toBeVisible();
	}
};

export const Disabled: Story = {
	args: { defaultValue: 112, disabled: true }
};

export const ReadOnly: Story = {
	args: { defaultValue: 112, readOnly: true }
};

export const Invalid: Story = {
	args: { defaultValue: 112, invalid: true }
};

/** 10 000 узлов: в разметке только видимые строки. */
export const Virtualized: Story = {
	args: { data: manyPlaces, defaultExpandedKeys: manyPlaces.map(({ id }) => id) },
	parameters: { box: { height: 260 } },
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('combobox'));
		await expect(await screen.findByRole('treeitem', { name: 'Раздел 1' })).toBeVisible();
	}
};

/** Подгрузка детей: дети приходят с задержкой, «Архив» первый раз отвечает отказом, «Пусто» остаётся без детей. */
export const LazyChildren: Story = {
	render: () => <LazyChildrenPlaces/>,
	// сообщение об ошибке рисует провайдер
	decorators: [(Story) => <KitProvider><Story/></KitProvider>],
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('combobox'));
		const branch = await screen.findByRole('treeitem', { name: 'Север' });
		const toggle = branch.querySelector<HTMLElement>('[data-tree-toggle]');

		if (!toggle) {
			throw new Error('Стрелка узла не найдена');
		}

		await userEvent.click(toggle);
		await waitFor(() => expect(screen.getByRole('treeitem', { name: 'Верхний' })).toBeVisible(), { timeout: 2000 });
	}
};
