import styles from './tree-list.module.scss';

import { type ReactNode, use } from 'react';

import { Icon } from '#components/icon';
import { chevronDownIcon, chevronRightIcon } from '#icons';
import { useTranslate } from '#internal/kit-context';

import { BarButton } from '../grid/table/bar-button';
import { RowContext } from '../grid/table/row-context';

interface TreeCellProps {
	/** Получает ключ строки текстом, как в её атрибутах. */
	onToggle: (textKey: string) => void;
	isEditing?: boolean | undefined;
	children: ReactNode;
}

/** Ячейка колонки-дерева: отступ уровня, стрелка или её место и значение. Уровень и раскрытие берёт из атрибутов строки. */
export function TreeCell({
	onToggle,
	isEditing = false,
	children
}: TreeCellProps) {
	const translate = useTranslate();
	const attributes = use(RowContext);
	const textKey = attributes['data-tree-key'];
	const level = Number(attributes['data-tree-level'] ?? 0);
	const expandedText = attributes['data-tree-expanded'];
	const isExpanded = expandedText === 'true';
	const icon = isExpanded ? chevronDownIcon : chevronRightIcon;
	// во время правки стрелка только картинка: фокус правки и Tab идут по полю, а не по ней
	const toggle = expandedText === undefined
		? <span data-tree-toggle-space aria-hidden='true' className={styles.toggleSpace}/>
		: isEditing || typeof textKey !== 'string'
			? <span data-tree-toggle aria-hidden='true' className={styles.toggleSpace}><Icon icon={icon}/></span>
			: (
				<BarButton
					data-tree-toggle
					aria-expanded={isExpanded}
					aria-label={translate(isExpanded ? 'treeCollapseRow' : 'treeExpandRow')}
					className={styles.toggle}
					icon={icon}
					onClick={() => {
						onToggle(textKey);
					}}
				/>
			);

	return (
		<div
			data-tree-cell
			className={styles.cell}
			style={{ paddingInlineStart: `min(var(--autobus-tree-indent) * ${String(level)}, var(--autobus-tree-max-indent))` }}
		>
			{toggle}
			<span data-tree-value className={styles.value}>{children}</span>
		</div>
	);
}
