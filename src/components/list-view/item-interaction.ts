/** Номер записи, к которой ведёт клавиша. `null`: клавиша не наша или запись уже крайняя. */
export function getNavigationIndex(key: string, index: number, count: number): number | null {
	switch (key) {
		case 'ArrowUp':
		case 'ArrowLeft':
			return index > 0 ? index - 1 : null;
		case 'ArrowDown':
		case 'ArrowRight':
			return index < count - 1 ? index + 1 : null;
		case 'Home':
			return index > 0 ? 0 : null;
		case 'End':
			return index < count - 1 ? count - 1 : null;
		default:
			return null;
	}
}
