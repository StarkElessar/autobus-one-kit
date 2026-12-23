import { cleanPaste } from './clean-paste';

export interface EditorTransfer {
	html: string;
	text: string;
	/** Картинки файлами. Пусто, если вместе с ними пришёл текст: Word и Excel кладут рядом ещё и его снимок. */
	images: File[];
}

const isOnlyImage = (html: string): boolean => {
	const content = cleanPaste(html);

	return content.textContent.trim() === ''
		&& content.querySelectorAll('img').length <= 1
		&& content.querySelector('table, ul, ol, hr') === null;
};

/** Что лежит в буфере или что перетащили. Читать сразу: после события браузер всё стирает. */
export const readTransfer = (data: DataTransfer): EditorTransfer => {
	const html = data.getData('text/html');
	const images = [...data.files].filter(({ type }) => type.startsWith('image/'));

	return {
		html,
		text: data.getData('text/plain'),
		images: images.length > 0 && isOnlyImage(html) ? images : []
	};
};
