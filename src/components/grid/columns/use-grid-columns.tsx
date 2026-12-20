import { useCallback } from 'react';

import { useControllableState } from '#internal/use-controllable-value';

import type { GridColumn } from '../table/column';
import type { GridFeature } from '../table/feature';

import { arrangeColumns, type GridColumnsState } from './columns-state';
import { ResizeHandle } from './resize-handle';

export interface GridColumnsOptions {
	/** Что изменено по сравнению с описанием колонок. */
	state?: GridColumnsState | undefined;
	defaultState?: GridColumnsState | undefined;
	onStateChange?: ((state: GridColumnsState) => void) | undefined;
}

const noChanges: GridColumnsState = {};

/** Порядок, видимость, закрепление и ширина колонок. */
export function useGridColumns<T>({
	state,
	defaultState = noChanges,
	onStateChange
}: GridColumnsOptions = {}): GridFeature<T> {
	const [current, setCurrent] = useControllableState({ value: state, defaultValue: defaultState, onValueChange: onStateChange });
	const { order, visible, pinned, widths } = current;

	// ширины сюда не входят: от них строки не зависят
	const columns = useCallback(
		(given: ReadonlyArray<GridColumn<T>>) => arrangeColumns(given, { order, visible, pinned }),
		[order, visible, pinned]
	);

	return {
		columns,
		widths,
		renderHeadEnd: ({ id, resizable = true }, shown) => resizable && (
			<ResizeHandle
				key='resize'
				id={id}
				columns={shown}
				widths={widths}
				onResize={(next) => {
					// ширины скрытых колонок остаются в настройках
					setCurrent({ ...current, widths: { ...widths, ...next } });
				}}
				onReset={() => {
					const { [id]: _, ...rest } = widths ?? {};

					setCurrent({ ...current, widths: rest });
				}}
			/>
		)
	};
}
