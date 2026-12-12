export const ButtonVariant = {
	/** Обычная кнопка. */
	Base: 'base',
	/** Главное действие на экране. */
	Primary: 'primary'
} as const;

export type ButtonVariant = typeof ButtonVariant[keyof typeof ButtonVariant];
