import { type KeyboardEvent, type RefObject, useEffect, useMemo, useRef, useState } from 'react';

import { useTranslate } from './kit-context';
import { findEntries as findEntriesByText, type ListEntry, type ListId } from './list';
import { useDropDown } from './use-drop-down';
import { type List, useList } from './use-list';
import { useServerSearch } from './use-server-search';

const noEntries: never[] = [];

interface SearchListOptions<T> {
	controlRef: RefObject<HTMLInputElement | null>;
	entries: ListEntry<T>[];
	/** Стоит перед всеми, пока ничего не ищут. Объект держать стабильным. */
	first?: ListEntry<T> | null | undefined;
	loading: boolean;
	readOnly: boolean;
	onOpenChange: ((open: boolean) => void) | undefined;
	onSearchChange: ((query: string) => void) | undefined;
	minSearchLength: number;
	/** Где выбирают один пункт: его ключ. Страница его сменила, и набранное уже не нужно. */
	value?: ListId | null | undefined;
	/** На каком пункте открыть список. */
	getStart: () => ListId | null;
	/** Enter на отмеченном пункте. */
	onChoose: (entry: ListEntry<T>) => void;
	/** Свои строки поиска вместо поиска по названию. */
	findEntries?: ((query: string) => ListEntry<T>[]) | undefined;
	/** Кого отметить первым при поиске. */
	isStart?: ((entry: ListEntry<T>) => boolean) | undefined;
	/** Клавиша дерева до общих клавиш списка. `true`: клавиша уже обработана. */
	onTreeKey?: ((event: KeyboardEvent, list: List<T>, query: string | null) => boolean) | undefined;
	/** Что говорит `aria-haspopup`. */
	popupRole?: 'listbox' | 'tree' | undefined;
}

/** Поле, в котором печатают, и список под ним: поиск, отметка и клавиши. Что делать с выбранным, решает само поле. */
export function useSearchList<T>({
	controlRef,
	entries,
	first,
	loading,
	readOnly,
	onOpenChange,
	onSearchChange,
	minSearchLength,
	value,
	getStart,
	onChoose,
	findEntries,
	isStart,
	onTreeKey,
	popupRole = 'listbox'
}: SearchListOptions<T>) {
	const translate = useTranslate();
	/** Набранное. Живёт, только пока список открыт. */
	const [query, setQuery] = useState<string | null>(null);
	const { isPending, search, reset: resetSearch } = useServerSearch({ onSearchChange, minSearchLength });

	const isOnServer = onSearchChange !== undefined;
	const isLoading = loading || isPending;
	const isSearching = Boolean(query?.trim());
	// мышь перерисовывает поле на каждом пункте, а пунктов бывают тысячи
	const shown = useMemo(
		() => {
			const found = isOnServer || query === null
				? entries
				: findEntries ? findEntries(query) : findEntriesByText(entries, query);

			return first && !isSearching && entries.length > 0 ? [first, ...found] : found;
		},
		[entries, findEntries, first, isOnServer, isSearching, query]
	);
	const list = useList({ entries: isLoading ? noEntries : shown, startFromFirst: isSearching, isStart });
	const isTooShort = isOnServer && (query ?? '').trim().length < minSearchLength;

	const { isOpen, open, close, handleBlur } = useDropDown({
		controlRef,
		readOnly,
		onOpenChange: (next) => {
			if (!next) {
				setQuery(null);
				resetSearch();
			}

			onOpenChange?.(next);
		}
	});

	const [knownValue, setKnownValue] = useState(value);
	const searchedValueRef = useRef(value);

	if (value !== knownValue) {
		setKnownValue(value);
		setQuery(null);
		list.reset(value ?? null);
	}

	const show = () => {
		if (open()) {
			list.reset(getStart());
		}
	};

	useEffect(() => {
		if (searchedValueRef.current !== value) {
			searchedValueRef.current = value;
			resetSearch();
		}
	});

	return {
		query,
		isSearching,
		list,
		/** Текст вместо пунктов. */
		empty: isLoading
			? translate('loading')
			: isTooShort ? translate('typeToSearch', { count: minSearchLength }) : translate('noData'),
		isOpen,
		show,
		close,
		handleBlur,
		type: (next: string) => {
			open();
			setQuery(next);
			search(next);
			list.reset(null);
		},
		handleKey: (event: KeyboardEvent) => {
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
			else if (isOpen && key === 'Enter') {
				// поле стоит внутри формы страницы
				event.preventDefault();

				if (list.active) {
					onChoose(list.active);
				}
				else if (!isSearching) {
					close();
				}
			}
			else if (isOpen && !(onTreeKey?.(event, list, query) ?? false)) {
				list.handleKey(event);
			}
		},
		/** Свойства самого `<input>`. */
		comboboxProps: {
			'role': 'combobox',
			'aria-autocomplete': 'list',
			'aria-haspopup': popupRole,
			'aria-expanded': isOpen,
			'aria-controls': isOpen ? list.domId : undefined,
			'aria-activedescendant': isOpen ? list.activeDomId : undefined
		} as const
	};
}
