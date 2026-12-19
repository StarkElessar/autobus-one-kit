/** То, что открыто поверх страницы: панель, окно, сообщение. Порядок открытия и есть порядок сверху вниз. */
export interface Layer {
	/** Окно берёт Esc, только если в нём стоит фокус, остальные всегда. */
	takesEscape: () => boolean;
	onEscape: () => void;
	/** Есть у панелей: сверху открылось окно, пора закрыться. */
	onCovered?: (() => void) | undefined;
	/** Есть у модальных окон. */
	modal?: HTMLDialogElement | undefined;
}

let layers: readonly Layer[] = [];

const listeners = new Set<() => void>();

const setLayers = (next: readonly Layer[]) => {
	layers = next;

	for (const listener of listeners) {
		listener();
	}
};

const handleKeyDown = (event: KeyboardEvent) => {
	if (event.key !== 'Escape' || event.isComposing) {
		return;
	}

	const layer = [...layers].reverse().find(({ takesEscape }) => takesEscape());

	if (layer) {
		// одно нажатие закрывает что-то одно, а <dialog> сам не закрывается: решает страница
		event.preventDefault();
		event.stopPropagation();
		layer.onEscape();
	}
};

/** Возвращает функцию, которая убирает слой. */
export const openLayer = (layer: Layer): () => void => {
	if (layers.length === 0) {
		// на погружении: страница может остановить событие раньше, чем оно всплывёт до документа
		document.addEventListener('keydown', handleKeyDown, { capture: true });
	}

	const covered = layer.onCovered ? [] : layers;

	setLayers([...layers, layer]);

	for (const { onCovered } of covered) {
		onCovered?.();
	}

	return () => {
		setLayers(layers.filter((other) => other !== layer));

		if (layers.length === 0) {
			document.removeEventListener('keydown', handleKeyDown, { capture: true });
		}
	};
};

/** Подписка на открытие и закрытие слоёв, для `useSyncExternalStore`. */
export const subscribeLayers = (listener: () => void): () => void => {
	listeners.add(listener);

	return () => {
		listeners.delete(listener);
	};
};

/** Верхнее модальное окно: всё, что вне его, браузер делает недоступным. */
export const getTopModal = (): HTMLDialogElement | null => [...layers].reverse().find(({ modal }) => modal)?.modal ?? null;
