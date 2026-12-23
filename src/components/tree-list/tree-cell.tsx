import styles from './tree-list.module.scss';

import { type ReactNode, use, useEffect } from 'react';

import { Icon } from '#components/icon';
import { chevronDownIcon, chevronRightIcon } from '#icons';
import { BranchLoader } from '#internal';
import { useTranslate } from '#internal/kit-context';

import { BarButton } from '../grid/table/bar-button';
import { RowContext } from '../grid/table/row-context';

interface TreeCellProps {
	/** Получает ключ строки текстом, как в её атрибутах. */
	onToggle: (textKey: string) => void;
	onNeedChildren: (textKey: string) => void;
	isEditing?: boolean | undefined;
	children: ReactNode;
}

/** Ячейка колонки-дерева: отступ уровня, стрелка или её место и значение. Уровень и раскрытие берёт из атрибутов строки. */
export function TreeCell({
	onToggle,
	onNeedChildren,
	isEditing = false,
	children
}: TreeCellProps) {
	const translate = useTranslate();
	const attributes = use(RowContext);
	const textKey = attributes['data-tree-key'];
	const key = typeof textKey === 'string' ? textKey : null;
	const level = Number(attributes['data-tree-level'] ?? 0);
	const expandedText = attributes['data-tree-expanded'];
	const isExpanded = expandedText === 'true';
	const isMissing = attributes['data-tree-missing'] === 'true';
	const isLoading = attributes['data-tree-loading'] === 'true';
	const showLoader = isExpanded && isLoading;
	const needsChildren = isExpanded && isMissing && !isLoading && key !== null;
	const icon = isExpanded ? chevronDownIcon : chevronRightIcon;
	// во время правки стрелка только картинка: фокус правки и Tab идут по полю, а не по ней
	const toggle = expandedText === undefined
		? <span data-tree-toggle-space aria-hidden='true' className={styles.toggleSpace}/>
		: isEditing || typeof textKey !== 'string'
			? (
				<span data-tree-toggle aria-hidden='true' className={styles.toggleSpace}>
					{showLoader ? <BranchLoader/> : <Icon icon={icon}/>}
				</span>
			)
			: (
				<BarButton
					data-tree-toggle
					aria-expanded={isExpanded}
					aria-label={translate(isExpanded ? 'treeCollapseRow' : 'treeExpandRow')}
					className={styles.toggle}
					{...(showLoader ? {} : { icon })}
					onClick={() => {
						onToggle(textKey);
					}}
				>
					{showLoader && <BranchLoader/>}
				</BarButton>
			);

	useEffect(
		() => {
			if (needsChildren) {
				onNeedChildren(key);
			}
		},
		[needsChildren, onNeedChildren, key]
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
