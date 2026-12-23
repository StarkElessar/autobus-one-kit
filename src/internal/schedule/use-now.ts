import { useEffect, useState } from 'react';

/** Текущее время, обновляется раз в минуту. */
export function useNow(): Date {
	const [now, setNow] = useState(() => new Date());

	useEffect(
		() => {
			const timer = setInterval(
				() => {
					setNow(new Date());
				},
				60_000
			);

			return () => {
				clearInterval(timer);
			};
		},
		[]
	);

	return now;
}
