import styles from './grid.module.scss';

import cn from 'classnames';
import {
	type ComponentPropsWithRef,
	type CSSProperties,
	Fragment,
	type ReactNode,
	type RefObject,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef
} from 'react';

import { useHeldFocus } from '#internal';
import { useTranslate } from '#internal/kit-context';
import { useScrollMark } from '#internal/use-scroll-mark';

import type { GridColumn, RowKey } from './column';
import type { GridFeature } from './feature';
import { getRowEvents } from './get-row-events';
import { GridLine } from './grid-line';
import { getRowAttributes, GridRow } from './grid-row';
import { getHeadRows } from './head-rows';
import { getTableStyle, getWidthVar } from './layout';
import { getPinProps, isPartStart } from './pin-props';
import { type TableContent, TableContext } from './table-context';
import { useFeatureColumns } from './use-feature-columns';
import { useFeatureLines } from './use-feature-lines';
import { useGridRows } from './use-grid-rows';
import { useRowWindow } from './use-row-window';

/** Пустое тело, когда высота грида считается по строкам. Сюда же помещается индикатор загрузки. */
const emptyHeight = 96;

type NativeProps = Omit<ComponentPropsWithRef<'div'>, 'children' | 'dangerouslySetInnerHTML'>;

/** Остальное, включая `ref`, получает внешний `<div>`. */
export interface GridProps<T> extends NativeProps {
	/** Держите вне компонента или в `useMemo`: новый массив перерисовывает все видимые строки. */
	columns: ReadonlyArray<GridColumn<T>>;
	rows: readonly T[];
	getRowKey: (row: T) => RowKey;
	/** Возможности следующих слоёв: колонки, сортировка, группы, выбор. */
	features?: ReadonlyArray<GridFeature<T>> | undefined;
	/** Прежние строки остаются на экране. */
	loading?: boolean | undefined;
	/**
	 * - `'overlay'`: полупрозрачный слой со спиннером поверх таблицы, строки недоступны.
	 * - `'bar'`: тонкая полоска по верхнему краю, строками можно пользоваться.
	 * @default 'overlay'
	 */
	loadingView?: 'overlay' | 'bar' | undefined;
	/**
	 * - `'fill'`: остаток высоты. Родитель должен быть flex-колонкой или иметь свою высоту.
	 * - `'content'`: по строкам, но не выше `maxHeight`.
	 * - число: точная высота в пикселях.
	 * @default 'fill'
	 */
	height?: 'fill' | 'content' | number | undefined;
	/**
	 * Для `height='content'`.
	 * @default высота экрана
	 */
	maxHeight?: number | undefined;
	/**
	 * Без строк остаётся пустое тело, а не одна шапка.
	 * @default `true` при `height='fill'`
	 */
	keepEmptyBody?: boolean | undefined;
	/** Изменился: строки прокручиваются к началу. Например, номер страницы. */
	scrollKey?: string | number | undefined;
	/** Под таблицей, внутри рамки: подвал со страницами. */
	bottom?: ReactNode;
}

/** Таблица: рисует только видимые строки, шапка и итоги всегда на месте. */
export function Grid<T>({
	columns: givenColumns,
	rows: givenRows,
	getRowKey,
	features = [],
	loading = false,
	loadingView = 'overlay',
	height = 'fill',
	maxHeight,
	keepEmptyBody = height === 'fill',
	scrollKey,
	bottom,
	className,
	style,
	'aria-label': label,
	'aria-labelledby': labelledBy,
	...rest
}: GridProps<T>) {
	const translate = useTranslate();
	const rows = useGridRows(givenRows, loading);
	const arranged = useFeatureColumns(givenColumns, features);
	const columns = useMemo(() => arranged.filter(({ hidden }) => !hidden), [arranged]);
	const lines = useFeatureLines(rows, arranged, features);
	const headRows = useMemo(() => getHeadRows(columns), [columns]);
	const widths = features.find((feature) => feature.widths)?.widths;
	const footers = columns.map((column) => features.reduce<ReactNode>(
		(footer, { renderFooter }) => {
			const own = renderFooter?.(column);

			return own === undefined ? footer : own;
		},
		column.footer
	));
	const hasFoot = footers.some((footer) => footer !== undefined);
	const getKey = (index: number) => {
		const line = lines[index];

		if (line === undefined) {
			return index;
		}

		return line instanceof GridLine ? line.key : getRowKey(line);
	};
	const keepRow = features.find((feature) => feature.keepRow !== undefined)?.keepRow;
	const {
		scrollerRef,
		headRef,
		footRef,
		items,
		scrollToIndex,
		measureRow,
		before,
		after,
		rest: restHeight
	} = useRowWindow({
		count: lines.length,
		getKey,
		keepIndex: keepRow === undefined ? -1 : lines.findIndex((_line, index) => getKey(index) === keepRow),
		hasFoot,
		scrollKey: [scrollKey, ...features.map((feature) => feature.scrollKey)].join(' ')
	});
	const tableRef = useRef<TableContent<T>>({ lines, columns });
	const lastScrollRequestRef = useRef<GridFeature<T>['scrollToRow']>(undefined);
	const scrollRequest = features.reduce<GridFeature<T>['scrollToRow']>(
		(request, feature) => feature.scrollToRow ?? request,
		undefined
	);
	const isCovered = loading && loadingView === 'overlay';
	const bodyRef = useHeldFocus<HTMLTableSectionElement>(isCovered);
	const isCollapsed = !rows.length && !loading && !keepEmptyBody;
	/** Когда высота по строкам, свободного места нет: оно растянуло бы само себя. */
	const contentSpace = rows.length ? 0 : emptyHeight;
	const spaceLeft = height === 'content' ? contentSpace : restHeight;
	const size: CSSProperties = typeof height === 'number'
		? { blockSize: height }
		: { maxBlockSize: height === 'content' ? maxHeight : undefined };

	const renderHeadContent = (column: GridColumn<T>) => (
		<>
			{features.reduce((title, { renderTitle }) => renderTitle?.(column, title, rows) ?? title, column.title)}
			{features.map(({ renderHeadEnd }) => renderHeadEnd?.(column, columns))}
		</>
	);

	const renderSpace = (space: number, isRest?: boolean) => space > 0 && (
		<tr aria-hidden data-rest={isRest} style={{ blockSize: space }}>
			<td className={styles.space} colSpan={columns.length}/>
		</tr>
	);

	useLayoutEffect(
		() => {
			tableRef.current = { lines, columns };
		},
		[lines, columns]
	);

	useEffect(
		() => {
			if (scrollRequest === undefined) {
				lastScrollRequestRef.current = undefined;

				return;
			}

			if (scrollRequest === lastScrollRequestRef.current) {
				return;
			}

			const index = lines.findIndex((line) => !(line instanceof GridLine) && getRowKey(line) === scrollRequest.key);

			if (index < 0) {
				return;
			}

			lastScrollRequestRef.current = scrollRequest;
			scrollToIndex(index, { align: 'auto' });
		},
		[scrollRequest, lines, getRowKey, scrollToIndex]
	);

	useScrollMark(scrollerRef);

	return (
		<div
			{...rest}
			data-grid
			className={cn(styles.root, className)}
			data-height={isCollapsed || typeof height === 'number' ? undefined : height}
			style={isCollapsed ? style : { ...size, ...style }}
		>
			{features.map(({ renderTop }, index) => <Fragment key={index}>{renderTop?.(arranged, rows, loading)}</Fragment>)}
			<div className={styles.body}>
				<div ref={scrollerRef} className={styles.scroller}>
					<table
						aria-label={label}
						aria-labelledby={labelledBy}
						aria-busy={loading}
						aria-rowcount={headRows.length + lines.length + Number(hasFoot)}
						className={styles.table}
						style={getTableStyle(columns, widths)}
					>
						<colgroup>
							{columns.map(({ id }, index) => <col key={id} style={{ inlineSize: `var(${getWidthVar(index)})` }}/>)}
						</colgroup>
						<thead ref={headRef} className={styles.head}>
							{headRows.map((cells, level) => (
								<tr key={level} aria-rowindex={level + 1}>
									{cells.map(({ key, title, colSpan, rowSpan, index, column }) => (
										<th
											key={key}
											{...column && Object.assign({}, ...features.map(({ getHeadProps }) => getHeadProps?.(column)))}
											{...getPinProps(columns, index, colSpan)}
											data-column={column?.id}
											data-edge={isPartStart(columns, index) || undefined}
											scope={column ? 'col' : 'colgroup'}
											colSpan={colSpan}
											rowSpan={rowSpan}
											className={styles.headCell}
										>
											{column ? renderHeadContent(column) : title}
										</th>
									))}
								</tr>
							))}
						</thead>
						<TableContext value={tableRef as RefObject<TableContent<unknown>>}>
							<tbody ref={bodyRef} inert={isCovered} {...getRowEvents({ lines, columns, features })}>
								{renderSpace(before)}
								{items.map(({ index, key, start }, position) => {
									const line = lines[index];
									/** Пропуск бывает рядом со строкой, которую оставили за краем. */
									const gap = position ? start - (items[position - 1]?.end ?? start) : 0;

									return line !== undefined && (
										<Fragment key={key}>
											{renderSpace(gap)}
											<GridRow
												ref={measureRow}
												line={line}
												index={index}
												headRows={headRows.length}
												columns={columns}
												attributes={getRowAttributes(line, features)}
											/>
										</Fragment>
									);
								})}
								{renderSpace(after)}
								{!isCollapsed && renderSpace(spaceLeft, true)}
							</tbody>
						</TableContext>
						{hasFoot && (
							<tfoot ref={footRef} className={styles.foot}>
								<tr aria-rowindex={headRows.length + lines.length + 1}>
									{columns.map(({ id }, index) => (
										<td key={id} {...getPinProps(columns, index)} className={styles.footCell}>{footers[index]}</td>
									))}
								</tr>
							</tfoot>
						)}
					</table>
				</div>
				{isCovered && (
					<div className={styles.veil}>
						<span role='status' aria-label={translate('loading')} className={styles.loader}/>
					</div>
				)}
				{loading && !isCovered && <div role='status' aria-label={translate('loading')} className={styles.bar}/>}
			</div>
			{bottom}
		</div>
	);
}
