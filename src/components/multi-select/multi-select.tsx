import { type ComponentPropsWithRef, type CSSProperties, useMemo, useRef } from 'react';

import { ListPopup, TagField } from '#internal';
import { useFieldControl } from '#internal/field-context';
import { useTranslate } from '#internal/kit-context';
import type { ListEntry, ListId } from '#internal/list';
import { useControllableValue } from '#internal/use-controllable-value';
import { type IdOf, type ItemSource, useItems } from '#internal/use-items';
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
	readOnly = false,
	onBlur,
	ref,
	...rest
}: MultiSelectProps<T, Id>) {
	const translate = useTranslate();
	const frameRef = useRef<HTMLSpanElement>(null);
	const controlRef = useRef<HTMLInputElement>(null);
	const { labelledBy } = useFieldControl(rest);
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
	const { entries, find, isNameLoading, remember } = useItems<T>(
		{ items, getId, getText, groupBy, isItemDisabled, loading },
		value,
		selectedItems
	);

	const ownIds = useMemo(() => new Set(value), [value]);
	const isLoading = isNameLoading(value);
	/** Отмечены все пункты, которые есть. Пока они загружаются, неизвестно, сколько их. */
	const isFull = !isLoading && entries.length > 0 && entries.every(({ id }) => ownIds.has(id));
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
	/** Что видно в поле. Пункта в списке не оказалось: в поле его нет, ключ человеку ничего не скажет. */
	const shown = isAll
		? [allEntry]
		: value.flatMap((id) => find(id) ?? (isLoading ? { id, text: translate('loading'), item: null } : []));

	const getSummary = () => {
		if (isAll || isFull && !isOnServer && shown.length > maxVisible) {
			return allEntry.text;
		}

		if (hasChips || shown.length <= maxVisible) {
			return isLoading ? translate('loading') : shown.map(({ text }) => text).join(', ');
		}

		// всех пунктов не знает никто: их ищет сервер или они ещё не загружены
		if (isOnServer || isLoading || entries.length === 0) {
			return translate('selectedCount', { count: shown.length });
		}

		const ids = new Set(entries.map(({ id }) => id));

		return translate('selectedOfTotal', {
			selected: shown.length,
			total: entries.length + shown.filter(({ id }) => !ids.has(id)).length
		});
	};

	const summary = getSummary();

	return (
		<TagField<T>
			{...rest}
			{...comboboxProps}
			ref={ref}
			frameRef={frameRef}
			controlRef={controlRef}
			readOnly={readOnly}
			summary={summary}
			chips={hasChips ? shown : null}
			isEmpty={shown.length === 0}
			isOpen={isOpen}
			query={query}
			onQueryChange={type}
			onListKey={handleKey}
			onRemove={toggle}
			onClear={clear}
			onShow={show}
			onHide={close}
			onBlur={(event) => {
				handleBlur(event.currentTarget, close);
				onBlur?.(event);
			}}
		>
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
		</TagField>
	);
}
