import {
	fileExcelIcon,
	fileIcon,
	fileImageIcon,
	filePdfIcon,
	fileTxtIcon,
	fileWordIcon,
	fileZipIcon,
	type IconDefinition
} from '#icons';

import { getFileExtension } from './file-extension';
import { isImageExtension } from './is-image-file';

export function getFileIcon(name: string): IconDefinition {
	const extension = getFileExtension(name);

	if (isImageExtension(extension)) {
		return fileImageIcon;
	}

	switch (extension) {
		case 'pdf':
			return filePdfIcon;
		case 'xls':
		case 'xlsx':
		case 'csv':
			return fileExcelIcon;
		case 'doc':
		case 'docx':
			return fileWordIcon;
		case 'zip':
		case 'rar':
		case '7z':
			return fileZipIcon;
		case 'txt':
			return fileTxtIcon;
		default:
			return fileIcon;
	}
}
