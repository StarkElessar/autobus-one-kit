import '#styles/tokens.css';

import type { CSSProperties, ReactNode } from 'react';
import { beforeEach, expect, test } from 'vitest';
import { render } from 'vitest-browser-react';

import { type DataColumn, DataGrid } from '#components/grid';
import { Scheduler } from '#components/scheduler';
import { Timeline } from '#components/timeline';
import { TreeList } from '#components/tree-list';
import { applyTheme } from '#storybook/themes';

interface Row {
	id: number;
	name: string;
}

const rows: Row[] = Array.from({ length: 1000 }, (_, id) => ({ id, name: `Запись ${String(id)}` }));
const columns: Array<DataColumn<Row>> = [{ type: 'text', field: 'name', title: 'Название' }];
const base = new Date(2026, 11, 23);
const getKey = (row: Row) => row.id;
const getNull = () => null;
const schedule = { events: rows, getEventKey: getKey, getStart: () => base, getEnd: () => base, defaultDate: base };

/** Компонент, который по умолчанию занимает место родителя, и заголовок теста с номером правила. */
const components: Array<[title: string, node: ReactNode, selector: string]> = [
	['GT-5: DataGrid', <DataGrid rows={rows} columns={columns} getRowKey={getKey}/>, '[data-grid]'],
	['TL-17: TreeList', <TreeList rows={rows} columns={columns} getRowKey={getKey} getParentKey={getNull}/>, '[data-grid]'],
	[
		'TM-14: Timeline',
		<Timeline {...schedule} rows={rows} getRowKey={getKey} renderRow={(row) => row.name} getEventRow={getKey}/>,
		'[data-timeline]'
	],
	['SH-12: Scheduler', <Scheduler {...schedule} events={[]} defaultView='week'/>, '[data-scheduler]']
];

const heightOf = (selector: string) => document.querySelector(selector)?.getBoundingClientRect().height;
const frames = async () => {
	for (let index = 0; index < 3; index += 1) {
		await new Promise(requestAnimationFrame);
	}
};
const box = (style: CSSProperties, children: ReactNode) => <div style={{ inlineSize: 800, ...style }}>{children}</div>;
const filters = <div style={{ blockSize: 100, flex: 'none' }}/>;

beforeEach(() => {
	applyTheme('classic');
});

for (const [title, node, selector] of components) {
	test(`${title} занимает всю высоту родителя`, async () => {
		const { rerender } = await render(box({ blockSize: 700 }, node));

		await frames();
		expect(heightOf(selector)).toBe(700);

		// родитель стал выше: компонент за ним
		await rerender(box({ blockSize: 760 }, node));
		await frames();
		expect(heightOf(selector)).toBe(760);

		await rerender(box({ blockSize: 700, display: 'flex', flexDirection: 'column' }, <>{filters}{node}</>));
		await frames();
		expect(heightOf(selector)).toBe(600);

		await rerender(box({ blockSize: 700, display: 'grid', gridTemplateRows: 'auto minmax(0, 1fr)' }, <>{filters}{node}</>));
		await frames();
		expect(heightOf(selector)).toBe(600);

		// высоту родителю дал его сосед по строке
		await rerender(box({ display: 'flex' }, (
			<>
				<div style={{ blockSize: 700 }}/>
				<div style={{ flex: 1, minInlineSize: 0, display: 'flex', flexDirection: 'column' }}>{node}</div>
			</>
		)));
		await frames();
		expect(heightOf(selector)).toBe(700);
	});

	test(`${title} занимает и родителя выше экрана`, async () => {
		const tall = innerHeight + 600;
		const { rerender } = await render(box({ blockSize: tall }, node));

		await frames();
		expect(heightOf(selector)).toBe(tall);

		await rerender(box({ blockSize: tall, display: 'flex', flexDirection: 'column' }, <>{filters}{node}</>));
		await frames();
		expect(heightOf(selector)).toBe(tall - 100);
	});

	test(`${title} без высоты у родителя не выше экрана`, async () => {
		const { rerender } = await render(box({}, node));

		await frames();
		expect(heightOf(selector)).toBeGreaterThanOrEqual(300);
		expect(heightOf(selector)).toBeLessThanOrEqual(innerHeight);

		// на телефоне шапка в две строки
		await rerender(box({ inlineSize: 360 }, node));
		await frames();
		expect(heightOf(selector)).toBeLessThanOrEqual(innerHeight);
	});
}
