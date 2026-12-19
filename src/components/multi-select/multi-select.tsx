import styles from './multi-select.module.scss';
import frameStyles from '#internal/field-frame.module.scss';

import cn from 'classnames';
import { type ComponentPropsWithRef, type CSSProperties, useMemo, useRef } from 'react';

import { Icon } from '#components/icon';
import { chevronDownIcon, xCircleIcon } from '#icons';
import { ListPopup } from '#internal';
import { useFieldControl } from '#internal/field-context';
import { useTranslate } from '#internal/kit-context';
import type { ListEntry, ListId } from '#internal/list';
import { useControllableValue } from '#internal/use-controllable-value';
import { type IdOf, type ItemSource, useItems } from '#internal/use-items';
import { useMergedRef } from '#internal/use-merged-ref';
import { useSearchList } from '#internal/use-search-list';

const none: never[] = [];

const isAllId = (id: ListId) => String(id) === '-1';

type NativeProps = Omit<
	ComponentPropsWithRef<'input'>,
	'value' | 'defaultValue' | 'type' | 'role' | 'name' | 'children' | 'list' | 'min' | 'max' | 'step' | 'size' | `form${string}`
>;

/** `className` и `style` уходят на рамку поля, остальное на `<input>`. */
export type MultiSelectProps<T, Id extends ListId = IdOf<T>> = NativeProps & ItemSource<T, Id> & {
	/** Ключи выбранных пунктов. Когда выбрано «Все», это `[-1]`, для строковых ключей `['-1']`. */
	value?: readonly NoInfer<Id>[] | undefined;
	defaultValue?: readonly NoInfer<Id>[] | undefined;
	/** Вместе с ключами приходят сами пункты, для «Все» это все `items`. */
	onValueChange?: ((value: NoInfer<Id>[], items: T[]) => void) | undefined;
	/** Выбранные пункты, если среди `items` их может не быть. */
	selectedItems?: readonly T[] | undefined;
	/** Пункт «Все» наверху списка. С `onSearchChange` не работает: всех пунктов там не знает никто. */
	withAll?: boolean | undefined;
	/**
	 * `line`: названия через запятую, а когда их много, «12 из 40». `chips`: плашка на каждый пункт, поле растёт вниз.
	 * @default 'line'
	 */
	display?: 'line' | 'chips' | undefined;
	/**
	 * Сколько названий помещается в одной строке. Выбрали больше: видно «4 из 40».
	 * @default 3
	 */
	maxVisible?: number | undefined;
	onOpenChange?: ((open: boolean) => void) | undefined;
	/**
	 * Ищет страница: она загружает пункты по этому тексту и на это время ставит `loading`. Пустая строка: поиск сброшен.
	 * Без этого пропа поиск идёт по `items`.
	 */
	onSearchChange?: ((query: string) => void) | undefined;
	/**
	 * Со скольких букв начинается поиск на сервере.
	 * @default 3
	 */
	minSearchLength?: number | undefined;
	invalid?: boolean | undefined;
	style?: CSSProperties | undefined;
};

/** Выбор нескольких пунктов, в поле можно печатать для поиска. */
export function MultiSelect<T, Id extends ListId = IdOf<T>>({
	items,
	getId,
	getText,
	groupBy,
	isItemDisabled,
	renderItem,
	renderGroup,
	loading = false,
	value: ownValue,
	defaultValue = none,
	onValueChange,
	selectedItems,
	withAll = false,
	display = 'line',
	maxVisible = 3,
	onOpenChange,
	onSearchChange,
	minSearchLength = 3,
	invalid: ownInvalid,
	readOnly = false,
	placeholder,
	className,
	style,
	onClick,
	onKeyDown,
	onBlur,
	ref,
	...rest
}: MultiSelectProps<T, Id>) {
	const translate = useTranslate();
	const frameRef = useRef<HTMLSpanElement>(null);
	const controlRef = useRef<HTMLInputElement>(null);
	const mergedRef = useMergedRef(controlRef, ref);
	const { invalid, labelledBy } = useFieldControl({ ...rest, invalid: ownInvalid });
	const isOnServer = onSearchChange !== undefined;
	const hasAll = withAll && !isOnServer;

	const [value, setValue] = useControllableValue<readonly ListId[]>({
		value: ownValue,
		defaultValue,
		onValueChange: (next) => {
			onValueChange?.(
				[...next] as Id[],
				hasAll && next.some(isAllId) ? [...items] : next.flatMap((id) => find(id)?.item ?? [])
			);
		}
	});
	const { entries, find, remember } = useItems<T>({ items, getId, getText, groupBy, isItemDisabled }, value, selectedItems);

	const ownIds = useMemo(() => new Set(value), [value]);
	/** Отмечены все пункты, которые есть. */
	const isFull = entries.length > 0 && entries.every(({ id }) => ownIds.has(id));
	const hasAllId = hasAll && value.some(isAllId);
	const isAll = hasAllId || hasAll && isFull;
	const allId = typeof entries[0]?.id === 'string' ? '-1' : -1;
	const allText = translate('all');
	const allEntry = useMemo<ListEntry<T>>(() => ({ id: allId, text: allText, item: null }), [allId, allText]);
	const selected = useMemo(
		() => isAll ? new Set([allId, ...entries.map(({ id }) => id)]) : ownIds,
		[isAll, allId, entries, ownIds]
	);

	/** Снимает всё, кроме недоступных. По «Все» не видно, кого из них выбирали, тогда уходят и они. */
	const clear = () => {
		const kept = value.filter((id) => find(id)?.disabled);

		if (kept.length < value.length) {
			setValue(kept);
		}
	};

	const toggle = (entry: ListEntry<T>) => {
		if (entry.id === allId && entry.item === null) {
			if (isAll) {
				clear();
			}
			else {
				setValue([allId]);
			}

			return;
		}

		const ids = entries.map(({ id }) => id);
		// ключи, которых нет в items, остаются выбранными и рядом с «Все»
		const current = hasAllId ? [...ids, ...value.filter((id) => !isAllId(id) && !ids.includes(id))] : value;

		if (selected.has(entry.id)) {
			setValue(current.filter((id) => id !== entry.id));

			return;
		}

		const next = new Set([...current, entry.id]);

		remember(entry);
		setValue(hasAll && entries.every(({ id }) => next.has(id)) ? [allId] : [...next]);
	};

	const { query, list, empty, isOpen, show, close, handleBlur, type, handleKey, comboboxProps } = useSearchList({
		controlRef,
		entries,
		first: hasAll ? allEntry : null,
		loading,
		readOnly,
		onOpenChange,
		onSearchChange,
		minSearchLength,
		getStart: () => isAll ? allId : entries.find(({ id }) => ownIds.has(id))?.id ?? value[0] ?? null,
		onChoose: toggle
	});

	const hasChips = display === 'chips';
	const getName = (id: ListId) => find(id)?.text ?? String(id);
	const chips = isAll ? [allEntry] : value.map((id) => find(id) ?? { id, text: String(id), item: null });

	const getSummary = () => {
		if (isAll || isFull && !isOnServer && value.length > maxVisible) {
			return allEntry.text;
		}

		if (hasChips || value.length <= maxVisible) {
			return value.map(getName).join(', ');
		}

		// всех пунктов не знает никто: их ищет сервер или они ещё не загружены
		if (isOnServer || entries.length === 0) {
			return translate('selectedCount', { count: value.length });
		}

		const ids = new Set(entries.map(({ id }) => id));

		return translate('selectedOfTotal', {
			selected: value.length,
			total: entries.length + value.filter((id) => !ids.has(id)).length
		});
	};

	const summary = getSummary();
	const isEmpty = value.length === 0;

	return (
		<span
			ref={frameRef}
			className={cn(frameStyles.frame, styles.root, className)}
			style={style}
			data-invalid={invalid || undefined}
			data-grow={hasChips || undefined}
			data-filled={!isEmpty || undefined}
			data-searching={Boolean(query) || undefined}
			onMouseDown={(event) => {
				// плашки и место между ними фокус у поля не забирают
				// а в поле только для чтения выбранное можно выделить и скопировать
				if (event.target !== controlRef.current && !readOnly) {
					event.preventDefault();
				}
			}}
			onClick={({ target }) => {
				// фокус снял бы выделение
				if (readOnly) {
					return;
				}

				controlRef.current?.focus({ preventScroll: true });

				// плашка убрана, список при этом не открывается
				if ((target as Element).closest('button')) {
					return;
				}

				(isOpen && (target as Element).closest('[data-summary]') ? close : show)();
			}}
		>
			{!isEmpty && !hasChips && (
				<span className={styles.tag} data-summary>
					<span className={styles.text}>{summary}</span>
					<Icon icon={chevronDownIcon}/>
				</span>
			)}
			{hasChips && chips.map((entry) => (
				<span key={entry.id} className={styles.tag}>
					{!entry.disabled && (
						<button
							type='button'
							tabIndex={-1}
							data-affix
							disabled={rest.disabled === true || readOnly}
							aria-label={translate('remove', { name: entry.text })}
							className={styles.remove}
							onClick={() => {
								toggle(entry);
							}}
						>
							<Icon icon={xCircleIcon}/>
						</button>
					)}
					<span className={styles.text}>{entry.text}</span>
				</span>
			))}
			<input
				autoComplete='off'
				spellCheck={false}
				aria-description={summary || undefined}
				{...rest}
				{...comboboxProps}
				ref={mergedRef}
				type='text'
				readOnly={readOnly}
				aria-labelledby={labelledBy}
				className={frameStyles.control}
				placeholder={isEmpty ? placeholder ?? translate('noSelected') : undefined}
				value={query ?? ''}
				onChange={(event) => {
					type(event.currentTarget.value);
				}}
				onClick={onClick}
				onKeyDown={(event) => {
					// зажатая клавиша стирает набранное, а на выбранном останавливается
					if (event.key === 'Backspace' && !query && !event.repeat && !readOnly) {
						clear();
					}

					handleKey(event);
					onKeyDown?.(event);
				}}
				onBlur={(event) => {
					handleBlur(event.currentTarget, close);
					onBlur?.(event);
				}}
			/>
			{isOpen && (
				<ListPopup
					anchor={frameRef}
					list={list}
					selected={selected}
					multiple
					empty={empty}
					aria-label={rest['aria-label']}
					aria-labelledby={labelledBy}
					renderItem={renderItem}
					renderGroup={renderGroup}
					onSelect={toggle}
					onLeave={close}
					onCancel={close}
				/>
			)}
		</span>
	);
}
