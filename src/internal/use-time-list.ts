import { type KeyboardEvent, useState } from 'react';

import { findNearest } from './date/minutes';
import type { ListEntry } from './list';
import { useList } from './use-list';

interface TimeListOptions {
	/** Ключ пункта это минуты. */
	entries: ListEntry[];
	/** Значение поля числом: у даты вместе с днём. */
	stamp: number | null;
	/** То же значение в минутах, по ним отмечают пункт. */
	minutes: number | null;
	isOpen: boolean;
	/** Отвечает, был ли список открыт. */
	close: () => boolean;
	onChoose: (minutes: number) => void;
}

/** Список времени под полем. Отмечен ближайший к набранному пункт, берётся он, только если к нему пришли клавишами. */
export function useTimeList({ entries, stamp, minutes, isOpen, close, onChoose }: TimeListOptions) {
	const list = useList({ entries });
	const [knownStamp, setKnownStamp] = useState(stamp);

	// страница поставила другое значение: пункт, до которого дошли клавишами, был для прежнего
	if (stamp !== knownStamp) {
		setKnownStamp(stamp);
		list.reset(findNearest(entries, minutes));
	}

	/** Ушли с поля или нажали Enter. */
	const leave = () => {
		const entry = list.isMoved ? list.active : null;

		if (close() && entry) {
			onChoose(Number(entry.id));
		}
	};

	return {
		list,
		leave,
		choose: ({ id }: ListEntry) => {
			close();
			onChoose(Number(id));
		},
		/** Отмечает пункт, ближайший к этому времени. */
		follow: (minutes: number | null) => {
			list.reset(findNearest(entries, minutes));
		},
		/** `true`: клавиша была для открытого списка. */
		handleKey: (event: KeyboardEvent): boolean => {
			if (!isOpen) {
				return false;
			}

			if (event.key === 'Enter' && list.isMoved) {
				// поле стоит внутри формы страницы
				event.preventDefault();
				leave();

				return true;
			}

			if (event.key === 'ArrowUp' && event.altKey) {
				event.preventDefault();
				close();

				return true;
			}

			return list.handleKey(event);
		}
	};
}
