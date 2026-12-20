import styles from './resize-handle.module.scss';

import { type PointerEvent, useLayoutEffect, useRef } from 'react';
import { flushSync } from 'react-dom';

import type { GridColumn } from '../table/column';
import { type ColumnWidths, getTableStyle } from '../table/layout';

const minWidth = 32;

interface ResizeHandleProps<T> {
	id: string;
	/** Колонки на экране: вместе с одной меняются отступы закреплённых. */
	columns: ReadonlyArray<GridColumn<T>>;
	widths: ColumnWidths | undefined;
	/** Ширины всех видимых колонок. */
	onResize: (widths: ColumnWidths) => void;
	onReset: () => void;
}

const applyStyle = (table: HTMLTableElement, style: ReturnType<typeof getTableStyle>) => {
	for (const [name, value] of Object.entries(style)) {
		if (name.startsWith('--')) {
			table.style.setProperty(name, String(value));
		}
	}

	table.style.minInlineSize = `${String(style.minInlineSize)}px`;
};

const measure = <T,>(table: HTMLTableElement, columns: ReadonlyArray<GridColumn<T>>): ColumnWidths => {
	const cells = new Map([...table.querySelectorAll<HTMLElement>('th[data-column]')].map((cell) => [cell.dataset['column'], cell]));

	return Object.fromEntries(columns
		// ширина остальных постоянная, запоминать её незачем
		.filter(({ stretch = true }) => stretch)
		.map(({ id }) => [id, cells.get(id)?.getBoundingClientRect().width ?? minWidth]));
};

/** Край колонки в шапке. Пока его тянут, меняются только переменные на таблице, React узнаёт о ширине в конце. */
export function ResizeHandle<T>({
	id,
	columns,
	widths,
	onResize,
	onReset
}: ResizeHandleProps<T>) {
	const dragRef = useRef<AbortController>(null);
	const onResizeRef = useRef(onResize);

	const startResize = (event: PointerEvent<HTMLSpanElement>) => {
		const table = event.currentTarget.closest('table');

		if (!table || event.button !== 0) {
			return;
		}

		const { clientX: startX, pointerId } = event;
		const handle: HTMLElement = event.currentTarget;
		const measured = { ...widths, ...measure(table, columns) };
		const startWidth = handle.closest('th')?.getBoundingClientRect().width ?? minWidth;
		const drag = new AbortController();
		const { signal } = drag;
		let next: ColumnWidths | undefined;

		// иначе потянулось бы выделение текста
		event.preventDefault();
		handle.setPointerCapture(pointerId);
		dragRef.current?.abort();
		dragRef.current = drag;

		signal.addEventListener(
			'abort',
			() => {
				// страница может не принять новую ширину, тогда на экране должна остаться прежняя
				applyStyle(table, getTableStyle(columns, widths));
			}
		);

		handle.addEventListener(
			'pointermove',
			({ clientX }) => {
				next = { ...measured, [id]: Math.max(minWidth, startWidth + clientX - startX) };
				applyStyle(table, getTableStyle(columns, next));
			},
			{ signal }
		);

		handle.addEventListener(
			'lostpointercapture',
			() => {
				drag.abort();

				if (next && next[id] !== startWidth) {
					const widthsToSave = next;

					// abort вернул прежнюю ширину: без flushSync браузер успел бы её нарисовать
					flushSync(() => {
						onResizeRef.current(widthsToSave);
					});
				}
			},
			{ signal }
		);

		handle.addEventListener(
			'pointercancel',
			() => {
				drag.abort();
			},
			{ signal }
		);

		window.addEventListener(
			'keydown',
			(keyEvent) => {
				if (keyEvent.key === 'Escape') {
					// окно, в котором лежит грид, остаётся открытым
					keyEvent.preventDefault();
					keyEvent.stopPropagation();
					drag.abort();
				}
			},
			{ signal, capture: true }
		);
	};

	// страница могла перерисоваться, пока край тянули
	useLayoutEffect(
		() => {
			onResizeRef.current = onResize;
		},
		[onResize]
	);

	// Набор колонок или ширины сменились: тянуть дальше нечего. Прежние стили возвращаются раньше, чем React запишет новые
	useLayoutEffect(
		() => () => {
			dragRef.current?.abort();
		},
		[columns, widths]
	);

	return (
		<span
			aria-hidden
			className={styles.handle}
			onPointerDown={startResize}
			onDoubleClick={onReset}
			onClick={(event) => {
				// это не клик по шапке
				event.stopPropagation();
			}}
		/>
	);
}
