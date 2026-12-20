import type { RefObject } from 'react';

import { CalendarBase } from './calendar-base';
import { type DateLimits, type DateUnit, isSame } from './date/date';
import { useTranslate } from './kit-context';
import { Popup } from './popup';

interface CalendarPopupProps extends DateLimits {
	id: string;
	/** Рамка поля. */
	anchor: RefObject<HTMLElement | null>;
	/** Дата в поле, в том числе ещё не принятая. */
	date: Date | null;
	unit: DateUnit;
	isDateDisabled: ((date: Date) => boolean) | undefined;
	onSelect: (date: Date) => void;
	onClose: () => void;
}

/** Календарь под полем, открыт, пока отрисован. Фокус остаётся в поле. */
export function CalendarPopup({
	id,
	anchor,
	date,
	unit,
	onSelect,
	onClose,
	...rest
}: CalendarPopupProps) {
	const translate = useTranslate();

	return (
		<Popup anchor={anchor} look='menu' onClose={onClose}>
			<CalendarBase
				{...rest}
				id={id}
				aria-label={translate('calendar')}
				date={date}
				unit={unit}
				isFocusable={false}
				isSelected={(checked) => isSame(checked, date, unit)}
				onSelect={onSelect}
			/>
		</Popup>
	);
}
