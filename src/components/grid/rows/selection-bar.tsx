import styles from './rows.module.scss';

import { useEffect, useRef } from 'react';

import { Button } from '#components/button';
import { useTranslate } from '#internal/kit-context';

import type { RowKey } from '../table/column';
import { TopBar } from '../table/top-bar';

interface SelectionBarProps<T> {
	/** Загруженные строки. */
	rows: readonly T[];
	getRowKey: (row: T) => RowKey;
	selectedKeys: readonly RowKey[];
	isLoading: boolean;
	keep: boolean;
	onChange: (keys: readonly RowKey[]) => void;
}

/** Полоса над таблицей: при `keep` показывает число отмеченных и сбрасывает лишние ключи. */
export function SelectionBar<T>({
	rows,
	getRowKey,
	selectedKeys,
	isLoading,
	keep,
	onChange
}: SelectionBarProps<T>) {
	const translate = useTranslate();
	const askedRef = useRef<string>(undefined);

	useEffect(
		() => {
			if (keep || isLoading || !selectedKeys.length) {
				askedRef.current = undefined;
				return;
			}

			const shown = new Set(rows.map(getRowKey));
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
		[keep, isLoading, onChange, rows, getRowKey, selectedKeys]
	);

	if (!keep) {
		return null;
	}

	return (
		<TopBar aria-label={translate('selection')}>
			<span className={styles.count}>{translate('selectedCount', { count: selectedKeys.length })}</span>
			<Button
				disabled={!selectedKeys.length}
				onClick={() => {
					onChange([]);
				}}
			>
				{translate('clearSelection')}
			</Button>
		</TopBar>
	);
}
