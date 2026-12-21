import type { Meta, StoryObj } from '@storybook/react-vite';
import { type ComponentProps, type ComponentType, useState } from 'react';
import { expect } from 'storybook/test';

import { Button } from '../button';
import { Checkbox } from '../checkbox';
import { GridPager, type GridQuery } from '../grid';

import { ListView, type ListViewKey } from './index';

interface Comment {
	id: number;
	author: string;
	date: string;
	text: string;
}

const commentAuthors = ['Анна', 'Борис', 'Вера', 'Глеб', 'Дарья', 'Егор'];
const commentTexts = [
	'Проверил заявку, всё в порядке.',
	'Нужно уточнить дату доставки.',
	'Клиент просил перезвонить после обеда.',
	'Документы готовы, можно отправлять.',
	'Добавил комментарий к последнему шагу.'
];
const comments: Comment[] = Array.from({ length: 23 }, (_, index) => ({
	id: index + 1,
	author: commentAuthors[index % commentAuthors.length] ?? '',
	date: `${String(1 + index % 28).padStart(2, '0')}.12.2026`,
	text: commentTexts[index % commentTexts.length] ?? ''
}));
const noComments: readonly Comment[] = [];
const getCommentKey = (comment: Comment) => comment.id;
const renderCommentText = (comment: Comment) => <div style={{ padding: '4px 8px' }}>{comment.text}</div>;

function CommentsList() {
	const [query, setQuery] = useState<GridQuery>({ page: 1, pageSize: 5 });
	const start = (query.page - 1) * query.pageSize;
	const pageComments = comments.slice(start, start + query.pageSize);

	return (
		<ListView
			aria-label='Комментарии'
			items={pageComments}
			getKey={getCommentKey}
			renderItem={(comment) => (
				<div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: 8 }}>
					<div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' }}>
						<strong>{comment.author}</strong>
						<span>{comment.date}</span>
					</div>
					<span style={{ overflowWrap: 'anywhere' }}>{comment.text}</span>
				</div>
			)}
			style={{ border: '1px solid var(--autobus-color-border)', maxHeight: 300 }}
			footer={<GridPager query={query} onQueryChange={setQuery} total={comments.length}/>}
		/>
	);
}

interface CatalogCard {
	id: number;
	name: string;
	type: string;
}

const catalogCards: CatalogCard[] = [
	{ id: 1, name: 'Карточка товара', type: 'Блок' },
	{ id: 2, name: 'Список отзывов', type: 'Список' },
	{ id: 3, name: 'Форма заказа', type: 'Форма' },
	{ id: 4, name: 'Галерея работ', type: 'Медиа' },
	{ id: 5, name: 'Таблица цен', type: 'Таблица' },
	{ id: 6, name: 'Кнопка связи', type: 'Кнопка' },
	{ id: 7, name: 'Баннер акции', type: 'Баннер' }
];

const tileStyles = `
.list-view-tiles {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
	gap: 8px;
}
`;

function CatalogList() {
	const [selectedKey, setSelectedKey] = useState<ListViewKey | null>(1);
	const selected = catalogCards.find((card) => card.id === selectedKey);

	return (
		<>
			<style>{tileStyles}</style>
			<ListView
				aria-label='Каталог карточек'
				items={catalogCards}
				getKey={(card) => card.id}
				selectable
				selectedKey={selectedKey}
				onSelectedKeyChange={setSelectedKey}
				contentClassName='list-view-tiles'
				renderItem={(card) => (
					<div
						style={{
							display: 'flex',
							flexDirection: 'column',
							gap: 8,
							boxSizing: 'border-box',
							height: '100%',
							padding: 8,
							border: '1px solid var(--autobus-color-border)',
							borderRadius: 'var(--autobus-radius)'
						}}
					>
						<div
							style={{
								display: 'grid',
								placeItems: 'center',
								blockSize: 64,
								borderRadius: 'var(--autobus-radius)',
								background: 'var(--autobus-color-base)',
								color: 'var(--autobus-color-placeholder)'
							}}
						>
							Превью
						</div>
						<strong style={{ overflowWrap: 'anywhere' }}>{card.name}</strong>
						<span>{card.type}</span>
					</div>
				)}
			/>
			<div style={{ marginTop: 8 }}>Выбрано: {selected?.name ?? 'ничего'}</div>
		</>
	);
}

function LoadingList() {
	const [loading, setLoading] = useState(true);

	return (
		<div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
			<Checkbox checked={loading} onCheckedChange={setLoading}>Загрузка</Checkbox>
			<ListView
				aria-label='Комментарии'
				items={comments.slice(0, 6)}
				getKey={getCommentKey}
				renderItem={renderCommentText}
				loading={loading}
				style={{ border: '1px solid var(--autobus-color-border)', maxHeight: 220 }}
			/>
		</div>
	);
}

type StoryProps = ComponentProps<typeof ListView<Comment>>;

const meta = {
	component: ListView as ComponentType<StoryProps>,
	args: {
		items: comments.slice(0, 5),
		getKey: getCommentKey,
		renderItem: (comment) => <span>{comment.text}</span>
	},
	decorators: [
		(Story) => (
			<div style={{ width: 340, maxWidth: '100%', fontFamily: 'var(--autobus-font-family)', fontSize: 'var(--autobus-font-size)' }}>
				<Story/>
			</div>
		)
	]
} satisfies Meta<StoryProps>;

export default meta;

type Story = StoryObj<StoryProps>;

export const Base: Story = {
	render: () => <CommentsList/>
};

export const Selectable: Story = {
	render: () => <CatalogList/>,
	play: async ({ canvas, userEvent }) => {
		const options = canvas.getAllByRole('option');
		const first = options[0];
		const second = options[1];

		if (!first || !second) {
			throw new Error('Карточки не найдены');
		}

		first.focus();
		await expect(first).toHaveFocus();
		await userEvent.keyboard('{ArrowDown}');
		await expect(second).toHaveAttribute('aria-selected', 'true');
	}
};

export const Loading: Story = {
	render: () => <LoadingList/>
};

export const Empty: Story = {
	render: () => (
		<ListView
			aria-label='Комментарии'
			items={noComments}
			getKey={getCommentKey}
			renderItem={renderCommentText}
			emptyText={(
				<span style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
					Не удалось загрузить комментарии
					<Button onClick={() => undefined}>Повторить</Button>
				</span>
			)}
			style={{ border: '1px solid var(--autobus-color-border)', maxHeight: 300 }}
		/>
	)
};
