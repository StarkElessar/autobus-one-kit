import {
	type ComponentPropsWithRef,
	type CSSProperties,
	type KeyboardEvent,
	type ReactNode,
	useLayoutEffect,
	useMemo,
	useRef
} from 'react';

import { InputBase, ListPopup } from '#internal';
import { useFieldControl } from '#internal/field-context';
import { findEntries, type ListEntry, type ListId } from '#internal/list';
import { useTextValue } from '#internal/use-controllable-value';
import { useDropDown } from '#internal/use-drop-down';
import { useList } from '#internal/use-list';
import { useMergedRef } from '#internal/use-merged-ref';
import { useServerSearch } from '#internal/use-server-search';

const noEntries: never[] = [];
const noneSelected: ReadonlySet<ListId> = new Set();

/** Ключей у подсказок нет, а одинаковые тексты бывают. Порядковый номер не годится: отметка перешла бы на другой текст. */
const toEntries = <T, >(items: readonly T[], getText: ((item: T) => string) | undefined): ListEntry<T>[] => {
	const counts = new Map<string, number>();

	return items.map((item) => {
		const text = getText ? getText(item) : typeof item === 'string' ? item : (item as { text: string }).text;
		const count = counts.get(text) ?? 0;

		counts.set(text, count + 1);

		return { id: `${String(count)}:${text}`, text, item };
	});
};

type NativeProps = Omit<
	ComponentPropsWithRef<'input'>,
	'value' | 'defaultValue' | 'type' | 'role' | 'children' | 'list' | 'min' | 'max' | 'step'
>;

type TextGetter<T> = {
	/** Текст подсказки: он встанет в поле. */
	getText?: ((item: T) => string) | undefined;
} & ([T] extends [string | { text: string }] ? unknown : { getText: (item: T) => string });

/** `className` и `style` уходят на рамку поля, остальное на `<input>`. */
export type AutoCompleteProps<T> = NativeProps & TextGetter<T> & {
	/** Подсказки: строки или объекты `{ text }`. Для других понадобится `getText`. */
	items: readonly T[];
	/** `null` показывается как пустое поле. */
	value?: string | null | undefined;
	defaultValue?: string | null | undefined;
	/** Срабатывает на каждое изменение текста. Пустое поле отдаёт `''`. */
	onValueChange?: ((value: string) => void) | undefined;
	/** Выбрали подсказку. Её текст перед этим пришёл в `onValueChange`. */
	onItemSelect?: ((item: T) => void) | undefined;
	/** Свой вид подсказки в списке. */
	renderItem?: ((item: T) => ReactNode) | undefined;
	/** Подсказки загружаются: прежних не видно. */
	loading?: boolean | undefined;
	/**
	 * Ищет страница: она загружает подсказки по этому тексту. Пустая строка: поиск сброшен.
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

/** Свободный текст с подсказками. Где нужен пункт из списка, а не текст, есть `ComboBox`. */
export function AutoComplete<T>({
	items,
	getText,
	renderItem,
	loading = false,
	value,
	defaultValue,
	onValueChange,
	onItemSelect,
	onSearchChange,
	minSearchLength = 3,
	readOnly = false,
	style,
	onKeyDown,
	onBlur,
	ref,
	...rest
}: AutoCompleteProps<T>) {
	const frameRef = useRef<HTMLSpanElement>(null);
	const controlRef = useRef<HTMLInputElement>(null);
	const mergedRef = useMergedRef(controlRef, ref);
	const { labelledBy } = useFieldControl(rest);
	const [text, setText] = useTextValue({ value, defaultValue, onValueChange });

	const isOnServer = onSearchChange !== undefined;
	const { isPending, search, reset: resetSearch } = useServerSearch({ onSearchChange, minSearchLength });
	const isTooShort = isOnServer && text.trim().length < minSearchLength;
	const entries = useMemo(() => toEntries(items, getText), [items, getText]);
	const found = useMemo(() => isOnServer ? entries : findEntries(entries, text), [isOnServer, entries, text]);
	const list = useList({ entries: loading || isPending || isTooShort ? noEntries : found });

	const { isOpen, open, close, handleBlur } = useDropDown({
		controlRef,
		readOnly,
		onOpenChange: (next) => {
			if (!next) {
				resetSearch();
			}
		}
	});
	const isShown = isOpen && list.entries.length > 0;

	/** Текст меняет само поле: набором или подсказкой. */
	const isOwnChangeRef = useRef(false);
	const shownTextRef = useRef(text);

	useLayoutEffect(() => {
		// страница поставила другой текст: подсказки к прежнему уже не нужны
		if (shownTextRef.current !== text && !isOwnChangeRef.current) {
			close();
		}

		shownTextRef.current = text;
		isOwnChangeRef.current = false;
	});

	const change = (next: string) => {
		isOwnChangeRef.current = true;
		setText(next);
	};

	const show = () => {
		if (open()) {
			search(text);
			list.reset(null);
		}
	};

	const choose = ({ text: next, item }: ListEntry<T>) => {
		close();
		change(next);

		if (item !== null) {
			onItemSelect?.(item);
		}
	};

	/** Ушли с поля: подставляет только то, до чего дошли стрелками. */
	const leave = () => {
		const entry = list.isMoved ? list.active : null;

		if (close() && entry) {
			choose(entry);
		}
	};

	const handleKey = (event: KeyboardEvent) => {
		const { key, altKey, ctrlKey, metaKey, shiftKey, nativeEvent } = event;
		const isVertical = key === 'ArrowDown' || key === 'ArrowUp';

		// в IME этими клавишами выбирают и заканчивают слово
		if (readOnly || nativeEvent.isComposing || ctrlKey || metaKey || shiftKey) {
			return;
		}

		if (isVertical && altKey) {
			event.preventDefault();
			(key === 'ArrowDown' ? show : close)();
		}
		else if (isVertical && !isOpen) {
			event.preventDefault();
			show();
		}
		else if (key === 'Enter') {
			if (isShown && list.active) {
				// поле стоит внутри формы страницы
				event.preventDefault();
				choose(list.active);
			}
			else {
				close();
			}
		}
		else if (isShown) {
			list.handleKey(event);
		}
	};

	return (
		<InputBase
			autoComplete='off'
			{...rest}
			ref={mergedRef}
			type='text'
			role='combobox'
			aria-autocomplete='list'
			aria-haspopup='listbox'
			aria-expanded={isShown}
			aria-controls={isShown ? list.domId : undefined}
			aria-activedescendant={isShown ? list.activeDomId : undefined}
			readOnly={readOnly}
			frameRef={frameRef}
			frameStyle={style}
			text={text}
			onTextChange={(next) => {
				change(next);

				if (next.trim() === '') {
					close();
				}
				else {
					open();
					search(next);
					list.reset(null);
				}
			}}
			onKeyDown={(event) => {
				handleKey(event);
				onKeyDown?.(event);
			}}
			onBlur={(event) => {
				handleBlur(event.currentTarget, leave);
				onBlur?.(event);
			}}
			after={isShown && (
				<ListPopup
					anchor={frameRef}
					list={list}
					selected={noneSelected}
					empty={null}
					aria-label={rest['aria-label']}
					aria-labelledby={labelledBy}
					renderItem={renderItem}
					renderGroup={undefined}
					onSelect={choose}
					onLeave={leave}
					onCancel={close}
				/>
			)}
		/>
	);
}
