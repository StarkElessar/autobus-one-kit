/** Столько палец держат на месте, чтобы взять строку. */
const holdDelay = 300;
/** Сдвиг пальца, который считается прокруткой, а не удержанием. */
const touchSlop = 8;

interface TouchHoldOptions {
	startX: number;
	startY: number;
	/** Строку отпустили или отменили перенос: слушать больше нечего. */
	signal: AbortSignal;
	/** Строку уже несут. */
	isActive: () => boolean;
	/** Палец удержали на месте. */
	onHold: () => void;
	/** Палец ушёл раньше, это прокрутка, или по долгому нажатию открылось меню. */
	onCancel: () => void;
}

/** Пальцем строку берут удержанием: обычный свайп остаётся прокрутке. */
export function listenTouchHold({ startX, startY, signal, isActive, onHold, onCancel }: TouchHoldOptions): void {
	let isShifted = false;
	const timer = window.setTimeout(onHold, holdDelay);

	signal.addEventListener(
		'abort',
		() => {
			window.clearTimeout(timer);
		}
	);

	window.addEventListener(
		'pointermove',
		({ clientX, clientY }) => {
			if (Math.hypot(clientX - startX, clientY - startY) <= touchSlop) {
				return;
			}

			isShifted = true;

			if (!isActive()) {
				onCancel();
			}
		},
		// раньше слушателя переноса: он увидит уже отменённый
		{ capture: true, signal }
	);

	// слушатель ставится сразу: если ждать удержания, браузер успеет начать прокрутку и отменит указатель
	window.addEventListener(
		'touchmove',
		(event) => {
			if (isActive()) {
				event.preventDefault();
			}
		},
		{ passive: false, signal }
	);

	window.addEventListener(
		'contextmenu',
		(event) => {
			if (isActive() && isShifted) {
				event.preventDefault();
				event.stopPropagation();
			}
		},
		{ capture: true, signal }
	);

	window.addEventListener(
		'contextmenu',
		(event) => {
			if (!isActive()) {
				return;
			}

			if (event.defaultPrevented) {
				// по долгому нажатию открылось меню строки: нести её уже не хотят
				onCancel();
			}
			else {
				event.preventDefault();
			}
		},
		{ signal }
	);
}
