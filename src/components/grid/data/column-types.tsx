import styles from './data.module.scss';

import type { ReactNode } from 'react';

import { type DateUnit } from '#internal/date/date';
import { formatDate, formatDateTime, formatMinutes } from '#internal/date/date-text';
import type { KitContextValue } from '#internal/kit-context';
import { formatNumber, roundNumber } from '#internal/number/number';

import type { GridColumn, GroupValue } from '../table/column';

import type { DataColumnsOptions, DataColumnType } from './data-column';

/** Настройки всех типов вместе: какие из них есть у колонки, проверил TypeScript. */
export interface TypeSettings {
	title?: ReactNode;
	decimals?: number | undefined;
	suffix?: string | undefined;
	unit?: DateUnit | undefined;
	text?: ReactNode;
	newTab?: boolean | undefined;
}

export interface TypeContext extends Pick<DataColumnsOptions, 'sanitizeHtml'> {
	kit: KitContextValue;
}

/** `V`: значение, которое уже проверили, не пустое. */
interface ColumnTypeDefinition<V> {
	column?: Pick<GridColumn<unknown>, 'width' | 'sortable'> & { groupable?: boolean };
	/** Значение текстом: так оно видно в ячейке и в заголовке группы. */
	toText: (value: V, settings: TypeSettings, context: TypeContext) => string;
	/** Если одного текста мало. */
	render?: (value: V, settings: TypeSettings, context: TypeContext) => ReactNode;
	/** Чем одна группа отличается от другой. По умолчанию само значение. */
	toGroup?: (value: V, settings: TypeSettings, context: TypeContext) => GroupValue;
	/** Итог в том же виде. По умолчанию целое число. */
	toTotal?: (value: number, settings: TypeSettings, context: TypeContext) => string;
}

const formatCount = (value: number, { kit }: TypeContext) => formatNumber(roundNumber(value, 0), { numberFormat: kit.numberFormat });

const formatAmount = (value: number, { decimals, suffix = '' }: TypeSettings, { kit }: TypeContext) =>
	formatNumber(decimals === undefined ? value : roundNumber(value, decimals), { decimals, numberFormat: kit.numberFormat }) + suffix;

const formatDuration = (value: number) => formatMinutes(roundNumber(value, 0));

const formatSeconds = (value: number) => {
	const rounded = roundNumber(value, 0);
	const total = Math.abs(rounded);

	return `${rounded < 0 ? '-' : ''}${formatMinutes(Math.floor(total / 60))}:${String(total % 60).padStart(2, '0')}`;
};

/** `null`: это не дата. Строку без времени браузер считает полуночью по Гринвичу, а это день пользователя. */
const readDate = (value: Date | string) => {
	const date = value instanceof Date ? value : new Date(/^\d{4}(?:-\d{2}){0,2}$/.test(value) ? `${value}T00:00` : value);

	return Number.isNaN(date.getTime()) ? null : date;
};

const defineDate = (format: (date: Date, settings: TypeSettings, context: TypeContext) => string): ColumnTypeDefinition<Date | string> => {
	const toText = (value: Date | string, settings: TypeSettings, context: TypeContext) => {
		const date = readDate(value);

		return date ? format(date, settings, context) : String(value);
	};

	// в одной группе то, что на экране выглядит одинаково: время у даты не видно
	return { toText, toGroup: toText };
};

/** Текст разметки. Документ, который собрал `DOMParser`, скрипты не выполняет и картинки не загружает. */
const getHtmlText = (html: string) => {
	const { body } = new DOMParser().parseFromString(html, 'text/html');

	for (const element of body.querySelectorAll('script, style')) {
		element.remove();
	}

	for (const element of body.querySelectorAll('br, p, div, li, tr')) {
		element.after('\n');
	}

	return body.textContent.trim();
};

/** Адрес с протоколом или адрес этого же сайта. Точки в протоколе не бывает: `example.com:8080` это адрес с портом. */
const isFullAddress = /^(?:[a-z][a-z\d+-]*:|[/#?]|\.{1,2}\/)/i;

interface CellLinkProps extends Pick<TypeSettings, 'newTab'> {
	href: string;
	children: ReactNode;
}

export function CellLink({ href, newTab = true, children }: CellLinkProps) {
	return <a href={href} target={newTab ? '_blank' : undefined} rel='noreferrer' className={styles.link}>{children}</a>;
}

type ColumnTypes = { [K in DataColumnType]: ColumnTypeDefinition<never> };

export const columnTypes = {
	text: {
		toText: String
	},
	multiline: {
		toText: String,
		render: (value) => <span className={styles.lines}>{value}</span>
	} satisfies ColumnTypeDefinition<string>,
	id: {
		column: { width: 65, groupable: false },
		toText: String
	},
	number: {
		toText: formatAmount,
		toTotal: formatAmount
	},
	minutes: {
		toText: formatDuration,
		toTotal: formatDuration
	},
	seconds: {
		toText: formatSeconds,
		toTotal: formatSeconds
	},
	date: defineDate((date, { unit }, { kit }) => formatDate(date, { unit, locale: kit.locale })),
	dateTime: defineDate(formatDateTime),
	yesNo: {
		toText: (value, _settings, { kit }) => value ? kit.translate('yes') : kit.translate('no')
	} satisfies ColumnTypeDefinition<boolean>,
	link: {
		column: { groupable: false },
		toText: String,
		render: (value, { text = value, newTab }) => (
			<CellLink href={isFullAddress.test(value.trim()) ? value.trim() : `https://${value.trim()}`} newTab={newTab}>{text}</CellLink>
		)
	} satisfies ColumnTypeDefinition<string>,
	html: {
		column: { groupable: false },
		toText: getHtmlText,
		render: (value, _settings, { sanitizeHtml }) => sanitizeHtml
			? <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(value) }}/>
			: <span className={styles.lines}>{getHtmlText(value)}</span>
	} satisfies ColumnTypeDefinition<string>,
	image: {
		column: { groupable: false, sortable: false },
		toText: String,
		render: (value, { title }) => (
			<img src={value} alt={typeof title === 'string' ? title : ''} loading='lazy' className={styles.image}/>
		)
	} satisfies ColumnTypeDefinition<string>
} satisfies ColumnTypes;

/** Тип колонки известен только во время работы: значение и описание подходят друг другу, это проверил TypeScript в `DataColumn`. */
export const getColumnType = (type: DataColumnType) => {
	const { toTotal = (value, _settings, context) => formatCount(value, context), toGroup = (value) => value as GroupValue, ...rest } =
		columnTypes[type] as unknown as ColumnTypeDefinition<unknown>;

	return { ...rest, toTotal, toGroup };
};
