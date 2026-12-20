import '#styles/tokens.css';

import { unzipSync } from 'fflate';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Button } from '#components/button';
import { KitProvider } from '#components/kit-provider';
import { applyTheme } from '#storybook/themes';

import {
	type DataColumn,
	type ExcelFile,
	ExcelRowType,
	type GridColumnsState,
	type GridQuery,
	SortDirection,
	useGridExcel
} from '../index';

interface Row {
	id: number;
	client: string;
	amount: number | null;
}

const rows: Row[] = [
	{ id: 1, client: 'Анна', amount: 10 },
	{ id: 2, client: 'Борис', amount: 20 }
];

const columns: Array<DataColumn<Row>> = [
	{ type: 'id', field: 'id', title: 'Id' },
	{ type: 'text', field: 'client', title: 'Клиент' },
	{ type: 'number', field: 'amount', title: 'Сумма', decimals: 2, total: true }
];

interface ExcelExampleProps<T> {
	fileName?: string | undefined;
	columns: ReadonlyArray<DataColumn<T>>;
	columnsState?: GridColumnsState | undefined;
	groups?: GridQuery['groups'];
	loadRows: () => readonly T[] | Promise<readonly T[]>;
	edit?: ((file: ExcelFile) => void | Promise<void>) | undefined;
	onError?: ((error: unknown) => void) | undefined;
}

function ExcelExample<T>({
	fileName = 'Отчёт',
	columns: givenColumns,
	columnsState,
	groups,
	loadRows,
	edit,
	onError
}: ExcelExampleProps<T>) {
	const { saving, save } = useGridExcel<T>({
		fileName,
		columns: givenColumns,
		columnsState,
		groups,
		loadRows,
		edit,
		onError
	});

	return (
		<div>
			<span data-testid='saving'>{saving ? 'saving' : 'idle'}</span>
			<Button onClick={save}>Выгрузить в Excel</Button>
		</div>
	);
}

interface Download {
	name: string;
	blob: Blob;
}

const captureDownloads = () => {
	const downloads: Download[] = [];
	let current: Blob | null = null;

	vi.spyOn(URL, 'createObjectURL').mockImplementation((value) => {
		if (!(value instanceof Blob)) {
			throw new Error('Ждали Blob');
		}

		current = value;

		return 'blob:report';
	});
	vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
		if (current) {
			downloads.push({ name: this.download, blob: current });
			current = null;
		}
	});
	vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);

	return downloads;
};

const readWorkbook = async (blob: Blob) => {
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
		text,
		xml: (path: string) => new DOMParser().parseFromString(text(path), 'application/xml')
	};
};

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

const cellText = (cells: Map<string, Element>, ref: string) => {
	const cell = cells.get(ref);

	if (!cell) {
		throw new Error(`Нет ячейки ${ref}`);
	}

	return cell.getElementsByTagName('t')[0]?.textContent ?? cell.getElementsByTagName('v')[0]?.textContent ?? null;
};

const requireElement = (parent: Document | Element, tag: string) => {
	const element = parent.getElementsByTagName(tag)[0];

	if (!element) {
		throw new Error(`Нет элемента ${tag}`);
	}

	return element;
};

const savingText = () => page.getByTestId('saving').element().textContent;

beforeEach(() => {
	applyTheme('classic');
});

test('GX-12: edit добавляет строки до и после, меняет имя и ячейку, автофильтр и закрепление на шапке', async () => {
	const downloads = captureDownloads();
	const edit = vi.fn((file: ExcelFile) => {
		file.name = 'Правка';
		file.rows.unshift({ cells: { id: 'До', client: 'Своя', amount: 0 } });
		file.rows.push({ cells: { id: 'После', client: 'Своя', amount: 0 } });
		const data = file.rows.find(({ type }) => type === ExcelRowType.Data);

		if (data) {
			data.cells.client = 'Изменён';
		}
	});

	await render(
		<ExcelExample
			columns={columns}
			columnsState={{ pinned: { id: true } }}
			loadRows={() => rows}
			edit={edit}
		/>
	);
	await userEvent.click(page.getByRole('button', { name: 'Выгрузить в Excel' }));
	await expect.poll(() => downloads.length).toBe(1);

	const [download] = downloads;

	if (!download) {
		throw new Error('Нет файла');
	}

	expect(download.name).toBe('Правка.xlsx');

	const book = await readWorkbook(download.blob);
	const sheet = book.xml('xl/worksheets/sheet1.xml');
	const workbook = book.xml('xl/workbook.xml');
	const cells = readCells(sheet);
	const pane = sheet.getElementsByTagName('pane')[0];

	expect(cellText(cells, 'A1')).toBe('До');
	expect(cellText(cells, 'C1')).toBe('0');
	expect(cellText(cells, 'A2')).toBe('Id');
	expect(cellText(cells, 'B2')).toBe('Клиент');
	expect(cellText(cells, 'C2')).toBe('Сумма');
	expect(cellText(cells, 'A3')).toBe('1');
	expect(cellText(cells, 'B3')).toBe('Изменён');
	expect(cellText(cells, 'C3')).toBe('10');
	expect(cellText(cells, 'B4')).toBe('Борис');
	expect(cellText(cells, 'C5')).toBe('30');
	expect(cellText(cells, 'A6')).toBe('После');
	expect(requireElement(sheet, 'autoFilter').getAttribute('ref')).toBe('A2:C4');
	expect(requireElement(workbook, 'definedName').textContent).toBe("'Лист'!$A$2:$C$4");
	expect(pane?.getAttribute('xSplit')).toBe('1');
	expect(pane?.getAttribute('ySplit')).toBe('2');
	expect(pane?.getAttribute('topLeftCell')).toBe('B3');
});

test('GX-13: знаки, запрещённые в имени файла, заменяются на _', async () => {
	const downloads = captureDownloads();

	await render(
		<ExcelExample
			fileName='Отчёт 01/02: "план"'
			columns={columns}
			loadRows={() => rows}
		/>
	);
	await userEvent.click(page.getByRole('button', { name: 'Выгрузить в Excel' }));
	await expect.poll(() => downloads.length).toBe(1);

	expect(downloads[0]?.name).toBe('Отчёт 01_02_ _план_.xlsx');
});

test('GX-13: .xlsx в конце имени не удваивается', async () => {
	const downloads = captureDownloads();

	await render(
		<ExcelExample
			fileName='Готовый.xlsx'
			columns={columns}
			loadRows={() => rows}
		/>
	);
	await userEvent.click(page.getByRole('button', { name: 'Выгрузить в Excel' }));
	await expect.poll(() => downloads.length).toBe(1);

	expect(downloads[0]?.name).toBe('Готовый.xlsx');
});

test('GX-16: двойной клик грузит строки один раз, saving до конца и false после', async () => {
	const downloads = captureDownloads();
	let resolveRows: (value: readonly Row[]) => void = () => undefined;
	let resolveEdit: () => void = () => undefined;
	const loadRows = vi.fn(() => new Promise<readonly Row[]>((resolve) => {
		resolveRows = resolve;
	}));
	const edit = vi.fn(() => new Promise<void>((resolve) => {
		resolveEdit = resolve;
	}));

	await render(<ExcelExample columns={columns} loadRows={loadRows} edit={edit}/>);

	const button = page.getByRole('button', { name: 'Выгрузить в Excel' });

	await userEvent.dblClick(button);
	await expect.poll(savingText).toBe('saving');
	expect(loadRows).toHaveBeenCalledTimes(1);

	await userEvent.click(button);
	expect(loadRows).toHaveBeenCalledTimes(1);

	resolveRows(rows);
	await expect.poll(() => edit.mock.calls.length).toBe(1);
	expect(savingText()).toBe('saving');

	await userEvent.click(button);
	expect(loadRows).toHaveBeenCalledTimes(1);

	resolveEdit();
	await expect.poll(() => downloads.length).toBe(1);
	await expect.poll(savingText).toBe('idle');
	expect(loadRows).toHaveBeenCalledTimes(1);
});

test('GX-17: ошибка loadRows приходит в onError, файла нет, вторая попытка проходит', async () => {
	const downloads = captureDownloads();
	const onError = vi.fn();
	const failure = new Error('Нет связи');
	let fail = true;
	const loadRows = vi.fn(() => {
		if (fail) {
			fail = false;

			return Promise.reject(failure);
		}

		return Promise.resolve(rows);
	});

	await render(<ExcelExample columns={columns} loadRows={loadRows} onError={onError}/>);

	const button = page.getByRole('button', { name: 'Выгрузить в Excel' });

	await userEvent.click(button);
	await expect.poll(() => onError.mock.calls.length).toBe(1);
	expect(onError).toHaveBeenCalledWith(failure);
	expect(downloads).toHaveLength(0);
	await expect.poll(savingText).toBe('idle');

	await userEvent.click(button);
	await expect.poll(() => downloads.length).toBe(1);
	expect(downloads[0]?.name).toBe('Отчёт.xlsx');
	expect(loadRows).toHaveBeenCalledTimes(2);
	expect(onError).toHaveBeenCalledTimes(1);
});

test('GX-17: ошибка edit приходит в onError, файла нет, вторая попытка проходит', async () => {
	const downloads = captureDownloads();
	const onError = vi.fn();
	const failure = new Error('Правка не удалась');
	let fail = true;
	const edit = vi.fn(() => {
		if (fail) {
			fail = false;

			return Promise.reject(failure);
		}

		return Promise.resolve();
	});

	await render(<ExcelExample columns={columns} loadRows={() => rows} edit={edit} onError={onError}/>);

	const button = page.getByRole('button', { name: 'Выгрузить в Excel' });

	await userEvent.click(button);
	await expect.poll(() => onError.mock.calls.length).toBe(1);
	expect(onError).toHaveBeenCalledWith(failure);
	expect(downloads).toHaveLength(0);
	await expect.poll(savingText).toBe('idle');

	await userEvent.click(button);
	await expect.poll(() => downloads.length).toBe(1);
	expect(edit).toHaveBeenCalledTimes(2);
	expect(onError).toHaveBeenCalledTimes(1);
});

test('GX-13: без имени файл называется Excel.xlsx', async () => {
	const downloads = captureDownloads();

	await render(<ExcelExample fileName=' .xlsx' columns={columns} loadRows={() => rows}/>);
	await userEvent.click(page.getByRole('button', { name: 'Выгрузить в Excel' }));
	await expect.poll(() => downloads.length).toBe(1);

	expect(downloads[0]?.name).toBe('Excel.xlsx');
});

test('GX-10: группы те же, что в query, язык берётся из KitProvider', async () => {
	const downloads = captureDownloads();

	await render(
		<KitProvider locale='en'>
			<ExcelExample
				columns={columns}
				groups={[{ columnId: 'client', direction: SortDirection.Asc }]}
				loadRows={() => rows}
			/>
		</KitProvider>
	);
	await userEvent.click(page.getByRole('button', { name: 'Выгрузить в Excel' }));
	await expect.poll(() => downloads.length).toBe(1);

	const book = await readWorkbook((downloads[0] as Download).blob);

	expect(requireElement(book.xml('xl/workbook.xml'), 'sheet').getAttribute('name')).toBe('Sheet');
	expect(cellText(readCells(book.xml('xl/worksheets/sheet1.xml')), 'A2')).toBe('Анна total: 1');
});
