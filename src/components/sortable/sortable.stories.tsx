import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect } from 'storybook/test';

import { Button } from '#components/button';
import { trashIcon } from '#icons';

import { Input } from '../input';

import { Sortable, type SortableKey, type SortableMoveEvent } from './index';

interface Task {
	id: number;
	title: string;
}

const initialTasks: Task[] = [
	{ id: 1, title: 'Подготовить сводку' },
	{ id: 2, title: 'Проверить почту' },
	{ id: 3, title: 'Согласовать заявку' },
	{ id: 4, title: 'Обновить список' },
	{ id: 5, title: 'Ответить на сообщение' }
];

// колонки сжимаются на узком экране, а не раздвигают страницу
const columnStyle = { display: 'flex', flexDirection: 'column', gap: 8, flex: '1 1 0', minWidth: 0, maxWidth: 200 } as const;

function TaskList() {
	const [tasks, setTasks] = useState(initialTasks);

	return (
		<Sortable
			items={tasks}
			getKey={(task) => task.id}
			onReorder={(next) => {
				setTasks(next);
			}}
			renderItem={(task) => (
				<div
					style={{
						padding: 8,
						border: '1px solid var(--autobus-color-border)',
						borderRadius: 'var(--autobus-radius)'
					}}
				>
					<span>{task.title}</span>
				</div>
			)}
		/>
	);
}

interface SchemaField {
	id: number;
	label: string;
}

const initialFields: SchemaField[] = [
	{ id: 1, label: 'Название' },
	{ id: 2, label: 'Описание' },
	{ id: 3, label: 'Дата публикации' },
	{ id: 4, label: 'Автор' }
];

function FieldsList() {
	const [fields, setFields] = useState(initialFields);

	return (
		<Sortable
			items={fields}
			getKey={(field) => field.id}
			handle
			onReorder={(next) => {
				setFields(next);
			}}
			renderItem={(field, { handle }) => (
				<div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
					{handle}
					<Input aria-label={field.label} defaultValue={field.label} style={{ flex: 1 }}/>
					<Button
						icon={trashIcon}
						aria-label='Удалить'
						onClick={() => {
							setFields((previous) => previous.filter((item) => item.id !== field.id));
						}}
					/>
				</div>
			)}
		/>
	);
}

type ColumnId = 'new' | 'progress' | 'done';

interface Card {
	id: number;
	title: string;
	locked?: boolean;
}

type BoardColumns = Record<ColumnId, Card[]>;

const initialColumns: BoardColumns = {
	new: [
		{ id: 1, title: 'Проверить заявку' },
		{ id: 2, title: 'Согласовать смету', locked: true }
	],
	progress: [
		{ id: 3, title: 'Подготовить документы' }
	],
	done: [
		{ id: 4, title: 'Ответить клиенту' }
	]
};

const boardColumns: readonly { id: ColumnId; title: string }[] = [
	{ id: 'new', title: 'Новые' },
	{ id: 'progress', title: 'В работе' },
	{ id: 'done', title: 'Готово' }
];

const isColumnId = (key: SortableKey): key is ColumnId => key === 'new' || key === 'progress' || key === 'done';

const delay = (ms: number) => new Promise<void>((resolve) => {
	setTimeout(resolve, ms);
});

function Board() {
	const [columns, setColumns] = useState(initialColumns);

	const moveCard = async (event: SortableMoveEvent<Card>) => {
		const from = isColumnId(event.from) ? event.from : null;
		const to = isColumnId(event.to) ? event.to : null;

		if (!from || !to) {
			return;
		}

		await delay(300);
		setColumns((previous) => {
			const source = [...previous[from]];
			const target = [...previous[to]];
			const index = source.findIndex((card) => card.id === event.key);

			if (index < 0) {
				return previous;
			}

			const [moved] = source.splice(index, 1);

			if (!moved) {
				return previous;
			}

			target.splice(event.index, 0, moved);

			return { ...previous, [from]: source, [to]: target };
		});
	};

	return (
		<div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
			{boardColumns.map((column) => (
				<div key={column.id} style={columnStyle}>
					<strong>{column.title}</strong>
					<Sortable
						style={{ minHeight: 60, padding: 4, gap: 8, border: '1px solid var(--autobus-color-border)' }}
						group='board'
						listId={column.id}
						items={columns[column.id]}
						getKey={(card) => card.id}
						sortWithin={false}
						canDrop={column.id === 'done' ? (card) => !card.locked : undefined}
						onMove={moveCard}
						renderItem={(card) => (
							<div
								style={{
									padding: 8,
									border: '1px solid var(--autobus-color-border)',
									borderRadius: 'var(--autobus-radius)'
								}}
							>
								<span>{card.title}</span>
								{card.locked && <span> (закрыта)</span>}
							</div>
						)}
					/>
				</div>
			))}
		</div>
	);
}

function DisabledList() {
	return (
		<Sortable
			items={initialTasks}
			getKey={(task) => task.id}
			disabled
			renderItem={(task) => (
				<div
					style={{
						padding: 8,
						border: '1px solid var(--autobus-color-border)',
						borderRadius: 'var(--autobus-radius)'
					}}
				>
					<span>{task.title}</span>
				</div>
			)}
		/>
	);
}

const meta = {
	component: Sortable,
	args: {
		items: initialTasks,
		getKey: (item: unknown) => (item as Task).id,
		renderItem: (item: unknown) => <span>{(item as Task).title}</span>
	},
	decorators: [
		(Story) => (
			<div style={{ maxWidth: 640, fontFamily: 'var(--autobus-font-family)', fontSize: 'var(--autobus-font-size)' }}>
				<Story/>
			</div>
		)
	]
} satisfies Meta<typeof Sortable>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Base: Story = {
	render: () => <TaskList/>,
	play: async ({ canvas, userEvent }) => {
		const first = canvas.getAllByRole('listitem')[0];

		if (!first) {
			throw new Error('Первый элемент не найден');
		}

		first.focus();
		await expect(first).toHaveFocus();
		await userEvent.keyboard(' ');
		await userEvent.keyboard('{ArrowDown}');
		await userEvent.keyboard(' ');
		await expect(canvas.getAllByRole('listitem')[0]).toHaveTextContent('Проверить почту');
	}
};

export const WithHandle: Story = {
	render: () => <FieldsList/>
};

export const BoardStory: Story = {
	name: 'Board',
	render: () => <Board/>
};

export const Disabled: Story = {
	render: () => <DisabledList/>
};
