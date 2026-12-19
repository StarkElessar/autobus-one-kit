export interface Point {
	x: number;
	y: number;
}

export interface Size {
	width: number;
	height: number;
}

/** Место и размер окна на экране в пикселях. */
export interface Rect extends Point, Size {}

/** За что тянут: сторона или угол, буквы это стороны света. */
export const windowEdges = ['n', 'e', 's', 'w', 'ne', 'se', 'sw', 'nw'] as const;

export type WindowEdge = typeof windowEdges[number];

const minSize: Size = { width: 120, height: 100 };

/** Столько от шапки всегда видно. По ширине с запасом: слева от края экрана остаются её кнопки, а за них не взяться. */
const reachable: Size = { width: 120, height: 48 };

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

/** Ближайшее место, где за шапку ещё можно взяться. */
export const keepReachable = ({ x, y }: Point, { width }: Size, screen: Size): Point => ({
	x: clamp(x, reachable.width - width, screen.width - reachable.width),
	y: clamp(y, 0, Math.max(0, screen.height - reachable.height))
});

/** Противоположная сторона остаётся на месте. */
export const resizeWindow = (start: Rect, edge: WindowEdge, delta: Point, screen: Size): Rect => {
	const right = start.x + start.width;
	const bottom = start.y + start.height;
	const isWest = edge.includes('w');
	const isNorth = edge.includes('n');

	const width = isWest ? start.width - delta.x : edge.includes('e') ? start.width + delta.x : start.width;
	// шапка не уходит за верхний край
	const height = isNorth ? Math.min(start.height - delta.y, bottom) : edge.includes('s') ? start.height + delta.y : start.height;

	const size = {
		width: clamp(width, minSize.width, screen.width),
		height: clamp(height, minSize.height, screen.height)
	};

	return {
		...size,
		x: isWest ? right - size.width : start.x,
		y: isNorth ? bottom - size.height : start.y
	};
};
