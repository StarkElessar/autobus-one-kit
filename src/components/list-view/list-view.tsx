import styles from './list-view.module.scss';

import cn from 'classnames';
import type { ComponentPropsWithRef, ReactNode } from 'react';

import { useHeldFocus } from '#internal';
import { isControlTarget } from '#internal/is-control-target';
import { useTranslate } from '#internal/kit-context';

import { getNavigationIndex } from './item-interaction';
import { useListSelection } from './use-list-selection';

export type ListViewKey = string | number;

export interface ListViewItemState {
	selected: boolean;
}

type NativeProps = Omit<ComponentPropsWithRef<'div'>, 'children' | 'onChange' | 'dangerouslySetInnerHTML'>;

export interface ListViewProps<T> extends NativeProps {
	/** Записи страницы в нужном порядке. */
	items: readonly T[];
	/** Ключ записи. Он же становится ключом React, поэтому запись не создаётся заново при обновлении (LV-1). */
	getKey: (item: T) => ListViewKey;
	/** Разметка записи на усмотрение страницы. */
	renderItem: (item: T, state: ListViewItemState) => ReactNode;
	/** Слой со спиннером поверх записей, как у грида (LV-3). */
	loading?: boolean | undefined;
	/** Вместо записей, когда их нет. По умолчанию встроенный текст (LV-2). */
	emptyText?: ReactNode | undefined;
	/** Под записями, не прокручивается (LV-4, LV-5). */
	footer?: ReactNode | undefined;
	/** Класс области записей: страница задаёт раскладку, например плитки. */
	contentClassName?: string | undefined;
	/** Можно выбрать одну запись (LV-6, LV-7). */
	selectable?: boolean | undefined;
	/** Управляемый выбор. `undefined`: выбор хранит сам список. */
	selectedKey?: ListViewKey | null | undefined;
	/** Начальный выбор, если им управляет сам список. */
	defaultSelectedKey?: ListViewKey | null | undefined;
	/** Выбор изменился или пропал из записей (LV-8). */
	onSelectedKeyChange?: ((key: ListViewKey | null, item: T | null) => void) | undefined;
	/** Записи нельзя выбрать ни мышью, ни клавишами (LV-9). */
	disabled?: boolean | undefined;
}

/** Список записей: разметку каждой задаёт страница. */
export function ListView<T>({
	items,
	getKey,
	renderItem,
	loading = false,
	emptyText,
	footer,
	contentClassName,
	selectable = false,
	selectedKey: givenSelectedKey,
	defaultSelectedKey,
	onSelectedKeyChange,
	disabled = false,
	className,
	style,
	'aria-label': ariaLabel,
	'aria-labelledby': ariaLabelledBy,
	...rest
}: ListViewProps<T>) {
	const translate = useTranslate();
	const contentRef = useHeldFocus<HTMLDivElement>(loading);
	const { selectedIndex, select } = useListSelection({
		items,
		getKey,
		selectable,
		disabled,
		loading,
		selectedKey: givenSelectedKey,
		defaultSelectedKey,
		onSelectedKeyChange
	});
	const isEmpty = items.length === 0;
	const tabbableIndex = selectedIndex >= 0 ? selectedIndex : 0;

	return (
		<div
			{...rest}
			className={cn(styles.root, className)}
			style={style}
			data-loading={loading || undefined}
			data-disabled={disabled || undefined}
			aria-busy={loading || undefined}
		>
			<div className={styles.body}>
				<div
					ref={contentRef}
					data-list-view-content
					className={cn(styles.content, contentClassName)}
					role={selectable ? 'listbox' : 'list'}
					aria-label={ariaLabel}
					aria-labelledby={ariaLabelledBy}
					aria-disabled={disabled || undefined}
					inert={loading}
				>
					{!loading && isEmpty && (
						<div data-list-view-empty className={styles.empty}>
							{emptyText ?? translate('noRecords')}
						</div>
					)}
					{items.map((item, index) => {
						const key = getKey(item);
						const isSelected = selectable && index === selectedIndex;
						const isTabbable = selectable && !disabled && index === tabbableIndex;

						return (
							<div
								key={String(key)}
								data-list-view-item
								data-key={String(key)}
								data-selected={isSelected || undefined}
								role={selectable ? 'option' : 'listitem'}
								aria-selected={selectable ? isSelected : undefined}
								aria-disabled={disabled || undefined}
								tabIndex={selectable ? isTabbable ? 0 : -1 : undefined}
								className={styles.item}
								onClick={selectable
									? (event) => {
										if (
											disabled
											|| loading
											|| event.defaultPrevented
											|| event.currentTarget.closest('fieldset:disabled') !== null
											|| isControlTarget(event.target, event.currentTarget)
										) {
											return;
										}

										select(key, item);
									}
									: undefined}
								onKeyDown={selectable
									? (event) => {
										if (
											disabled
											|| loading
											|| event.defaultPrevented
											|| event.currentTarget.closest('fieldset:disabled') !== null
											|| isControlTarget(event.target, event.currentTarget)
										) {
											return;
										}

										if (event.key === ' ' || event.key === 'Enter') {
											event.preventDefault();
											select(key, item);

											return;
										}

										const nextIndex = getNavigationIndex(event.key, index, items.length);
										const nextItem = nextIndex === null ? undefined : items[nextIndex];

										if (nextIndex === null || nextItem === undefined) {
											return;
										}

										event.preventDefault();

										const records = event.currentTarget.parentElement
											?.querySelectorAll<HTMLElement>(':scope > [data-list-view-item]');
										const nextRecord = records?.[nextIndex];

										// фокус сам прокручивает запись в видимую область
										nextRecord?.focus();
										select(getKey(nextItem), nextItem);
									}
									: undefined}
							>
								{renderItem(item, { selected: isSelected })}
							</div>
						);
					})}
				</div>
				{loading && (
					<div className={styles.veil}>
						<span role='status' aria-label={translate('loading')} className={styles.loader}/>
					</div>
				)}
			</div>
			{footer}
		</div>
	);
}
