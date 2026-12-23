import { useEffect, useState } from 'react';

export interface ImageSize {
	width: number;
	height: number;
}

/** Исходный размер картинки по адресу. `null`, пока она не загрузилась. */
export function useImageSize(src: string): ImageSize | null {
	const [loaded, setLoaded] = useState<ImageSize & { src: string } | null>(null);

	useEffect(
		() => {
			if (src === '') {
				return;
			}

			const image = new Image();
			image.onload = () => {
				setLoaded({ src, width: image.naturalWidth, height: image.naturalHeight });
			};
			image.src = src;

			return () => {
				image.onload = null;
			};
		},
		[src]
	);

	return loaded?.src === src ? loaded : null;
}
