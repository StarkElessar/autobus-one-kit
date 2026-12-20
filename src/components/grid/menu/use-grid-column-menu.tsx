import styles from './column-menu.module.scss';

import { Fragment, useState } from 'react';

import { Menu } from '#components/menu';
import { moreVerticalIcon } from '#icons';
import { MenuPopup } from '#internal';
import { useTranslate } from '#internal/kit-context';
import { useCloseWhenDisabled } from '#internal/use-close-when-disabled';

import { BarButton } from '../table/bar-button';
import type { GridColumn } from '../table/column';
import type { GridFeature } from '../table/feature';

interface OpenedMenu<T> {
	column: GridColumn<T>;
	anchor: { current: HTMLElement };
	/** Прокрутка самого грида меню не закрывает: скрыли колонку, и место прокрутки сменилось само. Поэтому не кнопка, а вся таблица. */
	getOrigin: () => Element;
	focusFirst: boolean;
	/** Кнопка, по которой видно, что раздел страницы стал недоступным. Своей может уже не быть: её колонку скрыли. */
	guard: { readonly current: HTMLElement | null };
}

const noAnchor = { current: null };

const getButtons = (grid: Element) => [...grid.querySelectorAll<HTMLElement>('th > [aria-haspopup="menu"]')];

/** Меню в шапке колонки. Пункты дают возможности из списка, в том же порядке. */
export function useGridColumnMenu<T>(features: ReadonlyArray<GridFeature<T>>): GridFeature<T> {
	const translate = useTranslate();
	const [opened, setOpened] = useState<OpenedMenu<T> | null>(null);

	const getLabel = ({ id, title }: GridColumn<T>) => translate('columnMenu', { name: typeof title === 'string' ? title : id });

	const getSections = (column: GridColumn<T>, columns: ReadonlyArray<GridColumn<T>>) => column.menu === false
		? []
		: features
			.map(({ renderMenu }, key) => ({ key, section: renderMenu?.(column, columns) }))
			.filter(({ section }) => Boolean(section));

	const hasMenu = (column: GridColumn<T>) => getSections(column, [column]).length > 0;

	const close = () => {
		// колонку скрыли вместе с кнопкой, а показали уже с новой: фокус возвращаем на неё или на первую из оставшихся
		if (opened?.anchor.current.isConnected === false) {
			const buttons = getButtons(opened.getOrigin());
			const own = buttons.find(({ parentElement }) => parentElement?.dataset.column === opened.column.id);

			(own ?? buttons[0])?.focus({ preventScroll: true });
		}

		setOpened(null);

		for (const { onMenuClose } of features) {
			onMenuClose?.();
		}
	};

	useCloseWhenDisabled(opened?.guard ?? noAnchor, opened !== null, close);

	return {
		renderTitle: (column, title) => hasMenu(column)
			? <span className={styles.title}>{title}</span>
			: title,
		renderHeadEnd: (column) => hasMenu(column) && (
			<BarButton
				key='menu'
				aria-label={getLabel(column)}
				aria-haspopup='menu'
				aria-expanded={opened?.column.id === column.id}
				icon={moreVerticalIcon}
				className={styles.button}
				// отсюда колонку не тащат на полосу группировки
				onPointerDown={(event) => {
					event.stopPropagation();
				}}
				onClick={({ currentTarget, detail }) => {
					if (opened) {
						close();
					}
					else {
						const grid = currentTarget.closest('table')?.parentElement?.parentElement ?? currentTarget;

						setOpened({
							column,
							anchor: { current: currentTarget },
							guard: {
								get current() {
									return currentTarget.isConnected ? currentTarget : getButtons(grid)[0] ?? null;
								}
							},
							getOrigin: () => grid,
							// у клика с клавиатуры нет нажатий мыши
							focusFirst: detail === 0
						});
					}
				}}
			/>
		),
		renderTop: (columns) => {
			if (!opened) {
				return null;
			}

			const column = columns.find(({ id }) => id === opened.column.id)
				// страница убрала колонку: меню остаётся, чтобы изменения в нём не потерялись, но сортировать и группировать уже нечего
				?? { ...opened.column, sortable: false, groupValue: undefined };

			return (
				<MenuPopup
					anchor={opened.anchor}
					getOrigin={opened.getOrigin}
					focusFirst={opened.focusFirst}
					aria-label={getLabel(column)}
					items={getSections(column, columns).map(({ key, section }, index) => (
						<Fragment key={key}>
							{index > 0 && <Menu.Separator/>}
							{section}
						</Fragment>
					))}
					onClose={close}
				/>
			);
		}
	};
}
