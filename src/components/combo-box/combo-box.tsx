import { type ComponentPropsWithRef, type CSSProperties, useEffect, useRef, useState } from 'react';

import { InputBase, ListArrow, ListPopup } from '#internal';
import { useFieldControl } from '#internal/field-context';
import { type ListEntry, type ListId, simplifyText } from '#internal/list';
import type { IdOf, ItemSource } from '#internal/use-items';
import { useMergedRef } from '#internal/use-merged-ref';
import { useSearchList } from '#internal/use-search-list';
import { useSelectedItem } from '#internal/use-selected-item';

type NativeProps = Omit<
	ComponentPropsWithRef<'input'>,
	'value' | 'defaultValue' | 'type' | 'role' | 'name' | 'children' | 'list' | 'min' | 'max' | 'step' | `form${string}`
>;

/** `className` и `style` уходят на рамку поля, остальное на `<input>`. */
export type ComboBoxProps<T, Id extends ListId = IdOf<T>> = NativeProps & ItemSource<T, Id> & {
	/** Ключ выбранного пункта, `null` значит «ничего». */
	value?: NoInfer<Id> | null | undefined;
	defaultValue?: NoInfer<Id> | null | undefined;
	/** Вместе с ключом приходит сам пункт. Стёртый текст даёт `null`. */
	onValueChange?: ((value: NoInfer<Id> | null, item: T | null) => void) | undefined;
	/** Выбранный пункт, если среди `items` его может не быть. */
	selectedItem?: T | null | undefined;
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
	/** Единственный загруженный пункт выбирается сам. С `onSearchChange` не работает. */
	autoSelectSingle?: boolean | undefined;
	invalid?: boolean | undefined;
	style?: CSSProperties | undefined;
};

/** Выбор одного пункта, в поле можно печатать для поиска. */
export function ComboBox<T, Id extends ListId = IdOf<T>>({
	items,
	getId,
	getText,
	groupBy,
	isItemDisabled,
	renderItem,
	renderGroup,
	loading = false,
	value: ownValue,
	defaultValue = null,
	onValueChange,
	selectedItem,
	onOpenChange,
	onSearchChange,
	minSearchLength = 3,
	autoSelectSingle = false,
	disabled = false,
	readOnly = false,
	placeholder,
	style,
	onClick,
	onKeyDown,
	onBlur,
	ref,
	...rest
}: ComboBoxProps<T, Id>) {
	const frameRef = useRef<HTMLSpanElement>(null);
	const controlRef = useRef<HTMLInputElement>(null);
	const mergedRef = useMergedRef(controlRef, ref);
	const { labelledBy } = useFieldControl(rest);

	/** Набрали и ушли раньше, чем загрузился список: текст стоит в поле и ждёт его. */
	const [waiting, setWaiting] = useState<{ text: string; value: ListId | null } | null>(null);

	const { value, text, loadingText, entries, selected, select } = useSelectedItem<T>({
		items,
		getId,
		getText,
		groupBy,
		isItemDisabled,
		loading,
		value: ownValue,
		defaultValue,
		selectedItem,
		onSelect: (id, item) => {
			setWaiting(null);
			onValueChange?.(id as Id | null, item);
		}
	});

	const {
		query,
		list,
		empty,
		isOpen,
		show,
		close,
		handleBlur,
		type,
		handleKey,
		comboboxProps
	} = useSearchList({
		controlRef,
		entries,
		loading,
		readOnly,
		onOpenChange,
		onSearchChange,
		minSearchLength,
		value,
		getStart: () => value,
		onChoose: (entry) => {
			choose(entry);
		}
	});
	const single = entries.length === 1 && autoSelectSingle && onSearchChange === undefined && !loading && !disabled && !readOnly
		? entries[0]
		: undefined;
	const singleId = single?.disabled ? undefined : single?.id;
	/** Единственный пункт, который уже выбирали: сам он второй раз не выберется. */
	const autoSelectedRef = useRef<ListId>(undefined);

	/** Выбрал человек. Стёртое тоже его выбор. */
	const take = (entry: ListEntry<T> | null) => {
		autoSelectedRef.current = singleId;
		select(entry);
	};

	const choose = (entry: ListEntry<T>) => {
		close();
		take(entry);
	};

	/** Пункт, название которого набрали целиком. */
	const findTyped = (typed: string, from: readonly ListEntry<T>[]) => {
		const name = simplifyText(typed);

		return name && name !== simplifyText(text ?? '')
			? from.find((entry) => !entry.disabled && simplifyText(entry.text) === name)
			: undefined;
	};

	/** Список пришёл, и в нём есть то, что набрали до загрузки. */
	const awaited = waiting && !loading ? findTyped(waiting.text, entries) : undefined;

	// в списке такого нет или страница поставила другое значение: оно важнее набранного
	if (waiting && (waiting.value !== value || !loading && !awaited)) {
		setWaiting(null);
	}

	/** Ушли с поля: берёт то, до чего дошли стрелками, или то, что набрали целиком. */
	const leave = () => {
		const entry = list.isMoved ? list.active : findTyped(query ?? '', list.entries);

		if (!close()) {
			return;
		}

		if (entry) {
			take(entry);
		}
		else if (loading && onSearchChange === undefined && query?.trim()) {
			setWaiting({ text: query, value });
		}
	};

	useEffect(() => {
		if (awaited) {
			autoSelectedRef.current = singleId;
			select(awaited);
		}
	});

	useEffect(() => {
		if (autoSelectedRef.current === singleId) {
			return;
		}

		// подождёт, пока список закроют, а форму вокруг откроют для правки
		if (single && value === null && (isOpen || controlRef.current?.matches(':disabled'))) {
			return;
		}

		autoSelectedRef.current = singleId;

		if (single && singleId !== undefined && value === null) {
			select(single);
		}
	});

	return (
		<InputBase
			autoComplete='off'
			spellCheck={false}
			{...rest}
			ref={mergedRef}
			type='text'
			{...comboboxProps}
			disabled={disabled}
			readOnly={readOnly}
			frameRef={frameRef}
			frameStyle={style}
			placeholder={loadingText ?? placeholder}
			text={query ?? waiting?.text ?? text ?? ''}
			onTextChange={(next) => {
				setWaiting(null);

				// пустое поле это уже выбор: ничего
				if (next === '') {
					take(null);
				}

				type(next);
			}}
			onClick={(event) => {
				show();
				onClick?.(event);
			}}
			onKeyDown={(event) => {
				handleKey(event);
				onKeyDown?.(event);
			}}
			onBlur={(event) => {
				handleBlur(event.currentTarget, leave);
				onBlur?.(event);
			}}
			after={(
				<>
					<ListArrow
						isOpen={isOpen}
						disabled={disabled || readOnly}
						listId={list.domId}
						onClick={() => {
							controlRef.current?.focus({ preventScroll: true });
							(isOpen ? close : show)();
						}}
					/>
					{isOpen && (
						<ListPopup
							anchor={frameRef}
							list={list}
							selected={selected}
							empty={empty}
							aria-label={rest['aria-label']}
							aria-labelledby={labelledBy}
							renderItem={renderItem}
							renderGroup={renderGroup}
							onSelect={choose}
							onLeave={leave}
							onCancel={close}
						/>
					)}
				</>
			)}
		/>
	);
}
