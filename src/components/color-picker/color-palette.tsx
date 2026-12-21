import styles from './color-picker.module.scss';

import { type KeyboardEvent, useState } from 'react';

import { toHex } from './color';
import type { ColorPaletteItem } from './color-picker';

interface PaletteEntry {
	value: string;
	label: string;
}

interface ColorPaletteProps {
	items: readonly ColorPaletteItem[];
	columns: number;
	value: string | null;
	onSelect: (hex: string) => void;
}

const parseEntries = (items: readonly ColorPaletteItem[]): PaletteEntry[] => {
	const entries: PaletteEntry[] = [];

	for (const item of items) {
		const value = toHex(typeof item === 'string' ? item : item.value);

		if (value !== null) {
			entries.push({ value, label: typeof item === 'string' ? value : item.label || value });
		}
	}

	return entries;
};

/** Сетка готовых цветов; стрелки переводят фокус по плиткам, а не листают страницу. */
export function ColorPalette({
	items,
	columns,
	value,
	onSelect
}: ColorPaletteProps) {
	const entries = parseEntries(items);
	const columnCount = Math.max(1, Math.floor(columns));
	const selectedValue = toHex(value);
	const initialIndex = entries.findIndex((entry) => entry.value === selectedValue);
	const [activeIndex, setActiveIndex] = useState(initialIndex >= 0 ? initialIndex : 0);
	const active = entries.length === 0 ? -1 : Math.min(activeIndex, entries.length - 1);

	const moveFocus = (list: HTMLElement, next: number) => {
		if (next < 0 || next >= entries.length || next === active) {
			return;
		}

		setActiveIndex(next);
		const options = [...list.querySelectorAll<HTMLElement>('[role="option"]')];
		options[next]?.focus();
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		const { key, altKey, ctrlKey, metaKey, shiftKey } = event;

		if (altKey || ctrlKey || metaKey || shiftKey) {
			return;
		}

		const list = event.currentTarget;

		if (key === 'ArrowLeft') {
			event.preventDefault();
			if (active > 0 && active % columnCount > 0) {
				moveFocus(list, active - 1);
			}
			return;
		}

		if (key === 'ArrowRight') {
			event.preventDefault();
			if (active >= 0 && active + 1 < entries.length && Math.floor((active + 1) / columnCount) === Math.floor(active / columnCount)) {
				moveFocus(list, active + 1);
			}
			return;
		}

		if (key === 'ArrowUp') {
			event.preventDefault();
			if (active >= columnCount) {
				moveFocus(list, active - columnCount);
			}
			return;
		}

		if (key === 'ArrowDown') {
			event.preventDefault();
			if (active >= 0) {
				const next = active + columnCount;

				if (next < entries.length) {
					moveFocus(list, next);
				}
				else if (Math.floor(active / columnCount) < Math.floor((entries.length - 1) / columnCount)) {
					moveFocus(list, entries.length - 1);
				}
			}
			return;
		}

		if (key === 'Enter' || key === ' ') {
			event.preventDefault();
			const entry = entries[active];

			if (entry) {
				onSelect(entry.value);
			}
		}
	};

	return (
		<div
			role='listbox'
			className={styles.palette}
			style={{ gridTemplateColumns: `repeat(${String(columnCount)}, calc(var(--autobus-space) * 6))` }}
			onKeyDown={handleKeyDown}
		>
			{entries.map((entry, index) => (
				<div
					key={`${entry.value}:${String(index)}`}
					role='option'
					aria-selected={selectedValue !== null && entry.value === selectedValue}
					aria-label={entry.label}
					title={entry.label}
					tabIndex={index === active ? 0 : -1}
					className={styles.tile}
					style={{ backgroundColor: entry.value }}
					onFocus={() => {
						setActiveIndex(index);
					}}
					onClick={() => {
						setActiveIndex(index);
						onSelect(entry.value);
					}}
				/>
			))}
		</div>
	);
}
