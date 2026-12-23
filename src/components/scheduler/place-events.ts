import type { EventSpan } from '#internal/schedule/event-span';
import { packLanes } from '#internal/schedule/pack-lanes';
import { type CellSpan, getCellStart, getSpanCells, type ScheduleAxis } from '#internal/schedule/schedule-axis';
import type { EventDates, ScheduleKey } from '#internal/schedule/schedule-props';

/** Событие с временем, на котором его показывают: пока сервер отвечает, это уже новое время. */
export interface ShownEvent<T> {
	event: T;
	key: ScheduleKey;
	dates: EventDates;
	span: EventSpan;
}

/** Кусок события: день сетки или неделя месяца. */
export interface EventPiece<T> {
	/** Для `key` в разметке. */
	id: string;
	item: ShownEvent<T>;
	/** Ячейки внутри дня или недели. */
	cells: CellSpan;
	lane: number;
	/** На сколько частей делится ширина или высота. */
	lanes: number;
	isCutStart: boolean;
	isCutEnd: boolean;
}

/** Делит события на куски по `size` ячеек: по дням или по неделям. */
function splitEvents<T>(axis: ScheduleAxis, items: ReadonlyArray<ShownEvent<T>>, size: number): Array<Array<EventPiece<T>>> {
	const parts = Array.from({ length: Math.ceil(axis.cells / size) }, (): Array<EventPiece<T>> => []);

	for (const item of items) {
		const cells = getSpanCells(axis, item.span.start, item.span.end);

		if (!cells) {
			continue;
		}

		for (let part = Math.floor(cells.from / size); part * size < cells.to; part += 1) {
			const offset = part * size;
			const from = Math.max(0, cells.from - offset);
			const to = Math.min(size, cells.to - offset);
			const start = getCellStart(axis, offset + from);

			parts[part]?.push({
				id: `${String(item.key)}:${String(part)}`,
				item,
				cells: { from, to },
				lane: 0,
				lanes: 1,
				isCutStart: item.span.start < start,
				isCutEnd: item.span.end > start + (to - from) * axis.cellMs
			});
		}
	}

	for (const pieces of parts) {
		// раньше начавшиеся раньше и в разметке: по ней ходит Tab
		pieces.sort((first, second) => first.cells.from - second.cells.from || second.cells.to - first.cells.to);
	}

	return parts;
}

/** Раскладывает группу пересекающихся событий: все делят ширину поровну. */
function placeGroup<T>(group: ReadonlyArray<EventPiece<T>>): Array<EventPiece<T>> {
	const { lanes, count } = packLanes(group.map(({ cells }) => cells));

	return group.map((piece, index) => ({ ...piece, lane: lanes[index] ?? 0, lanes: count }));
}

/** События сетки по дням. Пересекающиеся стоят рядом. */
export function placeInColumns<T>(axis: ScheduleAxis, items: ReadonlyArray<ShownEvent<T>>): Array<Array<EventPiece<T>>> {
	return splitEvents(axis, items, axis.cellsInDay).map((pieces) => {
		const groups: Array<Array<EventPiece<T>>> = [];
		let groupEnd = -1;

		for (const piece of pieces) {
			const group = groups[groups.length - 1];

			if (group && piece.cells.from < groupEnd) {
				group.push(piece);
			}
			else {
				groups.push([piece]);
			}

			groupEnd = Math.max(groupEnd, piece.cells.to);
		}

		return groups.flatMap(placeGroup);
	});
}

/** События по дням недели или полосы, `size` дней в каждой. Пересекающиеся лежат друг под другом. */
export function placeInRows<T>(
	axis: ScheduleAxis,
	items: ReadonlyArray<ShownEvent<T>>,
	size: number
): Array<Array<EventPiece<T>>> {
	return splitEvents(axis, items, size).map(placeGroup);
}
