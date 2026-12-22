import type { Meta, StoryObj } from '@storybook/react-vite';
import { type ComponentProps, type ComponentType, useState } from 'react';
import { expect } from 'storybook/test';

import { ContextMenu as KitContextMenu } from '#components/context-menu';
import { Menu } from '#components/menu';
import { pencilIcon, plusIcon, trashIcon } from '#icons';

import { type TreeDropPosition, TreeExpandButtons, type TreeKey, TreeView } from './index';

interface DepartmentNode {
	id: number;
	text: string;
	items?: DepartmentNode[];
}

const departmentsTree: DepartmentNode[] = [
	{
		id: 1,
		text: 'Управление',
		items: [
			{
				id: 11,
				text: 'Отдел кадров',
				items: [
					{ id: 111, text: 'Анна Соколова' },
					{ id: 112, text: 'Борис Лебедев' }
				]
			},
			{
				id: 12,
				text: 'Бухгалтерия',
				items: [{ id: 121, text: 'Вера Орлова' }]
			}
		]
	},
	{
		id: 2,
		text: 'Продажи',
		items: [
			{ id: 21, text: 'Глеб Волков' },
			{ id: 22, text: 'Дарья Смирнова' }
		]
	},
	{ id: 3, text: 'Склад' }
];
const noDepartments: readonly DepartmentNode[] = [];

const getNodeKey = (node: DepartmentNode) => node.id;
const getNodeChildren = (node: DepartmentNode) => node.items;
const getNodeText = (node: DepartmentNode) => node.text;

const virtualizedTree: DepartmentNode[] = Array.from({ length: 100 }, (_, sectionIndex) => ({
	id: sectionIndex + 1,
	text: `Раздел ${String(sectionIndex + 1)}`,
	items: Array.from({ length: 100 }, (_, itemIndex) => ({
		id: (sectionIndex + 1) * 1000 + itemIndex,
		text: `Пункт ${String(sectionIndex + 1)}.${String(itemIndex + 1)}`
	}))
}));
const virtualizedExpandedKeys = virtualizedTree.map(getNodeKey);

const canDropNode = (_node: DepartmentNode, target: DepartmentNode, position: TreeDropPosition) => (
	position !== 'inside' || (target.items?.length ?? 0) > 0
);

const moveTreeNode = (
	nodes: readonly DepartmentNode[],
	draggedId: number,
	targetId: number,
	position: TreeDropPosition
): DepartmentNode[] => {
	const remove = (list: readonly DepartmentNode[], id: number): [DepartmentNode[], DepartmentNode | null] => {
		let removed: DepartmentNode | null = null;
		const rest: DepartmentNode[] = [];

		for (const node of list) {
			if (node.id === id) {
				removed = node;
				continue;
			}

			if (node.items) {
				const [items, child] = remove(node.items, id);

				if (child) {
					removed = child;
					rest.push({ ...node, items });
					continue;
				}
			}

			rest.push(node);
		}

		return [rest, removed];
	};

	const [without, removed] = remove(nodes, draggedId);

	if (!removed) {
		return [...nodes];
	}

	const dragged: DepartmentNode = removed;
	const insert = (list: readonly DepartmentNode[]): { nodes: DepartmentNode[]; inserted: boolean } => {
		let inserted = false;
		const next: DepartmentNode[] = [];

		for (const node of list) {
			if (node.id === targetId) {
				inserted = true;

				if (position === 'before') {
					next.push(dragged, node);
				}
				else if (position === 'after') {
					next.push(node, dragged);
				}
				else {
					next.push({ ...node, items: [...(node.items ?? []), dragged] });
				}

				continue;
			}

			if (!inserted && node.items) {
				const child = insert(node.items);

				if (child.inserted) {
					inserted = true;
					next.push({ ...node, items: child.nodes });
					continue;
				}
			}

			next.push(node);
		}

		return { nodes: next, inserted };
	};

	return insert(without).nodes;
};

function CheckboxesTree() {
	const [checkedCount, setCheckedCount] = useState(1);

	return (
		<>
			<TreeView
				data={departmentsTree}
				getKey={getNodeKey}
				getChildren={getNodeChildren}
				getText={getNodeText}
				defaultExpandedKeys={[1, 11, 2]}
				defaultCheckedKeys={[111]}
				checkboxes
				checkChildren
				onCheckedChange={(keys) => {
					setCheckedCount(keys.length);
				}}
			/>
			<div style={{ marginTop: 8 }}>Отмечено: {checkedCount}</div>
		</>
	);
}

function DragAndDropTree() {
	const [data, setData] = useState<readonly DepartmentNode[]>(departmentsTree);

	return (
		<TreeView
			data={data}
			getKey={getNodeKey}
			getChildren={getNodeChildren}
			getText={getNodeText}
			defaultExpandedKeys={[1, 2]}
			draggable
			canDrop={canDropNode}
			onDrop={(event) => {
				setData((current) => moveTreeNode(current, event.node.id, event.target.id, event.position));
			}}
		/>
	);
}

function ExpandButtonsTree() {
	const [expandedKeys, setExpandedKeys] = useState<readonly TreeKey[]>([1]);

	return (
		<div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
			<TreeExpandButtons
				data={departmentsTree}
				getKey={getNodeKey}
				getChildren={getNodeChildren}
				expandedKeys={expandedKeys}
				onExpandedChange={setExpandedKeys}
			/>
			<TreeView
				data={departmentsTree}
				getKey={getNodeKey}
				getChildren={getNodeChildren}
				getText={getNodeText}
				expandedKeys={expandedKeys}
				onExpandedChange={setExpandedKeys}
			/>
		</div>
	);
}

function VirtualizedTree() {
	return (
		<>
			<TreeView
				data={virtualizedTree}
				getKey={getNodeKey}
				getChildren={getNodeChildren}
				getText={getNodeText}
				defaultExpandedKeys={virtualizedExpandedKeys}
				height={400}
				aria-label='Разделы и пункты'
			/>
			<div style={{ marginTop: 8 }}>10 000 узлов, отрисованы только видимые строки</div>
		</>
	);
}

const contextMenuItems = (
	<>
		<Menu.Item icon={plusIcon}>Добавить</Menu.Item>
		<Menu.Item icon={pencilIcon}>Изменить</Menu.Item>
		<Menu.Item icon={trashIcon}>Удалить</Menu.Item>
	</>
);

function ContextMenuTree() {
	const [nodeText, setNodeText] = useState('узел');

	return (
		<KitContextMenu aria-label={`Действия: ${nodeText}`} items={contextMenuItems}>
			<TreeView
				data={departmentsTree}
				getKey={getNodeKey}
				getChildren={getNodeChildren}
				getText={getNodeText}
				defaultExpandedKeys={[1]}
				onItemContextMenu={(node) => {
					setNodeText(node.text);
				}}
			/>
		</KitContextMenu>
	);
}

type StoryProps = ComponentProps<typeof TreeView<DepartmentNode>>;

const meta = {
	component: TreeView as ComponentType<StoryProps>,
	args: {
		data: departmentsTree,
		getKey: getNodeKey,
		getChildren: getNodeChildren,
		getText: getNodeText
	},
	decorators: [
		(Story) => (
			<div
				style={{
					width: 340,
					maxWidth: '100%',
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

export const Base: Story = {
	args: { defaultExpandedKeys: [1] },
	play: async ({ canvas, userEvent }) => {
		const items = await canvas.findAllByRole('treeitem');
		const first = items[0];

		if (!first) {
			throw new Error('Узел дерева не найден');
		}

		const toggle = first.querySelector<HTMLElement>('[data-tree-toggle]');
		const text = first.querySelector<HTMLElement>('[data-tree-text]');

		if (!toggle || !text) {
			throw new Error('Стрелка или текст узла не найдены');
		}

		await userEvent.click(toggle);
		await expect(first).toHaveAttribute('aria-expanded', 'false');
		await userEvent.click(toggle);
		await expect(first).toHaveAttribute('aria-expanded', 'true');
		await userEvent.click(text);
		await expect(first).toHaveAttribute('data-selected', 'true');
	}
};

export const Checkboxes: Story = {
	render: () => <CheckboxesTree/>
};

export const DragAndDrop: Story = {
	render: () => <DragAndDropTree/>
};

export const ExpandButtons: Story = {
	render: () => <ExpandButtonsTree/>
};

export const Virtualized: Story = {
	render: () => <VirtualizedTree/>
};

export const ContextMenu: Story = {
	render: () => <ContextMenuTree/>
};

export const Empty: Story = {
	args: { data: noDepartments }
};

export const Loading: Story = {
	args: { defaultExpandedKeys: [1], loading: true }
};

export const Disabled: Story = {
	args: { defaultExpandedKeys: [1], disabled: true }
};
