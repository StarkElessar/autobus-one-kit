import { getFileExtension } from './file-extension';

const imageExtensions = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'ico']);

export function isImageExtension(extension: string): boolean {
	return imageExtensions.has(extension);
}

export function isImageFile(file: { name: string; rawFile?: File | undefined }): boolean {
	if (file.rawFile) {
		return file.rawFile.type.startsWith('image/');
	}

	return isImageExtension(getFileExtension(file.name));
}
