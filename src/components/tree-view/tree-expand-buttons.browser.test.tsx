import '#styles/tokens.css';

import { useState } from 'react';
import { beforeEach, expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { chevronDoubleDownIcon, chevronDoubleUpIcon, chevronDownIcon, chevronUpIcon } from '#icons';
import { applyTheme } from '#storybook/themes';

import { getTreePath, TreeExpandButtons, type TreeKey, TreeView } from '.';

interface Node {
	id: number;
	text: string;
	items?: Node[];
}

const getKey = (node: Node) => node.id;
const getChildren = (node: Node) => node.items;
const getText = (node: Node) => node.text;

const makeTree = (): Node[] => [
	{
		id: 1,
		text: 'Документы',
		items: [
			{
				id: 11,
				text: 'Договоры',
				items: [
					{ id: 111, text: 'Аренда' },
					{ id: 112, text: 'Поставка' }
				]
			},
			{ id: 12, text: 'Счета' }
		]
	},
	{ id: 2, text: 'Фото' },
	{ id: 3, text: 'Отчёты', items: [{ id: 31, text: 'Год' }] }
];

const tree = makeTree();

const normalizeKeys = (keys: readonly TreeKey[]) =>
	[...keys].map((key) => Number(key)).sort((left, right) => left - right);

const frames = async (count = 3) => {
	for (let index = 0; index < count; index++) {
		await new Promise(requestAnimationFrame);
	}
};

const maybeItemByKey = (key: number, container: ParentNode = document) =>
	container.querySelector<HTMLElement>(`[data-tree-item][data-key="${String(key)}"]`);

const expandButtons = () => [...document.querySelectorAll<HTMLButtonElement>('[data-tree-expand]')];

const expandButton = (action: string) => {
	const button = document.querySelector<HTMLButtonElement>(`[data-tree-expand="${action}"]`);

	if (!button) {
		throw new Error(`Кнопка ${action} не найдена`);
	}

	return button;
};

const expandedKeys = () => {
	const holder = document.querySelector<HTMLElement>('[data-expanded-keys]');
	const raw = holder?.getAttribute('data-expanded-keys') ?? '';

	return raw ? raw.split(',').map((key) => Number(key)) : [];
};

interface PageProps {
	initialExpanded?: readonly TreeKey[] | undefined;
	disabled?: boolean | undefined;
}

function Page({
	initialExpanded = [],
	disabled = false
}: PageProps) {
	const [currentExpanded, setCurrentExpanded] = useState<readonly TreeKey[]>(initialExpanded);

	return (
		<div data-expanded-keys={currentExpanded.map(String).join(',')}>
			<TreeExpandButtons
				data={tree}
				getKey={getKey}
				getChildren={getChildren}
				expandedKeys={currentExpanded}
				onExpandedChange={setCurrentExpanded}
				disabled={disabled}
			/>
			<TreeView
				data={tree}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				expandedKeys={currentExpanded}
				onExpandedChange={setCurrentExpanded}
				disabled={disabled}
			/>
		</div>
	);
}

beforeEach(() => {
	applyTheme('classic');
});

test('TV-19: кнопки идут в заданном порядке, с подписями и иконками', async () => {
	await render(<Page/>);
	const buttons = expandButtons();

	expect(buttons.map((button) => button.getAttribute('data-tree-expand'))).toEqual([
		'collapse-level',
		'collapse-all',
		'expand-level',
		'expand-all'
	]);
	expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual([
		'Свернуть уровень',
		'Свернуть всё',
		'Развернуть уровень',
		'Развернуть всё'
	]);
	expect(buttons.map((button) => button.getAttribute('title'))).toEqual([
		'Свернуть уровень',
		'Свернуть всё',
		'Развернуть уровень',
		'Развернуть всё'
	]);
	expect(buttons.every((button) => button.tagName === 'BUTTON')).toBe(true);
	expect(buttons.every((button) => button.textContent.trim() === '')).toBe(true);
	expect(buttons.every((button) => button.querySelector('svg') !== null)).toBe(true);
});

test('TV-19: иконки те же, что у кнопок групп грида', async () => {
	await render(<Page/>);

	expect(expandButtons().map((button) => button.querySelector('path')?.getAttribute('d'))).toEqual(
		[chevronUpIcon, chevronDoubleUpIcon, chevronDownIcon, chevronDoubleDownIcon].map(({ path }) => path)
	);
});

test('TV-19: в свёрнутом дереве выключены сворачивание уровня и всего', async () => {
	await render(<Page/>);

	expect(expandButton('collapse-level').disabled).toBe(true);
	expect(expandButton('collapse-all').disabled).toBe(true);
	expect(expandButton('expand-level').disabled).toBe(false);
	expect(expandButton('expand-all').disabled).toBe(false);
});

test('TV-19: развернуть уровень открывает уровни по очереди и затем выключается', async () => {
	await render(<Page/>);

	await userEvent.click(expandButton('expand-level'));
	await frames();
	expect(normalizeKeys(expandedKeys())).toEqual([1, 3]);
	expect(maybeItemByKey(11)).not.toBeNull();
	expect(maybeItemByKey(111)).toBeNull();
	expect(expandButton('expand-level').disabled).toBe(false);

	await userEvent.click(expandButton('expand-level'));
	await frames();
	expect(normalizeKeys(expandedKeys())).toEqual([1, 3, 11]);
	expect(maybeItemByKey(111)).not.toBeNull();
	expect(maybeItemByKey(112)).not.toBeNull();
	expect(expandButton('expand-level').disabled).toBe(true);
	expect(expandButton('expand-all').disabled).toBe(true);
});

test('TV-19: свернуть уровень закрывает самый глубокий раскрытый уровень, потом остальные', async () => {
	await render(<Page initialExpanded={[1, 11, 3]}/>);

	await userEvent.click(expandButton('collapse-level'));
	await frames();
	expect(normalizeKeys(expandedKeys())).toEqual([1, 3]);
	expect(maybeItemByKey(11)).not.toBeNull();
	expect(maybeItemByKey(111)).toBeNull();
	expect(maybeItemByKey(31)).not.toBeNull();

	await userEvent.click(expandButton('collapse-level'));
	await frames();
	expect(normalizeKeys(expandedKeys())).toEqual([]);
	expect(maybeItemByKey(11)).toBeNull();
	expect(maybeItemByKey(31)).toBeNull();
	expect(expandButton('collapse-level').disabled).toBe(true);
	expect(expandButton('collapse-all').disabled).toBe(true);
});

test('TV-19: развернуть всё открывает все узлы с детьми, свернуть всё закрывает всё', async () => {
	await render(<Page/>);

	await userEvent.click(expandButton('expand-all'));
	await frames();
	expect(normalizeKeys(expandedKeys())).toEqual([1, 3, 11]);
	expect(maybeItemByKey(111)).not.toBeNull();
	expect(maybeItemByKey(112)).not.toBeNull();
	expect(maybeItemByKey(12)).not.toBeNull();
	expect(maybeItemByKey(2)).not.toBeNull();
	expect(maybeItemByKey(31)).not.toBeNull();
	expect(expandButton('expand-all').disabled).toBe(true);

	await userEvent.click(expandButton('collapse-all'));
	await frames();
	expect(normalizeKeys(expandedKeys())).toEqual([]);
	expect(maybeItemByKey(11)).toBeNull();
	expect(maybeItemByKey(31)).toBeNull();
	expect(expandButton('collapse-all').disabled).toBe(true);
	expect(expandButton('expand-all').disabled).toBe(false);
});

test('TV-19: disabled выключает все кнопки', async () => {
	await render(<Page disabled/>);

	expect(expandButtons().map((button) => button.disabled)).toEqual([true, true, true, true]);
});

test('TV-7: getTreePath возвращает ключи предков узла от корня к родителю', () => {
	const data = makeTree();

	expect(getTreePath(data, 112, getKey, getChildren)).toEqual([1, 11]);
	expect(getTreePath(data, 111, getKey, getChildren)).toEqual([1, 11]);
	expect(getTreePath(data, 11, getKey, getChildren)).toEqual([1]);
});

test('TV-7: getTreePath для корневого и пропавшего узла пуст', () => {
	const data = makeTree();

	expect(getTreePath(data, 2, getKey, getChildren)).toEqual([]);
	expect(getTreePath(data, 999, getKey, getChildren)).toEqual([]);
});
