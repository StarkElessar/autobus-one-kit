import styles from './grid.module.scss';

import cn from 'classnames';
import { type ComponentPropsWithRef, type CSSProperties, Fragment, type ReactNode, useMemo } from 'react';

import { useTranslate } from '#internal/kit-context';

import type { GridColumn, RowKey } from './column';
import type { GridFeature } from './feature';
import { GridLine } from './grid-line';
import { GridRow } from './grid-row';
import { getHeadRows } from './head-rows';
import { getTableStyle, getWidthVar } from './layout';
import { getPinProps, isPartStart } from './pin-props';
import { useFeatureColumns } from './use-feature-columns';
import { useFeatureLines } from './use-feature-lines';
import { useGridRows } from './use-grid-rows';
import { useHeldFocus } from './use-held-focus';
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
	const {
		scrollerRef,
		headRef,
		footRef,
		items,
		measureRow,
		before,
		after,
		rest: restHeight
	} = useRowWindow({
		count: lines.length,
		getKey: (index) => {
			const line = lines[index];

			if (line === undefined) {
				return index;
			}

			return line instanceof GridLine ? line.key : getRowKey(line);
		},
		hasFoot,
		scrollKey
	});
	const isCovered = loading && loadingView === 'overlay';
	const bodyRef = useHeldFocus(isCovered);
	const isCollapsed = !rows.length && !loading && !keepEmptyBody;
	/** Когда высота по строкам, свободного места нет: оно растянуло бы само себя. */
	const contentSpace = rows.length ? 0 : emptyHeight;
	const spaceLeft = height === 'content' ? contentSpace : restHeight;
	const size: CSSProperties = typeof height === 'number'
		? { blockSize: height }
		: { maxBlockSize: height === 'content' ? maxHeight : undefined };

	const renderHeadContent = (column: GridColumn<T>) => (
		<>
			{features.reduce((title, { renderTitle }) => renderTitle?.(column, title) ?? title, column.title)}
			{features.map(({ renderHeadEnd }) => renderHeadEnd?.(column, columns))}
		</>
	);

	const renderSpace = (space: number, isRest?: boolean) => space > 0 && (
		<tr aria-hidden data-rest={isRest} style={{ blockSize: space }}>
			<td className={styles.space} colSpan={columns.length}/>
		</tr>
	);

	return (
		<div
			{...rest}
			className={cn(styles.root, className)}
			data-height={isCollapsed || typeof height === 'number' ? undefined : height}
			style={isCollapsed ? style : { ...size, ...style }}
		>
			{features.map(({ renderTop }, index) => <Fragment key={index}>{renderTop?.(arranged, rows)}</Fragment>)}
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
						<tbody ref={bodyRef} inert={isCovered}>
							{renderSpace(before)}
							{items.map(({ index, key }) => {
								const line = lines[index];

								return line !== undefined && (
									<GridRow
										key={key}
										ref={measureRow}
										line={line}
										index={index}
										headRows={headRows.length}
										columns={columns}
									/>
								);
							})}
							{renderSpace(after)}
							{!isCollapsed && renderSpace(spaceLeft, true)}
						</tbody>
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
