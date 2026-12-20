import { useCallback, useMemo, useRef, useState } from 'react';

import { useControllableState } from '#internal/use-controllable-value';

import type { GridColumn } from '../table/column';
import type { GridFeature } from '../table/feature';

import { ColumnsMenu } from './columns-menu';
import { arrangeColumns, type GridColumnsState, isSavedVisible } from './columns-state';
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
	/** Что в открытом меню переключили не так, как было. Страница узнает об этом, когда его закроют. */
	const [toggled, setToggled] = useState<GridColumnsState['visible'] | null>(null);
	const { order, pinned, widths } = current;
	const visible = useMemo(
		() => toggled ? { ...current.visible, ...toggled } : current.visible,
		[current.visible, toggled]
	);
	const isSentRef = useRef(false);

	const change = (next: GridColumnsState) => {
		isSentRef.current = true;
		setToggled(null);
		setCurrent({ ...current, visible, ...next });
	};

	return {
		// ширины сюда не входят: от них строки не зависят
		columns: useCallback(
			(given: ReadonlyArray<GridColumn<T>>) => arrangeColumns(given, { order, visible, pinned }),
			[order, visible, pinned]
		),
		widths,
		renderHeadEnd: ({ id, resizable = true }, shown) => resizable && (
			<ResizeHandle
				key='resize'
				id={id}
				columns={shown}
				widths={widths}
				onResize={(next) => {
					// ширины скрытых колонок остаются в настройках
					change({ widths: { ...widths, ...next } });
				}}
				onReset={() => {
					const { [id]: _, ...rest } = widths ?? {};

					change({ widths: rest });
				}}
			/>
		),
		renderMenu: (column, all) => (
			<ColumnsMenu
				column={column}
				columns={all}
				onVisibleToggle={(id, isVisible) => {
					const { [id]: _, ...rest } = toggled ?? {};

					setToggled(isVisible === isSavedVisible(all, current.visible, id) ? rest : { ...rest, [id]: isVisible });
				}}
				onPinnedChange={(isPinned) => {
					change({ pinned: { ...pinned, [column.id]: isPinned } });
				}}
				onOrderChange={(next) => {
					change({ order: next });
				}}
			/>
		),
		onMenuClose: () => {
			if (!toggled) {
				return;
			}

			isSentRef.current = false;

			// выбранный пункт сработает сразу после закрытия и отправит всё вместе со своим изменением
			queueMicrotask(() => {
				if (isSentRef.current) {
					return;
				}

				if (Object.entries(toggled).some(([id, isVisible]) => isVisible !== current.visible?.[id])) {
					change({});
				}
				else {
					setToggled(null);
				}
			});
		}
	};
}
