import { type ExcelCell, type ExcelValue, isExcelCell } from '../table/column';

import { createColorReader } from './cell-color';
import { createContent } from './cell-content';
import { type ExcelColumn, type ExcelFile, type ExcelRow, ExcelRowType } from './excel-file';
import type { ExcelStyles } from './excel-styles';
import { createPause } from './pause';

/** Пределы Excel. */
const maxLinks = 65_530;
const maxLinkLength = 2079;
const maxColumnWidth = 255;

const linkProtocols = ['http:', 'https:', 'mailto:', 'tel:'];

/** Куски листа такой длины уходят в архив: весь лист одной строкой занял бы сотни мегабайт. */
const chunkLength = 65_536;

/** Буквы колонки по номеру с нуля: `A`, `Z`, `AA`. */
const getLetters = (index: number): string =>
	(index < 26 ? '' : getLetters(Math.floor(index / 26) - 1)) + String.fromCharCode(65 + index % 26);

const getRef = (row: number, column: number) => `${getLetters(column)}${String(row + 1)}`;

/** Полный адрес или `null`, если ссылкой ему быть нельзя. */
const getFullLink = (href: string | null | undefined) => {
	if (!href || !URL.canParse(href, document.baseURI)) {
		return null;
	}

	const url = new URL(href, document.baseURI);

	return linkProtocols.includes(url.protocol) && url.href.length <= maxLinkLength ? url.href : null;
};

/** Ссылки листа: одинаковые адреса записаны один раз. */
const createLinks = () => {
	const ids = new Map<string, number>();
	const cells: string[] = [];

	return {
		/** `false`: ссылок уже столько, что Excel больше не примет. */
		add: (ref: string, address: string) => {
			if (cells.length === maxLinks) {
				return false;
			}

			const id = ids.get(address) ?? ids.size + 1;

			ids.set(address, id);
			cells.push(`<hyperlink ref="${ref}" r:id="rId${String(id)}"/>`);

			return true;
		},
		toXml: () => cells.length ? `<hyperlinks>${cells.join('')}</hyperlinks>` : '',
		getAddresses: () => [...ids.keys()]
	};
};

interface Area {
	top: number;
	left: number;
	bottom: number;
	right: number;
}

/** Объединённые ячейки. Файл, где они пересекаются, Excel не откроет. */
const createMerges = (rowCount: number, columnCount: number) => {
	const areas: Area[] = [];

	return {
		add: (top: number, left: number, { rowSpan = 1, colSpan = 1 }: ExcelCell) => {
			const bottom = Math.min(top + rowSpan, rowCount) - 1;
			const right = Math.min(left + colSpan, columnCount) - 1;
			const isCrossed = () => areas.some((area) =>
				top <= area.bottom && bottom >= area.top && left <= area.right && right >= area.left);

			if ((bottom > top || right > left) && !isCrossed()) {
				areas.push({ top, left, bottom, right });
			}
		},
		toXml: () => areas.length
			? `<mergeCells count="${String(areas.length)}">${areas.map(({ top, left, bottom, right }) =>
				`<mergeCell ref="${getRef(top, left)}:${getRef(bottom, right)}"/>`).join('')}</mergeCells>`
			: ''
	};
};

const getColumnXml = ({ width }: ExcelColumn, index: number) => {
	// Excel считает ширину в знаках: 7 пикселей на знак и 5 на поля
	const chars = Math.min(Math.max((width - 5) / 7, 1), maxColumnWidth);

	return `<col min="${String(index + 1)}" max="${String(index + 1)}" width="${chars.toFixed(2)}" customWidth="1"/>`;
};

/** Закрепляет первые строки и колонки. */
const getViewXml = (rows: number, columns: number) => {
	if (!rows && !columns) {
		return '<sheetViews><sheetView workbookViewId="0"/></sheetViews>';
	}

	const pane = rows && columns ? 'bottomRight' : rows ? 'bottomLeft' : 'topRight';
	const start = getRef(rows, columns);

	return [
		'<sheetViews><sheetView workbookViewId="0"><pane',
		columns && ` xSplit="${String(columns)}"`,
		rows && ` ySplit="${String(rows)}"`,
		` topLeftCell="${start}" activePane="${pane}" state="frozen"/>`,
		`<selection pane="${pane}" activeCell="${start}" sqref="${start}"/></sheetView></sheetViews>`
	].filter(Boolean).join('');
};

/** Последняя строка одного из этих типов, `-1`, если таких нет. */
const findLastRow = (rows: readonly ExcelRow[], types: readonly ExcelRowType[]) => {
	for (let index = rows.length - 1; index >= 0; index--) {
		const type = rows[index]?.type;

		if (type && types.includes(type)) {
			return index;
		}
	}

	return -1;
};

/** Строки под фильтром. Общего итога среди них нет: он не должен пропадать. */
const filteredTypes = [ExcelRowType.Header, ExcelRowType.Data, ExcelRowType.Group, ExcelRowType.GroupTotal];

/** Пишет лист кусками. Возвращает то, что нужно другим частям файла. */
export const writeSheet = async (
	{ columns, rows, pinnedColumns, filter }: ExcelFile,
	styles: ExcelStyles,
	write: (xml: string, isLast: boolean) => void
) => {
	const header = findLastRow(rows, [ExcelRowType.Header]);
	const filterArea = filter && header >= 0 && columns.length
		? [getRef(header, 0), getRef(findLastRow(rows, filteredTypes), columns.length - 1)]
		: null;
	const letters = columns.map((_column, index) => getLetters(index));
	const links = createLinks();
	const merges = createMerges(rows.length, columns.length);
	const readColor = createColorReader();
	const pause = createPause();

	const getCellXml = (content: ExcelCell | ExcelValue, row: ExcelRow, rowColor: string | null, ref: string) => {
		const cell: ExcelCell = isExcelCell(content) ? content : { value: content };
		const body = createContent(cell.value);
		const link = body && getFullLink(cell.href);
		const style = styles.getStyle({
			format: cell.format ?? body?.format,
			color: readColor(cell.color) ?? rowColor,
			bold: cell.bold ?? row.bold,
			align: cell.align,
			wrap: cell.wrap ?? body?.wrap,
			indent: cell.indent,
			isLink: link ? links.add(ref, link) : false
		});

		return body || style ? `<c r="${ref}" s="${String(style)}"${body?.type ?? ''}>${body?.body ?? ''}</c>` : '';
	};

	let xml = [
		'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"',
		' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">',
		getViewXml(header + 1, Math.min(pinnedColumns, columns.length)),
		columns.length ? `<cols>${columns.map(getColumnXml).join('')}</cols>` : '',
		'<sheetData>'
	].join('');

	for (const [index, row] of rows.entries()) {
		const rowColor = readColor(row.color);

		xml += `<row r="${String(index + 1)}">`;

		for (const [columnIndex, { id }] of columns.entries()) {
			const content = row.cells[id];

			if (isExcelCell(content)) {
				merges.add(index, columnIndex, content);
			}

			xml += getCellXml(content, row, rowColor, `${letters[columnIndex] ?? ''}${String(index + 1)}`);
		}

		xml += '</row>';

		if (xml.length > chunkLength) {
			write(xml, false);
			xml = '';
			await pause();
		}
	}

	// порядок частей листа задан форматом
	write([
		xml,
		'</sheetData>',
		filterArea ? `<autoFilter ref="${filterArea.join(':')}"/>` : '',
		merges.toXml(),
		links.toXml(),
		'</worksheet>'
	].join(''), true);

	return { filterArea, links: links.getAddresses() };
};
