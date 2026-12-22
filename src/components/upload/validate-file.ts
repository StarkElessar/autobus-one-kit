import { getFileExtension } from './file-extension';
import type { UploadValidationError } from './upload-types';

const normalizeExtension = (extension: string) => extension.replace(/^\./, '').toLowerCase();

export function formatAccept(accept: readonly string[] | undefined): string | undefined {
	if (!accept || accept.length === 0) {
		return undefined;
	}

	return accept.map((extension) => `.${normalizeExtension(extension)}`).join(',');
}

export function validateFile(
	file: File,
	accept: readonly string[] | undefined,
	maxFileSize: number | undefined
): UploadValidationError | undefined {
	if (accept && accept.length > 0) {
		const extension = getFileExtension(file.name);
		const allowed = accept.map(normalizeExtension);

		if (extension === '' || !allowed.includes(extension)) {
			return 'extension';
		}
	}

	if (maxFileSize !== undefined && file.size > maxFileSize) {
		return 'maxSize';
	}

	return undefined;
}
