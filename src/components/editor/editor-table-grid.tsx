import styles from './editor.module.scss';

import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';

import { useTranslate } from '#internal/kit-context';

interface EditorTableGridProps {
	/** Сетку открыли пальцем: фокус остаётся в тексте, и клавиатура телефона не прячется. */
	keepsFocus: boolean;
	onSelect: (columns: number, rows: number) => void;
}

const maxColumns = 8;
const maxRows = 6;
const columnNumbers = Array.from({ length: maxColumns }, (_, index) => index + 1);
const rowNumbers = Array.from({ length: maxRows }, (_, index) => index + 1);
const steps: Partial<Record<string, [columns: number, rows: number]>> = {
	ArrowLeft: [-1, 0],
	ArrowRight: [1, 0],
	ArrowUp: [0, -1],
	ArrowDown: [0, 1]
};

const toText = (columns: number, rows: number) => [columns, rows].join(' × ');

const clamp = (value: number, max: number) => Math.min(max, Math.max(1, value));

/** Сетка, в которой выбирают размер таблицы: мышью, пальцем или стрелками. */
export function EditorTableGrid({ keepsFocus, onSelect }: EditorTableGridProps) {
	const translate = useTranslate();
	const id = useId();
	const ref = useRef<HTMLDivElement>(null);
	const [{ columns, rows }, setSize] = useState({ columns: 1, rows: 1 });

	const handleKeyDown = (event: KeyboardEvent) => {
		const step = steps[event.key];

		if (step) {
			event.preventDefault();
			setSize({ columns: clamp(columns + step[0], maxColumns), rows: clamp(rows + step[1], maxRows) });
		}
		else if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();

			// Enter держат с тех пор, как им открыли сетку
			if (!event.repeat) {
				onSelect(columns, rows);
			}
		}
	};

	useEffect(
		() => {
			if (!keepsFocus) {
				ref.current?.focus({ preventScroll: true });
			}
		},
		[keepsFocus]
	);

	return (
		<div className={styles.tablePanel}>
			<div
				ref={ref}
				role='grid'
				tabIndex={0}
				aria-label={translate('editorTableSize')}
				aria-activedescendant={id + toText(columns, rows)}
				className={styles.tableGrid}
				onKeyDown={handleKeyDown}
				onMouseDown={(event) => {
					if (keepsFocus) {
						event.preventDefault();
					}
				}}
			>
				{rowNumbers.map((row) => (
					<div key={row} role='row' className={styles.tableGridRow}>
						{columnNumbers.map((column) => (
							<div
								key={column}
								id={id + toText(column, row)}
								role='gridcell'
								aria-label={toText(column, row)}
								aria-selected={column <= columns && row <= rows}
								className={styles.tableGridCell}
								onPointerEnter={() => {
									setSize({ columns: column, rows: row });
								}}
								onClick={() => {
									onSelect(column, row);
								}}
							/>
						))}
					</div>
				))}
			</div>
			<div aria-hidden className={styles.tableSize}>{toText(columns, rows)}</div>
		</div>
	);
}
