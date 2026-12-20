import styles from './rows.module.scss';

import { useEffect, useRef } from 'react';

import { Button } from '#components/button';
import { useTranslate } from '#internal/kit-context';

import type { RowKey } from '../table/column';

interface SelectionBarProps {
	/** Ключи строк на экране. */
	rowKeys: readonly RowKey[];
	selectedKeys: readonly RowKey[];
	isLoading: boolean;
	keep: boolean;
	onChange: (keys: readonly RowKey[]) => void;
}

/** Полоса над таблицей: при `keep` показывает число отмеченных и сбрасывает лишние ключи. */
export function SelectionBar({
	rowKeys,
	selectedKeys,
	isLoading,
	keep,
	onChange
}: SelectionBarProps) {
	const translate = useTranslate();
	const askedRef = useRef<string>(undefined);

	useEffect(
		() => {
			if (keep || isLoading) {
				askedRef.current = undefined;
				return;
			}

			const shown = new Set(rowKeys);
			const missing = selectedKeys.filter((key) => !shown.has(key));

			if (!missing.length) {
				askedRef.current = undefined;
				return;
			}

			const request = JSON.stringify(missing);

			if (askedRef.current === request) {
				return;
			}

			askedRef.current = request;
			onChange(selectedKeys.filter((key) => shown.has(key)));
		},
		[keep, isLoading, onChange, rowKeys, selectedKeys]
	);

	if (!keep) {
		return null;
	}

	return (
		<div role='group' aria-label={translate('selection')} className={styles.bar}>
			<span className={styles.count}>{translate('selectedCount', { count: selectedKeys.length })}</span>
			<Button
				disabled={!selectedKeys.length}
				onClick={() => {
					onChange([]);
				}}
			>
				{translate('clearSelection')}
			</Button>
		</div>
	);
}
