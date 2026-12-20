import { useContext, useRef, useState } from 'react';

import { KitContext } from '#internal/kit-context';

import type { GridColumnsState } from '../columns/columns-state';
import type { DataColumn, DataColumnsOptions } from '../data/data-column';
import { useDataColumns } from '../data/use-data-columns';
import type { GridQuery } from '../query/query';

import type { ExcelFile } from './excel-file';

export interface GridExcelOptions<T> extends Pick<DataColumnsOptions, 'typeDefaults'> {
	/** Имя файла, `.xlsx` добавится само. */
	fileName: string;
	/** Те же, что у грида. */
	columns: ReadonlyArray<DataColumn<T>>;
	/** Те же, что у грида: без них в файле будут видимость и порядок из описания колонок. */
	columnsState?: GridColumnsState | undefined;
	/** Те же, что в `query`. */
	groups?: GridQuery['groups'];
	/** Строки для файла: все по фильтру или только отмеченные. */
	loadRows: () => readonly T[] | Promise<readonly T[]>;
	/** Меняет файл перед записью: имя, ячейки, свои строки. */
	edit?: ((file: ExcelFile) => void | Promise<void>) | undefined;
	/** Без него ошибка уходит в консоль. */
	onError?: ((error: unknown) => void) | undefined;
}

/** Выгрузка грида в Excel. Кнопку рисует страница. */
export function useGridExcel<T>({
	fileName,
	columns: givenColumns,
	columnsState,
	groups,
	typeDefaults,
	loadRows,
	edit,
	onError
}: GridExcelOptions<T>) {
	const kit = useContext(KitContext);
	const columns = useDataColumns(givenColumns, { typeDefaults });
	const [saving, setSaving] = useState(false);
	const isRunning = useRef(false);

	const run = async () => {
		// состояние обновится только к следующей отрисовке, второй клик может успеть раньше
		if (isRunning.current) {
			return;
		}

		isRunning.current = true;
		setSaving(true);

		try {
			const [rows, { createExcelFile, saveExcelFile }] = await Promise.all([loadRows(), import('./index')]);
			const file = await createExcelFile(
				{ name: fileName, columns, columnsState, groups: groups?.map(({ columnId }) => columnId), rows },
				kit
			);

			await edit?.(file);
			await saveExcelFile(file);
		}
		catch (error) {
			if (!onError) {
				throw error;
			}

			onError(error);
		}
		finally {
			isRunning.current = false;
			setSaving(false);
		}
	};

	return {
		saving,
		save: () => {
			void run();
		}
	};
}
