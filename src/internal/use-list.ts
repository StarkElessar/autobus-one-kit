import { type KeyboardEvent, type RefObject, useId, useMemo, useRef, useState } from 'react';

import { type ListEntry, type ListId, moveActive } from './list';

/** Кто отметил пункт: от этого зависит прокрутка. */
export const ActiveSource = {
	/** Список открылся или поиск сменился: отмеченный встаёт посередине. */
	Reset: 'reset',
	/** Клавиши: прокрутка не дальше, чем нужно. */
	Key: 'key',
	/** Мышь: пункт и так на виду. */
	Pointer: 'pointer'
} as const;

export type ActiveSource = typeof ActiveSource[keyof typeof ActiveSource];

interface ActiveState {
	id: ListId | null;
	source: ActiveSource;
	/** Растёт с каждым сбросом: список прокручивается заново, даже если отмечен тот же пункт. */
	resetCount: number;
}

interface ListOptions<T> {
	entries: ListEntry<T>[];
	/** Если отмеченного среди пунктов нет, отмечен первый доступный. */
	startFromFirst?: boolean | undefined;
	/** Кого отметить первым, когда начали искать. По умолчанию первый доступный. */
	isStart?: ((entry: ListEntry<T>) => boolean) | undefined;
	/** Отмечен с самого начала, если список открыт сразу. */
	initialId?: ListId | undefined;
}

export interface List<T> {
	/** `id` самого списка в DOM. */
	domId: string;
	entries: ListEntry<T>[];
	/** Отмеченный пункт, его выбирает Enter. Недоступный отмечен не бывает, даже если он выбран. */
	active: ListEntry<T> | null;
	/** Откуда пойдут стрелки и куда прокручен список. Здесь бывает и недоступный */
	activeIndex: number;
	activeDomId: string | undefined;
	source: ActiveSource;
	resetCount: number;
	/** До отмеченного пункта дошли клавишами. */
	isMoved: boolean;
	/** Прокручиваемый блок, пока список открыт. */
	viewRef: RefObject<HTMLDivElement | null>;
	getDomId: (id: ListId) => string;
	/** Новый список: открыли или сменили поиск. */
	reset: (id: ListId | null) => void;
	/** Мышь прошла по пункту. */
	point: (id: ListId) => void;
	/** До пункта дошли клавишами, но не стрелками. */
	moveTo: (id: ListId) => void;
	/** Двигает отметку. `true`: клавиша была для списка. */
	handleKey: (event: KeyboardEvent, options?: { edges?: boolean }) => boolean;
}

/** Отметка в списке. Фокус остаётся в поле, поэтому хранит её поле, а рисует `ListBox`. */
export function useList<T>({ entries, startFromFirst = false, isStart, initialId }: ListOptions<T>): List<T> {
	const domId = useId();
	const viewRef = useRef<HTMLDivElement>(null);
	const [{ id, source, resetCount }, setState] = useState<ActiveState>({
		id: initialId ?? null,
		source: ActiveSource.Reset,
		resetCount: 0
	});

	const activeIndex = useMemo(
		() => {
			const index = id === null ? -1 : entries.findIndex((entry) => entry.id === id);

			if (index !== -1 || !startFromFirst) {
				return index;
			}

			const preferred = isStart ? entries.findIndex((entry) => !entry.disabled && isStart(entry)) : -1;

			return preferred === -1 ? entries.findIndex(({ disabled }) => !disabled) : preferred;
		},
		[entries, id, startFromFirst, isStart]
	);
	const current = entries[activeIndex];
	const active = current && !current.disabled ? current : null;

	const getDomId = (entryId: ListId) => `${domId}-${encodeURIComponent(entryId)}`;

	const setActive = (nextId: ListId, nextSource: ActiveSource) => {
		setState((last) => ({ ...last, id: nextId, source: nextSource }));
	};

	const getPageSize = () => {
		const view = viewRef.current;
		const { top = 0, bottom = 0 } = view?.getBoundingClientRect() ?? {};
		// строки разной высоты, поэтому считаем их, а не делим. Одна остаётся с прошлого экрана
		const shown = [...view?.querySelectorAll('[role="option"], [role="treeitem"]') ?? []].filter((option) => {
			const rect = option.getBoundingClientRect();

			return rect.top >= top - 1 && rect.bottom <= bottom + 1;
		});

		return Math.max(1, shown.length - 1);
	};

	return {
		domId,
		entries,
		active,
		activeIndex,
		activeDomId: active ? getDomId(active.id) : undefined,
		source,
		resetCount,
		isMoved: source === ActiveSource.Key && active !== null && active.id === id,
		viewRef,
		getDomId,
		reset: (nextId) => {
			setState((last) => ({ id: nextId, source: ActiveSource.Reset, resetCount: last.resetCount + 1 }));
		},
		point: (nextId) => {
			if (nextId !== active?.id) {
				setActive(nextId, ActiveSource.Pointer);
			}
		},
		moveTo: (nextId) => {
			setActive(nextId, ActiveSource.Key);
		},
		handleKey: (event, { edges = false } = {}) => {
			const isEdge = event.key === 'Home' || event.key === 'End';

			// в IME этими клавишами выбирают слово
			if (event.nativeEvent.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
				|| !(/^(Arrow(Up|Down)|Page(Up|Down))$/.test(event.key) || edges && isEdge)) {
				return false;
			}

			event.preventDefault();

			const next = entries[moveActive(entries, activeIndex, event.key, getPageSize())];

			if (next) {
				setActive(next.id, ActiveSource.Key);
			}

			return true;
		}
	};
}
