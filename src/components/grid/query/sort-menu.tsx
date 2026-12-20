import { Menu } from '#components/menu';
import { sortAscSmallIcon, sortDescSmallIcon } from '#icons';
import { useTranslate } from '#internal/kit-context';

import { SortDirection } from './query';

interface SortMenuProps {
	direction: SortDirection | undefined;
	/** `null`: выбрали то, что уже выбрано, сортировка снимается. */
	onChange: (direction: SortDirection | null) => void;
}

const items = [
	{ direction: SortDirection.Asc, icon: sortAscSmallIcon, message: 'sortAscending' },
	{ direction: SortDirection.Desc, icon: sortDescSmallIcon, message: 'sortDescending' }
] as const;

/** Сортировка в меню колонки. */
export function SortMenu({ direction: current, onChange }: SortMenuProps) {
	const translate = useTranslate();

	return items.map(({ direction, icon, message }) => (
		<Menu.Item
			key={direction}
			icon={icon}
			current={direction === current}
			onSelect={() => {
				onChange(direction === current ? null : direction);
			}}
		>
			{translate(message)}
		</Menu.Item>
	));
}
