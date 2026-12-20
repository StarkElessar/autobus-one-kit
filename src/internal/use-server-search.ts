import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/** Пауза после последней буквы, мс. */
const searchDelay = 200;

interface ServerSearchOptions {
	/** Ищет страница. Пустая строка: поиск сброшен. */
	onSearchChange: ((query: string) => void) | undefined;
	minSearchLength: number;
}

/** Поиск, который ведёт страница: когда ей отдать текст и когда прежний ответ уже не годится. */
export function useServerSearch({ onSearchChange, minSearchLength }: ServerSearchOptions) {
	/** Текст сменился, а страница о нём ещё не знает. */
	const [isPending, setIsPending] = useState(false);
	const timerRef = useRef(0);
	const sentRef = useRef('');
	const onSearchChangeRef = useRef(onSearchChange);

	const send = (query: string) => {
		setIsPending(false);

		if (sentRef.current !== query) {
			sentRef.current = query;
			onSearchChangeRef.current?.(query);
		}
	};

	useLayoutEffect(() => {
		onSearchChangeRef.current = onSearchChange;
	});

	useEffect(
		() => () => {
			window.clearTimeout(timerRef.current);
		},
		[]
	);

	return {
		isPending,
		/** Человек набрал текст. */
		search: (text: string) => {
			const query = text.trim();

			window.clearTimeout(timerRef.current);

			if (query.length < minSearchLength) {
				send('');
			}
			else if (onSearchChange) {
				setIsPending(query !== sentRef.current);
				timerRef.current = window.setTimeout(
					() => {
						send(query);
					},
					searchDelay
				);
			}
		},
		/** Набранное больше не нужно. */
		reset: () => {
			window.clearTimeout(timerRef.current);
			send('');
		}
	};
}
