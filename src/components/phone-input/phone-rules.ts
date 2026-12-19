import type * as rulesModule from '#phone';

export type PhoneRules = typeof rulesModule;

export interface PhoneRulesStore {
	/** `null`, пока правила не загрузились. */
	get: () => PhoneRules | null;
	/** Загружает один раз на все поля. После сбоя следующий вызов пробует снова. */
	load: () => void;
	subscribe: (listener: () => void) => () => void;
}

/** Правила номеров тяжёлые, поэтому приходят отдельным файлом, и поле их не ждёт. */
export function createPhoneRules(importRules: () => Promise<PhoneRules>): PhoneRulesStore {
	const listeners = new Set<() => void>();
	let rules: PhoneRules | null = null;
	let isLoading = false;

	return {
		get: () => rules,
		load: () => {
			if (rules || isLoading) {
				return;
			}

			isLoading = true;
			importRules().then(
				(loaded) => {
					rules = loaded;
					listeners.forEach((listener) => {
						listener();
					});
				},
				() => {
					isLoading = false;
				}
			);
		},
		subscribe: (listener) => {
			listeners.add(listener);

			return () => {
				listeners.delete(listener);
			};
		}
	};
}
