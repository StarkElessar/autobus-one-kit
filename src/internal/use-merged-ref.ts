import { type Ref, type RefCallback, useCallback } from 'react';

const assign = <T>(ref: Ref<T> | undefined, element: T): (() => void) => {
	if (typeof ref === 'function') {
		const cleanup = ref(element);

		return typeof cleanup === 'function' ? cleanup : () => {
			ref(null);
		};
	}

	if (ref) {
		ref.current = element;
	}

	return () => {
		if (ref) {
			ref.current = null;
		}
	};
};

/** Один элемент для двух `ref`. Пока они те же, функция та же: иначе React отключал бы их на каждой перерисовке. */
export function useMergedRef<T>(first: Ref<T> | undefined, second: Ref<T> | undefined): RefCallback<T> {
	return useCallback(
		(element: T) => {
			const cleanups = [assign(first, element), assign(second, element)];

			return () => {
				for (const cleanup of cleanups) {
					cleanup();
				}
			};
		},
		[first, second]
	);
}
