import styles from './grid-pager.module.scss';

import cn from 'classnames';
import { type ComponentPropsWithRef, useEffect, useId, useRef } from 'react';

import { DropDownList } from '#components/drop-down-list';
import { Icon } from '#components/icon';
import {
	arrowRotateCwIcon,
	caretAltLeftIcon,
	caretAltRightIcon,
	caretAltToLeftIcon,
	caretAltToRightIcon,
	type IconDefinition
} from '#icons';
import { FieldContext } from '#internal/field-context';
import { useTranslate } from '#internal/kit-context';

import { getPageBlock, getPageCount, type GridQuery } from './query';

const defaultPageSizes = [10, 20, 50, 100, 200, 500, 1000];

type NativeProps = Omit<ComponentPropsWithRef<'nav'>, 'children' | 'dangerouslySetInnerHTML'>;

export interface GridPagerProps<Q extends GridQuery = GridQuery> extends NativeProps {
	query: Q;
	onQueryChange: (query: Q) => void;
	/** Сколько записей всего. `undefined`, пока не пришёл первый ответ. */
	total: number | undefined;
	/** Во время загрузки подвал сам страницу не меняет: `total` относится к прошлому запросу. */
	loading?: boolean | undefined;
	/** @default [10, 20, 50, 100, 200, 500, 1000] */
	pageSizes?: readonly number[] | undefined;
	/** Без него кнопки обновления нет. */
	onRefresh?: (() => void) | undefined;
}

/** Подвал грида: страницы, их размер, число записей и обновление. */
export function GridPager<Q extends GridQuery>({
	query,
	onQueryChange,
	total,
	loading = false,
	pageSizes = defaultPageSizes,
	onRefresh,
	className,
	...rest
}: GridPagerProps<Q>) {
	const translate = useTranslate();
	const sizeTextId = useId();
	const askedRef = useRef<string>(undefined);
	const { page, pageSize } = query;
	const pageCount = total === undefined ? page : getPageCount(total, pageSize);
	const pages = total === undefined ? [page] : getPageBlock(Math.min(page, pageCount), pageCount);
	const firstInBlock = pages[0] ?? 1;
	const lastInBlock = pages[pages.length - 1] ?? 1;
	const isPageLost = total !== undefined && total > 0 && page > pageCount && !loading;

	const goTo = (next: number) => {
		onQueryChange({ ...query, page: next });
	};

	const renderStep = (label: string, icon: IconDefinition, next: number, isDisabled: boolean) => (
		<button
			type='button'
			aria-label={label}
			// не disabled: у такой кнопки пропал бы фокус, когда с клавиатуры дошли до края
			aria-disabled={isDisabled}
			className={styles.button}
			onClick={() => {
				if (!isDisabled) {
					goTo(next);
				}
			}}
		>
			<Icon icon={icon}/>
		</button>
	);

	const renderNumber = (number: number, text: string | number = number) => (
		<button
			key={text}
			type='button'
			aria-label={translate('pageNumber', { number })}
			aria-current={number === page ? 'page' : undefined}
			className={cn(styles.button, styles.number)}
			onClick={() => {
				if (number !== page) {
					goTo(number);
				}
			}}
		>
			{text}
		</button>
	);

	useEffect(() => {
		const request = `${String(page)} ${String(pageCount)}`;

		if (!isPageLost) {
			// на такую страницу могут прийти снова, например кнопкой «Назад» в браузере
			askedRef.current = undefined;
		}
		else if (askedRef.current !== request) {
			// перерисовка страницы приложения не должна просить то же самое ещё раз
			askedRef.current = request;
			onQueryChange({ ...query, page: pageCount });
		}
	}, [isPageLost, page, pageCount, query, onQueryChange]);

	return (
		<nav aria-label={translate('pages')} {...rest} className={cn(styles.pager, className)}>
			<div className={styles.pages}>
				{renderStep(translate('firstPage'), caretAltToLeftIcon, 1, page <= 1)}
				{renderStep(translate('previousPage'), caretAltLeftIcon, page - 1, page <= 1)}
				{total !== undefined && firstInBlock > 1 && renderNumber(firstInBlock - 1, '…')}
				{pages.map((number) => renderNumber(number))}
				{lastInBlock < pageCount && renderNumber(lastInBlock + 1, '… ')}
				{renderStep(translate('nextPage'), caretAltRightIcon, page + 1, page >= pageCount)}
				{renderStep(translate('lastPage'), caretAltToRightIcon, pageCount, page >= pageCount)}
			</div>
			<div className={styles.size}>
				{/* размер страницы это не ответ в поле: ошибку поля он не снимает */}
				<FieldContext value={null}>
					<DropDownList
						aria-labelledby={sizeTextId}
						className={styles.sizeList}
						items={pageSizes.includes(pageSize) ? pageSizes : [...pageSizes, pageSize].sort((first, second) => first - second)}
						getId={(size) => size}
						getText={String}
						value={pageSize}
						onValueChange={(size) => {
							onQueryChange({ ...query, pageSize: size, page: 1 });
						}}
					/>
				</FieldContext>
				<span id={sizeTextId}>{translate('itemsPerPage')}</span>
			</div>
			<div className={styles.info}>
				<span>
					{total === 0 && translate('noRecords')}
					{total !== undefined && total > 0 && translate('recordRange', {
						from: Math.min((page - 1) * pageSize + 1, total),
						to: Math.min(page * pageSize, total),
						total
					})}
				</span>
				{onRefresh && (
					<button type='button' aria-label={translate('refresh')} className={styles.button} onClick={onRefresh}>
						<Icon icon={arrowRotateCwIcon}/>
					</button>
				)}
			</div>
		</nav>
	);
}
