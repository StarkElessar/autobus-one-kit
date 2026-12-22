import { useCallback } from 'react';

export function useObjectUrl(file: File | undefined, enabled: boolean) {
	return useCallback(
		(image: HTMLImageElement | null) => {
			if (!image || !file || !enabled) {
				return;
			}

			const url = URL.createObjectURL(file);

			image.src = url;

			return () => {
				URL.revokeObjectURL(url);
			};
		},
		[file, enabled]
	);
}
