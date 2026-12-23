import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react';

interface UploadRecord {
	preview: string;
	/** `undefined`: ещё загружается, `null`: не вышло. */
	src?: string | null;
}

interface UploadsOptions {
	rootRef: RefObject<HTMLDivElement | null>;
	onUploadImage: ((file: File) => Promise<string>) | undefined;
	/** Картинка получила адрес или пропала. */
	onSettle: () => void;
}

const readDataUrl = (file: File): Promise<string> => new Promise((resolve, reject) => {
	const reader = new FileReader();
	reader.onload = () => {
		resolve(reader.result as string);
	};
	reader.onerror = () => {
		reject(new Error(file.name));
	};
	reader.readAsDataURL(file);
});

/** Картинки файлами: пока адреса нет, в тексте стоит предпросмотр, в значение он не попадает. */
export function useEditorUploads({ rootRef, onUploadImage, onSettle }: UploadsOptions) {
	const recordsRef = useRef(new Map<string, UploadRecord>());
	const onSettleRef = useRef(onSettle);

	/** Ставит адреса всем картинкам, у которых они уже есть. Отмена может вернуть и ту, что загрузилась раньше. `false`: таких нет. */
	const settle = (): boolean => {
		let hasChanged = false;

		for (const image of rootRef.current?.querySelectorAll('img[data-editor-upload]') ?? []) {
			const src = recordsRef.current.get(image.getAttribute('data-editor-upload') ?? '')?.src;

			if (src === null) {
				image.remove();
				hasChanged = true;
			}
			else if (src !== undefined) {
				image.setAttribute('src', src);
				image.removeAttribute('data-editor-upload');
				hasChanged = true;
			}
		}

		return hasChanged;
	};

	useLayoutEffect(
		() => {
			onSettleRef.current = onSettle;
		}
	);

	useEffect(
		() => {
			const { current: records } = recordsRef;

			return () => {
				for (const { preview } of records.values()) {
					URL.revokeObjectURL(preview);
				}
			};
		},
		[]
	);

	return {
		/** Начинает загрузку и возвращает картинку, которую осталось вставить. */
		upload: (file: File): HTMLImageElement => {
			const { current: records } = recordsRef;
			const id = String(records.size + 1);
			const record: UploadRecord = { preview: URL.createObjectURL(file) };
			records.set(id, record);

			const finish = (src: string | null) => {
				record.src = src;
				const hasChanged = settle();
				URL.revokeObjectURL(record.preview);

				// картинку успели отменить или страница сменила значение: правки нет
				if (hasChanged) {
					onSettleRef.current();
				}
			};

			// ошибку показывает страница, здесь картинка просто пропадает
			(onUploadImage ?? readDataUrl)(file).then(
				finish,
				() => {
					finish(null);
				}
			);

			const image = document.createElement('img');
			image.src = record.preview;
			image.dataset['editorUpload'] = id;

			return image;
		},
		settle
	};
}
