import styles from './rows.module.scss';

import cn from 'classnames';
import { useLayoutEffect, useRef, useState } from 'react';

import { getBodyBounds } from '../table/body-view';
import type { RowKey } from '../table/column';
import type { GridFeature } from '../table/feature';
import { GridLine } from '../table/grid-line';
import { usePointerDrag } from '../table/use-pointer-drag';

import { RowGhost } from './row-ghost';

/** Куда встанет строка: до или после другой. */
interface DropPlace {
	key: RowKey;
	side: 'before' | 'after';
}

interface RowDrag {
	key: RowKey;
	/** `null`: указатель сбоку от таблицы. */
	place: DropPlace | null;
	/** Где нажали: от этого места указатель тянет копию. */
	x: number;
	y: number;
}

export interface GridRowDragOptions<T> {
	/** Те же строки и в том же порядке, что у `Grid`. */
	rows: readonly T[];
	getRowKey: (row: T) => RowKey;
	/** Все строки в новом порядке и та, которую перетащили. */
	onReorder: (rows: readonly T[], moved: T) => void;
}

/** Край видимой части тела, у которого начинается автопрокрутка. */
const edge = 30;
/** Больше этого за кадр строки не прокручиваются. */
const maxScroll = 16;

const getVisibleRows = (table: HTMLTableElement, scroller: HTMLElement) => {
	const { top, bottom } = getBodyBounds(table, scroller);

	// строки гридов, которые лежат в ячейках, сюда не попадают
	return [...table.tBodies[0]?.rows ?? []].filter((line) => {
		const rect = line.getBoundingClientRect();

		return line.dataset.index !== undefined && rect.bottom > top && rect.top < bottom;
	});
};

const findDropPlace = <T,>(
	table: HTMLTableElement,
	scroller: HTMLElement,
	rows: readonly T[],
	getRowKey: (row: T) => RowKey,
	x: number,
	y: number
): DropPlace | null => {
	const { left } = scroller.getBoundingClientRect();

	// таблица бывает и шире, и уже видимой части
	if (x < left || x > Math.min(left + scroller.clientWidth, table.getBoundingClientRect().right)) {
		return null;
	}

	const visible = getVisibleRows(table, scroller);
	const first = visible[0];
	const last = visible[visible.length - 1];

	if (!first || !last) {
		return null;
	}

	let target = first;

	if (y > last.getBoundingClientRect().bottom) {
		target = last;
	}
	else if (y > first.getBoundingClientRect().top) {
		target = visible.find((line) => line.getBoundingClientRect().bottom > y) ?? last;
	}

	const rect = target.getBoundingClientRect();
	const row = rows[Number(target.dataset.index)];

	if (row === undefined) {
		return null;
	}

	return {
		key: getRowKey(row),
		side: y < rect.top + rect.height / 2 ? 'before' : 'after'
	};
};

const scrollBody = (table: HTMLTableElement, scroller: HTMLElement, y: number) => {
	const { top, bottom } = getBodyBounds(table, scroller);
	const fromTop = y - top;
	const fromBottom = bottom - y;
	let step = 0;

	if (fromTop < edge && fromTop <= fromBottom) {
		step = -maxScroll * Math.min(1, Math.max(0, 1 - fromTop / edge));
	}
	else if (fromBottom < edge) {
		step = maxScroll * Math.min(1, Math.max(0, 1 - fromBottom / edge));
	}

	if (step) {
		scroller.scrollTop += step;
	}
};

/** Перетаскивание строк мышью: порядок меняет страница через `onReorder`. */
export function useGridRowDrag<T>({
	rows,
	getRowKey,
	onReorder
}: GridRowDragOptions<T>): GridFeature<T> {
	const startDrag = usePointerDrag();
	const ghostRef = useRef<HTMLDivElement>(null);
	const sourceRef = useRef<HTMLTableRowElement>(null);
	const rowsRef = useRef(rows);
	const onReorderRef = useRef(onReorder);
	const pointerRef = useRef({ x: 0, y: 0 });
	const [drag, setDrag] = useState<RowDrag | null>(null);

	// страница могла перерисоваться, пока строку тащили
	useLayoutEffect(
		() => {
			rowsRef.current = rows;
		},
		[rows]
	);

	useLayoutEffect(
		() => {
			onReorderRef.current = onReorder;
		},
		[onReorder]
	);

	useLayoutEffect(
		() => {
			const ghost = ghostRef.current;

			if (ghost && drag) {
				ghost.style.setProperty(
					'translate',
					`${String(pointerRef.current.x - drag.x)}px ${String(pointerRef.current.y - drag.y)}px`
				);
			}
		},
		[drag]
	);

	return {
		getRowAttributes: (row) => {
			const key = getRowKey(row);
			const isDragged = drag?.key === key;
			// на своё же место строка не встаёт, линия ей не нужна
			const side = !isDragged && drag?.place?.key === key ? drag.place.side : undefined;

			return {
				className: cn(
					styles.draggable,
					isDragged && styles.dragged,
					side === 'before' && styles.dropBefore,
					side === 'after' && styles.dropAfter
				)
			};
		},
		onRowPointerDown: (row, _column, event, lines) => {
			const tableRow = (event.target as Element).closest<HTMLTableRowElement>('tr[data-index]');
			const table = tableRow?.closest('table');
			const scroller = table?.parentElement;

			// строки сгруппированы или среди них есть ещё не сохранённая: порядок на экране не тот, что у страницы
			if (!tableRow || !table || !scroller || lines.length !== rows.length || lines.some((line) => line instanceof GridLine)) {
				return;
			}

			const key = getRowKey(row);
			const { clientX: startX, clientY: startY } = event;
			let x = startX;
			let y = startY;
			let place: DropPlace | null = null;
			let frame = 0;

			const updatePlace = () => {
				const next = findDropPlace(table, scroller, rowsRef.current, getRowKey, x, y);

				// первый раз это начало перетаскивания
				if (!frame || next?.key !== place?.key || next?.side !== place?.side) {
					place = next;
					setDrag({ key, place, x: startX, y: startY });
				}
			};

			// указатель может стоять на месте, а строки под ним прокручиваются
			const tick = () => {
				scrollBody(table, scroller, y);
				updatePlace();
				frame = requestAnimationFrame(tick);
			};

			startDrag(event, {
				onMove: (nextX, nextY) => {
					x = nextX;
					y = nextY;
					pointerRef.current = { x, y };
					sourceRef.current = tableRow;
					ghostRef.current?.style.setProperty('translate', `${String(x - startX)}px ${String(y - startY)}px`);
					updatePlace();
					frame ||= requestAnimationFrame(tick);
				},
				onDrop: () => {
					const given = rowsRef.current;
					const moved = given.find((item) => getRowKey(item) === key);
					const rest = given.filter((item) => item !== moved);
					const target = rest.findIndex((item) => getRowKey(item) === place?.key);

					if (moved === undefined || target < 0) {
						return;
					}

					const index = place?.side === 'after' ? target + 1 : target;
					const next = [...rest.slice(0, index), moved, ...rest.slice(index)];

					if (next.some((item, position) => item !== given[position])) {
						onReorderRef.current(next, moved);
					}
				},
				onEnd: () => {
					cancelAnimationFrame(frame);
					setDrag(null);
				}
			});
		},
		renderTop: () => drag && <RowGhost ref={ghostRef} rowRef={sourceRef}/>
	};
}
