import { Menu } from '#components/menu';
import { groupIcon, ungroupIcon } from '#icons';
import { useTranslate } from '#internal/kit-context';

interface GroupMenuProps {
	isGrouped: boolean;
	onToggle: () => void;
}

/** Группировка в меню колонки: пальцем колонку на полосу не перетащить. */
export function GroupMenu({ isGrouped, onToggle }: GroupMenuProps) {
	const translate = useTranslate();

	return (
		<Menu.Item icon={isGrouped ? ungroupIcon : groupIcon} onSelect={onToggle}>
			{translate(isGrouped ? 'ungroup' : 'groupByColumn')}
		</Menu.Item>
	);
}
