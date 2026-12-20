import { useState } from 'react';

/**
 * День, к которому относится набранное время. Неверное время меняет значение на `null`, но исправляют его в той же записи:
 * день поэтому ждёт, пока в поле стоит неверный текст. В пустом поле это сегодня.
 */
export function useDay(date: Date | null) {
	const [keptDay, setKeptDay] = useState<Date | null>(null);

	if (date && keptDay) {
		setKeptDay(null);
	}

	return {
		day: date ?? keptDay ?? new Date(),
		/** Значение меняет само поле. */
		keepDay: (isInvalid: boolean) => {
			setKeptDay(isInvalid ? date ?? keptDay : null);
		}
	};
}
