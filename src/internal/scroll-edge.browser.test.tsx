import '#styles/tokens.css';

import type { ReactNode } from 'react';
import { expect, test } from 'vitest';
import { render } from 'vitest-browser-react';

import { type DataColumn, DataGrid } from '#components/grid';
import { Scheduler } from '#components/scheduler';
import { Timeline } from '#components/timeline';
import { TreeList } from '#components/tree-list';

interface Row {
	id: number;
	name: string;
}

const makeRows = (count: number): Row[] => Array.from({ length: count }, (_, id) => ({ id, name: `Запись ${String(id)}` }));
const columns: Array<DataColumn<Row>> = [{ type: 'text', field: 'name', title: 'Название', width: 2000 }];
const base = new Date(2026, 11, 24);
const getKey = (row: Row) => row.id;
const getNull = () => null;
const schedule = { events: [], getEventKey: getKey, getStart: () => base, getEnd: () => base, defaultDate: base };

const components: Array<[title: string, render: (rows: Row[]) => ReactNode, selector: string]> = [
	['GT-17: DataGrid', (rows) => <DataGrid rows={rows} columns={columns} getRowKey={getKey}/>, 'div:has(> table)'],
	[
		'GT-17: TreeList',
		(rows) => <TreeList rows={rows} columns={columns} getRowKey={getKey} getParentKey={getNull}/>,
		'div:has(> table)'
	],
	[
		'TM-16: Timeline',
		(rows) => <Timeline {...schedule} rows={rows} getRowKey={getKey} renderRow={(row) => row.name} getEventRow={getKey}/>,
		'[data-timeline-scroller]'
	],
	['SH-20: Scheduler', () => <Scheduler {...schedule} defaultView='week'/>, '[data-scheduler-scroller]']
];

/** Правила, которые применит только Safari: тесты идут в Chrome. */
const getSafariStyles = (element: Element) => [...document.styleSheets]
	.flatMap(({ cssRules }) => [...cssRules])
	.filter((rule) => rule instanceof CSSSupportsRule && rule.conditionText.includes('-apple-system-body'))
	.flatMap((rule) => [...(rule as CSSSupportsRule).cssRules])
	.filter((rule) => rule instanceof CSSStyleRule)
	.filter(({ selectorText }) => element.matches(selectorText));

const getSafariBehavior = (selector: string) =>
	getSafariStyles(document.querySelector(selector) as Element).map(({ style }) => style.overscrollBehaviorY);

for (const [title, renderNode, selector] of components) {
	test(`${title} не отскакивает от края, а без прокрутки вверх и вниз не мешает листать страницу`, async () => {
		const box = (blockSize: number, count: number) => <div style={{ blockSize, inlineSize: 800 }}>{renderNode(makeRows(count))}</div>;
		const { rerender } = await render(box(400, 40));
		const { overscrollBehaviorX, overscrollBehaviorY } = getComputedStyle(document.querySelector(selector) as Element);

		expect(overscrollBehaviorX).toBe('none');
		// вне Safari отскока нет, и колесо мыши у края переходит странице
		expect(overscrollBehaviorY).toBe('auto');
		await expect.poll(() => getSafariBehavior(selector)).toEqual(['none']);

		await rerender(box(4000, 40));
		await expect.poll(() => getSafariBehavior(selector)).toEqual([]);

		await rerender(box(400, 40));
		await expect.poll(() => getSafariBehavior(selector)).toEqual(['none']);
	});
}

test('GT-17: после фильтра строк мало, и широкий грид отдаёт прокрутку странице', async () => {
	const grid = (count: number) => (
		<div style={{ blockSize: 400, inlineSize: 800 }}>
			<DataGrid rows={makeRows(count)} columns={columns} getRowKey={getKey}/>
		</div>
	);
	const { rerender } = await render(grid(40));

	await expect.poll(() => getSafariBehavior('div:has(> table)')).toEqual(['none']);
	await rerender(grid(2));
	await expect.poll(() => getSafariBehavior('div:has(> table)')).toEqual([]);
	await rerender(grid(0));
	await expect.poll(() => getSafariBehavior('div:has(> table)')).toEqual([]);
});
