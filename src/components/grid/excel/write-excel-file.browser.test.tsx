import { unzipSync } from 'fflate';
import { expect, test } from 'vitest';

import { type ExcelFile, ExcelRowType } from './excel-file';
import { writeExcelFile } from './write-excel-file';

interface WorkbookReader {
	files: Record<string, Uint8Array>;
	xml: (path: string) => Document;
	text: (path: string) => string;
}

interface StylesReader {
	xfs: Element[];
	fonts: Element[];
	fills: Element[];
	numFmts: Map<string, string>;
}

const readWorkbook = async (blob: Blob): Promise<WorkbookReader> => {
	const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
	const decoder = new TextDecoder();
	const text = (path: string) => {
		const part = files[path];

		if (!part) {
			throw new Error(`Нет части ${path}`);
		}

		return decoder.decode(part);
	};
	return {
		files,
		xml: (path: string) => new DOMParser().parseFromString(text(path), 'application/xml'),
		text
	};
};

const makeFile = (overrides: Partial<ExcelFile>): ExcelFile => ({
	name: 'report',
	sheetName: 'Лист',
	columns: [
		{ id: 'a', width: 120 },
		{ id: 'b', width: 120 },
		{ id: 'c', width: 120 }
	],
	rows: [],
	pinnedColumns: 0,
	filter: false,
	...overrides
});

const writeBook = async (overrides: Partial<ExcelFile>) => readWorkbook(await writeExcelFile(makeFile(overrides)));

const readCells = (sheet: Document) => {
	const cells = new Map<string, Element>();

	for (const cell of sheet.getElementsByTagName('c')) {
		const ref = cell.getAttribute('r');

		if (ref) {
			cells.set(ref, cell);
		}
	}

	return cells;
};

const requireElement = (parent: Document | Element, tag: string) => {
	const element = parent.getElementsByTagName(tag)[0];

	if (!element) {
		throw new Error(`Нет элемента ${tag}`);
	}

	return element;
};

const requireCell = (cells: Map<string, Element>, ref: string) => {
	const cell = cells.get(ref);

	if (!cell) {
		throw new Error(`Нет ячейки ${ref}`);
	}

	return cell;
};

const readStyles = (book: WorkbookReader): StylesReader => ({
	xfs: Array.from(requireElement(book.xml('xl/styles.xml'), 'cellXfs').children),
	fonts: Array.from(requireElement(book.xml('xl/styles.xml'), 'fonts').children),
	fills: Array.from(requireElement(book.xml('xl/styles.xml'), 'fills').children),
	numFmts: new Map([...book.xml('xl/styles.xml').getElementsByTagName('numFmt')].map((item) => [
		item.getAttribute('numFmtId') ?? '',
		item.getAttribute('formatCode') ?? ''
	]))
});

const getXf = (styles: StylesReader, cell: Element) => {
	const xf = styles.xfs[Number(cell.getAttribute('s') ?? '0')];

	if (!xf) {
		throw new Error('Нет xf');
	}

	return xf;
};

const getFont = (styles: StylesReader, xf: Element) => {
	const font = styles.fonts[Number(xf.getAttribute('fontId') ?? '0')];

	if (!font) {
		throw new Error('Нет шрифта');
	}

	return font;
};

const getFillRgb = (styles: StylesReader, xf: Element) => {
	const fillId = Number(xf.getAttribute('fillId') ?? '0');

	if (fillId === 0) {
		return null;
	}

	const fill = styles.fills[fillId];

	if (!fill) {
		throw new Error('Нет заливки');
	}

	return fill.getElementsByTagName('fgColor')[0]?.getAttribute('rgb') ?? null;
};

const getFontColor = (styles: StylesReader, xf: Element) => (
	getFont(styles, xf).getElementsByTagName('color')[0]?.getAttribute('rgb') ?? null
);

const getFormatCode = (styles: StylesReader, xf: Element) => {
	const numFmtId = Number(xf.getAttribute('numFmtId') ?? '0');

	return numFmtId === 0 ? null : styles.numFmts.get(String(numFmtId)) ?? null;
};

const getRId = (element: Element) => (
	element.getAttribute('r:id')
	?? element.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id')
);

test('GX-3: числа, булевы значения и даты пишутся настоящими значениями', async () => {
	const book = await writeBook({
		columns: [
			{ id: 'number', width: 120 },
			{ id: 'flag', width: 120 },
			{ id: 'date', width: 120 }
		],
		rows: [
			{
				type: ExcelRowType.Header,
				cells: { number: 'Число', flag: 'Флаг', date: 'Дата' }
			},
			{
				type: ExcelRowType.Data,
				cells: { number: 42.5, flag: true, date: new Date(2026, 0, 1, 0, 0) }
			},
			{
				type: ExcelRowType.Data,
				cells: { number: undefined, flag: false, date: new Date(2026, 0, 1, 18, 0) }
			},
			{
				type: ExcelRowType.Data,
				cells: { number: Number.NaN, flag: Number.POSITIVE_INFINITY }
			}
		]
	});
	const sheet = book.xml('xl/worksheets/sheet1.xml');
	const cells = readCells(sheet);
	const header = requireCell(cells, 'A1');
	const number = requireCell(cells, 'A2');
	const boolTrue = requireCell(cells, 'B2');
	const boolFalse = requireCell(cells, 'B3');
	const date = requireCell(cells, 'C2');
	const dateTime = requireCell(cells, 'C3');
	const styles = readStyles(book);

	expect(header.getAttribute('t')).toBe('inlineStr');
	expect(requireElement(header, 't').textContent).toBe('Число');
	expect(number.getAttribute('t')).toBeNull();
	expect(requireElement(number, 'v').textContent).toBe('42.5');
	expect(boolTrue.getAttribute('t')).toBe('b');
	expect(requireElement(boolTrue, 'v').textContent).toBe('1');
	expect(boolFalse.getAttribute('t')).toBe('b');
	expect(requireElement(boolFalse, 'v').textContent).toBe('0');
	expect(requireElement(date, 'v').textContent).toBe('46023');
	expect(getFormatCode(styles, getXf(styles, date))).toBe('dd.mm.yyyy');
	expect(requireElement(dateTime, 'v').textContent).toBe('46023.75');
	expect(getFormatCode(styles, getXf(styles, dateTime))).toBe('dd.mm.yyyy hh:mm');
	expect(cells.has('A3')).toBe(false);
	expect(cells.has('A4')).toBe(false);
});

test('GX-4: дата до марта 1900 и неверная дата остаются текстом', async () => {
	const earlyYear = new Date(0);

	earlyYear.setFullYear(26, 0, 1);
	earlyYear.setHours(0, 0, 0, 0);

	const book = await writeBook({
		columns: [
			{ id: 'old', width: 120 },
			{ id: 'boundary', width: 120 },
			{ id: 'early', width: 120 },
			{ id: 'invalid', width: 120 }
		],
		rows: [
			{
				type: ExcelRowType.Header,
				cells: { old: 'Старая', boundary: 'Граница', early: 'Год', invalid: 'Неверная' }
			},
			{
				type: ExcelRowType.Data,
				cells: {
					old: new Date(1900, 1, 28, 0, 0),
					boundary: new Date(1900, 2, 1, 0, 0),
					early: earlyYear,
					invalid: new Date(Number.NaN)
				}
			}
		]
	});
	const sheet = book.xml('xl/worksheets/sheet1.xml');
	const cells = readCells(sheet);
	const oldDate = requireCell(cells, 'A2');
	const boundary = requireCell(cells, 'B2');
	const early = requireCell(cells, 'C2');

	expect(oldDate.getAttribute('t')).toBe('inlineStr');
	expect(requireElement(oldDate, 't').textContent).toBe('28.02.1900');
	expect(boundary.getAttribute('t')).toBeNull();
	expect(requireElement(boundary, 'v').textContent).toBe('61');
	expect(early.getAttribute('t')).toBe('inlineStr');
	expect(requireElement(early, 't').textContent).toBe('01.01.0026');
	expect(cells.has('D2')).toBe(false);
});

test('GX-6: относительная ссылка становится полной, а javascript: остаётся текстом', async () => {
	const longHref = `https://example.test/${'a'.repeat(2100)}`;
	const book = await writeBook({
		columns: [
			{ id: 'first', width: 120 },
			{ id: 'second', width: 120 },
			{ id: 'bad', width: 120 },
			{ id: 'long', width: 120 }
		],
		rows: [
			{
				type: ExcelRowType.Data,
				cells: {
					first: { value: 'Документ', href: '/docs/report' },
					second: { value: 'Ещё раз', href: '/docs/report' },
					bad: { value: 'Код', href: 'javascript:alert(1)' },
					long: { value: 'Длинная', href: longHref }
				}
			}
		]
	});
	const sheet = book.xml('xl/worksheets/sheet1.xml');
	const cells = readCells(sheet);
	const styles = readStyles(book);
	const hyperlinks = [...sheet.getElementsByTagName('hyperlink')];
	const expected = new URL('/docs/report', document.baseURI).href;
	const firstCell = requireCell(cells, 'A1');
	const badCell = requireCell(cells, 'C1');

	expect(hyperlinks).toHaveLength(2);
	expect(hyperlinks[0]?.getAttribute('ref')).toBe('A1');
	expect(hyperlinks[1]?.getAttribute('ref')).toBe('B1');
	expect(getRId(hyperlinks[0] as Element)).toBeTruthy();
	expect(getRId(hyperlinks[0] as Element)).toBe(getRId(hyperlinks[1] as Element));
	expect(hyperlinks.some((link) => link.getAttribute('ref') === 'C1')).toBe(false);
	expect(hyperlinks.some((link) => link.getAttribute('ref') === 'D1')).toBe(false);
	expect(requireElement(firstCell, 't').textContent).toBe('Документ');
	expect(badCell.getAttribute('t')).toBe('inlineStr');
	expect(requireElement(badCell, 't').textContent).toBe('Код');
	expect(getFont(styles, getXf(styles, firstCell)).getElementsByTagName('u')).toHaveLength(1);
	expect(getFontColor(styles, getXf(styles, firstCell))).toBe('FF0563C1');
	expect(getFontColor(styles, getXf(styles, badCell))).toBeNull();

	const rels = book.xml('xl/worksheets/_rels/sheet1.xml.rels');
	const relationships = rels.getElementsByTagName('Relationship');

	expect(relationships).toHaveLength(1);
	expect(relationships[0]?.getAttribute('Target')).toBe(expected);
	expect(relationships[0]?.getAttribute('TargetMode')).toBe('External');
});

test('GX-6: без ссылок часть связей листа не создаётся', async () => {
	const book = await writeBook({
		rows: [{ type: ExcelRowType.Data, cells: { a: 'просто текст' } }]
	});

	expect(book.files['xl/worksheets/_rels/sheet1.xml.rels']).toBeUndefined();
});

test('GX-7: rgba() и oklch() дают заливку и контрастный текст', async () => {
	const book = await writeBook({
		columns: [
			{ id: 'a', width: 120 },
			{ id: 'b', width: 120 },
			{ id: 'c', width: 120 },
			{ id: 'd', width: 120 }
		],
		rows: [
			{
				type: ExcelRowType.Data,
				cells: {
					a: { value: 'раз', color: 'rgba(1, 3, 5, 0.5)' },
					b: { value: 'два', color: 'oklch(0.3 0.1 20)' },
					c: { value: 'три', color: 'rgba(1, 3, 5, 0.5)' },
					d: { value: 'четыре', color: '#FFFFFF' }
				}
			}
		]
	});
	const sheet = book.xml('xl/worksheets/sheet1.xml');
	const cells = readCells(sheet);
	const styles = readStyles(book);
	const firstXf = getXf(styles, requireCell(cells, 'A1'));
	const darkXf = getXf(styles, requireCell(cells, 'B1'));
	const lightXf = getXf(styles, requireCell(cells, 'D1'));

	expect(getFillRgb(styles, firstXf)).toBe('FF808182');
	expect(getFontColor(styles, firstXf)).toBe('FF000000');
	expect(getFillRgb(styles, darkXf)).toMatch(/^FF[0-9A-F]{6}$/);
	expect(getFillRgb(styles, darkXf)).not.toBe('FFFFFFFF');
	expect(getFontColor(styles, darkXf)).toBe('FFFFFFFF');
	expect(getFillRgb(styles, lightXf)).toBe('FFFFFFFF');
	expect(getFontColor(styles, lightXf)).toBe('FF000000');
	expect(requireCell(cells, 'A1').getAttribute('s')).toBe(requireCell(cells, 'C1').getAttribute('s'));
	expect(requireCell(cells, 'B1').getAttribute('s')).not.toBe(requireCell(cells, 'A1').getAttribute('s'));
});

test.for([
	['#ff0800', 'FF000000'],
	['#0000ff', 'FFFFFFFF'],
	['#4a4a4a', 'FFFFFFFF'],
	['#4c4c4c', 'FF000000']
] as const)('GX-7: на заливке %s текст %s, как в самом гриде', async ([color, expected]) => {
	const book = await writeBook({ rows: [{ type: ExcelRowType.Data, cells: { a: { value: 'раз', color } } }] });
	const styles = readStyles(book);

	expect(getFontColor(styles, getXf(styles, requireCell(readCells(book.xml('xl/worksheets/sheet1.xml')), 'A1')))).toBe(expected);
});

test('GX-7: цвет и жирный строки действуют на все колонки, ячейка важнее', async () => {
	const book = await writeBook({
		rows: [
			{
				type: ExcelRowType.Data,
				color: '#000000',
				bold: true,
				cells: {
					a: 'без вида',
					b: { value: 'свой', color: '#FFFFFF', bold: false }
				}
			}
		]
	});
	const sheet = book.xml('xl/worksheets/sheet1.xml');
	const cells = readCells(sheet);
	const styles = readStyles(book);
	const inherited = requireCell(cells, 'A1');
	const own = requireCell(cells, 'B1');
	const empty = requireCell(cells, 'C1');

	expect(getFillRgb(styles, getXf(styles, inherited))).toBe('FF000000');
	expect(getFontColor(styles, getXf(styles, inherited))).toBe('FFFFFFFF');
	expect(getFont(styles, getXf(styles, inherited)).getElementsByTagName('b')).toHaveLength(1);
	expect(getFillRgb(styles, getXf(styles, own))).toBe('FFFFFFFF');
	expect(getFontColor(styles, getXf(styles, own))).toBe('FF000000');
	expect(getFont(styles, getXf(styles, own)).getElementsByTagName('b')).toHaveLength(0);
	expect(empty.children).toHaveLength(0);
	expect(empty.getAttribute('s')).toBe(inherited.getAttribute('s'));
});

test('GX-7: ссылка на залитой ячейке берёт цвет текста заливки', async () => {
	const book = await writeBook({
		rows: [
			{
				type: ExcelRowType.Data,
				cells: {
					a: { value: 'Ссылка', href: '/guide', color: '#000000' }
				}
			}
		]
	});
	const sheet = book.xml('xl/worksheets/sheet1.xml');
	const styles = readStyles(book);
	const cell = requireCell(readCells(sheet), 'A1');
	const font = getFont(styles, getXf(styles, cell));

	expect(font.getElementsByTagName('u')).toHaveLength(1);
	expect(getFontColor(styles, getXf(styles, cell))).toBe('FFFFFFFF');
});

test('GX-9: закрепляет строки по последнюю шапку включительно', async () => {
	const book = await writeBook({
		rows: [
			{ cells: { a: 'Страница' } },
			{ type: ExcelRowType.Header, cells: { a: 'Колонка' } },
			{ type: ExcelRowType.Data, cells: { a: '1' } }
		]
	});
	const sheet = book.xml('xl/worksheets/sheet1.xml');
	const pane = sheet.getElementsByTagName('pane')[0];
	const selection = sheet.getElementsByTagName('selection')[0];

	expect(pane?.getAttribute('ySplit')).toBe('2');
	expect(pane?.getAttribute('xSplit')).toBeNull();
	expect(pane?.getAttribute('topLeftCell')).toBe('A3');
	expect(pane?.getAttribute('activePane')).toBe('bottomLeft');
	expect(pane?.getAttribute('state')).toBe('frozen');
	expect(selection?.getAttribute('pane')).toBe('bottomLeft');
	expect(selection?.getAttribute('activeCell')).toBe('A3');
});

test('GX-9: закрепляет только колонки', async () => {
	const book = await writeBook({
		pinnedColumns: 2,
		rows: [
			{ type: ExcelRowType.Data, cells: { a: '1', b: '2', c: '3' } }
		]
	});
	const sheet = book.xml('xl/worksheets/sheet1.xml');
	const pane = sheet.getElementsByTagName('pane')[0];
	const selection = sheet.getElementsByTagName('selection')[0];

	expect(pane?.getAttribute('xSplit')).toBe('2');
	expect(pane?.getAttribute('ySplit')).toBeNull();
	expect(pane?.getAttribute('topLeftCell')).toBe('C1');
	expect(pane?.getAttribute('activePane')).toBe('topRight');
	expect(pane?.getAttribute('state')).toBe('frozen');
	expect(selection?.getAttribute('pane')).toBe('topRight');
	expect(selection?.getAttribute('activeCell')).toBe('C1');
});

test('GX-9: закрепляет и строки, и колонки', async () => {
	const book = await writeBook({
		pinnedColumns: 1,
		rows: [
			{ type: ExcelRowType.Header, cells: { a: 'A', b: 'B', c: 'C' } },
			{ type: ExcelRowType.Data, cells: { a: '1' } }
		]
	});
	const sheet = book.xml('xl/worksheets/sheet1.xml');
	const pane = sheet.getElementsByTagName('pane')[0];
	const selection = sheet.getElementsByTagName('selection')[0];

	expect(pane?.getAttribute('xSplit')).toBe('1');
	expect(pane?.getAttribute('ySplit')).toBe('1');
	expect(pane?.getAttribute('topLeftCell')).toBe('B2');
	expect(pane?.getAttribute('activePane')).toBe('bottomRight');
	expect(pane?.getAttribute('state')).toBe('frozen');
	expect(selection?.getAttribute('pane')).toBe('bottomRight');
	expect(selection?.getAttribute('activeCell')).toBe('B2');
});

test('GX-9: без закрепления pane не пишется', async () => {
	const book = await writeBook({
		rows: [{ type: ExcelRowType.Data, cells: { a: '1' } }]
	});
	const sheet = book.xml('xl/worksheets/sheet1.xml');

	expect(sheet.getElementsByTagName('pane')).toHaveLength(0);
});

test('GX-9: автофильтр идёт от последней шапки до итогов группы, без total', async () => {
	const book = await writeBook({
		sheetName: "Отчёт'ы",
		filter: true,
		rows: [
			{ cells: { a: 'Страница', b: 'над', c: 'шапкой' } },
			{ type: ExcelRowType.Header, cells: { a: 'A', b: 'B', c: 'C' } },
			{ type: ExcelRowType.Header, cells: { a: 'A2', b: 'B2', c: 'C2' } },
			{ type: ExcelRowType.Data, cells: { a: '1', b: '2', c: '3' } },
			{ type: ExcelRowType.Data, cells: { a: '4', b: '5', c: '6' } },
			{ type: ExcelRowType.GroupTotal, cells: { a: 'итог' } },
			{ type: ExcelRowType.Total, cells: { a: 'всего' } }
		]
	});
	const sheet = book.xml('xl/worksheets/sheet1.xml');
	const workbook = book.xml('xl/workbook.xml');
	const autoFilter = requireElement(sheet, 'autoFilter');
	const definedName = requireElement(workbook, 'definedName');
	const pane = sheet.getElementsByTagName('pane')[0];

	expect(autoFilter.getAttribute('ref')).toBe('A3:C6');
	expect(definedName.getAttribute('name')).toBe('_xlnm._FilterDatabase');
	expect(definedName.getAttribute('localSheetId')).toBe('0');
	expect(definedName.getAttribute('hidden')).toBe('1');
	expect(definedName.textContent).toBe("'Отчёт''ы'!$A$3:$C$6");
	expect(requireElement(workbook, 'sheet').getAttribute('name')).toBe("Отчёт'ы");
	expect(pane?.getAttribute('ySplit')).toBe('3');
});

test('GX-9: без строк данных автофильтр только на шапке', async () => {
	const book = await writeBook({
		filter: true,
		rows: [
			{ cells: { a: 'Страница' } },
			{ type: ExcelRowType.Header, cells: { a: 'A', b: 'B', c: 'C' } },
			{ type: ExcelRowType.Total, cells: { a: 'итого' } }
		]
	});
	const sheet = book.xml('xl/worksheets/sheet1.xml');
	const workbook = book.xml('xl/workbook.xml');

	expect(requireElement(sheet, 'autoFilter').getAttribute('ref')).toBe('A2:C2');
	expect(requireElement(workbook, 'definedName').textContent).toBe("'Лист'!$A$2:$C$2");
});

test('GX-9: элементы листа идут строго по схеме', async () => {
	const book = await writeBook({
		filter: true,
		rows: [
			{ type: ExcelRowType.Header, cells: { a: 'A', b: 'B', c: 'C' } },
			{
				type: ExcelRowType.Data,
				cells: {
					a: { value: 'ссылка', href: '/guide', colSpan: 2 },
					c: 'конец'
				}
			}
		]
	});
	const sheet = book.xml('xl/worksheets/sheet1.xml');
	const names = Array.from(sheet.documentElement.children).map((element) => element.localName);

	expect(names).toEqual([
		'sheetViews',
		'cols',
		'sheetData',
		'autoFilter',
		'mergeCells',
		'hyperlinks'
	]);
});

test('GX-12: объединения обрезаются по таблице и не пересекаются', async () => {
	const book = await writeBook({
		rows: [
			{ type: ExcelRowType.Header, cells: { a: 'A', b: 'B', c: 'C' } },
			{
				type: ExcelRowType.Data,
				cells: { a: { value: 'x', colSpan: 5, rowSpan: 2 } }
			},
			{
				type: ExcelRowType.Data,
				cells: { b: { value: 'y', colSpan: 2 } }
			},
			{
				type: ExcelRowType.Data,
				cells: {
					a: { value: 'z', rowSpan: 10 },
					b: { value: 'w', colSpan: 2 }
				}
			},
			{ type: ExcelRowType.Data, cells: { a: 'конец' } }
		]
	});
	const sheet = book.xml('xl/worksheets/sheet1.xml');
	const mergeCells = requireElement(sheet, 'mergeCells');
	const refs = [...mergeCells.getElementsByTagName('mergeCell')].map((item) => item.getAttribute('ref'));

	expect(mergeCells.getAttribute('count')).toBe('3');
	expect(refs).toEqual(['A2:C3', 'A4:A5', 'B4:C4']);
});

test('GX-12: имя листа очищается, а ширина колонки переводится в знаки', async () => {
	const book = await writeBook({
		sheetName: "[]:*?/\\Лист'ы''",
		columns: [
			{ id: 'a', width: 120 },
			{ id: 'b', width: 5 },
			{ id: 'c', width: 5000 }
		],
		rows: [{ type: ExcelRowType.Data, cells: { a: '1' } }]
	});
	const workbook = book.xml('xl/workbook.xml');
	const sheet = book.xml('xl/worksheets/sheet1.xml');
	const cols = [...sheet.getElementsByTagName('col')];

	expect(requireElement(workbook, 'sheet').getAttribute('name')).toBe("Лист'ы");
	expect(cols.map((col) => col.getAttribute('width'))).toEqual(['16.43', '1.00', '255.00']);
	expect(cols.every((col) => col.getAttribute('customWidth') === '1')).toBe(true);

	const emptyBook = await writeBook({
		sheetName: '***',
		columns: [],
		rows: [{ cells: {} }]
	});
	const emptySheet = emptyBook.xml('xl/worksheets/sheet1.xml');

	expect(requireElement(emptyBook.xml('xl/workbook.xml'), 'sheet').getAttribute('name')).toBe('Sheet1');
	expect(emptySheet.getElementsByTagName('cols')).toHaveLength(0);
	expect(emptySheet.getElementsByTagName('mergeCells')).toHaveLength(0);
	expect(emptySheet.getElementsByTagName('hyperlinks')).toHaveLength(0);
});

test('GX-12: все части файла разбираются как XML без ошибок', async () => {
	const book = await writeBook({
		sheetName: 'Проверка',
		filter: true,
		pinnedColumns: 1,
		rows: [
			{ type: ExcelRowType.Header, cells: { a: 'A', b: 'B', c: 'C' } },
			{
				type: ExcelRowType.Data,
				cells: {
					a: { value: 'ссылка', href: 'mailto:user@example.test', color: '#123456' },
					b: { value: 42, format: '0.00' },
					c: 'конец <&>'
				}
			}
		]
	});
	const expectedParts = [
		'[Content_Types].xml',
		'_rels/.rels',
		'xl/_rels/workbook.xml.rels',
		'xl/styles.xml',
		'xl/workbook.xml',
		'xl/worksheets/_rels/sheet1.xml.rels',
		'xl/worksheets/sheet1.xml'
	];

	expect(Object.keys(book.files).sort()).toEqual(expectedParts.sort());

	for (const path of Object.keys(book.files)) {
		const document = book.xml(path);

		expect(document.getElementsByTagName('parsererror')).toHaveLength(0);
		expect(document.documentElement.localName).not.toBe('parsererror');
	}
});

test('GX-14: запрещённые знаки XML убираются, а спецзнаки экранируются', async () => {
	const value = 'A\u0000B\u0007C\u000BD\uFFFE E\uFFFF F\uD800G\uDC00H & < > " \t\r\nX';
	const book = await writeBook({
		rows: [{ type: ExcelRowType.Data, cells: { a: value } }]
	});
	const sheet = book.xml('xl/worksheets/sheet1.xml');
	const raw = book.text('xl/worksheets/sheet1.xml');
	const cell = requireCell(readCells(sheet), 'A1');

	expect(raw).toContain('&amp;');
	expect(raw).toContain('&lt;');
	expect(raw).toContain('&gt;');
	expect(raw).toContain('&quot;');
	expect(cell.getAttribute('t')).toBe('inlineStr');
	expect(requireElement(cell, 't').textContent).toBe('ABCD E FGH & < > " \t\nX');
});

test('GX-14: служебный знак в названии листа не портит файл', async () => {
	const book = await writeBook({
		sheetName: 'Июнь\u0001 и очень длинное название🚌',
		rows: [{ type: ExcelRowType.Data, cells: { a: '1' } }]
	});

	expect(requireElement(book.xml('xl/workbook.xml'), 'sheet').getAttribute('name')).toBe('Июнь и очень длинное название');
});

test('GX-14: служебная последовательность _x0041_ остаётся текстом', async () => {
	const book = await writeBook({
		rows: [{ type: ExcelRowType.Data, cells: { a: '_x0041_ и _x0041_' } }]
	});
	const sheet = book.xml('xl/worksheets/sheet1.xml');
	const cell = requireCell(readCells(sheet), 'A1');

	expect(requireElement(cell, 't').textContent).toBe('_x005F_x0041_ и _x005F_x0041_');
});

test('GX-14: =1+1 пишется как inlineStr, а не формула', async () => {
	const book = await writeBook({
		rows: [{ type: ExcelRowType.Data, cells: { a: '=1+1' } }]
	});
	const sheet = book.xml('xl/worksheets/sheet1.xml');
	const cell = requireCell(readCells(sheet), 'A1');

	expect(cell.getAttribute('t')).toBe('inlineStr');
	expect(cell.getElementsByTagName('f')).toHaveLength(0);
	expect(requireElement(cell, 't').textContent).toBe('=1+1');
});

test('GX-14: длинный текст обрезается до 32767 знаков и не рвёт суррогатную пару', async () => {
	const book = await writeBook({
		columns: [
			{ id: 'a', width: 120 },
			{ id: 'b', width: 120 }
		],
		rows: [
			{
				type: ExcelRowType.Data,
				cells: { a: 'a'.repeat(40000), b: `${'a'.repeat(32766)}😀` }
			}
		]
	});
	const cells = readCells(book.xml('xl/worksheets/sheet1.xml'));
	const plain = requireElement(requireCell(cells, 'A1'), 't').textContent;
	const pair = requireElement(requireCell(cells, 'B1'), 't').textContent;

	expect(plain).toBe('a'.repeat(32767));
	expect(pair).toBe('a'.repeat(32766));
});

test('GX-14: перенос строки сам включает wrap', async () => {
	const book = await writeBook({
		rows: [{ type: ExcelRowType.Data, cells: { a: 'первая\nвторая' } }]
	});
	const cells = readCells(book.xml('xl/worksheets/sheet1.xml'));
	const styles = readStyles(book);
	const alignment = requireElement(getXf(styles, requireCell(cells, 'A1')), 'alignment');

	expect(alignment.getAttribute('vertical')).toBe('top');
	expect(alignment.getAttribute('wrapText')).toBe('1');
});

test('GX-9: колонки после Z подписаны двумя буквами', async () => {
	const columns = Array.from({ length: 53 }, (_, index) => ({ id: String(index), width: 50 }));
	const book = await writeBook({
		columns,
		filter: true,
		rows: [{ type: ExcelRowType.Header, cells: { 25: 'z', 26: 'aa', 52: 'ba' } }]
	});
	const sheet = book.xml('xl/worksheets/sheet1.xml');

	expect([...readCells(sheet).keys()]).toEqual(['Z1', 'AA1', 'BA1']);
	expect(requireElement(sheet, 'autoFilter').getAttribute('ref')).toBe('A1:BA1');
});

test('GX-6: сверх предела Excel ссылки остаются текстом', async () => {
	const rows = Array.from({ length: 65_531 }, () => ({ cells: { a: { value: 1, href: '/a' } } }));
	const book = await writeBook({ columns: [{ id: 'a', width: 50 }], rows });
	const text = book.text('xl/worksheets/sheet1.xml');

	expect(text.match(/<hyperlink /g)).toHaveLength(65_530);
	expect(text).toContain('<c r="A65531" s="0"><v>1</v></c>');
});

test('GX-6: у пустой ячейки ссылки нет', async () => {
	const book = await writeBook({ rows: [{ cells: { a: { value: null, href: '/a' } } }] });

	expect(book.text('xl/worksheets/sheet1.xml')).not.toContain('hyperlink');
});

test('GX-7: вместо непонятного цвета ячейки остаётся цвет строки', async () => {
	const book = await writeBook({
		rows: [
			{ color: '#f59e0b', cells: { a: { value: 1, color: 'var(--color)' }, b: { value: 2, color: 'не цвет' } } },
			{ cells: { a: { value: 3, color: 'var(--color)' }, b: { value: 4, color: '#2563eb' } } }
		]
	});
	const cells = readCells(book.xml('xl/worksheets/sheet1.xml'));
	const styles = readStyles(book);
	const getColors = (ref: string) => {
		const xf = getXf(styles, requireCell(cells, ref));

		return [getFillRgb(styles, xf), getFontColor(styles, xf)];
	};

	expect(getColors('A1')).toEqual(['FFF59E0B', 'FF000000']);
	expect(getColors('B1')).toEqual(['FFF59E0B', 'FF000000']);
	expect(getColors('A2')).toEqual([null, null]);
	expect(getColors('B2')).toEqual(['FF2563EB', 'FF000000']);
});

test('GX-7: цвет из переменной темы тот же, что на странице, прозрачный не закрашивает', async () => {
	const rows = [{ cells: { a: { value: 1, color: 'var(--test-color)' }, b: { value: 2, color: 'transparent' } } }];
	const getFills = async () => {
		const book = await writeBook({ rows });
		const cells = readCells(book.xml('xl/worksheets/sheet1.xml'));
		const styles = readStyles(book);

		return ['A1', 'B1'].map((ref) => getFillRgb(styles, getXf(styles, requireCell(cells, ref))));
	};

	const { childElementCount } = document.body;

	document.documentElement.style.setProperty('--test-color', '#00ff00');
	expect(await getFills()).toEqual(['FF00FF00', null]);
	// тему сменили
	document.documentElement.style.setProperty('--test-color', '#ff0000');
	expect(await getFills()).toEqual(['FFFF0000', null]);
	document.documentElement.style.removeProperty('--test-color');
	expect(document.body.childElementCount).toBe(childElementCount);
});

test('GX-10: отступ вложенной группы ставится вместе со стороной', async () => {
	const book = await writeBook({ rows: [{ cells: { a: { value: 'Минск', indent: 2 } } }] });
	const xf = getXf(readStyles(book), requireCell(readCells(book.xml('xl/worksheets/sheet1.xml')), 'A1'));
	const alignment = requireElement(xf, 'alignment');

	expect(alignment.getAttribute('horizontal')).toBe('left');
	expect(alignment.getAttribute('indent')).toBe('2');
});
