import type { ExcelFile } from './excel-file';
import { writeExcelFile } from './write-excel-file';

/** Имя, которое примет любая система. */
const getFileName = (name: string) => {
	// eslint-disable-next-line no-control-regex -- управляющие знаки в именах файлов тоже запрещены
	const allowed = name.trim().replace(/[\u0000-\u001F"*/:<>?\\|]/g, '_').replace(/\.xlsx$/i, '');

	return `${allowed || 'Excel'}.xlsx`;
};

/** Записывает файл и отдаёт его браузеру как обычную загрузку. */
export const saveExcelFile = async (file: ExcelFile) => {
	const url = URL.createObjectURL(await writeExcelFile(file));
	const link = document.createElement('a');

	link.href = url;
	link.download = getFileName(file.name);
	link.click();
	// браузер забирает файл не сразу
	setTimeout(
		() => {
			URL.revokeObjectURL(url);
		},
		60_000
	);
};
