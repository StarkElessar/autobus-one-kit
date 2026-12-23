import styles from './list-box.module.scss';

import { defaultRangeExtractor, type Range, useVirtualizer } from '@tanstack/react-virtual';
import cn from 'classnames';
import { type ReactNode, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { type ListEntry, type ListId, toRows } from './list';
import { ActiveSource, type List } from './use-list';

/** Высота строки до измерения. Настоящую список узнаёт сам: она зависит от темы и от длины названия. */
const estimatedHeight = 24;

interface ListBoxProps<T> {
	list: List<T>;
	selected: ReadonlySet<ListId>;
	/** Выбирать можно несколько. */
	multiple?: boolean | undefined;
	/** Список это дерево: строки узлы с уровнем и раскрытием. */
	tree?: boolean | undefined;
	/** Список повыше: у выбора нескольких. */
	tall?: boolean | undefined;
	'aria-label'?: string | undefined;
	'aria-labelledby'?: string | undefined;
	/** Вместо пунктов, когда их нет. */
	empty: ReactNode;
	renderEntry?: ((entry: ListEntry<T>) => ReactNode) | undefined;
	renderGroup?: ((group: string) => ReactNode) | undefined;
	onSelect: (entry: ListEntry<T>) => void;
}

/** Пункты списка. Рисуются только видимые, скринридер при этом знает, сколько их всего. Фокус сюда не заходит. */
export function ListBox<T>({
	list: { domId, entries, active, activeIndex, source, resetCount, viewRef, getDomId, point },
	selected,
	multiple,
	tree = false,
	tall = false,
	'aria-label': label,
	'aria-labelledby': labelledBy,
	empty,
	renderEntry = ({ text }) => text,
	renderGroup = (group) => group,
	onSelect
}: ListBoxProps<T>) {
	const { rows, rowOf } = useMemo(() => toRows(entries), [entries]);
	const activeRow = rowOf[activeIndex] ?? -1;
	const hasGroups = rows.length > rowOf.length;
	const [headerHeight, setHeaderHeight] = useState(estimatedHeight);
	/** Заголовок группы, с которой начинается видимая часть. Он закреплён сверху. */
	const stickyRowRef = useRef(-1);

	const extractRange = (range: Range) => {
		const shown = new Set(defaultRangeExtractor(range));

		stickyRowRef.current = -1;

		if (hasGroups) {
			for (let row = range.startIndex; row >= 0; row--) {
				if ('group' in (rows[row] ?? {})) {
					stickyRowRef.current = row;
					shown.add(row);
					break;
				}
			}
		}

		// отмеченную рисуем всегда: на неё ссылается aria-activedescendant
		if (activeRow >= 0) {
			shown.add(activeRow);
		}

		return [...shown].sort((a, b) => a - b);
	};

	// eslint-disable-next-line react-hooks/incompatible-library -- правило для React Compiler, кит собирается без него
	const virtualizer = useVirtualizer({
		count: rows.length,
		getScrollElement: () => viewRef.current,
		estimateSize: () => estimatedHeight,
		getItemKey: (index) => {
			const row = rows[index];

			return row && 'entry' in row ? `entry ${String(row.entry.id)}` : `group ${row?.group ?? ''}`;
		},
		// чтобы выбранный попал в первый же кадр
		initialOffset: Math.max(0, activeRow) * estimatedHeight,
		// отмеченный стрелками не должен встать под заголовок
		scrollPaddingStart: hasGroups ? headerHeight : 0,
		overscan: 5,
		rangeExtractor: extractRange
	});

	const showActiveRef = useRef<() => void>(null);
	/** Где отмеченный стоял в прошлый раз. */
	const lastActiveRef = useRef<{ id: ListId | undefined; row: number; resetCount: number; start: number; end: number }>(null);

	useLayoutEffect(
		() => {
			if (source === ActiveSource.Pointer) {
				return;
			}

			const last = lastActiveRef.current;
			const view = viewRef.current;

			const isShifted = last !== null
				&& last.id !== undefined
				&& last.id === entries[activeIndex]?.id
				&& last.row !== activeRow
				&& last.resetCount === resetCount;

			// пункт тот же, сдвинули его соседи: прокрутка идёт за ним, только если он был на виду
			if (view && isShifted) {
				if (last.end > view.scrollTop && last.start < view.scrollTop + view.clientHeight) {
					virtualizer.scrollToIndex(activeRow, { align: 'auto' });
				}

				return;
			}

			if (activeRow >= 0) {
				// у края экрана список бывает в две строки: посередине пункт накрыл бы заголовок
				const isTight = (viewRef.current?.clientHeight ?? 0) < headerHeight * 4;

				virtualizer.scrollToIndex(activeRow, {
					align: {
						[ActiveSource.Key]: 'auto' as const,
						[ActiveSource.Reset]: isTight ? 'start' as const : 'center' as const
					}[source]
				});
			}
			else {
				virtualizer.scrollToOffset(0);
			}
		},
		// eslint-disable-next-line react-hooks/exhaustive-deps -- новый массив с теми же пунктами прокрутку не сбивает
		[resetCount, activeRow]
	);

	useLayoutEffect(() => {
		const place = virtualizer.measurementsCache[activeRow];

		lastActiveRef.current = {
			id: entries[activeIndex]?.id,
			row: activeRow,
			resetCount,
			start: place?.start ?? 0,
			end: place?.end ?? 0
		};
	});

	useLayoutEffect(() => {
		showActiveRef.current = () => {
			if (activeRow >= 0 && source !== ActiveSource.Pointer) {
				virtualizer.scrollToIndex(activeRow);
			}
		};
	});

	// панель открылась у края экрана и сжалась, когда список уже прокручен
	useLayoutEffect(
		() => {
			const view = viewRef.current;

			if (!view) {
				return;
			}

			let height = view.clientHeight;
			const observer = new ResizeObserver(() => {
				if (view.clientHeight < height) {
					showActiveRef.current?.();
				}

				height = view.clientHeight;
			});

			observer.observe(view);

			return () => {
				observer.disconnect();
			};
		},
		[viewRef]
	);

	useLayoutEffect(
		() => {
			const header = viewRef.current?.querySelector(`.${styles.group ?? ''}`);

			if (header) {
				setHeaderHeight(header.getBoundingClientRect().height);
			}
		},
		[viewRef, hasGroups]
	);

	return (
		<>
			<div
				ref={viewRef}
				id={domId}
				role={tree ? 'tree' : 'listbox'}
				aria-label={label}
				aria-labelledby={labelledBy}
				aria-multiselectable={multiple}
				className={styles.list}
				data-tall={tall}
				// прокручиваемый блок без этого сам встаёт в порядок Tab
				tabIndex={-1}
				// иначе нажатие забирает фокус у поля
				onMouseDown={(event) => {
					event.preventDefault();
				}}
			>
				<div role='presentation' className={styles.content} style={{ blockSize: virtualizer.getTotalSize() }}>
					{virtualizer.getVirtualItems().map(({ index, key, start }) => {
						const row = rows[index];

						if (!row) {
							return null;
						}

						if ('group' in row) {
							const isSticky = index === stickyRowRef.current;

							return (
								<div
									key={key}
									ref={virtualizer.measureElement}
									data-index={index}
									role='presentation'
									className={styles.group}
									data-sticky={isSticky}
									style={isSticky ? undefined : { transform: `translateY(${String(start)}px)` }}
								>
									{renderGroup(row.group)}
								</div>
							);
						}

						const { entry } = row;
						const treeInfo = tree ? entry.tree : undefined;

						return (
							<div
								key={key}
								ref={virtualizer.measureElement}
								data-index={index}
								id={getDomId(entry.id)}
								role={tree ? 'treeitem' : 'option'}
								data-key={tree ? String(entry.id) : undefined}
								aria-level={treeInfo ? treeInfo.level + 1 : undefined}
								aria-expanded={treeInfo?.hasChildren ? treeInfo.expanded : undefined}
								aria-setsize={treeInfo ? treeInfo.siblingCount : entries.length}
								aria-posinset={treeInfo ? treeInfo.siblingIndex + 1 : row.index + 1}
								aria-selected={tree && multiple ? undefined : selected.has(entry.id)}
								aria-checked={tree && multiple ? treeInfo?.check ?? 'false' : undefined}
								aria-busy={treeInfo?.isLoading || undefined}
								aria-disabled={entry.disabled || undefined}
								aria-description={entry.group}
								data-active={entry === active || undefined}
								className={styles.option}
								style={{ transform: `translateY(${String(start)}px)` }}
								onPointerMove={({ movementX, movementY }) => {
									// список прокрутился под неподвижной мышью: отметку ведут клавиши
									if (!entry.disabled && (movementX || movementY)) {
										point(entry.id);
									}
								}}
								onClick={() => {
									if (!entry.disabled) {
										onSelect(entry);
									}
								}}
							>
								{renderEntry(entry)}
							</div>
						);
					})}
				</div>
			</div>
			{/* стоит всегда: о тексте в только что созданном элементе скринридер не скажет */}
			<div role='status' className={cn(entries.length === 0 && styles.empty)}>{entries.length === 0 && empty}</div>
		</>
	);
}
