import { useRef } from 'react';

import { InputBase, ListArrow, ListPopup } from '#internal';
import { useFieldControl } from '#internal/field-context';
import { type ListEntry, simplifyText } from '#internal/list';
import { useMergedRef } from '#internal/use-merged-ref';
import { useSelectedItem } from '#internal/use-selected-item';

import type { SingleProps } from './drop-down-tree-types';
import { TreeOption } from './tree-option';
import { useTreeEntries } from './use-tree-entries';
import { useTreeNodes } from './use-tree-nodes';

/** Выбор одного узла дерева: поле как у `ComboBox` и список с деревом. */
export function SingleTree<T>({
	data,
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
	multiple: _multiple,
	value: ownValue,
	defaultValue = null,
	onValueChange,
	selectedItem,
	invalid,
	placeholder,
	style,
	disabled = false,
	readOnly = false,
	onClick,
	onKeyDown,
	onBlur,
	ref,
	...rest
}: SingleProps<T>) {
	const frameRef = useRef<HTMLSpanElement>(null);
	const controlRef = useRef<HTMLInputElement>(null);
	const mergedRef = useMergedRef(controlRef, ref);
	const { labelledBy } = useFieldControl({ ...rest, invalid });
	const nodes = useTreeNodes({ data, getKey, getChildren, hasChildren });
	const { allNodes } = nodes;
	const { value, text, loadingText, selected, select } = useSelectedItem<T>({
		items: allNodes,
		getId: getKey,
		getText,
		groupBy: undefined,
		isItemDisabled: undefined,
		loading,
		value: ownValue,
		defaultValue,
		selectedItem,
		onSelect: (id, item) => {
			onValueChange?.(id, item);
		}
	});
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
		multiple: false,
		expandedKeys,
		defaultExpandedKeys,
		onExpandedChange,
		onOpenChange,
		value,
		onChoose: (entry) => {
			choose(entry);
		}
	});
	const choose = (entry: ListEntry<T>) => {
		tree.close();
		select(entry);
	};

	/** Ушли с поля: берёт активный или набранное целиком название, если оно одно во всём дереве. При загрузке узлы прежние. */
	const leave = () => {
		const typed = simplifyText(tree.query ?? '');
		let entry: ListEntry<T> | null = null;

		if (tree.list.isMoved) {
			entry = tree.list.active;
		}
		else if (!loading && typed && typed !== simplifyText(text ?? '')) {
			const matches = tree.allNodes.filter((node) => simplifyText(getText(node)) === typed);

			if (matches.length === 1) {
				const node = matches[0] as T;

				entry = { id: getKey(node), text: getText(node), item: node };
			}
		}

		if (tree.close() && entry) {
			select(entry);
		}
	};

	return (
		<InputBase
			autoComplete='off'
			spellCheck={false}
			{...rest}
			ref={mergedRef}
			type='text'
			{...tree.comboboxProps}
			disabled={disabled}
			readOnly={readOnly}
			invalid={invalid}
			frameRef={frameRef}
			frameStyle={style}
			placeholder={loadingText ?? placeholder}
			text={tree.query ?? text ?? ''}
			onTextChange={(next) => {
				if (next === '') {
					select(null);
				}

				tree.type(next);
			}}
			onClick={(event) => {
				tree.show();
				onClick?.(event);
			}}
			onKeyDown={(event) => {
				tree.handleKey(event);
				onKeyDown?.(event);
			}}
			onBlur={(event) => {
				tree.handleBlur(event.currentTarget, leave);
				onBlur?.(event);
			}}
			after={(
				<>
					<ListArrow
						isOpen={tree.isOpen}
						disabled={disabled || readOnly}
						listId={tree.list.domId}
						onClick={() => {
							controlRef.current?.focus({ preventScroll: true });
							(tree.isOpen ? tree.close : tree.show)();
						}}
					/>
					{tree.isOpen && (
						<ListPopup
							anchor={frameRef}
							list={tree.list}
							selected={selected}
							tree
							empty={tree.empty}
							aria-label={rest['aria-label']}
							aria-labelledby={labelledBy}
							renderEntry={(entry) => (
								<TreeOption
									entry={entry}
									multiple={false}
									renderItem={renderItem}
									onToggle={tree.toggleKey}
									onNeedChildren={tree.needChildren}
								/>
							)}
							onSelect={choose}
							onLeave={leave}
							onCancel={tree.close}
						/>
					)}
				</>
			)}
		/>
	);
}
