import { useEffect, useRef } from 'react';

import { ListPopup, TagField } from '#internal';
import { useFieldControl } from '#internal/field-context';
import { useTranslate } from '#internal/kit-context';
import type { ListEntry, ListId } from '#internal/list';
import { useControllableValue } from '#internal/use-controllable-value';
import { useItems } from '#internal/use-items';

import { useGridRows } from '../grid/table/use-grid-rows';
import type { TreeKey } from '../tree-view';
import { toggleTreeCheck } from '../tree-view/toggle-tree-check';

import type { MultipleProps } from './drop-down-tree-types';
import { TreeOption } from './tree-option';
import { useTreeEntries } from './use-tree-entries';
import { useTreeNodes } from './use-tree-nodes';

const none: never[] = [];
const noneSelected: ReadonlySet<ListId> = new Set();

/** Выбор нескольких узлов дерева: поле с плашками как у `MultiSelect` и список с флажками. */
export function MultipleTree<T>({
	data: givenData,
	getKey,
	getChildren,
	hasChildren,
	onLoadChildren,
	getText,
	renderItem,
	loading = false,
	expandedKeys,
	defaultExpandedKeys,
	onExpandedChange,
	onOpenChange,
	multiple,
	value: ownValue,
	defaultValue = none,
	onValueChange,
	checkChildren = false,
	selectedItems,
	display = 'line',
	maxVisible = 3,
	invalid,
	style,
	readOnly = false,
	onBlur,
	ref,
	...rest
}: MultipleProps<T>) {
	const translate = useTranslate();
	const frameRef = useRef<HTMLSpanElement>(null);
	const controlRef = useRef<HTMLInputElement>(null);
	const { labelledBy } = useFieldControl({ ...rest, invalid });
	// по ним поле знает, что ветка отмечена целиком: без них её название распалось бы на детей
	const data = useGridRows(givenData, loading);
	const nodes = useTreeNodes({ data, getKey, getChildren, hasChildren });
	const { allNodes, nodesByKey, isPartial } = nodes;
	const [value, setValue] = useControllableValue<readonly TreeKey[]>({
		value: ownValue,
		defaultValue,
		onValueChange: (next) => {
			onValueChange?.(
				[...next] as TreeKey[],
				next.flatMap((id) => {
					const item = find(id)?.item;

					return item === null || item === undefined ? [] : [item];
				})
			);
		}
	});
	const { find, isNameLoading, remember } = useItems<T>({
		items: allNodes,
		getId: getKey,
		getText,
		groupBy: undefined,
		isItemDisabled: undefined,
		loading
	}, value, selectedItems);
	const valueRef = useRef(value);

	const toggle = (entry: ListEntry<T>) => {
		remember(entry);

		const current = valueRef.current;

		if (!checkChildren) {
			const next = current.includes(entry.id)
				? current.filter((id) => id !== entry.id)
				: [...current, entry.id];

			valueRef.current = next;
			setValue(next);

			return;
		}

		if (nodesByKey.has(entry.id)) {
			const next = toggleTreeCheck(data, getKey, getChildren, current, true, entry.id).checkedKeys;

			valueRef.current = next;
			setValue(next);

			return;
		}

		const next = current.filter((id) => id !== entry.id);

		valueRef.current = next;
		setValue(next);
	};
	const tree = useTreeEntries<T>({
		controlRef,
		nodes,
		data,
		getKey,
		getChildren,
		hasChildren,
		onLoadChildren,
		getText,
		loading,
		readOnly,
		multiple,
		checkChildren,
		expandedKeys,
		defaultExpandedKeys,
		onExpandedChange,
		onOpenChange,
		selectedKeys: value,
		onChoose: toggle
	});

	const clear = () => {
		if (valueRef.current.length > 0) {
			valueRef.current = [];
			setValue([]);
		}
	};

	const isLoading = isNameLoading(tree.displayKeys);
	/** Узла в дереве не оказалось: в поле его нет, ключ человеку ничего не скажет. */
	const displayEntries = tree.displayKeys.flatMap<ListEntry<T>>(
		(id) => find(id) ?? (isLoading ? { id, text: translate('loading'), item: null } : [])
	);
	/** Узел без названия может лежать в ветке, которую ещё не загрузили: он в счёте остаётся. */
	const count = isPartial ? tree.displayKeys.length : displayEntries.length;
	const checkedSet = new Set(tree.checkedKeys);
	const allKeys = new Set(allNodes.map(getKey));
	const isFull = allNodes.length > 0 && allNodes.every((node) => checkedSet.has(getKey(node)));
	const knownKeys = tree.checkedKeys.filter((id) => find(id) !== undefined);
	let summary: string;

	if (!isPartial && isFull && count > maxVisible) {
		summary = translate('all');
	}
	else if (display === 'chips' || count <= maxVisible && count === displayEntries.length) {
		summary = isLoading ? translate('loading') : displayEntries.map(({ text }) => text).join(', ');
	}
	else if (isPartial || isLoading || allNodes.length === 0) {
		// сколько всего, неизвестно: часть веток ещё не загружена. Дети отмеченной ветки счёт не меняют
		summary = translate('selectedCount', { count });
	}
	else {
		summary = translate('selectedOfTotal', {
			selected: knownKeys.length,
			total: allNodes.length + knownKeys.filter((id) => !allKeys.has(id)).length
		});
	}

	useEffect(() => {
		valueRef.current = value;
	});

	return (
		<TagField<T>
			{...rest}
			{...tree.comboboxProps}
			ref={ref}
			frameRef={frameRef}
			controlRef={controlRef}
			readOnly={readOnly}
			invalid={invalid}
			style={style}
			summary={summary}
			chips={display === 'chips' ? displayEntries : null}
			isEmpty={(display === 'chips' ? displayEntries.length : count) === 0}
			isOpen={tree.isOpen}
			query={tree.query}
			onQueryChange={tree.type}
			onListKey={tree.handleKey}
			onRemove={toggle}
			onClear={clear}
			onShow={tree.show}
			onHide={tree.close}
			onBlur={(event) => {
				tree.handleBlur(event.currentTarget, tree.close);
				onBlur?.(event);
			}}
		>
			{tree.isOpen && (
				<ListPopup
					anchor={frameRef}
					list={tree.list}
					selected={noneSelected}
					multiple
					tree
					empty={tree.empty}
					aria-label={rest['aria-label']}
					aria-labelledby={labelledBy}
					renderEntry={(entry) => (
						<TreeOption
							entry={entry}
							multiple
							renderItem={renderItem}
							onToggle={tree.toggleKey}
							onNeedChildren={tree.needChildren}
						/>
					)}
					onSelect={toggle}
					onLeave={tree.close}
					onCancel={tree.close}
				/>
			)}
		</TagField>
	);
}
