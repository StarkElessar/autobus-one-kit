import { defaultRangeExtractor, type Range, useVirtualizer } from '@tanstack/react-virtual';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';

import type { RowKey } from './column';
import { viewWidthVar } from './layout';

/** Высота строки до измерения: одна строка текста. */
const estimatedHeight = 31;

interface RowWindowOptions {
	count: number;
	getKey: (index: number) => RowKey;
	/** Номер строки, которая остаётся, даже когда её не видно. `-1`: такой нет. */
	keepIndex: number;
	hasFoot: boolean;
	scrollKey: string | number | undefined;
}

/** Какие строки видны и сколько места занимают остальные. */
export function useRowWindow({
	count,
	getKey,
	keepIndex,
	hasFoot,
	scrollKey
}: RowWindowOptions) {
	const scrollerRef = useRef<HTMLDivElement>(null);
	const headRef = useRef<HTMLTableSectionElement>(null);
	const footRef = useRef<HTMLTableSectionElement>(null);
	const [heights, setHeights] = useState({ view: 0, edges: 0 });

	// eslint-disable-next-line react-hooks/incompatible-library -- правило для React Compiler, кит собирается без него
	const virtualizer = useVirtualizer<HTMLDivElement, HTMLTableRowElement>({
		count,
		getScrollElement: () => scrollerRef.current,
		estimateSize: () => estimatedHeight,
		getItemKey: getKey,
		rangeExtractor: useCallback(
			(range: Range) => {
				const indexes = defaultRangeExtractor(range);

				return keepIndex < 0 || indexes.includes(keepIndex)
					? indexes
					: [...indexes, keepIndex].sort((first, second) => first - second);
			},
			[keepIndex]
		),
		measureElement: (row, _entry, { measurementsCache }) =>
			// у спрятанного грида высоты нулевые, поэтому остаются прежние
			row.getBoundingClientRect().height || (measurementsCache[Number(row.dataset['index'])]?.size ?? estimatedHeight),
		scrollPaddingEnd: heights.edges,
		overscan: 8
	});

	const items = virtualizer.getVirtualItems();
	const totalHeight = virtualizer.getTotalSize();

	useLayoutEffect(
		() => {
			const scroller = scrollerRef.current;
			const edgeParts = [headRef.current, footRef.current];
			const measure = () => {
				const view = scroller?.clientHeight ?? 0;
				const edges = edgeParts.reduce((sum, part) => sum + (part?.getBoundingClientRect().height ?? 0), 0);

				setHeights((prev) => prev.view === view && prev.edges === edges ? prev : { view, edges });
			};
			const observer = new ResizeObserver((entries) => {
				for (const { target, contentRect } of entries) {
					if (target === scroller) {
						// мимо React: от ширины зависят только колонки, а не строки
						scroller.style.setProperty(viewWidthVar, `${String(contentRect.width)}px`);
					}
				}

				measure();
			});

			measure();

			for (const part of [scroller, ...edgeParts]) {
				if (part) {
					observer.observe(part);
				}
			}

			return () => {
				observer.disconnect();
			};
		},
		[hasFoot]
	);

	useLayoutEffect(
		() => {
			scrollerRef.current?.scrollTo({ top: 0 });
		},
		[scrollKey]
	);

	return {
		scrollerRef,
		headRef,
		footRef,
		items,
		scrollToIndex: virtualizer.scrollToIndex,
		measureRow: virtualizer.measureElement,
		/** Место строк над отрисованными. */
		before: items[0]?.start ?? 0,
		/** Место строк под отрисованными. */
		after: totalHeight - (items[items.length - 1]?.end ?? 0),
		/** Строк мало: свободное место до итогов. */
		rest: Math.max(0, Math.floor(heights.view - heights.edges - totalHeight))
	};
}
