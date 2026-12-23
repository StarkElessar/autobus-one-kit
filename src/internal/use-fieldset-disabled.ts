import { type RefObject, useCallback, useSyncExternalStore } from 'react';

/** Закрыт ли элемент снаружи, через `<fieldset disabled>`. Поля ввода браузер закрывает сам, остальному об этом надо узнать. */
export function useFieldsetDisabled(ref: RefObject<HTMLElement | null>): boolean {
	const subscribe = useCallback(
		(onChange: () => void) => {
			const observer = new MutationObserver(onChange);

			for (let fieldset = ref.current?.closest('fieldset'); fieldset; fieldset = fieldset.parentElement?.closest('fieldset')) {
				observer.observe(fieldset, { attributeFilter: ['disabled'] });
			}

			return () => {
				observer.disconnect();
			};
		},
		[ref]
	);

	return useSyncExternalStore(
		subscribe,
		() => Boolean(ref.current?.closest('fieldset:disabled')),
		() => false
	);
}
