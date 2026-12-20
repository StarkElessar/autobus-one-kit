import { useEffect, useState } from 'react';

import { DateUnit, isSame, startOf } from './date';

/** Сегодня. Страницу не закрывают сутками, поэтому день сверяется с часами раз в минуту. */
export function useToday(): Date {
	const [today, setToday] = useState(() => startOf(new Date(), DateUnit.Day));

	useEffect(
		() => {
			const timer = setInterval(
				() => {
					setToday((last) => {
						const now = new Date();

						return isSame(last, now, DateUnit.Day) ? last : startOf(now, DateUnit.Day);
					});
				},
				60_000
			);

			return () => {
				clearInterval(timer);
			};
		},
		[]
	);

	return today;
}
