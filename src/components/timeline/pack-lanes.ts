import type { CellSpan } from './timeline-axis';

interface Lanes {
	/** Номер дорожки каждого события, в порядке `spans`. */
	lanes: number[];
	count: number;
}

/** Раскладывает события строки по дорожкам: первая свободная, раньше начавшиеся выше. */
export function packLanes(spans: readonly CellSpan[]): Lanes {
	const lanes = spans.map(() => 0);
	const laneEnds: number[] = [];
	const ordered = [...spans.entries()].sort(([, first], [, second]) => first.from - second.from || second.to - first.to);

	for (const [index, { from, to }] of ordered) {
		const free = laneEnds.findIndex((end) => end <= from);
		const lane = free < 0 ? laneEnds.length : free;

		laneEnds[lane] = to;
		lanes[index] = lane;
	}

	return { lanes, count: laneEnds.length };
}
