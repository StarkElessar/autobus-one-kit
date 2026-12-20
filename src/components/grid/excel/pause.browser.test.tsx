import { expect, test, vi } from 'vitest';

import { createExcelFile } from './create-excel-file';
import { ExcelRowType } from './excel-file';
import { writeExcelFile } from './write-excel-file';

/** Сколько раз браузер получил управление, пока шла работа. Часы ускорены: передышка нужна при каждой проверке. */
const countTicks = async (work: () => Promise<unknown>) => {
	const { port1, port2 } = new MessageChannel();
	let ticks = 0;
	let time = 0;

	vi.spyOn(performance, 'now').mockImplementation(() => time += 100);
	port1.onmessage = () => {
		ticks += 1;
		port2.postMessage(null);
	};
	port2.postMessage(null);
	await work();
	port1.close();

	return ticks;
};

test('GX-15: пока строки переводятся в ячейки, страница отвечает', async () => {
	const columns = [{ id: 'a', title: 'A', cell: (row: number) => row }];

	expect(await countTicks(() => createExcelFile({ name: 'report', columns, rows: [1, 2, 3] }))).toBeGreaterThan(1);
});

test('GX-15: во время записи страница отвечает', async () => {
	const rows = Array.from({ length: 10 }, () => ({ type: ExcelRowType.Data, cells: { a: 'а'.repeat(30_000) } }));

	expect(await countTicks(() => writeExcelFile({
		name: 'report',
		sheetName: 'Лист',
		columns: [{ id: 'a', width: 100 }],
		rows,
		pinnedColumns: 0,
		filter: false
	}))).toBeGreaterThan(1);
});
